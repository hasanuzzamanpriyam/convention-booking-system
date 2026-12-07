import { Request, Response, NextFunction } from 'express';
import { betterAuth } from '@config/auth';
import { prisma } from '@config/database';
import { ApiError } from '@utils/apiError';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      session?: AuthSession;
    }
  }
}

interface AuthUser {
  id: string;
  tenantId: string;
  email: string;
  name: string | null;
  role: string;
  avatarUrl: string | null;
}

interface AuthSession {
  id: string;
  userId: string;
  expiresAt: Date;
}

export async function authMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  const session = await betterAuth.api.getSession({ headers: req.headers });
  
  if (!session) {
    throw ApiError.unauthorized('UNAUTHENTICATED', 'Authentication required');
  }

  // Fetch extended user data with additional fields from database
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      tenantId: true,
      email: true,
      name: true,
      role: true,
      avatarUrl: true,
    },
  });

  if (!user) {
    throw ApiError.unauthorized('USER_NOT_FOUND', 'User not found');
  }

  req.user = {
    id: user.id,
    tenantId: user.tenantId,
    email: user.email,
    name: user.name,
    role: user.role,
    avatarUrl: user.avatarUrl,
  };
  req.session = {
    id: session.session.id,
    userId: session.user.id,
    expiresAt: new Date(session.session.expiresAt),
  };

  if (req.tenant && req.user.tenantId !== req.tenant.id) {
    throw ApiError.forbidden('TENANT_MISMATCH', 'User does not belong to this tenant');
  }

  next();
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw ApiError.forbidden('INSUFFICIENT_PERMISSIONS', 'Insufficient permissions for this action');
    }
    next();
  };
}