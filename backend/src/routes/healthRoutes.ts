import { Router, Response } from 'express';
import { prisma } from '@config/database';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res: Response) => {
  try {
    // Check database connection
    await prisma.$queryRaw`SELECT 1`;
    
    res.json({
      success: true,
      status: 'healthy',
      timestamp: new Date().toISOString(),
      database: 'connected',
    });
  } catch (error) {
    res.status(503).json({
      success: false,
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      database: 'disconnected',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

healthRouter.get('/ready', async (_req, res: Response) => {
  // Readiness probe - check if service is ready to handle requests
  res.json({
    success: true,
    ready: true,
  });
});

healthRouter.get('/live', (_req, res: Response) => {
  // Liveness probe - check if service is alive
  res.json({
    success: true,
    alive: true,
  });
});