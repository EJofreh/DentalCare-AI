import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, RoleName, TreatmentStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SessionUser } from '../common/decorators';
import { toothDentition } from '../odontogram/odontogram.module';
import {
  ConvertPlanDto,
  CreatePlanDto,
  CreateTreatmentDto,
  UpdatePlanDto,
  UpdatePlanItemDto,
  UpdateTreatmentDto,
} from './dto';

@Injectable()
export class TreatmentsService {
  constructor(private readonly prisma: PrismaService) {}

  private planInclude = {
    patient: { select: { id: true, code: true, firstName: true, lastName: true, phone: true } },
    dentist: { include: { user: { select: { firstName: true, lastName: true } } } },
    items: { orderBy: { sortOrder: 'asc' as const }, include: { service: true } },
  };

  async listPlans(user: SessionUser, query: { patientId?: string; status?: TreatmentStatus }) {
    return this.prisma.treatmentPlan.findMany({
      where: {
        organizationId: user.orgId,
        ...(query.patientId ? { patientId: query.patientId } : {}),
        ...(query.status ? { status: query.status } : {}),
      },
      include: this.planInclude,
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async createPlan(user: SessionUser, dto: CreatePlanDto) {
    const patient = await this.prisma.patient.findFirst({
      where: { id: dto.patientId, organizationId: user.orgId, deletedAt: null },
    });
    if (!patient) throw new BadRequestException('بیمار یافت نشد');
    let dentistId = dto.dentistId || null;
    if (!dentistId && user.role === RoleName.DENTIST) {
      const own = await this.prisma.dentist.findUnique({ where: { userId: user.id } });
      dentistId = own?.id ?? null;
    }
    if (dentistId) {
      const dentist = await this.prisma.dentist.findFirst({ where: { id: dentistId, organizationId: user.orgId } });
      if (!dentist) throw new BadRequestException('پزشک انتخاب‌شده یافت نشد');
    }

    const serviceIds = dto.items.map((i) => i.serviceId).filter(Boolean) as string[];
    const services = await this.prisma.service.findMany({
      where: { organizationId: user.orgId, id: { in: serviceIds } },
    });
    const serviceMap = new Map(services.map((s) => [s.id, s]));

    const items = dto.items.map((item, idx) => {
      if (item.toothNumber) toothDentition(item.toothNumber);
      const svc = item.serviceId ? serviceMap.get(item.serviceId) : undefined;
      if (item.serviceId && !svc) throw new BadRequestException('خدمت انتخاب‌شده یافت نشد');
      const price = item.price ?? svc?.price ?? 0;
      const description = item.description || svc?.name || 'درمان دندان';
      return {
        serviceId: svc?.id ?? null,
        toothNumber: item.toothNumber ?? null,
        description,
        price,
        quantity: item.quantity ?? 1,
        priority: item.priority ?? 'NORMAL',
        notes: item.notes,
        sortOrder: idx,
      };
    });
    const totalAmount = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

    return this.prisma.treatmentPlan.create({
      data: {
        organizationId: user.orgId,
        patientId: patient.id,
        branchId: user.branchId,
        dentistId,
        title: dto.title,
        diagnosis: dto.diagnosis,
        notes: dto.notes,
        totalAmount,
        items: { create: items },
      },
      include: this.planInclude,
    });
  }

  async getPlan(user: SessionUser, id: string) {
    const plan = await this.prisma.treatmentPlan.findFirst({
      where: { id, organizationId: user.orgId },
      include: this.planInclude,
    });
    if (!plan) throw new NotFoundException('طرح درمان یافت نشد');
    return plan;
  }

  async updatePlan(user: SessionUser, id: string, dto: UpdatePlanDto) {
    await this.getPlan(user, id);
    return this.prisma.treatmentPlan.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.diagnosis !== undefined ? { diagnosis: dto.diagnosis } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.approvedByPatient !== undefined
          ? {
              approvedByPatient: dto.approvedByPatient,
              approvedAt: dto.approvedByPatient ? new Date() : null,
              ...(dto.approvedByPatient ? { status: TreatmentStatus.APPROVED } : {}),
            }
          : {}),
      },
      include: this.planInclude,
    });
  }

  async updatePlanItem(user: SessionUser, itemId: string, dto: UpdatePlanItemDto) {
    const item = await this.prisma.treatmentPlanItem.findUnique({
      where: { id: itemId },
      include: { plan: true },
    });
    if (!item || item.plan.organizationId !== user.orgId) throw new NotFoundException('قلم طرح درمان یافت نشد');
    const updated = await this.prisma.treatmentPlanItem.update({
      where: { id: itemId },
      data: {
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
        ...(dto.price !== undefined ? { price: dto.price } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      },
      include: { service: true },
    });
    const items = await this.prisma.treatmentPlanItem.findMany({ where: { planId: item.planId } });
    await this.prisma.treatmentPlan.update({
      where: { id: item.planId },
      data: { totalAmount: items.reduce((s, i) => s + i.price * i.quantity, 0) },
    });
    return updated;
  }

  /** Converts the approved items of a plan to a real invoice (and planned Treatment records). */
  async convertPlanToInvoice(user: SessionUser, planId: string, dto: ConvertPlanDto) {
    const plan = await this.prisma.treatmentPlan.findFirst({
      where: { id: planId, organizationId: user.orgId },
      include: { items: { orderBy: { sortOrder: 'asc' } }, patient: true },
    });
    if (!plan) throw new NotFoundException('طرح درمان یافت نشد');
    if (plan.status === TreatmentStatus.CANCELLED) throw new BadRequestException('طرح درمان لغو شده قابل تبدیل به فاکتور نیست');
    const billable = plan.items.filter((i) => !['REJECTED', 'CANCELLED'].includes(i.status));
    if (billable.length === 0) throw new BadRequestException('هیچ قلم قابل فاکتوری در این طرح درمان وجود ندارد');

    const subtotal = billable.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const discount = dto.discount ?? 0;
    if (discount > subtotal) throw new BadRequestException('تخفیف نمی‌تواند بیشتر از جمع کل باشد');
    const total = subtotal - discount;

    const count = await this.prisma.invoice.count({ where: { organizationId: user.orgId } });
    const number = `INV-${new Date().getFullYear()}-${plan.organizationId.slice(-4).toUpperCase()}-${String(count + 1).padStart(4, '0')}`;

    return this.prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.create({
        data: {
          patientId: plan.patientId,
          organizationId: user.orgId,
          branchId: user.branchId,
          number,
          subtotal,
          discount,
          total,
          notes: dto.notes || `تبدیل از طرح درمان: ${plan.title}`,
          items: {
            create: billable.map((i) => ({
              serviceId: i.serviceId,
              description: i.description + (i.toothNumber ? ` — دندان ${i.toothNumber}` : ''),
              quantity: i.quantity,
              unitPrice: i.price,
              total: i.price * i.quantity,
            })),
          },
        },
        include: { items: true, patient: { select: { firstName: true, lastName: true } } },
      });

      for (const item of billable) {
        const existingTreatment = await tx.treatment.findFirst({ where: { planItemId: item.id } });
        if (!existingTreatment) {
          await tx.treatment.create({
            data: {
              patientId: plan.patientId,
              organizationId: user.orgId,
              dentistId: plan.dentistId,
              planItemId: item.id,
              serviceId: item.serviceId,
              toothNumber: item.toothNumber,
              description: item.description,
              price: item.price * item.quantity,
              status: TreatmentStatus.PLANNED,
            },
          });
        }
        await tx.treatmentPlanItem.update({
          where: { id: item.id },
          data: { status: item.status === 'PROPOSED' ? 'APPROVED' : item.status },
        });
      }

      await tx.treatmentPlan.update({
        where: { id: plan.id },
        data: { status: TreatmentStatus.COMPLETED, approvedByPatient: true, approvedAt: plan.approvedAt ?? new Date() },
      });
      return invoice;
    });
  }

  async listTreatments(user: SessionUser, query: { patientId?: string; status?: TreatmentStatus; dentistId?: string }) {
    const where: any = { organizationId: user.orgId };
    if (query.patientId) where.patientId = query.patientId;
    if (query.status) where.status = query.status;
    if (query.dentistId) where.dentistId = query.dentistId;
    if (user.role === RoleName.DENTIST) {
      const own = await this.prisma.dentist.findUnique({ where: { userId: user.id } });
      if (own) where.dentistId = own.id;
    }
    return this.prisma.treatment.findMany({
      where,
      include: {
        patient: { select: { id: true, code: true, firstName: true, lastName: true } },
        dentist: { include: { user: { select: { firstName: true, lastName: true } } } },
        service: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 300,
    });
  }

  async createTreatment(user: SessionUser, dto: CreateTreatmentDto) {
    const patient = await this.prisma.patient.findFirst({ where: { id: dto.patientId, organizationId: user.orgId, deletedAt: null } });
    if (!patient) throw new BadRequestException('بیمار یافت نشد');
    if (dto.toothNumber) toothDentition(dto.toothNumber);
    let service = null as any;
    if (dto.serviceId) {
      service = await this.prisma.service.findFirst({ where: { id: dto.serviceId, organizationId: user.orgId } });
      if (!service) throw new BadRequestException('خدمت انتخاب‌شده یافت نشد');
    }
    let dentistId = dto.dentistId || null;
    if (!dentistId && user.role === RoleName.DENTIST) {
      const own = await this.prisma.dentist.findUnique({ where: { userId: user.id } });
      dentistId = own?.id ?? null;
    }
    const status = dto.status ?? TreatmentStatus.PLANNED;
    return this.prisma.treatment.create({
      data: {
        patientId: patient.id,
        organizationId: user.orgId,
        branchId: user.branchId,
        dentistId,
        serviceId: service?.id ?? null,
        planItemId: dto.planItemId,
        toothNumber: dto.toothNumber,
        description: dto.description || service?.name || 'درمان دندان',
        price: dto.price ?? service?.price ?? 0,
        materialCost: dto.materialCost ?? service?.materialCost ?? 0,
        status,
        startedAt: dto.startedAt ? new Date(dto.startedAt) : status === TreatmentStatus.IN_PROGRESS ? new Date() : null,
        completedAt: dto.completedAt ? new Date(dto.completedAt) : status === TreatmentStatus.COMPLETED ? new Date() : null,
        notes: dto.notes,
      },
      include: { patient: { select: { firstName: true, lastName: true } }, service: true },
    });
  }

  async updateTreatment(user: SessionUser, id: string, dto: UpdateTreatmentDto) {
    const t = await this.prisma.treatment.findFirst({ where: { id, organizationId: user.orgId } });
    if (!t) throw new NotFoundException('درمان یافت نشد');
    const data: Prisma.TreatmentUpdateInput = {};
    if (dto.status !== undefined) {
      data.status = dto.status;
      if (dto.status === TreatmentStatus.IN_PROGRESS && !t.startedAt) data.startedAt = new Date();
      if (dto.status === TreatmentStatus.COMPLETED) data.completedAt = dto.completedAt ? new Date(dto.completedAt) : new Date();
    }
    if (dto.notes !== undefined) data.notes = dto.notes;
    if (dto.price !== undefined) data.price = dto.price;
    if (dto.materialCost !== undefined) data.materialCost = dto.materialCost;
    if (dto.completedAt !== undefined && dto.status === undefined) data.completedAt = new Date(dto.completedAt);
    return this.prisma.treatment.update({ where: { id }, data, include: { service: true } });
  }
}
