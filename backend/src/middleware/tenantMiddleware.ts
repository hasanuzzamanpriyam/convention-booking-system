import { Request, Response, NextFunction } from 'express';
import { prisma } from '@config/database';
import { ApiError } from '@utils/apiError';

declare global {
  namespace Express {
    interface Request {
      tenant?: TenantContext;
    }
  }
}

interface TenantContext {
  id: string;
  slug: string;
  name: string;
  domain?: string | null;
}

export async function tenantMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (req.path.startsWith('/api/health') || req.path.startsWith('/api/auth')) {
    return next();
  }

  const tenantId = req.headers['x-tenant-id'] as string | undefined;
  const subdomain = req.hostname.split('.')[0];

  let tenant: TenantContext | null = null;

  if (tenantId) {
    tenant = await resolveTenantById(tenantId);
  } else if (subdomain && subdomain !== 'www' && subdomain !== 'api' && subdomain !== 'localhost') {
    tenant = await resolveTenantBySlug(subdomain);
  }

  if (!tenant) {
    throw ApiError.unauthorized('TENANT_NOT_FOUND', 'Unable to resolve tenant. Provide x-tenant-id header or use tenant subdomain.');
  }

  req.tenant = tenant;
  next();
}

async function resolveTenantById(id: string): Promise<TenantContext | null> {
  const tenant = await prisma.tenant.findUnique({
    where: { id },
    select: { id: true, slug: true, name: true, domain: true },
  });
  return tenant ? { id: tenant.id, slug: tenant.slug, name: tenant.name, domain: tenant.domain } : null;
}

async function resolveTenantBySlug(slug: string): Promise<TenantContext | null> {
  const tenant = await prisma.tenant.findUnique({
    where: { slug },
    select: { id: true, slug: true, name: true, domain: true },
  });
  return tenant ? { id: tenant.id, slug: tenant.slug, name: tenant.name, domain: tenant.domain } : null;
}