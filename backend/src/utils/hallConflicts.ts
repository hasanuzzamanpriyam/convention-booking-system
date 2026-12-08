import { BookingStatus, Prisma, PrismaClient, Shift } from '@prisma/client';

type PrismaLike = PrismaClient | Prisma.TransactionClient;

/**
 * Returns the requested hallId, its parentHallId (if any), and all childHalls IDs (if any).
 */
export async function getConflictingHallIds(
  client: PrismaLike,
  hallId: string
): Promise<{
  hallName: string;
  conflictingHallIds: string[];
}> {
  const hall = await client.hall.findUnique({
    where: { id: hallId },
    select: {
      id: true,
      name: true,
      parentHallId: true,
      childHalls: {
        select: { id: true },
      },
    },
  });

  if (!hall) {
    return { hallName: 'Selected Hall', conflictingHallIds: [hallId] };
  }

  const ids = new Set<string>([hall.id]);
  if (hall.parentHallId) {
    ids.add(hall.parentHallId);
  }
  for (const child of hall.childHalls) {
    ids.add(child.id);
  }

  return {
    hallName: hall.name,
    conflictingHallIds: Array.from(ids),
  };
}

/**
 * Checks if any conflicting hall (self, parent, or child) is already booked (CONFIRMED or HOLD)
 * for the given eventDate and shift.
 */
export async function findSlotConflict(
  client: PrismaLike,
  params: {
    hallId: string;
    eventDate: Date;
    shift: Shift;
    excludeBookingId?: string;
  }
) {
  const { hallName, conflictingHallIds } = await getConflictingHallIds(client, params.hallId);

  const conflictBooking = await client.booking.findFirst({
    where: {
      hallId: { in: conflictingHallIds },
      eventDate: params.eventDate,
      shift: params.shift,
      status: { in: [BookingStatus.CONFIRMED, BookingStatus.HOLD] },
      ...(params.excludeBookingId ? { id: { not: params.excludeBookingId } } : {}),
    },
    include: {
      hall: { select: { id: true, name: true } },
    },
  });

  if (!conflictBooking) {
    return null;
  }

  const isSameHall = conflictBooking.hallId === params.hallId;
  const reason = isSameHall
    ? `${hallName} is already ${conflictBooking.status} for ${params.eventDate.toISOString().slice(0, 10)} (${params.shift} shift)`
    : `Blocked because ${conflictBooking.hall.name} is ${conflictBooking.status} for ${params.eventDate.toISOString().slice(0, 10)} (${params.shift} shift)`;

  return {
    conflictBooking,
    reason,
  };
}
