import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseIntPipe,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DentitionType, RoleName, ToothCondition } from '@prisma/client';
import { IsEnum, IsObject, IsOptional, IsString } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser, Roles, SessionUser } from '../common/decorators';

const SURFACES = ['M', 'O', 'D', 'B', 'L'] as const;
const SURFACE_VALUES = ['HEALTHY', 'CARIES', 'FILLED', 'CROWN', 'MISSING', 'IMPLANT', 'SEALANT'];

export class UpdateToothDto {
  @IsEnum(ToothCondition, { message: 'وضعیت دندان معتبر نیست' })
  condition: ToothCondition;

  @IsOptional()
  @IsObject()
  surfaces?: Record<string, string>;

  @IsOptional()
  @IsString()
  notes?: string;
}

export function toothDentition(toothNumber: number): DentitionType {
  const quadrant = Math.floor(toothNumber / 10);
  const position = toothNumber % 10;
  if (quadrant >= 1 && quadrant <= 4 && position >= 1 && position <= 8) return DentitionType.PERMANENT;
  if (quadrant >= 5 && quadrant <= 8 && position >= 1 && position <= 5) return DentitionType.PRIMARY;
  throw new BadRequestException(`شماره دندان ${toothNumber} معتبر نیست (استاندارد FDI)`);
}

export function validateSurfaces(surfaces?: Record<string, string>) {
  if (!surfaces) return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(surfaces)) {
    if (!SURFACES.includes(k as any)) throw new BadRequestException(`سطح دندان "${k}" معتبر نیست`);
    if (!SURFACE_VALUES.includes(v)) throw new BadRequestException(`وضعیت سطح "${v}" معتبر نیست`);
    out[k] = v;
  }
  return out;
}

@Injectable()
export class OdontogramService {
  constructor(private readonly prisma: PrismaService) {}

  private async getPatient(user: SessionUser, patientId: string) {
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, organizationId: user.orgId, deletedAt: null },
      select: { id: true, userId: true },
    });
    if (!patient) throw new NotFoundException('پرونده بیمار یافت نشد');
    if (user.role === RoleName.PATIENT && patient.userId !== user.id) {
      throw new ForbiddenException('دسترسی به پرونده سایر بیماران مجاز نیست');
    }
    return patient;
  }

  async getChart(user: SessionUser, patientId: string) {
    await this.getPatient(user, patientId);
    const [teeth, history] = await Promise.all([
      this.prisma.toothRecord.findMany({ where: { patientId }, orderBy: { toothNumber: 'asc' } }),
      this.prisma.odontogramRecord.findMany({ where: { patientId }, orderBy: { createdAt: 'desc' }, take: 60 }),
    ]);
    return { patientId, teeth, history };
  }

  async updateTooth(user: SessionUser, patientId: string, toothNumber: number, dto: UpdateToothDto) {
    await this.getPatient(user, patientId);
    const dentition = toothDentition(toothNumber);
    const surfaces = validateSurfaces(dto.surfaces);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.toothRecord.findUnique({
        where: { patientId_toothNumber: { patientId, toothNumber } },
      });
      const record = await tx.toothRecord.upsert({
        where: { patientId_toothNumber: { patientId, toothNumber } },
        create: {
          patientId,
          toothNumber,
          dentition,
          condition: dto.condition,
          surfaces: surfaces as any,
          notes: dto.notes,
          updatedById: user.id,
        },
        update: {
          condition: dto.condition,
          ...(surfaces !== undefined ? { surfaces: surfaces as any } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
          updatedById: user.id,
        },
      });
      await tx.odontogramRecord.create({
        data: {
          patientId,
          toothRecordId: record.id,
          toothNumber,
          dentition,
          condition: dto.condition,
          surfaces: (surfaces ?? existing?.surfaces ?? undefined) as any,
          changeType: existing ? 'UPDATE' : 'CREATE',
          note: dto.notes,
          createdById: user.id,
        },
      });
      return record;
    });
  }
}

@ApiTags('Odontogram')
@ApiBearerAuth()
@Controller('patients/:patientId/odontogram')
export class OdontogramController {
  constructor(private readonly service: OdontogramService) {}

  @Get()
  get(@CurrentUser() user: SessionUser, @Param('patientId') patientId: string) {
    return this.service.getChart(user, patientId);
  }

  @Put(':tooth')
  @Roles(RoleName.MANAGER, RoleName.DENTIST)
  update(
    @CurrentUser() user: SessionUser,
    @Param('patientId') patientId: string,
    @Param('tooth', ParseIntPipe) tooth: number,
    @Body() dto: UpdateToothDto,
  ) {
    return this.service.updateTooth(user, patientId, tooth, dto);
  }
}

@Module({ controllers: [OdontogramController], providers: [OdontogramService] })
export class OdontogramModule {}
