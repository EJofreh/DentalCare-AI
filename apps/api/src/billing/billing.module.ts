import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InvoiceStatus, PaymentMethod, PaymentStatus, Prisma, RoleName } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser, Roles, SessionUser } from '../common/decorators';
import {
  CreateExpenseDto,
  CreateInstallmentsDto,
  CreateInvoiceDto,
  CreatePaymentDto,
  CreateSettlementDto,
} from './dto';

@Injectable()
export class BillingService {
  constructor(private readonly prisma: PrismaService) {}

  private invoiceInclude = {
    patient: { select: { id: true, code: true, firstName: true, lastName: true, phone: true } },
    items: { include: { service: { select: { id: true, name: true } } } },
    payments: { orderBy: { paidAt: 'desc' as const } },
    installments: { orderBy: { dueAt: 'asc' as const } },
  };

  private async nextInvoiceNumber(orgId: string) {
    const count = await this.prisma.invoice.count({ where: { organizationId: orgId } });
    return `INV-${new Date().getFullYear()}-${orgId.slice(-4).toUpperCase()}-${String(count + 1).padStart(4, '0')}`;
  }

  async listInvoices(user: SessionUser, q: any) {
    const where: Prisma.InvoiceWhereInput = { organizationId: user.orgId };
    if (q.patientId) where.patientId = q.patientId;
    if (q.status) where.status = q.status;
    if (q.from || q.to) {
      where.issuedAt = {};
      if (q.from) where.issuedAt.gte = new Date(q.from);
      if (q.to) where.issuedAt.lt = new Date(q.to);
    }
    if (user.role === RoleName.PATIENT) {
      const own = await this.prisma.patient.findUnique({ where: { userId: user.id } });
      where.patientId = own?.id ?? '__none__';
    }
    return this.prisma.invoice.findMany({
      where,
      include: this.invoiceInclude,
      orderBy: { issuedAt: 'desc' },
      take: 300,
    });
  }

  async createInvoice(user: SessionUser, dto: CreateInvoiceDto) {
    const patient = await this.prisma.patient.findFirst({ where: { id: dto.patientId, organizationId: user.orgId, deletedAt: null } });
    if (!patient) throw new BadRequestException('بیمار یافت نشد');
    const serviceIds = dto.items.map((i) => i.serviceId).filter(Boolean) as string[];
    const services = await this.prisma.service.findMany({ where: { organizationId: user.orgId, id: { in: serviceIds } } });
    const serviceMap = new Map(services.map((s) => [s.id, s]));
    const items = dto.items.map((i) => {
      const svc = i.serviceId ? serviceMap.get(i.serviceId) : undefined;
      if (i.serviceId && !svc) throw new BadRequestException('خدمت انتخاب‌شده یافت نشد');
      const unitPrice = i.unitPrice ?? svc?.price ?? 0;
      const quantity = i.quantity ?? 1;
      const description = i.description || svc?.name;
      if (!description) throw new BadRequestException('شرح قلم فاکتور الزامی است');
      return {
        serviceId: svc?.id ?? null,
        treatmentId: i.treatmentId ?? null,
        description,
        quantity,
        unitPrice,
        total: unitPrice * quantity,
      };
    });
    const subtotal = items.reduce((s, i) => s + i.total, 0);
    const discount = dto.discount ?? 0;
    if (discount > subtotal) throw new BadRequestException('تخفیف نمی‌تواند بیشتر از جمع کل باشد');
    const number = await this.nextInvoiceNumber(user.orgId);
    return this.prisma.invoice.create({
      data: {
        patientId: patient.id,
        organizationId: user.orgId,
        branchId: user.branchId,
        number,
        subtotal,
        discount,
        total: subtotal - discount,
        dueAt: dto.dueAt ? new Date(dto.dueAt) : null,
        notes: dto.notes,
        items: { create: items },
      },
      include: this.invoiceInclude,
    });
  }

