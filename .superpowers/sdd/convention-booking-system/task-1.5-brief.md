# Task 1.5: Backend - Better Auth Configuration

## Task Context
This is Task 1.5 of the Convention Center Booking & Management SaaS implementation. It configures Better Auth with Prisma adapter and creates auth routes.

## Requirements (verbatim from plan)

### Files to Create:
- `backend/src/config/auth.ts`
- `backend/src/routes/authRoutes.ts`

### backend/src/config/auth.ts:
```typescript
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { prisma } from '@config/database';
import { config } from '@config/index';

export const betterAuth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: 'mysql',
  }),
  secret: config.betterAuthSecret,
  baseURL: config.betterAuthUrl,
  trustedOrigins: [config.frontendUrl],
  
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // 1 day
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5, // 5 minutes
    },
  },

  user: {
    additionalFields: {
      tenantId: {
        type: 'string',
        required: true,
        input: false,
      },
      role: {
        type: 'string',
        required: true,
        defaultValue: 'STAFF',
        input: false,
      },
      avatarUrl: {
        type: 'string',
        required: false,
        input: true,
      },
    },
  },

  plugins: [],

  hooks: {
    after: [
      {
        matcher: (context) => context.path === '/sign-up/email',
        handler: async (context) => {
          if (context.response?.status === 200 && context.body?.user) {
            // Set default tenant for new user (first tenant or create new)
            // This will be enhanced in tenant registration flow
          }
        },
      },
    ],
  },
});

export type Session = typeof betterAuth.$Infer.Session;
export type User = typeof betterAuth.$Infer.User;
```

### backend/src/routes/authRoutes.ts:
```typescript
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
```

## Steps to Execute

1. Create both files with exact content above (note: files may already exist from Task 1.2 - verify and update if needed)
2. Run `cd backend && npm run build` to verify TypeScript compilation
3. Commit changes

## Success Criteria
- All files created/updated with exact content
- `npm run build` succeeds (TypeScript compiles without errors)
- Better Auth configured with Prisma adapter
- Auth routes exposed at /api/auth/*

## Report File
Write your full report to: `.superpowers/sdd/convention-booking-system/task-1.5-report.md`

## Global Constraints (from plan)
- All code must pass TypeScript strict mode
- Better Auth for all authentication (email/password, sessions)
- RESTful API design with consistent error responses

## Interfaces from Earlier Tasks
- Task 1.2: Backend structure with @utils/, @middleware/, @config/ path aliases
- Task 1.2: Prisma client available at @config/database
- Task 1.4: auth export from @config/auth (named `auth`, not `betterAuth`)
- Task 1.4: authMiddleware from @middleware/authMiddleware
- Task 1.3: success helper from @utils/apiResponse