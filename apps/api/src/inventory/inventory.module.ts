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
import { InventoryTxType, RoleName } from '@prisma/client';
import { IsDateString, IsEnum, IsInt, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser, Roles, SessionUser } from '../common/decorators';

export class CreateSupplierDto {
  @IsString() @MinLength(2) name: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() address?: string;
}

export class CreateInventoryItemDto {
  @IsString() @MinLength(2, { message: 'نام قلم را وارد کنید' }) name: string;
  @IsOptional() @IsString() sku?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() unit?: string;
  @IsOptional() @IsInt() @Min(0) quantity?: number;
  @IsOptional() @IsInt() @Min(0) minQuantity?: number;
  @IsOptional() @IsInt() @Min(0) unitCost?: number;
  @IsOptional() @IsString() supplierId?: string;
  @IsOptional() @IsString() batchNumber?: string;
  @IsOptional() @IsDateString() expiresAt?: string;
}

export class UpdateInventoryItemDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() sku?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() unit?: string;
  @IsOptional() @IsInt() @Min(0) minQuantity?: number;
  @IsOptional() @IsInt() @Min(0) unitCost?: number;
  @IsOptional() @IsString() supplierId?: string;
  @IsOptional() @IsString() batchNumber?: string;
  @IsOptional() @IsDateString() expiresAt?: string;
}

