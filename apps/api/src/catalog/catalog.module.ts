import {
  BadRequestException,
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
import { IsBoolean, IsInt, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser, Roles, SessionUser } from '../common/decorators';

export class CreateCategoryDto {
  @IsString() @MinLength(2) name: string;
  @IsOptional() @IsString() color?: string;
}

export class CreateServiceDto {
  @IsString() @MinLength(2, { message: 'نام خدمت را وارد کنید' }) name: string;
  @IsOptional() @IsString() code?: string;
  @IsOptional() @IsString() description?: string;
  @IsInt({ message: 'قیمت باید عدد صحیح (ریال) باشد' }) @Min(0) price: number;
  @IsOptional() @IsInt() @Min(5) durationMin?: number;
  @IsOptional() @IsInt() @Min(0) materialCost?: number;
  @IsOptional() @IsString() categoryId?: string;
}

export class UpdateServiceDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() code?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsInt() @Min(0) price?: number;
  @IsOptional() @IsInt() @Min(5) durationMin?: number;
  @IsOptional() @IsInt() @Min(0) materialCost?: number;
  @IsOptional() @IsString() categoryId?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

@ApiTags('Catalog')
@ApiBearerAuth()
@Controller('catalog')
export class CatalogController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('categories')
  categories(@CurrentUser() user: SessionUser) {
    return this.prisma.serviceCategory.findMany({
      where: { organizationId: user.orgId },
      include: { _count: { select: { services: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  @Post('categories')
  @Roles(RoleName.MANAGER)
  createCategory(@CurrentUser() user: SessionUser, @Body() dto: CreateCategoryDto) {
    return this.prisma.serviceCategory.create({
      data: { organizationId: user.orgId, name: dto.name, color: dto.color || '#0d9488' },
    });
  }

  @Get('services')
  services(@CurrentUser() user: SessionUser, @Query('search') search?: string, @Query('categoryId') categoryId?: string) {
    return this.prisma.service.findMany({
      where: {
        organizationId: user.orgId,
        ...(categoryId ? { categoryId } : {}),
        ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}),
      },
      include: { category: true },
      orderBy: [{ category: { name: 'asc' } }, { name: 'asc' }],
    });
  }

  @Post('services')
  @Roles(RoleName.MANAGER)
  async createService(@CurrentUser() user: SessionUser, @Body() dto: CreateServiceDto) {
    if (dto.categoryId) {
      const cat = await this.prisma.serviceCategory.findFirst({ where: { id: dto.categoryId, organizationId: user.orgId } });
      if (!cat) throw new BadRequestException('دسته‌بندی انتخاب‌شده یافت نشد');
    }
    return this.prisma.service.create({
      data: {
        organizationId: user.orgId,
        categoryId: dto.categoryId || null,
        name: dto.name,
        code: dto.code,
        description: dto.description,
        price: dto.price,
        durationMin: dto.durationMin ?? 30,
        materialCost: dto.materialCost ?? 0,
      },
      include: { category: true },
    });
  }

  @Patch('services/:id')
  @Roles(RoleName.MANAGER)
  async updateService(@CurrentUser() user: SessionUser, @Param('id') id: string, @Body() dto: UpdateServiceDto) {
    const found = await this.prisma.service.findFirst({ where: { id, organizationId: user.orgId } });
    if (!found) throw new BadRequestException('خدمت یافت نشد');
    return this.prisma.service.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.code !== undefined ? { code: dto.code } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.price !== undefined ? { price: dto.price } : {}),
        ...(dto.durationMin !== undefined ? { durationMin: dto.durationMin } : {}),
        ...(dto.materialCost !== undefined ? { materialCost: dto.materialCost } : {}),
        ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId || null } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
      include: { category: true },
    });
  }
}

@Module({ controllers: [CatalogController] })
export class CatalogModule {}
