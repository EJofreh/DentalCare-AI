import {
  BadRequestException,
  Body,
  ConflictException,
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
import { AppointmentStatus, Prisma, RoleName } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser, Roles, SessionUser } from '../common/decorators';
import { CreateAppointmentDto, CreateWaitingDto, RescheduleDto, UpdateStatusDto } from './dto';

const INACTIVE: AppointmentStatus[] = [
  AppointmentStatus.CANCELLED,
  AppointmentStatus.NO_SHOW,
  AppointmentStatus.RESCHEDULED,
];

@Injectable()
export class AppointmentsService {
  constructor(private readonly prisma: PrismaService) {}

  private include = {
    patient: { select: { id: true, code: true, firstName: true, lastName: true, phone: true } },
    dentist: { include: { user: { select: { firstName: true, lastName: true } } } },
    chair: { select: { id: true, name: true, room: true } },
    branch: { select: { id: true, name: true } },
    statusHistory: { orderBy: { createdAt: 'desc' as const }, take: 10 },
  };

  async list(user: SessionUser, q: any) {
    const where: Prisma.AppointmentWhereInput = { organizationId: user.orgId };
    if (q.from || q.to) {
      where.startAt = {};
      if (q.from) where.startAt.gte = new Date(q.from);
      if (q.to) where.startAt.lt = new Date(q.to);
    }
    if (q.dentistId) where.dentistId = q.dentistId;
    if (q.patientId) where.patientId = q.patientId;
    if (q.status) where.status = q.status;
    if (q.branchId) where.branchId = q.branchId;
    if (user.role === RoleName.DENTIST && !q.dentistId) {
      const own = await this.prisma.dentist.findUnique({ where: { userId: user.id } });
      if (own) where.dentistId = own.id;
    }
    if (user.role === RoleName.PATIENT) {
      const own = await this.prisma.patient.findUnique({ where: { userId: user.id } });
      where.patientId = own?.id ?? '__none__';
    }
    return this.prisma.appointment.findMany({
      where,
      include: this.include,
      orderBy: { startAt: 'asc' },
      take: 500,
    });
  }

  private async assertNoConflict(orgId: string, dentistId: string, chairId: string | null, startAt: Date, endAt: Date, excludeId?: string) {
    if (endAt <= startAt) throw new BadRequestException('زمان پایان باید بعد از زمان شروع باشد');
    const base: Prisma.AppointmentWhereInput = {
      organizationId: orgId,
      status: { notIn: INACTIVE },
      startAt: { lt: endAt },
      endAt: { gt: startAt },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    };
    const dentistClash = await this.prisma.appointment.findFirst({ where: { ...base, dentistId } });
    if (dentistClash) throw new ConflictException('این زمان برای پزشک انتخاب‌شده رزرو شده است');
    if (chairId) {
      const chairClash = await this.prisma.appointment.findFirst({ where: { ...base, chairId } });
      if (chairClash) throw new ConflictException('یونیت انتخاب‌شده در این زمان اشغال است');
    }
  }

  async create(user: SessionUser, dto: CreateAppointmentDto) {
    const startAt = new Date(dto.startAt);
    const endAt = new Date(dto.endAt);
    const [patient, dentist] = await Promise.all([
      this.prisma.patient.findFirst({ where: { id: dto.patientId, organizationId: user.orgId, deletedAt: null } }),
      this.prisma.dentist.findFirst({ where: { id: dto.dentistId, organizationId: user.orgId } }),
    ]);
    if (!patient) throw new BadRequestException('بیمار یافت نشد');
    if (!dentist) throw new BadRequestException('پزشک یافت نشد');
    if (dto.chairId) {
      const chair = await this.prisma.dentalChair.findFirst({ where: { id: dto.chairId, branch: { organizationId: user.orgId } } });
      if (!chair) throw new BadRequestException('یونیت یافت نشد');
    }
    await this.assertNoConflict(user.orgId, dto.dentistId, dto.chairId || null, startAt, endAt);
    const created = await this.prisma.appointment.create({
      data: {
        organizationId: user.orgId,
        branchId: dto.branchId || user.branchId || null,
        patientId: dto.patientId,
        dentistId: dto.dentistId,
        chairId: dto.chairId || null,
        startAt,
        endAt,
        title: dto.title,
        reason: dto.reason,
        notes: dto.notes,
        createdById: user.id,
        status: AppointmentStatus.CONFIRMED,
        statusHistory: { create: { status: AppointmentStatus.CONFIRMED, changedById: user.id, note: 'رزرو نوبت' } },
      },
      include: this.include,
    });
    return created;
  }

  async changeStatus(user: SessionUser, id: string, dto: UpdateStatusDto) {
    const appt = await this.prisma.appointment.findFirst({ where: { id, organizationId: user.orgId } });
    if (!appt) throw new NotFoundException('نوبت یافت نشد');
    return this.prisma.appointment.update({
      where: { id },
      data: {
        status: dto.status,
        statusHistory: { create: { status: dto.status, note: dto.note, changedById: user.id } },
      },
      include: this.include,
    });
  }

