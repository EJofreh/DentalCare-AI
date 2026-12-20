import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { AuditService } from './audit.service';

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const SENSITIVE_KEYS = ['password', 'currentPassword', 'newPassword', 'passwordHash', 'token', 'refreshToken'];

function sanitize(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.slice(0, 20).map(sanitize);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = SENSITIVE_KEYS.includes(k) ? '***' : sanitize(v);
  }
  return out;
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly audit: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest();
    const method: string = req.method;
    if (!MUTATING.has(method)) return next.handle();
    const path: string = req.originalUrl || req.url;
    if (path.includes('/auth/login') || path.includes('/auth/refresh') || path.includes('/auth/register')) {
      return next.handle();
    }
    const user = req.user;
    const parts = path.split('?')[0].split('/').filter(Boolean);
    const entity = parts[1] || 'unknown';

    return next.handle().pipe(
      tap((result: any) => {
        if (!user?.orgId) return;
        this.audit.record({
          orgId: user.orgId,
          userId: user.id,
          action: `${method} ${entity}`,
          entity,
          entityId: result?.id ? String(result.id) : req.params?.id,
          method,
          path,
          metadata: sanitize(req.body) as Record<string, unknown>,
        });
      }),
    );
  }
}
