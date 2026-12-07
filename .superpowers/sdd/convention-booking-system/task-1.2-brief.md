# Task 1.2: Backend - Project Setup & Configuration

## Task Context
This is Task 1.2 of the Convention Center Booking & Management SaaS implementation. It creates the backend package structure with Express, TypeScript, Prisma, and basic server setup.

## Requirements (verbatim from plan)

### Files to Create:
- `backend/package.json`
- `backend/tsconfig.json`
- `backend/.gitignore`
- `backend/.env.example`
- `backend/src/config/index.ts`
- `backend/src/config/database.ts`
- `backend/src/app.ts`
- `backend/src/server.ts`

### backend/package.json:
```json
{
  "name": "@convention-booking/backend",
  "version": "1.0.0",
  "private": true,
  "main": "dist/server.js",
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "build": "tsc",
    "start": "node dist/server.js",
    "lint": "eslint src --ext .ts",
    "test": "vitest run",
    "db:generate": "prisma generate",
    "db:push": "prisma db push",
    "db:migrate": "prisma migrate dev",
    "db:migrate:prod": "prisma migrate deploy",
    "db:studio": "prisma studio",
    "db:seed": "tsx prisma/seed.ts"
  },
  "dependencies": {
    "@prisma/client": "^5.10.0",
    "better-auth": "^1.0.0",
    "cors": "^2.8.5",
    "dotenv": "^16.4.5",
    "express": "^4.18.3",
    "helmet": "^7.1.0",
    "socket.io": "^4.7.5",
    "zod": "^3.22.4"
  },
  "devDependencies": {
    "@types/cors": "^2.8.17",
    "@types/express": "^4.17.21",
    "@types/node": "^20.11.0",
    "prisma": "^5.10.0",
    "tsx": "^4.7.1",
    "typescript": "^5.3.3",
    "vitest": "^1.3.1"
  }
}
```

### backend/tsconfig.json:
```json
{
  "extends": "../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "./dist",
    "rootDir": "./src",
    "baseUrl": "./src",
    "paths": {
      "@/*": ["./*"],
      "@config/*": ["config/*"],
      "@modules/*": ["modules/*"],
      "@middleware/*": ["middleware/*"],
      "@routes/*": ["routes/*"],
      "@services/*": ["services/*"],
      "@utils/*": ["utils/*"]
    }
  },
  "include": ["src/**/*", "prisma/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

### backend/.gitignore:
```
node_modules/
dist/
.env
.env.local
*.log
.DS_Store
coverage/
*.tsbuildinfo
prisma/migrations/
```

### backend/.env.example: (same as root .env.example)

### backend/src/config/index.ts:
```typescript
import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL!,
  betterAuthSecret: process.env.BETTER_AUTH_SECRET!,
  betterAuthUrl: process.env.BETTER_AUTH_URL!,
  frontendUrl: process.env.FRONTEND_URL!,
  corsOrigin: process.env.FRONTEND_URL!,
} as const;

export function validateConfig(): void {
  const required = ['DATABASE_URL', 'BETTER_AUTH_SECRET', 'BETTER_AUTH_URL', 'FRONTEND_URL'];
  const missing = required.filter(key => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}
```

### backend/src/config/database.ts:
```typescript
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma = globalForPrisma.prisma || new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
});

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

export async function connectDatabase(): Promise<void> {
  await prisma.$connect();
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}
```

### backend/src/app.ts:
```typescript
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from '@config/index';
import { errorHandler } from '@middleware/errorHandler';
import { tenantMiddleware } from '@middleware/tenantMiddleware';
import { authRouter } from '@routes/authRoutes';
import { healthRouter } from '@routes/healthRoutes';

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

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);

  app.use(errorHandler);

  return app;
}
```

### backend/src/server.ts:
```typescript
import { createApp } from './app';
import { config } from '@config/index';
import { connectDatabase, disconnectDatabase } from '@config/database';
import { createSocketServer } from '@services/socketService';

async function startServer(): Promise<void> {
  config.validateConfig();
  await connectDatabase();

  const app = createApp();
  const httpServer = createSocketServer(app);

  httpServer.listen(config.port, () => {
    console.log(`🚀 Server running on http://localhost:${config.port}`);
    console.log(`📊 Environment: ${config.nodeEnv}`);
  });

  const shutdown = async (signal: string): Promise<void> => {
    console.log(`${signal} received, shutting down gracefully...`);
    httpServer.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch(console.error);
```

## Steps to Execute

1. Create backend directory structure
2. Create all 8 files with exact content above
3. Run `cd backend && npm install`
4. Run `npm run build` to verify TypeScript compilation
5. Commit changes

## Success Criteria
- All files created with exact content
- `npm install` succeeds in backend
- `npm run build` succeeds (TypeScript compiles without errors)
- Backend structure ready for middleware and routes

## Report File
Write your full report to: `.superpowers/sdd/convention-booking-system/task-1.2-report.md`

## Global Constraints (from plan)
- All code must pass TypeScript strict mode
- Multi-tenant isolation enforced at query level via Prisma middleware
- Better Auth for all authentication (email/password, sessions)
- RESTful API design with consistent error responses
- Real-time via Socket.io with JWT auth handshake
- Monorepo managed with npm workspaces
- Existing MySQL instance (connection via DATABASE_URL env var)

## Interfaces from Earlier Tasks
- Root monorepo structure (Task 1.1) - backend folder will be a workspace
- Root tsconfig.base.json - backend tsconfig extends it
- Root .env.example - backend uses same environment variables