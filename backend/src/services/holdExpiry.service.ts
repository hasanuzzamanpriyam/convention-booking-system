import { AuditAction, BookingStatus, Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '@config/database';
import { logAudit } from './audit.service';

type PrismaLike = PrismaClient | Prisma.TransactionClient;

/**
 * Automatically marks expired HOLD bookings (holdExpiresAt < now() with zero payments)
 * as CANCELLED so slots free up automatically.
 * Runs in a single transaction per organization to ensure atomicity.
 */
export async function expireStaleHolds(organizationId?: string): Promise<number> {
  const now = new Date();

  // Build where clause - only scan relevant organization if provided
  const whereClause: Prisma.BookingWhereInput = {
    status: BookingStatus.HOLD,
    holdExpiresAt: { lt: now },
    payments: { none: {} },
  };

  if (organizationId) {
    whereClause.organizationId = organizationId;
  }

  // Find expired holds - use select to minimize data transfer
  const expiredHolds = await prisma.booking.findMany({
    where: whereClause,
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

  // Process all expired holds in a single transaction
  await prisma.$transaction(async (tx) => {
    for (const booking of expiredHolds) {
      await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: BookingStatus.CANCELLED,
          activeSlotKey: null,
          cancellationReason: 'HOLD expired',
        },
      });

      await logAudit(tx, {
        organizationId: booking.organizationId,
        userId: null,
        action: AuditAction.CANCEL,
        entityType: 'Booking',
        entityId: booking.id,
        beforeJson: { status: booking.status, holdExpiresAt: booking.holdExpiresAt },
        afterJson: { status: BookingStatus.CANCELLED, cancellationReason: 'HOLD expired' },
      });
    }
  });

  return expiredHolds.length;
}