import {
  Body,
  Controller,
  Get,
  Module,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleName } from '@prisma/client';
import { IsBoolean, IsEmail, IsEnum, IsInt, IsOptional, IsString, Matches, Min, MinLength } from 'class-validator';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser, Roles, SessionUser } from '../common/decorators';

export class CreateUserDto {
  @IsEmail({}, { message: 'ایمیل معتبر نیست' })
  email: string;
  @MinLength(6, { message: 'رمز عبور حداقل ۶ کاراکتر باشد' })
  password: string;
  @IsString() firstName: string;
  @IsString() lastName: string;
  @IsOptional() @Matches(/^09\d{9}$/, { message: 'شماره موبایل معتبر نیست' }) phone?: string;
  @IsEnum(RoleName) role: RoleName;
  @IsOptional() @IsString() branchId?: string;
  @IsOptional() @IsString() specialty?: string;
  @IsOptional() @IsString() licenseNumber?: string;
  @IsOptional() @IsInt() @Min(0) commissionRate?: number;
}

export class UpdateUserDto {
  @IsOptional() @IsString() firstName?: string;
  @IsOptional() @IsString() lastName?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() branchId?: string;
  @IsOptional() @IsEnum(RoleName) role?: RoleName;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @MinLength(6) password?: string;
  @IsOptional() @IsString() specialty?: string;
  @IsOptional() @IsInt() @Min(0) commissionRate?: number;
  @IsOptional() @IsString() color?: string;
}

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Roles(RoleName.ADMIN, RoleName.MANAGER)
  async list(@CurrentUser() user: SessionUser, @Query('role') role?: RoleName) {
    return this.prisma.user.findMany({
      where: { organizationId: user.orgId, ...(role ? { role } : {}) },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true, email: true, firstName: true, lastName: true, phone: true, role: true,
        isActive: true, branchId: true, avatarUrl: true, createdAt: true,
        dentist: { select: { id: true, specialty: true, commissionRate: true, color: true } },
        patient: { select: { id: true, code: true } },
      },
    });
  }

  @Post()
  @Roles(RoleName.ADMIN)
  async create(@CurrentUser() user: SessionUser, @Body() dto: CreateUserDto) {
    const passwordHash = await bcrypt.hash(dto.password, 10);
    return this.prisma.user.create({
      data: {
        organizationId: user.orgId,
        branchId: dto.branchId || null,
        email: dto.email.trim().toLowerCase(),
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        role: dto.role,
        ...(dto.role === RoleName.DENTIST
          ? {
              dentist: {
                create: {
                  organizationId: user.orgId,
                  specialty: dto.specialty,
                  licenseNumber: dto.licenseNumber,
                  commissionRate: dto.commissionRate ?? 30,
                },
              },
            }
          : {}),
      },
      select: {
        id: true, email: true, firstName: true, lastName: true, role: true, isActive: true,
        dentist: { select: { id: true, specialty: true, commissionRate: true } },
      },
    });
  }

  @Patch(':id')
  @Roles(RoleName.ADMIN)
  async update(@CurrentUser() user: SessionUser, @Param('id') id: string, @Body() dto: UpdateUserDto) {
    const target = await this.prisma.user.findFirst({ where: { id, organizationId: user.orgId } });
    if (!target) return { message: 'کاربر یافت نشد' };
    const data: any = {};
    for (const key of ['firstName', 'lastName', 'phone', 'branchId', 'role', 'isActive'] as const) {
      if (dto[key] !== undefined) data[key] = dto[key];
    }
    if (dto.password) data.passwordHash = await bcrypt.hash(dto.password, 10);
    const updated = await this.prisma.user.update({ where: { id }, data });
    if (dto.specialty !== undefined || dto.commissionRate !== undefined || dto.color !== undefined) {
      const existing = await this.prisma.dentist.findUnique({ where: { userId: id } });
      if (existing) {
        await this.prisma.dentist.update({
          where: { id: existing.id },
          data: {
            ...(dto.specialty !== undefined ? { specialty: dto.specialty } : {}),
            ...(dto.commissionRate !== undefined ? { commissionRate: dto.commissionRate } : {}),
            ...(dto.color !== undefined ? { color: dto.color } : {}),
          },
        });
      }
    }
    return { id: updated.id, email: updated.email, firstName: updated.firstName, lastName: updated.lastName, role: updated.role, isActive: updated.isActive };
  }
}

@Module({ controllers: [UsersController] })
export class UsersModule {}
