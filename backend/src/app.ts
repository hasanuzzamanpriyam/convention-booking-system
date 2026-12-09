import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import { config } from '@config/index';
import { errorHandler } from '@middleware/errorHandler';
import { authMiddleware } from '@middleware/authMiddleware';
import { authRouter } from '@routes/authRoutes';
import { healthRouter } from '@routes/healthRoutes';
import { hallRouter } from '@routes/hallRoutes';
import { bookingRouter } from '@routes/bookingRoutes';
import { publicRouter } from '@routes/publicRoutes';
import { adminRouter } from '@routes/adminRoutes';
import { userRouter } from '@routes/userRoutes';
import { organizationRouter } from '@routes/organizationRoutes';
import { packageRouter } from '@routes/packageRoutes';
import { reportRouter } from '@routes/reportRoutes';
import { auditRouter } from '@routes/auditRoutes';
import { cashHandoverRouter } from '@routes/cashHandoverRoutes';
import { uploadRouter } from '@routes/uploadRoutes';

export function createApp(): express.Application {
  const app = express();

  app.use(helmet());

  const corsOptions: cors.CorsOptions = {
    credentials: true,
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, curl, etc.)
      if (!origin) return callback(null, true);

      const allowedOrigins = Array.isArray(config.corsOrigin)
        ? config.corsOrigin
        : [config.corsOrigin];

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error('Not allowed by CORS'));
    },
  };

  app.use(cors(corsOptions));
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Static file serving for uploads
  app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

  // Public routes (no auth required)
  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/public', publicRouter);

  // Protected multi-tenant & role-enforced routes
  app.use('/api/admin', authMiddleware, adminRouter);
  app.use('/api/users', authMiddleware, userRouter);
  app.use('/api/organization', authMiddleware, organizationRouter);
  app.use('/api/halls', authMiddleware, hallRouter);
  app.use('/api/packages', authMiddleware, packageRouter);
  app.use('/api/bookings', authMiddleware, bookingRouter);
  app.use('/api/reports', authMiddleware, reportRouter);
  app.use('/api/audit-logs', authMiddleware, auditRouter);
  app.use('/api/cash-handovers', authMiddleware, cashHandoverRouter);

  // Upload routes (protected by auth + OWNER role)
  app.use('/api/upload', authMiddleware, uploadRouter);

  app.use(errorHandler);

  return app;
}