  async reschedule(user: SessionUser, id: string, dto: RescheduleDto) {
    const appt = await this.prisma.appointment.findFirst({ where: { id, organizationId: user.orgId } });
    if (!appt) throw new NotFoundException('نوبت یافت نشد');
    const startAt = new Date(dto.startAt);
    const endAt = new Date(dto.endAt);
    const dentistId = dto.dentistId || appt.dentistId;
    const chairId = dto.chairId ?? appt.chairId;
    await this.assertNoConflict(user.orgId, dentistId, chairId, startAt, endAt, id);
    return this.prisma.appointment.update({
      where: { id },
      data: {
        startAt,
        endAt,
        dentistId,
        chairId,
        status: AppointmentStatus.RESCHEDULED,
        statusHistory: {
          create: { status: AppointmentStatus.RESCHEDULED, note: dto.note || 'جابه‌جایی نوبت', changedById: user.id },
        },
      },
      include: this.include,
    });
  }

  async sendReminder(user: SessionUser, id: string) {
    const appt = await this.prisma.appointment.findFirst({
      where: { id, organizationId: user.orgId },
      include: { patient: true, dentist: { include: { user: true } } },
    });
    if (!appt) throw new NotFoundException('نوبت یافت نشد');
    const when = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'full', timeStyle: 'short' }).format(appt.startAt);
    const message = `سلام ${appt.patient.firstName} عزیز، یادآوری نوبت شما در کلینیک دندان‌پزشکی: ${when} با ${appt.dentist.user.firstName} ${appt.dentist.user.lastName}.`;
    const [sms, notification] = await Promise.all([
      this.prisma.smsLog.create({
        data: { organizationId: user.orgId, phone: appt.patient.phone, message, provider: process.env.SMS_PROVIDER || 'mock', status: 'SENT' },
      }),
      this.prisma.notification.create({
        data: { organizationId: user.orgId, patientId: appt.patientId, type: 'APPOINTMENT_REMINDER', title: 'یادآوری نوبت', body: message, sentAt: new Date() },
      }),
    ]);
    return { sent: true, smsLogId: sms.id, notificationId: notification.id, message };
  }

  async listWaiting(user: SessionUser) {
    return this.prisma.waitingList.findMany({
      where: { organizationId: user.orgId, isResolved: false },
      include: { patient: { select: { id: true, code: true, firstName: true, lastName: true, phone: true } } },
      orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
    });
  }

  async addWaiting(user: SessionUser, dto: CreateWaitingDto) {
    const patient = await this.prisma.patient.findFirst({ where: { id: dto.patientId, organizationId: user.orgId } });
    if (!patient) throw new BadRequestException('بیمار یافت نشد');
    return this.prisma.waitingList.create({
      data: {
        organizationId: user.orgId,
        branchId: user.branchId,
        patientId: dto.patientId,
        dentistId: dto.dentistId,
        preferredDate: dto.preferredDate ? new Date(dto.preferredDate) : null,
        priority: dto.priority ?? 'NORMAL',
        note: dto.note,
      },
      include: { patient: { select: { id: true, code: true, firstName: true, lastName: true, phone: true } } },
    });
  }

  async resolveWaiting(user: SessionUser, id: string) {
    const item = await this.prisma.waitingList.findFirst({ where: { id, organizationId: user.orgId } });
    if (!item) throw new NotFoundException('مورد لیست انتظار یافت نشد');
    return this.prisma.waitingList.update({ where: { id }, data: { isResolved: true } });
  }
}

@ApiTags('Appointments')
@ApiBearerAuth()
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly service: AppointmentsService) {}

  @Get()
  list(@CurrentUser() user: SessionUser, @Query() q: any) {
    return this.service.list(user, q);
  }

  @Post()
  @Roles(RoleName.MANAGER, RoleName.DENTIST, RoleName.RECEPTION)
  create(@CurrentUser() user: SessionUser, @Body() dto: CreateAppointmentDto) {
    return this.service.create(user, dto);
  }

  @Patch(':id/status')
  @Roles(RoleName.MANAGER, RoleName.DENTIST, RoleName.RECEPTION)
  status(@CurrentUser() user: SessionUser, @Param('id') id: string, @Body() dto: UpdateStatusDto) {
    return this.service.changeStatus(user, id, dto);
  }

  @Post(':id/reschedule')
  @Roles(RoleName.MANAGER, RoleName.DENTIST, RoleName.RECEPTION)
  reschedule(@CurrentUser() user: SessionUser, @Param('id') id: string, @Body() dto: RescheduleDto) {
    return this.service.reschedule(user, id, dto);
  }

  @Post(':id/remind')
  @Roles(RoleName.MANAGER, RoleName.RECEPTION)
  remind(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.service.sendReminder(user, id);
  }

  @Get('waiting-list')
  @Roles(RoleName.MANAGER, RoleName.DENTIST, RoleName.RECEPTION)
  waiting(@CurrentUser() user: SessionUser) {
    return this.service.listWaiting(user);
  }

  @Post('waiting-list')
  @Roles(RoleName.MANAGER, RoleName.DENTIST, RoleName.RECEPTION)
  addWaiting(@CurrentUser() user: SessionUser, @Body() dto: CreateWaitingDto) {
    return this.service.addWaiting(user, dto);
  }

  @Patch('waiting-list/:id/resolve')
  @Roles(RoleName.MANAGER, RoleName.RECEPTION)
  resolveWaiting(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.service.resolveWaiting(user, id);
  }
}

@Module({ controllers: [AppointmentsController], providers: [AppointmentsService] })
export class AppointmentsModule {}
