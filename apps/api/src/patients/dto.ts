import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Gender } from '@prisma/client';

class ContactDto {
  @IsString() @MinLength(2) name: string;
  @IsString() relation: string;
  @Matches(/^09\d{9}$/, { message: 'شماره موبایل تماس اضطراری معتبر نیست' }) phone: string;
  @IsOptional() isEmergency?: boolean;
}

export class CreatePatientDto {
  @IsString() @MinLength(2, { message: 'نام را وارد کنید' }) firstName: string;
  @IsString() @MinLength(2, { message: 'نام خانوادگی را وارد کنید' }) lastName: string;
  @Matches(/^09\d{9}$/, { message: 'شماره موبایل باید با ۰۹ شروع شود و ۱۱ رقم باشد' }) phone: string;
  @IsOptional() @IsString() nationalId?: string;
  @IsOptional() @IsDateString({}, { message: 'تاریخ تولد معتبر نیست' }) birthDate?: string;
  @IsOptional() @IsEnum(Gender) gender?: Gender;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsString() avatarUrl?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) allergies?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) conditions?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) medications?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(5) @ValidateNested({ each: true }) @Type(() => ContactDto) contacts?: ContactDto[];
}

export class UpdatePatientDto {
  @IsOptional() @IsString() @MinLength(2) firstName?: string;
  @IsOptional() @IsString() @MinLength(2) lastName?: string;
  @IsOptional() @Matches(/^09\d{9}$/, { message: 'شماره موبایل باید با ۰۹ شروع شود و ۱۱ رقم باشد' }) phone?: string;
  @IsOptional() @IsString() nationalId?: string;
  @IsOptional() @IsDateString() birthDate?: string;
  @IsOptional() @IsEnum(Gender) gender?: Gender;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsString() avatarUrl?: string;
}

export class AddHistoryDto {
  @IsEnum(['ALLERGY', 'CONDITION', 'MEDICATION'], { message: 'نوع شرح حال معتبر نیست' })
  type: 'ALLERGY' | 'CONDITION' | 'MEDICATION';
  @IsString() @MinLength(2) title: string;
  @IsOptional() @IsString() detail?: string;
}
