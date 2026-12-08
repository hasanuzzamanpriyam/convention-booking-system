import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from '@config/index';
import { errorHandler } from '@middleware/errorHandler';
import { authMiddleware } from '@middleware/authMiddleware';
import { authRouter } from '@routes/authRoutes';
import { healthRouter } from '@routes/healthRoutes';
import { hallRouter } from '@routes/hallRoutes';
import { bookingRouter } from '@routes/bookingRoutes';

export function createApp(): express.Application {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: config.corsOrigin,
      credentials: true,
    })
  );
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Public routes
  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);

  // Protected multi-tenant routes (req.user.organizationId isolated)
  app.use('/api/halls', authMiddleware, hallRouter);
  app.use('/api/bookings', authMiddleware, bookingRouter);

  app.use(errorHandler);

  return app;
}
