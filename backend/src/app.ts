import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from '@config/index';
import { errorHandler } from '@middleware/errorHandler';
import { tenantMiddleware } from '@middleware/tenantMiddleware';
import { betterAuth } from '@config/auth';
import { authRouter } from '@routes/authRoutes';
import { healthRouter } from '@routes/healthRoutes';
import { roomRouter } from '@routes/roomRoutes';
import { bookingRouter } from '@routes/bookingRoutes';

export function createApp(): express.Application {
  const app = express();

  app.use(helmet());
  app.use(cors({
    origin: config.corsOrigin,
    credentials: true,
  }));
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  app.use(tenantMiddleware);

  app.all('/api/auth/{*path}', betterAuth.handler);
  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/rooms', roomRouter);
  app.use('/api/bookings', bookingRouter);

  app.use(errorHandler);

  return app;
}