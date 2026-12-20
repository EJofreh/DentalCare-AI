import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ExpenseCategory, PaymentMethod } from '@prisma/client';

export class CreateInvoiceItemDto {
  @IsOptional() @IsString() serviceId?: string;
  @IsOptional() @IsString() treatmentId?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsInt() @Min(1) quantity?: number;
  @IsOptional() @IsInt() @Min(0) unitPrice?: number;
}

export class CreateInvoiceDto {
  @IsString() patientId: string;
  @IsArray() @ArrayMinSize(1, { message: 'فاکتور باید حداقل یک قلم داشته باشد' })
  @ValidateNested({ each: true }) @Type(() => CreateInvoiceItemDto)
  items: CreateInvoiceItemDto[];
  @IsOptional() @IsInt() @Min(0) discount?: number;
  @IsOptional() @IsDateString() dueAt?: string;
  @IsOptional() @IsString() notes?: string;
}

export class CreatePaymentDto {
  @IsInt({ message: 'مبلغ پرداخت باید عدد صحیح (ریال) باشد' }) @Min(1, { message: 'مبلغ پرداخت باید بیشتر از صفر باشد' }) amount: number;
  @IsOptional() @IsEnum(PaymentMethod) method?: PaymentMethod;
  @IsOptional() @IsString() reference?: string;
  @IsOptional() @IsString() note?: string;
}

export class CreateInstallmentsDto {
  @IsInt() @Min(2, { message: 'تعداد اقساط باید حداقل ۲ باشد' }) @Max(24) count: number;
  @IsDateString({}, { message: 'تاریخ اولین قسط معتبر نیست' }) firstDueDate: string;
}

export class CreateExpenseDto {
  @IsOptional() @IsEnum(ExpenseCategory) category?: ExpenseCategory;
  @IsString() @MinLength(2, { message: 'عنوان هزینه را وارد کنید' }) title: string;
  @IsInt() @Min(1, { message: 'مبلغ هزینه باید بیشتر از صفر باشد' }) amount: number;
  @IsOptional() @IsDateString() spentAt?: string;
  @IsOptional() @IsString() note?: string;
}

export class CreateSettlementDto {
  @IsString() dentistId: string;
  @IsDateString() periodFrom: string;
  @IsDateString() periodTo: string;
  @IsOptional() @IsString() note?: string;
}
