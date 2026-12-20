import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleName } from '@prisma/client';
import { CurrentUser, Roles, SessionUser } from '../common/decorators';
import { PatientsService } from './patients.service';
import { AddHistoryDto, CreatePatientDto, UpdatePatientDto } from './dto';

@ApiTags('Patients')
@ApiBearerAuth()
@Controller('patients')
export class PatientsController {
  constructor(private readonly patients: PatientsService) {}

  @Get()
  @Roles(RoleName.MANAGER, RoleName.DENTIST, RoleName.RECEPTION, RoleName.ACCOUNTANT, RoleName.PATIENT)
  list(@CurrentUser() user: SessionUser, @Query() query: any) {
    return this.patients.list(user, query);
  }

  @Post()
  @Roles(RoleName.MANAGER, RoleName.DENTIST, RoleName.RECEPTION)
  create(@CurrentUser() user: SessionUser, @Body() dto: CreatePatientDto) {
    return this.patients.create(user, dto);
  }

  @Get(':id')
  findOne(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.patients.findOne(user, id);
  }

  @Patch(':id')
  @Roles(RoleName.MANAGER, RoleName.DENTIST, RoleName.RECEPTION)
  update(@CurrentUser() user: SessionUser, @Param('id') id: string, @Body() dto: UpdatePatientDto) {
    return this.patients.update(user, id, dto);
  }

  @Delete(':id')
  @Roles(RoleName.MANAGER)
  remove(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.patients.remove(user, id);
  }

  @Post(':id/history')
  @Roles(RoleName.MANAGER, RoleName.DENTIST, RoleName.RECEPTION)
  addHistory(@CurrentUser() user: SessionUser, @Param('id') id: string, @Body() dto: AddHistoryDto) {
    return this.patients.addHistory(user, id, dto);
  }
}
