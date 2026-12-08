import { AuditAction, BookingStatus } from '@prisma/client';
import { prisma } from '@config/database';
import { logAudit } from './audit.service';

/**
 * Automatically marks expired HOLD bookings (holdExpiresAt < now() with zero payments)
 * as CANCELLED so slots free up automatically.
 */
export async function expireStaleHolds(organizationId?: string): Promise<number> {
  const now = new Date();

  const expiredHolds = await prisma.booking.findMany({
    where: {
      ...(organizationId ? { organizationId } : {}),
      status: BookingStatus.HOLD,
      holdExpiresAt: { lt: now },
      payments: { none: {} },
    },
    select: {
      id: true,
      organizationId: true,
      hallId: true,
      eventDate: true,
      shift: true,
      status: true,
      holdExpiresAt: true,
    },
  });

  if (expiredHolds.length === 0) {
    return 0;
  }

  for (const b of expiredHolds) {
    await prisma.$transaction(async (tx) => {
      await tx.booking.update({
        where: { id: b.id },
        data: {
          status: BookingStatus.CANCELLED,
          activeSlotKey: null,
          cancellationReason: 'HOLD expired',
        },
      });

      await logAudit(tx, {
        organizationId: b.organizationId,
        userId: null,
        action: AuditAction.CANCEL,
        entityType: 'Booking',
        entityId: b.id,
        beforeJson: { status: b.status, holdExpiresAt: b.holdExpiresAt },
        afterJson: { status: BookingStatus.CANCELLED, cancellationReason: 'HOLD expired' },
      });
    });
  }

  return expiredHolds.length;
}
