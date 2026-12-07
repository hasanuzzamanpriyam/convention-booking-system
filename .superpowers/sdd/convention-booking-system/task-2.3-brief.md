# Task 2.3: Backend - Health Check & Root Routes

## Task Context
This is Task 2.3 of the Convention Center Booking & Management SaaS implementation. It creates the health check endpoints.

## Requirements (verbatim from plan)

### Files to Create:
- `backend/src/routes/healthRoutes.ts`

### backend/src/routes/healthRoutes.ts:
```typescript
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
```

## Steps to Execute

1. Create the file with exact content above (note: file may already exist from Task 1.2 - verify and update if needed)
2. Run `cd backend && npm run build` to verify TypeScript compilation
3. Commit changes

## Success Criteria
- File created/updated with exact content
- `npm run build` succeeds (TypeScript compiles without errors)
- Health check endpoints ready

## Report File
Write your full report to: `.superpowers/sdd/convention-booking-system/task-2.3-report.md`

## Global Constraints (from plan)
- All code must pass TypeScript strict mode
- RESTful API design with consistent error responses

## Interfaces from Earlier Tasks
- Task 1.2: Backend structure with @config/, @utils/ path aliases
- Task 1.3: success helper from @utils/apiResponse
- Prisma client available at @config/database