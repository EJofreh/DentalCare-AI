import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Gender, RoleName } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SessionUser } from '../common/decorators';
import { AddHistoryDto, CreatePatientDto, UpdatePatientDto } from './dto';

@Injectable()
export class PatientsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(user: SessionUser, query: { search?: string; page?: number; limit?: number }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const search = (query.search || '').trim();
    const where: any = { organizationId: user.orgId, deletedAt: null };
    if (user.role === RoleName.PATIENT) where.userId = user.id;
    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
        { code: { contains: search, mode: 'insensitive' } },
        { nationalId: { contains: search } },
      ];
    }
    const [items, total] = await Promise.all([
      this.prisma.patient.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true, code: true, firstName: true, lastName: true, phone: true, gender: true,
          birthDate: true, avatarUrl: true, createdAt: true,
          _count: { select: { appointments: true, invoices: true, treatmentPlans: true } },
        },
      }),
      this.prisma.patient.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async create(user: SessionUser, dto: CreatePatientDto) {
    const count = await this.prisma.patient.count({ where: { organizationId: user.orgId } });
    const code = `P-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;
    return this.prisma.patient.create({
      data: {
        organizationId: user.orgId,
        code,
        createdById: user.id,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        nationalId: dto.nationalId,
        birthDate: dto.birthDate ? new Date(dto.birthDate) : null,
        gender: dto.gender ?? Gender.FEMALE,
        address: dto.address,
        notes: dto.notes,
        avatarUrl: dto.avatarUrl,
        ...(dto.allergies?.length
          ? { allergies: { create: dto.allergies.filter(Boolean).map((substance) => ({ substance })) } }
          : {}),
        ...(dto.conditions?.length
          ? { conditions: { create: dto.conditions.filter(Boolean).map((name) => ({ name })) } }
          : {}),
        ...(dto.medications?.length
          ? { medications: { create: dto.medications.filter(Boolean).map((name) => ({ name })) } }
          : {}),
        ...(dto.contacts?.length
          ? { contacts: { create: dto.contacts.map((c) => ({ ...c, isEmergency: c.isEmergency ?? true })) } }
          : {}),
      },
    });
  }

  async findOne(user: SessionUser, id: string) {
    const patient = await this.prisma.patient.findFirst({
      where: { id, organizationId: user.orgId, deletedAt: null },
      include: {
        contacts: true,
        allergies: { orderBy: { createdAt: 'desc' } },
        conditions: { orderBy: { createdAt: 'desc' } },
        medications: { orderBy: { createdAt: 'desc' } },
        toothRecords: { orderBy: { toothNumber: 'asc' } },
        treatmentPlans: {
          orderBy: { createdAt: 'desc' },
          include: {
            dentist: { include: { user: { select: { firstName: true, lastName: true } } } },
            items: { orderBy: { sortOrder: 'asc' }, include: { service: true } },
          },
        },
        treatments: {
          orderBy: { createdAt: 'desc' },
          take: 30,
          include: { dentist: { include: { user: { select: { firstName: true, lastName: true } } } }, service: true },
        },
        appointments: {
          orderBy: { startAt: 'desc' },
          take: 20,
          include: {
            dentist: { include: { user: { select: { firstName: true, lastName: true } } } },
            chair: true,
          },
        },
        invoices: {
          orderBy: { issuedAt: 'desc' },
          include: { items: true, payments: true },
        },
        documents: { orderBy: { createdAt: 'desc' } },
        consents: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!patient) throw new NotFoundException('پرونده بیمار یافت نشد');
    if (user.role === RoleName.PATIENT && patient.userId !== user.id) {
      throw new ForbiddenException('دسترسی به پرونده سایر بیماران مجاز نیست');
    }
    return patient;
  }

  async update(user: SessionUser, id: string, dto: UpdatePatientDto) {
    await this.findOwned(user, id);
    return this.prisma.patient.update({
      where: { id },
      data: {
        ...(dto.firstName !== undefined ? { firstName: dto.firstName } : {}),
        ...(dto.lastName !== undefined ? { lastName: dto.lastName } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        ...(dto.nationalId !== undefined ? { nationalId: dto.nationalId } : {}),
        ...(dto.birthDate !== undefined ? { birthDate: new Date(dto.birthDate) } : {}),
        ...(dto.gender !== undefined ? { gender: dto.gender } : {}),
        ...(dto.address !== undefined ? { address: dto.address } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        ...(dto.avatarUrl !== undefined ? { avatarUrl: dto.avatarUrl } : {}),
      },
    });
  }

  async remove(user: SessionUser, id: string) {
    await this.findOwned(user, id);
    await this.prisma.patient.update({ where: { id }, data: { deletedAt: new Date() } });
    return { success: true };
  }

  async addHistory(user: SessionUser, patientId: string, dto: AddHistoryDto) {
    await this.findOwned(user, patientId);
    if (dto.type === 'ALLERGY') {
      return this.prisma.allergy.create({ data: { patientId, substance: dto.title, reaction: dto.detail } });
    }
    if (dto.type === 'CONDITION') {
      return this.prisma.medicalCondition.create({ data: { patientId, name: dto.title, notes: dto.detail } });
    }
    return this.prisma.medication.create({ data: { patientId, name: dto.title, dose: dto.detail } });
  }

  async findOwned(user: SessionUser, id: string) {
    const patient = await this.prisma.patient.findFirst({
      where: { id, organizationId: user.orgId, deletedAt: null },
      select: { id: true, userId: true, organizationId: true },
    });
    if (!patient) throw new NotFoundException('پرونده بیمار یافت نشد');
    if (user.role === RoleName.PATIENT && patient.userId !== user.id) {
      throw new ForbiddenException('دسترسی مجاز نیست');
    }
    return patient;
  }

  /** Full medical + financial context used by AI and reports (structured, no secrets). */
  async clinicalContext(patientId: string, orgId: string) {
    const p = await this.prisma.patient.findFirst({
      where: { id: patientId, organizationId: orgId, deletedAt: null },
      include: {
        allergies: true,
        conditions: true,
        medications: true,
        toothRecords: true,
        treatments: { orderBy: { createdAt: 'desc' }, take: 20, include: { service: true } },
        treatmentPlans: { orderBy: { createdAt: 'desc' }, take: 10, include: { items: true } },
        appointments: { orderBy: { startAt: 'desc' }, take: 10 },
        invoices: { orderBy: { issuedAt: 'desc' }, take: 10 },
      },
    });
    if (!p) throw new NotFoundException('پرونده بیمار یافت نشد');
    return p;
  }
}
