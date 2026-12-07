import { Router } from 'express';
import { betterAuth } from '@config/auth';
import { authMiddleware } from '@middleware/authMiddleware';
import { success } from '@utils/apiResponse';

export const authRouter = Router();

authRouter.all('/{*path}', betterAuth.handler);

authRouter.get('/me', authMiddleware, (req, res) => {
  res.json(success({
    user: req.user,
    session: req.session,
  }));
});

authRouter.post('/switch-tenant', authMiddleware, async (req, res) => {
  const { tenantId } = req.body;
  // Implementation for tenant switching
  res.json(success({ message: 'Tenant switched' }));
});