export class CreateInventoryTxDto {
  @IsString() itemId: string;
  @IsEnum(InventoryTxType, { message: 'نوع تراکنش انبار معتبر نیست' }) type: InventoryTxType;
  @IsInt() @Min(1, { message: 'تعداد باید بیشتر از صفر باشد' }) quantity: number;
  @IsOptional() @IsInt() @Min(0) unitCost?: number;
  @IsOptional() @IsString() note?: string;
  @IsOptional() @IsString() referenceType?: string;
  @IsOptional() @IsString() treatmentId?: string;
}

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  listItems(user: SessionUser) {
    return this.prisma.inventoryItem.findMany({
      where: { organizationId: user.orgId },
      include: { supplier: true },
      orderBy: { name: 'asc' },
    });
  }

  createItem(user: SessionUser, dto: CreateInventoryItemDto) {
    return this.prisma.inventoryItem.create({
      data: {
        organizationId: user.orgId,
        branchId: user.branchId,
        name: dto.name,
        sku: dto.sku,
        category: dto.category,
        unit: dto.unit || 'عدد',
        quantity: dto.quantity ?? 0,
        minQuantity: dto.minQuantity ?? 0,
        unitCost: dto.unitCost ?? 0,
        supplierId: dto.supplierId || null,
        batchNumber: dto.batchNumber,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
      },
      include: { supplier: true },
    });
  }

  async updateItem(user: SessionUser, id: string, dto: UpdateInventoryItemDto) {
    const item = await this.prisma.inventoryItem.findFirst({ where: { id, organizationId: user.orgId } });
    if (!item) throw new NotFoundException('قلم انبار یافت نشد');
    return this.prisma.inventoryItem.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.sku !== undefined ? { sku: dto.sku } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.unit !== undefined ? { unit: dto.unit } : {}),
        ...(dto.minQuantity !== undefined ? { minQuantity: dto.minQuantity } : {}),
        ...(dto.unitCost !== undefined ? { unitCost: dto.unitCost } : {}),
        ...(dto.supplierId !== undefined ? { supplierId: dto.supplierId || null } : {}),
        ...(dto.batchNumber !== undefined ? { batchNumber: dto.batchNumber } : {}),
        ...(dto.expiresAt !== undefined ? { expiresAt: new Date(dto.expiresAt) } : {}),
      },
      include: { supplier: true },
    });
  }

  async createTx(user: SessionUser, dto: CreateInventoryTxDto) {
    const item = await this.prisma.inventoryItem.findFirst({ where: { id: dto.itemId, organizationId: user.orgId } });
    if (!item) throw new BadRequestException('قلم انبار یافت نشد');
    const incoming = dto.type === InventoryTxType.IN || dto.type === InventoryTxType.ADJUST;
    const newQty = incoming ? item.quantity + dto.quantity : item.quantity - dto.quantity;
    if (newQty < 0) throw new BadRequestException(`موجودی کافی نیست (موجودی فعلی: ${item.quantity} ${item.unit})`);
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.inventoryItem.update({
        where: { id: item.id },
        data: {
          quantity: newQty,
          ...(dto.type === InventoryTxType.IN && dto.unitCost !== undefined ? { unitCost: dto.unitCost } : {}),
        },
        include: { supplier: true },
      });
      const transaction = await tx.inventoryTransaction.create({
        data: {
          itemId: item.id,
          organizationId: user.orgId,
          type: dto.type,
          quantity: dto.quantity,
          unitCost: dto.unitCost,
          note: dto.note,
          referenceType: dto.referenceType,
          treatmentId: dto.treatmentId,
          createdById: user.id,
        },
      });
      return { item: updated, transaction, lowStock: updated.quantity <= updated.minQuantity };
    });
  }

  transactions(user: SessionUser, itemId?: string) {
    return this.prisma.inventoryTransaction.findMany({
      where: { organizationId: user.orgId, ...(itemId ? { itemId } : {}) },
      include: { item: { select: { name: true, unit: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async alerts(user: SessionUser) {
    const items = await this.prisma.inventoryItem.findMany({
      where: { organizationId: user.orgId },
      include: { supplier: true },
    });
    const soon = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
    return {
      lowStock: items.filter((i) => i.quantity <= i.minQuantity),
      expiringSoon: items.filter((i) => i.expiresAt && i.expiresAt <= soon),
    };
  }

  listSuppliers(user: SessionUser) {
    return this.prisma.supplier.findMany({ where: { organizationId: user.orgId }, orderBy: { name: 'asc' } });
  }

  createSupplier(user: SessionUser, dto: CreateSupplierDto) {
    return this.prisma.supplier.create({
      data: { organizationId: user.orgId, name: dto.name, phone: dto.phone, address: dto.address },
    });
  }
}

@ApiTags('Inventory')
@ApiBearerAuth()
@Controller('inventory')
export class InventoryController {
  constructor(private readonly service: InventoryService) {}

  @Get('items')
  @Roles(RoleName.MANAGER, RoleName.DENTIST, RoleName.RECEPTION, RoleName.ACCOUNTANT)
  items(@CurrentUser() user: SessionUser) {
    return this.service.listItems(user);
  }

  @Post('items')
  @Roles(RoleName.MANAGER, RoleName.ACCOUNTANT)
  createItem(@CurrentUser() user: SessionUser, @Body() dto: CreateInventoryItemDto) {
    return this.service.createItem(user, dto);
  }

  @Patch('items/:id')
  @Roles(RoleName.MANAGER, RoleName.ACCOUNTANT)
  updateItem(@CurrentUser() user: SessionUser, @Param('id') id: string, @Body() dto: UpdateInventoryItemDto) {
    return this.service.updateItem(user, id, dto);
  }

  @Post('transactions')
  @Roles(RoleName.MANAGER, RoleName.ACCOUNTANT)
  createTx(@CurrentUser() user: SessionUser, @Body() dto: CreateInventoryTxDto) {
    return this.service.createTx(user, dto);
  }

  @Get('transactions')
  @Roles(RoleName.MANAGER, RoleName.ACCOUNTANT)
  transactions(@CurrentUser() user: SessionUser, @Query('itemId') itemId?: string) {
    return this.service.transactions(user, itemId);
  }

  @Get('alerts')
  @Roles(RoleName.MANAGER, RoleName.ACCOUNTANT)
  alerts(@CurrentUser() user: SessionUser) {
    return this.service.alerts(user);
  }

  @Get('suppliers')
  @Roles(RoleName.MANAGER, RoleName.ACCOUNTANT)
  suppliers(@CurrentUser() user: SessionUser) {
    return this.service.listSuppliers(user);
  }

  @Post('suppliers')
  @Roles(RoleName.MANAGER, RoleName.ACCOUNTANT)
  createSupplier(@CurrentUser() user: SessionUser, @Body() dto: CreateSupplierDto) {
    return this.service.createSupplier(user, dto);
  }
}

@Module({ controllers: [InventoryController], providers: [InventoryService], exports: [InventoryService] })
export class InventoryModule {}
