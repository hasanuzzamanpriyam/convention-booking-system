import { AuditAction, Prisma, PrismaClient } from '@prisma/client';

type PrismaLike = PrismaClient | Prisma.TransactionClient;

export async function logAudit(
  client: PrismaLike,
  params: {
    organizationId: string;
    userId?: string | null;
    action: AuditAction;
    entityType: string;
    entityId: string;
    beforeJson?: unknown;
    afterJson?: unknown;
  }
): Promise<void> {
  await client.auditLog.create({
    data: {
      organizationId: params.organizationId,
      userId: params.userId || null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      beforeJson: params.beforeJson !== undefined ? (params.beforeJson as Prisma.InputJsonValue) : Prisma.JsonNull,
      afterJson: params.afterJson !== undefined ? (params.afterJson as Prisma.InputJsonValue) : Prisma.JsonNull,
    },
  });
}
