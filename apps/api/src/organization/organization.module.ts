import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Module,
  NotFoundException,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleName } from '@prisma/client';
import { IsOptional, IsString, MinLength } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser, Public, Roles, SessionUser } from '../common/decorators';

export class CreateClinicDto {
  @IsString() @MinLength(2, { message: 'نام کلینیک را وارد کنید' }) name: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() phone?: string;
}

export class CreateBranchDto {
  @IsString() clinicId: string;
  @IsString() @MinLength(2, { message: 'نام شعبه را وارد کنید' }) name: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() phone?: string;
}

export class CreateChairDto {
  @IsString() branchId: string;
  @IsString() @MinLength(1) name: string;
  @IsOptional() @IsString() room?: string;
}

export class UpdateBrandingDto {
  @IsOptional() @IsString() @MinLength(1, { message: 'نام برنامه نمی‌تواند خالی باشد' }) appName?: string;
  @IsOptional() @IsString() clinicName?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() printFooter?: string;
}

@ApiTags('Organization')
@ApiBearerAuth()
@Controller('organization')
export class OrganizationController {
  constructor(private readonly prisma: PrismaService) {}

  private brandingShape(org: {
    appName: string;
    clinicName: string | null;
    name: string;
    phone: string | null;
    address: string | null;
    printFooter: string | null;
    slug: string;
  }) {
    return {
      appName: org.appName || 'DentalCare AI',
      clinicName: org.clinicName || org.name,
      phone: org.phone,
      address: org.address,
      printFooter: org.printFooter,
      slug: org.slug,
    };
  }

  /** برندینگ عمومی — برای صفحه ورود و سربرگ چاپ (بدون نیاز به ورود) */
  @Public()
  @Get('branding')
  async branding(@Query('org') orgSlug?: string) {
    const org = orgSlug
      ? await this.prisma.organization.findUnique({ where: { slug: orgSlug } })
      : await this.prisma.organization.findFirst({ orderBy: { createdAt: 'asc' } });
    if (!org) throw new NotFoundException('سازمانی ثبت نشده است');
    return this.brandingShape(org);
  }

  /** ویرایش نام برنامه و نام کلینیک (فقط مدیر/مدیر ارشد) */
  @Patch('branding')
  @Roles(RoleName.ADMIN, RoleName.MANAGER)
  async updateBranding(@CurrentUser() user: SessionUser, @Body() dto: UpdateBrandingDto) {
    const data: Record<string, any> = {};
    if (dto.appName !== undefined) data.appName = dto.appName.trim() || 'DentalCare AI';
    if (dto.clinicName !== undefined) {
      data.clinicName = dto.clinicName.trim();
      data.name = dto.clinicName.trim() || 'کلینیک دندان‌پزشکی';
    }
    if (dto.phone !== undefined) data.phone = dto.phone.trim() || null;
    if (dto.address !== undefined) data.address = dto.address.trim() || null;
    if (dto.printFooter !== undefined) data.printFooter = dto.printFooter.trim() || null;
    const org = await this.prisma.organization.update({ where: { id: user.orgId }, data });
    return this.brandingShape(org);
  }

  @Get('clinics')
  clinics(@CurrentUser() user: SessionUser) {
    return this.prisma.clinic.findMany({
      where: { organizationId: user.orgId },
      include: { branches: { include: { chairs: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  @Post('clinics')
  @Roles(RoleName.ADMIN, RoleName.MANAGER)
  async createClinic(@CurrentUser() user: SessionUser, @Body() dto: CreateClinicDto) {
    const clinic = await this.prisma.clinic.create({
      data: { organizationId: user.orgId, name: dto.name, address: dto.address, phone: dto.phone },
    });
    await this.prisma.branch.create({
      data: { clinicId: clinic.id, organizationId: user.orgId, name: 'شعبه اصلی', address: dto.address, phone: dto.phone },
    });
    return this.prisma.clinic.findUnique({ where: { id: clinic.id }, include: { branches: { include: { chairs: true } } } });
  }

  @Get('branches')
  branches(@CurrentUser() user: SessionUser) {
    return this.prisma.branch.findMany({
      where: { organizationId: user.orgId },
      include: { clinic: { select: { name: true } }, chairs: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  @Post('branches')
  @Roles(RoleName.ADMIN, RoleName.MANAGER)
  async createBranch(@CurrentUser() user: SessionUser, @Body() dto: CreateBranchDto) {
    const clinic = await this.prisma.clinic.findFirst({ where: { id: dto.clinicId, organizationId: user.orgId } });
    if (!clinic) throw new BadRequestException('کلینیک انتخاب‌شده یافت نشد');
    return this.prisma.branch.create({
      data: { clinicId: clinic.id, organizationId: user.orgId, name: dto.name, address: dto.address, phone: dto.phone },
      include: { clinic: { select: { name: true } }, chairs: true },
    });
  }

  @Get('chairs')
  chairs(@CurrentUser() user: SessionUser, @Query('branchId') branchId?: string) {
    return this.prisma.dentalChair.findMany({
      where: { branch: { organizationId: user.orgId }, ...(branchId ? { branchId } : {}) },
      include: { branch: { select: { name: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  @Post('chairs')
  @Roles(RoleName.ADMIN, RoleName.MANAGER, RoleName.RECEPTION)
  async createChair(@CurrentUser() user: SessionUser, @Body() dto: CreateChairDto) {
    const branch = await this.prisma.branch.findFirst({ where: { id: dto.branchId, organizationId: user.orgId } });
    if (!branch) throw new BadRequestException('شعبه انتخاب‌شده یافت نشد');
    return this.prisma.dentalChair.create({
      data: { branchId: branch.id, organizationId: user.orgId, name: dto.name, room: dto.room },
      include: { branch: { select: { name: true } } },
    });
  }

  @Get('staff')
  @Roles(RoleName.ADMIN, RoleName.MANAGER)
  staff(@CurrentUser() user: SessionUser) {
    return this.prisma.user.findMany({
      where: { organizationId: user.orgId, role: { not: RoleName.PATIENT } },
      select: {
        id: true, firstName: true, lastName: true, email: true, phone: true, role: true, isActive: true,
        dentist: { select: { id: true, specialty: true, commissionRate: true, color: true } },
      },
      orderBy: { role: 'asc' },
    });
  }

  @Get('dentists')
  async dentists(@CurrentUser() user: SessionUser) {
    return this.prisma.dentist.findMany({
      where: { organizationId: user.orgId },
      select: {
        id: true, specialty: true, color: true, commissionRate: true, isAccepting: true,
        user: { select: { id: true, firstName: true, lastName: true, phone: true, email: true, isActive: true } },
        schedules: true,
      },
      orderBy: { createdAt: 'asc' },
    });
  }
}

@Module({ controllers: [OrganizationController] })
export class OrganizationModule {}
