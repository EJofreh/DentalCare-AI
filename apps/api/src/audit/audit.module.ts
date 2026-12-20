import { Controller, Get, Global, Module, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleName } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser, Roles, SessionUser } from '../common/decorators';
import { AuditService } from '../common/audit.service';

@ApiTags('Audit')
@ApiBearerAuth()
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Roles(RoleName.ADMIN, RoleName.MANAGER)
  async list(
    @CurrentUser() user: SessionUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('entity') entity?: string,
    @Query('search') search?: string,
  ) {
    const take = Math.min(200, Math.max(1, Number(limit) || 50));
    const skip = Math.max(0, (Math.max(1, Number(page) || 1) - 1) * take);
    const where: any = { organizationId: user.orgId };
    if (entity) where.entity = entity;
    if (search) where.action = { contains: search, mode: 'insensitive' };
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        include: { user: { select: { firstName: true, lastName: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { items, total, page: Number(page) || 1, limit: take };
  }
}

@Global()
@Module({ controllers: [AuditController], providers: [AuditService], exports: [AuditService] })
export class AuditModule {}
