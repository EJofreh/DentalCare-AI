import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { PlanItemStatus, Priority, TreatmentStatus } from '@prisma/client';

export class CreatePlanItemDto {
  @IsOptional() @IsString() serviceId?: string;
  @IsOptional() @IsInt() toothNumber?: number;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsInt() @Min(0) price?: number;
  @IsOptional() @IsInt() @Min(1) quantity?: number;
  @IsOptional() @IsEnum(Priority) priority?: Priority;
  @IsOptional() @IsString() notes?: string;
}

export class CreatePlanDto {
  @IsString() patientId: string;
  @IsOptional() @IsString() dentistId?: string;
  @IsString() @MinLength(2, { message: 'عنوان طرح درمان را وارد کنید' }) title: string;
  @IsOptional() @IsString() diagnosis?: string;
  @IsOptional() @IsString() notes?: string;
  @IsArray() @ArrayMinSize(1, { message: 'حداقل یک قلم درمانی لازم است' })
  @ValidateNested({ each: true }) @Type(() => CreatePlanItemDto)
  items: CreatePlanItemDto[];
}

export class UpdatePlanDto {
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() diagnosis?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsEnum(TreatmentStatus) status?: TreatmentStatus;
  @IsOptional() approvedByPatient?: boolean;
}

export class UpdatePlanItemDto {
  @IsOptional() @IsEnum(PlanItemStatus) status?: PlanItemStatus;
  @IsOptional() @IsEnum(Priority) priority?: Priority;
  @IsOptional() @IsInt() @Min(0) price?: number;
  @IsOptional() @IsString() notes?: string;
}

export class ConvertPlanDto {
  @IsOptional() @IsInt() @Min(0) discount?: number;
  @IsOptional() @IsString() notes?: string;
}

export class CreateTreatmentDto {
  @IsString() patientId: string;
  @IsOptional() @IsString() dentistId?: string;
  @IsOptional() @IsString() serviceId?: string;
  @IsOptional() @IsString() planItemId?: string;
  @IsOptional() @IsInt() toothNumber?: number;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsInt() @Min(0) price?: number;
  @IsOptional() @IsInt() @Min(0) materialCost?: number;
  @IsOptional() @IsEnum(TreatmentStatus) status?: TreatmentStatus;
  @IsOptional() @IsDateString() startedAt?: string;
  @IsOptional() @IsDateString() completedAt?: string;
  @IsOptional() @IsString() notes?: string;
}

export class UpdateTreatmentDto {
  @IsOptional() @IsEnum(TreatmentStatus) status?: TreatmentStatus;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsInt() @Min(0) price?: number;
  @IsOptional() @IsInt() @Min(0) materialCost?: number;
  @IsOptional() @IsDateString() completedAt?: string;
}
