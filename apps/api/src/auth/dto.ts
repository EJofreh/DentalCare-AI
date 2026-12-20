import { IsEmail, IsOptional, IsString, Matches, MinLength, IsEnum } from 'class-validator';
import { Gender } from '@prisma/client';

export class LoginDto {
  @IsEmail({}, { message: 'ایمیل وارد شده معتبر نیست' })
  email: string;

  @IsString()
  @MinLength(4, { message: 'رمز عبور باید حداقل ۴ کاراکتر باشد' })
  password: string;
}

export class RegisterDto {
  @IsEmail({}, { message: 'ایمیل وارد شده معتبر نیست' })
  email: string;

  @IsString()
  @MinLength(6, { message: 'رمز عبور باید حداقل ۶ کاراکتر باشد' })
  password: string;

  @IsString()
  @MinLength(2, { message: 'نام را وارد کنید' })
  firstName: string;

  @IsString()
  @MinLength(2, { message: 'نام خانوادگی را وارد کنید' })
  lastName: string;

  @Matches(/^09\d{9}$/, { message: 'شماره موبایل باید با ۰۹ شروع شود و ۱۱ رقم باشد' })
  phone: string;

  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  @IsOptional()
  @IsString()
  nationalId?: string;
}

export class RefreshDto {
  @IsString()
  refreshToken: string;
}

export class LogoutDto {
  @IsOptional()
  @IsString()
  refreshToken?: string;
}
