import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';
import { AppointmentStatus, Priority } from '@prisma/client';

export class CreateAppointmentDto {
  @IsString() patientId: string;
  @IsString() dentistId: string;
  @IsOptional() @IsString() chairId?: string;
  @IsOptional() @IsString() branchId?: string;
  @IsDateString({}, { message: 'زمان شروع معتبر نیست' }) startAt: string;
  @IsDateString({}, { message: 'زمان پایان معتبر نیست' }) endAt: string;
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() reason?: string;
  @IsOptional() @IsString() notes?: string;
}

export class UpdateStatusDto {
  @IsEnum(AppointmentStatus, { message: 'وضعیت نوبت معتبر نیست' }) status: AppointmentStatus;
  @IsOptional() @IsString() note?: string;
}

export class RescheduleDto {
  @IsDateString() startAt: string;
  @IsDateString() endAt: string;
  @IsOptional() @IsString() dentistId?: string;
  @IsOptional() @IsString() chairId?: string;
  @IsOptional() @IsString() note?: string;
}

export class CreateWaitingDto {
  @IsString() patientId: string;
  @IsOptional() @IsString() dentistId?: string;
  @IsOptional() @IsDateString() preferredDate?: string;
  @IsOptional() @IsEnum(Priority) priority?: Priority;
  @IsOptional() @IsString() note?: string;
}
