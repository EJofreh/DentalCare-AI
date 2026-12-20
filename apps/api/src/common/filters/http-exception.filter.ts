import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse();
    const req = ctx.getRequest();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'خطای داخلی سرور رخ داد';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body: any = exception.getResponse();
      if (typeof body === 'string') message = body;
      else if (Array.isArray(body?.message)) message = body.message;
      else message = body?.message || exception.message;
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        status = HttpStatus.CONFLICT;
        const target = (exception.meta?.target as string[] | undefined)?.join(', ');
        message = target?.includes('email')
          ? 'این ایمیل قبلاً ثبت شده است'
          : target?.includes('phone')
            ? 'این شماره تماس قبلاً ثبت شده است'
            : 'رکورد تکراری است';
      } else if (exception.code === 'P2025') {
        status = HttpStatus.NOT_FOUND;
        message = 'رکورد مورد نظر پیدا نشد';
      } else if (exception.code === 'P2003') {
        status = HttpStatus.BAD_REQUEST;
        message = 'این رکورد به رکوردهای دیگری وابسته است و قابل حذف/تغییر نیست';
      } else {
        status = HttpStatus.BAD_REQUEST;
        message = 'خطا در عملیات پایگاه داده';
      }
    } else if (exception instanceof Error) {
      if (exception.message?.includes('Unique constraint')) {
        status = HttpStatus.CONFLICT;
        message = 'رکورد تکراری است';
      } else {
        this.logger.error(`${req?.method} ${req?.url}: ${exception.message}`, exception.stack);
      }
    }

    const payload = {
      statusCode: status,
      message: Array.isArray(message) ? message[0] : message,
      error: HttpStatus[status] || 'Error',
    };
    res.status(status).json(payload);
  }
}
