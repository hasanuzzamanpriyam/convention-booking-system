import { Router, Response } from 'express';

export const authRouter = Router();

authRouter.post('/register', async (_req, res: Response) => {
  // TODO: Implement registration with Better Auth
  res.status(501).json({
    success: false,
    error: { message: 'Not implemented yet' },
  });
});

authRouter.post('/login', async (_req, res: Response) => {
  // TODO: Implement login with Better Auth
  res.status(501).json({
    success: false,
    error: { message: 'Not implemented yet' },
  });
});

authRouter.post('/logout', async (_req, res: Response) => {
  // TODO: Implement logout with Better Auth
  res.status(501).json({
    success: false,
    error: { message: 'Not implemented yet' },
  });
});

authRouter.get('/session', async (_req, res: Response) => {
  // TODO: Implement session retrieval with Better Auth
  res.status(501).json({
    success: false,
    error: { message: 'Not implemented yet' },
  });
});