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
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DocumentType, RoleName } from '@prisma/client';
import { IsDateString, IsEnum, IsInt, IsOptional, IsString, Matches, Min } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser, Roles, SessionUser } from '../common/decorators';

export class CreateDocumentDto {
  @IsString() patientId: string;
  @IsEnum(DocumentType, { message: 'نوع سند معتبر نیست' }) type: DocumentType;
  @IsString() title: string;
  @IsOptional() @IsString() description?: string;
  @IsString() fileKey: string;
  @IsOptional() @IsString() mimeType?: string;
  @IsOptional() @IsInt() @Min(0) sizeBytes?: number;
  @IsOptional() @Matches(/^([1-8][1-8])$/, { message: 'شماره دندان FDI معتبر نیست' }) toothNumber?: string;
  @IsOptional() @IsDateString() takenAt?: string;
}

@Injectable()
export class DocumentsService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertPatientAccess(user: SessionUser, patientId: string) {
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, organizationId: user.orgId, deletedAt: null },
      select: { id: true, userId: true },
    });
    if (!patient) throw new NotFoundException('پرونده بیمار یافت نشد');
    if (user.role === RoleName.PATIENT && patient.userId !== user.id) {
      throw new ForbiddenException('دسترسی به اسناد سایر بیماران مجاز نیست');
    }
    return patient;
  }

  async list(user: SessionUser, query: { patientId?: string }) {
    const where: any = { organizationId: user.orgId };
    if (query.patientId) {
      await this.assertPatientAccess(user, query.patientId);
      where.patientId = query.patientId;
    }
    if (user.role === RoleName.PATIENT) {
      const own = await this.prisma.patient.findUnique({ where: { userId: user.id } });
      where.patientId = own?.id ?? '__none__';
    }
    return this.prisma.medicalDocument.findMany({
      where,
      include: {
        patient: { select: { id: true, code: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 300,
    });
  }

  async create(user: SessionUser, dto: CreateDocumentDto) {
    if (user.role === RoleName.PATIENT) {
      throw new ForbiddenException('بارگذاری سند توسط بیمار مجاز نیست');
    }
    await this.assertPatientAccess(user, dto.patientId);
    return this.prisma.medicalDocument.create({
      data: {
        patientId: dto.patientId,
        organizationId: user.orgId,
        type: dto.type,
        title: dto.title,
        description: dto.description,
        fileKey: dto.fileKey,
        mimeType: dto.mimeType,
        sizeBytes: dto.sizeBytes,
        toothNumber: dto.toothNumber ? Number(dto.toothNumber) : null,
        takenAt: dto.takenAt ? new Date(dto.takenAt) : null,
        uploadedById: user.id,
      },
      include: { patient: { select: { id: true, code: true, firstName: true, lastName: true } } },
    });
  }

  async remove(user: SessionUser, id: string) {
    if (!([RoleName.ADMIN, RoleName.MANAGER] as string[]).includes(user.role)) {
      throw new ForbiddenException('حذف سند فقط برای مدیر مجاز است');
    }
    const doc = await this.prisma.medicalDocument.findFirst({
      where: { id, organizationId: user.orgId },
    });
    if (!doc) throw new NotFoundException('سند یافت نشد');
    await this.prisma.medicalDocument.delete({ where: { id } });
    return { success: true };
  }

  async consent(user: SessionUser, patientId: string, title: string, content: string, signatureData?: string) {
    if (user.role === RoleName.PATIENT) {
      const patient = await this.prisma.patient.findUnique({ where: { userId: user.id } });
      if (!patient || patient.id !== patientId) {
        throw new ForbiddenException('فقط می‌توانید رضایت‌نامه خود را امضا کنید');
      }
    } else {
      await this.assertPatientAccess(user, patientId);
    }
    return this.prisma.consentForm.create({
      data: {
        patientId,
        organizationId: user.orgId,
        title,
        content,
        signatureData,
        signedAt: new Date(),
        isAccepted: true,
      },
    });
  }
}

@ApiTags('Documents')
@ApiBearerAuth()
@Controller('documents')
export class DocumentsController {
  constructor(private readonly service: DocumentsService) {}

  @Get()
  list(@CurrentUser() user: SessionUser, @Query('patientId') patientId?: string) {
    return this.service.list(user, { patientId });
  }

  @Post()
  @Roles(RoleName.MANAGER, RoleName.DENTIST, RoleName.RECEPTION)
  create(@CurrentUser() user: SessionUser, @Body() dto: CreateDocumentDto) {
    return this.service.create(user, dto);
  }

  @Post('consent')
  @Roles(RoleName.MANAGER, RoleName.DENTIST, RoleName.RECEPTION, RoleName.PATIENT)
  consent(@CurrentUser() user: SessionUser, @Body() body: { patientId: string; title: string; content: string; signatureData?: string }) {
    return this.service.consent(user, body.patientId, body.title, body.content, body.signatureData);
  }

  @Post(':id/delete')
  @Roles(RoleName.MANAGER, RoleName.DENTIST)
  remove(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.service.remove(user, id);
  }
}

@Module({ controllers: [DocumentsController], providers: [DocumentsService] })
export class DocumentsModule {}
