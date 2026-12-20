import { Controller, ForbiddenException, Get, Injectable, Module, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleName } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser, Roles, SessionUser } from '../common/decorators';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  private range(q: { from?: string; to?: string }) {
    const from = q.from ? new Date(q.from) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const to = q.to ? new Date(q.to) : new Date(Date.now() + 24 * 60 * 60 * 1000);
    return { from, to };
  }

  async dashboard(user: SessionUser) {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);

    const [
      patientCount,
      todayAppointments,
      pendingAppointments,
      monthPayments,
      openInvoices,
      lowStock,
      treatmentByStatus,
      topServices,
      revenueLast7Days,
      latestPatients,
      upcomingAppointments,
    ] = await Promise.all([
      this.prisma.patient.count({ where: { organizationId: user.orgId, deletedAt: null } }),
      this.prisma.appointment.count({ where: { organizationId: user.orgId, startAt: { gte: startOfDay, lt: endOfDay } } }),
      this.prisma.appointment.count({ where: { organizationId: user.orgId, status: 'PENDING' } }),
      this.prisma.payment.aggregate({
        where: {
          organizationId: user.orgId,
          status: 'COMPLETED',
          paidAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
        },
        _sum: { amount: true },
      }),
      this.prisma.invoice.count({ where: { organizationId: user.orgId, status: { in: ['ISSUED', 'PARTIAL'] } } }),
      this.prisma.$queryRaw<any[]>`SELECT COUNT(*)::int AS count FROM "InventoryItem" WHERE "organizationId" = ${user.orgId} AND quantity <= "minQuantity"`,
      this.prisma.treatment.groupBy({ by: ['status'], where: { organizationId: user.orgId }, _count: true }),
      this.prisma.invoiceItem.groupBy({
        by: ['serviceId'],
        where: { invoice: { organizationId: user.orgId } },
        _sum: { total: true },
        _count: true,
        orderBy: { _count: { serviceId: 'desc' } },
        take: 6,
      }),
      this.lastNDays(user.orgId, 7),
      this.prisma.patient.findMany({
        where: { organizationId: user.orgId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: { id: true, code: true, firstName: true, lastName: true, phone: true, createdAt: true },
      }),
      this.prisma.appointment.findMany({
        where: { organizationId: user.orgId, startAt: { gte: startOfDay, lt: endOfDay } },
        orderBy: { startAt: 'asc' },
        take: 20,
        include: {
          patient: { select: { firstName: true, lastName: true, phone: true } },
          dentist: { include: { user: { select: { firstName: true, lastName: true } } } },
          chair: { select: { name: true } },
        },
      }),
    ]);

    const serviceIds = topServices.map((s) => s.serviceId).filter(Boolean) as string[];
    const services = serviceIds.length
      ? await this.prisma.service.findMany({ where: { id: { in: serviceIds } }, select: { id: true, name: true } })
      : [];
    const serviceMap = new Map(services.map((s) => [s.id, s.name]));

    return {
      patientCount,
      todayAppointments,
      pendingAppointments,
      monthRevenue: monthPayments._sum.amount ?? 0,
      openInvoices,
      lowStockCount: lowStock?.[0]?.count ?? 0,
      treatmentByStatus: treatmentByStatus.map((t) => ({ status: t.status, count: t._count })),
      topServices: topServices.map((s) => ({
        name: serviceMap.get(s.serviceId || '') || 'سایر',
        revenue: s._sum.total ?? 0,
        count: s._count,
      })),
      revenueLast7Days,
      latestPatients,
      upcomingAppointments,
    };
  }

  private async lastNDays(orgId: string, days: number) {
    const rows: { day: Date; total: number }[] = await this.prisma.$queryRaw`
      SELECT date_trunc('day', "paidAt") AS day, COALESCE(SUM(amount),0)::bigint AS total
      FROM "Payment"
      WHERE "organizationId" = ${orgId} AND status = 'COMPLETED' AND "paidAt" >= now() - (${days} || ' days')::interval
      GROUP BY 1 ORDER BY 1`;
    const map = new Map(rows.map((r) => [new Date(r.day).toDateString(), Number(r.total)]));
    const out: { date: string; total: number }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);
      out.push({ date: d.toISOString().slice(0, 10), total: map.get(d.toDateString()) ?? 0 });
    }
    return out;
  }

  async revenue(user: SessionUser, q: { from?: string; to?: string }) {
    const { from, to } = this.range(q);
    const [payments, expenses, invoices] = await Promise.all([
      this.prisma.payment.findMany({
        where: { organizationId: user.orgId, status: 'COMPLETED', paidAt: { gte: from, lte: to } },
        select: { amount: true, method: true, paidAt: true },
        orderBy: { paidAt: 'asc' },
      }),
      this.prisma.expense.findMany({
        where: { organizationId: user.orgId, spentAt: { gte: from, lte: to } },
        select: { amount: true, category: true, spentAt: true, title: true },
      }),
      this.prisma.invoice.aggregate({
        where: { organizationId: user.orgId, issuedAt: { gte: from, lte: to } },
        _sum: { total: true, paidAmount: true },
        _count: true,
      }),
    ]);
    const totalIncome = payments.reduce((s, p) => s + p.amount, 0);
    const totalExpense = expenses.reduce((s, e) => s + e.amount, 0);
    const byDay = new Map<string, number>();
    for (const p of payments) {
      const key = p.paidAt.toISOString().slice(0, 10);
      byDay.set(key, (byDay.get(key) || 0) + p.amount);
    }
    return {
      from,
      to,
      totalIncome,
      totalExpense,
      netProfit: totalIncome - totalExpense,
      invoiceCount: invoices._count,
      invoiceTotal: invoices._sum.total ?? 0,
      invoicePaid: invoices._sum.paidAmount ?? 0,
      daily: [...byDay.entries()].map(([date, total]) => ({ date, total })),
      byMethod: Object.entries(
        payments.reduce<Record<string, number>>((acc, p) => ((acc[p.method] = (acc[p.method] || 0) + p.amount), acc), {}),
      ).map(([method, total]) => ({ method, total })),
      expenses,
    };
  }

  async dentists(user: SessionUser) {
    const dentists = await this.prisma.dentist.findMany({
      where: { organizationId: user.orgId },
      include: { user: { select: { firstName: true, lastName: true } } },
    });
    const result = await Promise.all(
      dentists.map(async (d) => {
        const [treatments, appointments, revenue] = await Promise.all([
          this.prisma.treatment.count({ where: { dentistId: d.id, status: 'COMPLETED' } }),
          this.prisma.appointment.count({ where: { dentistId: d.id, status: 'COMPLETED' } }),
          this.prisma.treatment.aggregate({
            where: { dentistId: d.id, status: 'COMPLETED' },
            _sum: { price: true },
            _count: true,
          }),
        ]);
        const gross = revenue._sum.price ?? 0;
        const commission = Math.round((gross * d.commissionRate) / 100);
        return {
          id: d.id,
          name: `${d.user.firstName} ${d.user.lastName}`,
          specialty: d.specialty,
          color: d.color,
          completedTreatments: treatments,
          completedAppointments: appointments,
          treatmentCount: revenue._count,
          grossRevenue: gross,
          commissionRate: d.commissionRate,
          commissionAmount: commission,
        };
      }),
    );
    return result.sort((a, b) => b.grossRevenue - a.grossRevenue);
  }

  async noShow(user: SessionUser, q: { from?: string; to?: string }) {
    const { from, to } = this.range(q);
    const [total, noShow, cancelled] = await Promise.all([
      this.prisma.appointment.count({ where: { organizationId: user.orgId, startAt: { gte: from, lte: to } } }),
      this.prisma.appointment.count({ where: { organizationId: user.orgId, startAt: { gte: from, lte: to }, status: 'NO_SHOW' } }),
      this.prisma.appointment.count({ where: { organizationId: user.orgId, startAt: { gte: from, lte: to }, status: 'CANCELLED' } }),
    ]);
    return {
      total,
      noShow,
      cancelled,
      noShowRate: total ? Math.round((noShow / total) * 1000) / 10 : 0,
      cancelRate: total ? Math.round((cancelled / total) * 1000) / 10 : 0,
    };
  }
}

@ApiTags('Reports')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  @Get('dashboard')
  dashboard(@CurrentUser() user: SessionUser) {
    return this.service.dashboard(user);
  }

  @Get('revenue')
  @Roles(RoleName.ADMIN, RoleName.MANAGER, RoleName.ACCOUNTANT)
  revenue(@CurrentUser() user: SessionUser, @Query() q: any) {
    return this.service.revenue(user, q);
  }

  @Get('dentists')
  @Roles(RoleName.ADMIN, RoleName.MANAGER, RoleName.DENTIST, RoleName.ACCOUNTANT)
  dentists(@CurrentUser() user: SessionUser) {
    return this.service.dentists(user);
  }

  @Get('no-show')
  @Roles(RoleName.ADMIN, RoleName.MANAGER, RoleName.ACCOUNTANT)
  noShow(@CurrentUser() user: SessionUser, @Query() q: any) {
    return this.service.noShow(user, q);
  }
}

@Module({ controllers: [ReportsController], providers: [ReportsService] })
export class ReportsModule {}
