import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleName } from '@prisma/client';
import { CurrentUser, Roles, SessionUser } from '../common/decorators';
import { TreatmentsService } from './treatments.service';
import {
  ConvertPlanDto,
  CreatePlanDto,
  CreateTreatmentDto,
  UpdatePlanDto,
  UpdatePlanItemDto,
  UpdateTreatmentDto,
} from './dto';

@ApiTags('Treatments')
@ApiBearerAuth()
@Controller('treatments')
export class TreatmentsController {
  constructor(private readonly service: TreatmentsService) {}

  @Get('plans')
  @Roles(RoleName.MANAGER, RoleName.DENTIST, RoleName.RECEPTION, RoleName.ACCOUNTANT)
  listPlans(@CurrentUser() user: SessionUser, @Query() query: any) {
    return this.service.listPlans(user, query);
  }

  @Post('plans')
  @Roles(RoleName.MANAGER, RoleName.DENTIST)
  createPlan(@CurrentUser() user: SessionUser, @Body() dto: CreatePlanDto) {
    return this.service.createPlan(user, dto);
  }

  @Patch('plans/items/:itemId')
  @Roles(RoleName.MANAGER, RoleName.DENTIST)
  updatePlanItem(@CurrentUser() user: SessionUser, @Param('itemId') itemId: string, @Body() dto: UpdatePlanItemDto) {
    return this.service.updatePlanItem(user, itemId, dto);
  }

  @Get('plans/:id')
  @Roles(RoleName.MANAGER, RoleName.DENTIST, RoleName.RECEPTION, RoleName.ACCOUNTANT)
  getPlan(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.service.getPlan(user, id);
  }

  @Patch('plans/:id')
  @Roles(RoleName.MANAGER, RoleName.DENTIST, RoleName.RECEPTION)
  updatePlan(@CurrentUser() user: SessionUser, @Param('id') id: string, @Body() dto: UpdatePlanDto) {
    return this.service.updatePlan(user, id, dto);
  }

  @Post('plans/:id/to-invoice')
  @Roles(RoleName.MANAGER, RoleName.DENTIST)
  convert(@CurrentUser() user: SessionUser, @Param('id') id: string, @Body() dto: ConvertPlanDto) {
    return this.service.convertPlanToInvoice(user, id, dto);
  }

  @Get()
  @Roles(RoleName.MANAGER, RoleName.DENTIST, RoleName.RECEPTION, RoleName.ACCOUNTANT)
  list(@CurrentUser() user: SessionUser, @Query() query: any) {
    return this.service.listTreatments(user, query);
  }

  @Post()
  @Roles(RoleName.MANAGER, RoleName.DENTIST, RoleName.RECEPTION)
  create(@CurrentUser() user: SessionUser, @Body() dto: CreateTreatmentDto) {
    return this.service.createTreatment(user, dto);
  }

  @Patch(':id')
  @Roles(RoleName.MANAGER, RoleName.DENTIST)
  update(@CurrentUser() user: SessionUser, @Param('id') id: string, @Body() dto: UpdateTreatmentDto) {
    return this.service.updateTreatment(user, id, dto);
  }
}
