import { Request, Response, NextFunction } from 'express';
import { prisma } from '@config/database';
import { ApiError } from '@utils/apiError';

/**
 * Blocks creating new bookings/halls if the organization is inactive or its subscription has expired.
 * Read-only GET routes remain accessible so staff can view existing records and dues.
 */
export async function subscriptionGuard(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw ApiError.unauthorized('UNAUTHENTICATED', 'Authentication required');
    }

    if (req.user.role === 'SUPER_ADMIN') {
      next();
      return;
    }

    const org = await prisma.organization.findUnique({
      where: { id: req.user.organizationId },
      select: {
        isActive: true,
        subscriptionStatus: true,
        subscriptionExpiresAt: true,
      },
    });

    if (!org || !org.isActive || org.subscriptionStatus === 'CANCELLED') {
      throw new ApiError(
        402,
        'SUBSCRIPTION_INACTIVE',
        'Your organization subscription is inactive. Read-only mode is active; please renew to create new bookings.'
      );
    }

    if (org.subscriptionExpiresAt && org.subscriptionExpiresAt < new Date()) {
      throw new ApiError(
        402,
        'SUBSCRIPTION_EXPIRED',
        'Your organization subscription has expired. Read-only mode is active; please renew your plan to create new bookings.'
      );
    }

    next();
  } catch (err) {
    next(err);
  }
}