  async getInvoice(user: SessionUser, id: string) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, organizationId: user.orgId },
      include: this.invoiceInclude,
    });
    if (!invoice) throw new NotFoundException('فاکتور یافت نشد');
    if (user.role === RoleName.PATIENT) {
      const own = await this.prisma.patient.findUnique({ where: { userId: user.id } });
      if (invoice.patientId !== own?.id) throw new BadRequestException('دسترسی به این فاکتور مجاز نیست');
    }
    return invoice;
  }

  private async applyPayment(invoiceId: string, amount: number, method: PaymentMethod, reference?: string, note?: string) {
    return this.prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({ where: { id: invoiceId } });
      if (!invoice) throw new NotFoundException('فاکتور یافت نشد');
      if (invoice.status === InvoiceStatus.CANCELLED) throw new BadRequestException('فاکتور لغو شده قابل پرداخت نیست');
      const remaining = invoice.total - invoice.paidAmount;
      if (amount > remaining) throw new BadRequestException(`مبلغ پرداخت بیشتر از مانده فاکتور (${remaining.toLocaleString('fa-IR')} ریال) است`);
      const paidAmount = invoice.paidAmount + amount;
      const status = paidAmount >= invoice.total ? InvoiceStatus.PAID : InvoiceStatus.PARTIAL;
      await tx.payment.create({
        data: { invoiceId, organizationId: invoice.organizationId, amount, method, reference, note, status: PaymentStatus.COMPLETED },
      });
      return tx.invoice.update({
        where: { id: invoiceId },
        data: { paidAmount, status },
        include: this.invoiceInclude,
      });
    });
  }

  async addPayment(user: SessionUser, invoiceId: string, dto: CreatePaymentDto) {
    const invoice = await this.getInvoice(user, invoiceId);
    return this.applyPayment(invoice.id, dto.amount, dto.method ?? PaymentMethod.CASH, dto.reference, dto.note);
  }

  async addInstallments(user: SessionUser, invoiceId: string, dto: CreateInstallmentsDto) {
    const invoice = await this.getInvoice(user, invoiceId);
    if (invoice.status === InvoiceStatus.CANCELLED) throw new BadRequestException('فاکتور لغو شده قابل اقساط‌بندی نیست');
    const pending = invoice.installments.reduce((s, i) => s + (i.amount - i.paidAmount), 0);
    const remaining = invoice.total - invoice.paidAmount - pending;
    if (remaining <= 0) throw new BadRequestException('مانده قابل اقساط‌بندی وجود ندارد');
    if (dto.count > remaining) throw new BadRequestException('تعداد اقساط از مبلغ باقی‌مانده بیشتر است');
    const base = Math.floor(remaining / dto.count);
    const first = new Date(dto.firstDueDate);
    const rows = Array.from({ length: dto.count }, (_, idx) => {
      const due = new Date(first);
      due.setMonth(due.getMonth() + idx);
      const amount = idx === dto.count - 1 ? remaining - base * (dto.count - 1) : base;
      return { invoiceId, dueAt: due, amount };
    });
    await this.prisma.installment.createMany({ data: rows });
    return this.getInvoice(user, invoiceId);
  }

  async payInstallment(user: SessionUser, installmentId: string) {
    const inst = await this.prisma.installment.findUnique({ where: { id: installmentId }, include: { invoice: true } });
    if (!inst || inst.invoice.organizationId !== user.orgId) throw new NotFoundException('قسط یافت نشد');
    if (inst.status === PaymentStatus.COMPLETED) throw new BadRequestException('این قسط قبلاً پرداخت شده است');
    const due = inst.amount - inst.paidAmount;
    const updated = await this.applyPayment(inst.invoiceId, due, PaymentMethod.INSTALLMENT, undefined, 'پرداخت قسط');
    await this.prisma.installment.update({
      where: { id: installmentId },
      data: { paidAmount: inst.amount, status: PaymentStatus.COMPLETED },
    });
    return updated;
  }

  async cancelInvoice(user: SessionUser, id: string) {
    const invoice = await this.getInvoice(user, id);
    if (invoice.paidAmount > 0) throw new BadRequestException('فاکتور دارای پرداخت است و قابل لغو نیست؛ ابتدا مبلغ را برگشت دهید');
    return this.prisma.invoice.update({ where: { id }, data: { status: InvoiceStatus.CANCELLED }, include: this.invoiceInclude });
  }

  async listExpenses(user: SessionUser, q: any) {
    const where: Prisma.ExpenseWhereInput = { organizationId: user.orgId };
    if (q.from || q.to) {
      where.spentAt = {};
      if (q.from) where.spentAt.gte = new Date(q.from);
      if (q.to) where.spentAt.lt = new Date(q.to);
    }
    return this.prisma.expense.findMany({ where, orderBy: { spentAt: 'desc' }, take: 200 });
  }

  async createExpense(user: SessionUser, dto: CreateExpenseDto) {
    return this.prisma.expense.create({
      data: {
        organizationId: user.orgId,
        branchId: user.branchId,
        category: dto.category ?? 'OTHER',
        title: dto.title,
        amount: dto.amount,
        spentAt: dto.spentAt ? new Date(dto.spentAt) : new Date(),
        note: dto.note,
        createdById: user.id,
      },
    });
  }

  async listSettlements(user: SessionUser) {
    return this.prisma.settlement.findMany({
      where: { organizationId: user.orgId },
      include: { dentist: { include: { user: { select: { firstName: true, lastName: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async createSettlement(user: SessionUser, dto: CreateSettlementDto) {
    const dentist = await this.prisma.dentist.findFirst({ where: { id: dto.dentistId, organizationId: user.orgId } });
    if (!dentist) throw new BadRequestException('پزشک یافت نشد');
    const from = new Date(dto.periodFrom);
    const to = new Date(dto.periodTo);
    if (to <= from) throw new BadRequestException('بازهٔ تسویه معتبر نیست');
    const overlap = await this.prisma.settlement.findFirst({
      where: { dentistId: dentist.id, periodFrom: { lt: to }, periodTo: { gt: from } },
    });
    if (overlap) throw new BadRequestException('برای این بازه قبلاً تسویه ثبت شده است');
    const treatments = await this.prisma.treatment.findMany({
      where: { dentistId: dentist.id, organizationId: user.orgId, status: 'COMPLETED', completedAt: { gte: from, lte: to } },
    });
    const grossAmount = treatments.reduce((s, t) => s + t.price, 0);
    const commissionRate = dentist.commissionRate;
    const commissionAmount = Math.round((grossAmount * commissionRate) / 100);
    return this.prisma.settlement.create({
      data: {
        organizationId: user.orgId,
        dentistId: dentist.id,
        periodFrom: from,
        periodTo: to,
        grossAmount,
        commissionRate,
        commissionAmount,
        note: dto.note,
      },
      include: { dentist: { include: { user: { select: { firstName: true, lastName: true } } } } },
    });
  }

  async paySettlement(user: SessionUser, id: string) {
    const s = await this.prisma.settlement.findFirst({ where: { id, organizationId: user.orgId } });
    if (!s) throw new NotFoundException('تسویه یافت نشد');
    return this.prisma.settlement.update({ where: { id }, data: { status: PaymentStatus.COMPLETED, paidAt: new Date() } });
  }
}

@ApiTags('Billing')
@ApiBearerAuth()
@Controller('billing')
export class BillingController {
  constructor(private readonly service: BillingService) {}

  @Get('invoices')
  listInvoices(@CurrentUser() user: SessionUser, @Query() q: any) {
    return this.service.listInvoices(user, q);
  }

  @Post('invoices')
  @Roles(RoleName.MANAGER, RoleName.DENTIST, RoleName.RECEPTION, RoleName.ACCOUNTANT)
  createInvoice(@CurrentUser() user: SessionUser, @Body() dto: CreateInvoiceDto) {
    return this.service.createInvoice(user, dto);
  }

  @Get('invoices/:id')
  getInvoice(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.service.getInvoice(user, id);
  }

  @Post('invoices/:id/payments')
  @Roles(RoleName.MANAGER, RoleName.RECEPTION, RoleName.ACCOUNTANT)
  pay(@CurrentUser() user: SessionUser, @Param('id') id: string, @Body() dto: CreatePaymentDto) {
    return this.service.addPayment(user, id, dto);
  }

  @Post('invoices/:id/installments')
  @Roles(RoleName.MANAGER, RoleName.ACCOUNTANT)
  installments(@CurrentUser() user: SessionUser, @Param('id') id: string, @Body() dto: CreateInstallmentsDto) {
    return this.service.addInstallments(user, id, dto);
  }

  @Post('invoices/:id/cancel')
  @Roles(RoleName.MANAGER, RoleName.ACCOUNTANT)
  cancel(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.service.cancelInvoice(user, id);
  }

  @Post('installments/:id/pay')
  @Roles(RoleName.MANAGER, RoleName.RECEPTION, RoleName.ACCOUNTANT)
  payInstallment(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.service.payInstallment(user, id);
  }

  @Get('expenses')
  @Roles(RoleName.MANAGER, RoleName.ACCOUNTANT)
  expenses(@CurrentUser() user: SessionUser, @Query() q: any) {
    return this.service.listExpenses(user, q);
  }

  @Post('expenses')
  @Roles(RoleName.MANAGER, RoleName.ACCOUNTANT)
  createExpense(@CurrentUser() user: SessionUser, @Body() dto: CreateExpenseDto) {
    return this.service.createExpense(user, dto);
  }

  @Get('settlements')
  @Roles(RoleName.MANAGER, RoleName.ACCOUNTANT)
  settlements(@CurrentUser() user: SessionUser) {
    return this.service.listSettlements(user);
  }

  @Post('settlements')
  @Roles(RoleName.MANAGER, RoleName.ACCOUNTANT)
  createSettlement(@CurrentUser() user: SessionUser, @Body() dto: CreateSettlementDto) {
    return this.service.createSettlement(user, dto);
  }

  @Patch('settlements/:id/pay')
  @Roles(RoleName.MANAGER, RoleName.ACCOUNTANT)
  paySettlement(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.service.paySettlement(user, id);
  }
}

@Module({ controllers: [BillingController], providers: [BillingService], exports: [BillingService] })
export class BillingModule {}
