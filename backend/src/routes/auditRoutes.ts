import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '@config/database';
import { requireRole } from '@middleware/authMiddleware';
import { success } from '@utils/apiResponse';

export const auditRouter = Router();

auditRouter.use(requireRole('OWNER', 'SUPER_ADMIN'));

// GET /api/audit-logs
auditRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const isSuperAdmin = req.user!.role === 'SUPER_ADMIN';
    const filterOrgId =
      isSuperAdmin && typeof req.query.organizationId === 'string' && req.query.organizationId.trim() !== ''
        ? req.query.organizationId.trim()
        : isSuperAdmin
        ? undefined
        : req.user!.organizationId;

    const logs = await prisma.auditLog.findMany({
      where: filterOrgId ? { organizationId: filterOrgId } : undefined,
      include: {
        organization: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 150,
    });

    res.json(success(logs));
  } catch (err) {
    next(err);
  }
});
