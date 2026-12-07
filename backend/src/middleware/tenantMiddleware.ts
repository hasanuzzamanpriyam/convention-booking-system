import { Request, Response, NextFunction } from 'express';

export interface TenantRequest extends Request {
  tenantId?: string;
}

export function tenantMiddleware(req: TenantRequest, _res: Response, next: NextFunction): void {
  // Extract tenant ID from header (set by auth middleware or API gateway)
  // In multi-tenant setup, this could come from subdomain, header, or JWT claim
  const tenantId = req.headers['x-tenant-id'] as string | undefined;

  if (tenantId) {
    req.tenantId = tenantId;
  }

  next();
}