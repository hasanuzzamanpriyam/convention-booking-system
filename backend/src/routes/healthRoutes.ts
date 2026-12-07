import { Router } from 'express';
import { prisma } from '@config/database';
import { success } from '@utils/apiResponse';

export const healthRouter = Router();

healthRouter.get('/', async (req, res) => {
  res.json(success({ status: 'ok', timestamp: new Date().toISOString() }));
});

healthRouter.get('/ready', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json(success({ status: 'ready', database: 'connected' }));
  } catch (err) {
    res.status(503).json({ success: false, error: { code: 'SERVICE_UNAVAILABLE', message: 'Database not ready' } });
  }
});

healthRouter.get('/live', (req, res) => {
  res.json(success({ status: 'alive' }));
});