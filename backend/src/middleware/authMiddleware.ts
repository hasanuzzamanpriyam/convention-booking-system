import { Request, Response, NextFunction } from 'express';
import { auth } from '@config/auth';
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
  const session = await auth.api.getSession({ headers: req.headers });
  
  if (!session) {
    throw ApiError.unauthorized('UNAUTHENTICATED', 'Authentication required');
  }

  req.user = {
    id: session.user.id,
    tenantId: session.user.tenantId,
    email: session.user.email,
    name: session.user.name ?? null,
    role: session.user.role,
    avatarUrl: session.user.avatarUrl ?? null,
  };
  req.session = {
    id: session.session.id,
    userId: session.user.id,
    expiresAt: new Date(session.session.expiresAt),
  };

  if (req.tenant && req.user && req.user.tenantId !== req.tenant.id) {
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