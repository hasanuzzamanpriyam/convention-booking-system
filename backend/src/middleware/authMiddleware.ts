import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '@config/index';
import { ApiError } from '@utils/apiError';

export interface JwtPayload {
  userId: string;
  organizationId: string;
  role: 'SUPER_ADMIN' | 'OWNER' | 'MANAGER';
  email: string;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export function authMiddleware(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw ApiError.unauthorized('UNAUTHENTICATED', 'Authorization token is required');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw ApiError.unauthorized('UNAUTHENTICATED', 'Authorization token is required');
  }

  try {
    const decoded = jwt.verify(token, config.jwtSecret) as JwtPayload;
    if (!decoded.userId || !decoded.organizationId || !decoded.role) {
      throw ApiError.unauthorized('INVALID_TOKEN', 'Invalid token payload');
    }
    req.user = {
      userId: decoded.userId,
      organizationId: decoded.organizationId,
      role: decoded.role,
      email: decoded.email,
      name: decoded.name,
    };
    next();
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    throw ApiError.unauthorized('INVALID_TOKEN', 'Invalid or expired token');
  }
}

export function requireRole(...roles: Array<'SUPER_ADMIN' | 'OWNER' | 'MANAGER'>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw ApiError.forbidden('INSUFFICIENT_PERMISSIONS', 'Insufficient permissions for this action');
    }
    next();
  };
}
