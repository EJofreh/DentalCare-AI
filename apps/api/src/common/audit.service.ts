import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditInput {
  orgId?: string | null;
  userId?: string | null;
  action: string;
  entity?: string;
  entityId?: string;
  method?: string;
  path?: string;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger('Audit');

  constructor(private readonly prisma: PrismaService) {}

  /** Non-blocking audit log writer. Never breaks the main request. */
  record(input: AuditInput): void {
    if (!input.orgId) return;
    this.prisma.auditLog
      .create({
        data: {
          organizationId: input.orgId,
          userId: input.userId || null,
          action: input.action,
          entity: input.entity,
          entityId: input.entityId,
          method: input.method,
          path: input.path,
          metadata: (input.metadata as any) ?? undefined,
        },
      })
      .catch((e) => this.logger.warn(`audit write failed: ${e?.message}`));
  }
}
