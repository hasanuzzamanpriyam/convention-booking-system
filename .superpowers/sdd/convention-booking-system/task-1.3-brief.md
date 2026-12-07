# Task 1.3: Backend - Error Handling & Validation Middleware

## Task Context
This is Task 1.3 of the Convention Center Booking & Management SaaS implementation. It creates the error handling middleware, validation middleware, and standardized API response/error utilities.

## Requirements (verbatim from plan)

### Files to Create:
- `backend/src/middleware/errorHandler.ts`
- `backend/src/middleware/validation.ts`
- `backend/src/utils/apiError.ts`
- `backend/src/utils/apiResponse.ts`

### backend/src/utils/apiError.ts:
```typescript
import { Prisma } from '@prisma/client';

export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ApiError';
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(code: string, message: string, details?: Record<string, unknown>): ApiError {
    return new ApiError(400, code, message, details);
  }

  static unauthorized(code: string, message: string = 'Unauthorized'): ApiError {
    return new ApiError(401, code, message);
  }

  static forbidden(code: string, message: string = 'Forbidden'): ApiError {
    return new ApiError(403, code, message);
  }

  static notFound(code: string, message: string = 'Resource not found'): ApiError {
    return new ApiError(404, code, message);
  }

  static conflict(code: string, message: string, details?: Record<string, unknown>): ApiError {
    return new ApiError(409, code, message, details);
  }

  static internal(code: string, message: string = 'Internal server error'): ApiError {
    return new ApiError(500, code, message);
  }

  static fromPrismaError(error: unknown): ApiError {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      switch (error.code) {
        case 'P2002':
          return ApiError.conflict('DUPLICATE_ENTRY', 'A record with this value already exists', { field: error.meta?.target });
        case 'P2003':
          return ApiError.badRequest('FOREIGN_KEY_CONSTRAINT', 'Referenced record does not exist', { field: error.meta?.field_name });
        case 'P2025':
          return ApiError.notFound('RECORD_NOT_FOUND', 'Record not found');
        default:
          return ApiError.internal('DATABASE_ERROR', 'Database operation failed');
      }
    }
    return ApiError.internal('UNKNOWN_ERROR', 'An unexpected error occurred');
  }
}

import { Prisma } from '@prisma/client';
```

### backend/src/utils/apiResponse.ts:
```typescript
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  meta?: {
    pagination?: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  };
}

export function success<T>(data: T, meta?: ApiResponse['meta']): ApiResponse<T> {
  return { success: true, data, meta };
}

export function error(code: string, message: string, details?: Record<string, unknown>): ApiResponse {
  return { success: false, error: { code, message, details } };
}

export function paginated<T>(data: T[], page: number, limit: number, total: number): ApiResponse<T[]> {
  return {
    success: true,
    data,
    meta: {
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    },
  };
}
```

### backend/src/middleware/errorHandler.ts:
```typescript
import { Request, Response, NextFunction } from 'express';
import { ApiError } from '@utils/apiError';
import { error as apiError } from '@utils/apiResponse';
import { ZodError } from 'zod';

export function errorHandler(err: Error, req: Request, res: Response, next: NextFunction): void {
  console.error(`[ERROR] ${req.method} ${req.path}:`, err);

  if (err instanceof ApiError) {
    res.status(err.statusCode).json(apiError(err.code, err.message, err.details));
    return;
  }

  if (err instanceof ZodError) {
    const details = err.errors.reduce((acc, e) => {
      const path = e.path.join('.');
      acc[path] = e.message;
      return acc;
    }, {} as Record<string, string>);
    res.status(400).json(apiError('VALIDATION_ERROR', 'Request validation failed', details));
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    const apiError = ApiError.fromPrismaError(err);
    res.status(apiError.statusCode).json(apiError(apiError.code, apiError.message, apiError.details));
    return;
  }

  res.status(500).json(apiError('INTERNAL_ERROR', 'An unexpected error occurred'));
}

import { Prisma } from '@prisma/client';
```

### backend/src/middleware/validation.ts:
```typescript
import { Request, Response, NextFunction } from 'express';
import { AnyZodObject, ZodError } from 'zod';
import { ApiError } from '@utils/apiError';

export function validate(schema: AnyZodObject) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        throw err;
      }
      next(err);
    }
  };
}
```

## Steps to Execute

1. Create all 4 files with exact content above (note: some files may already exist from Task 1.2 - verify and update if needed)
2. Run `cd backend && npm run build` to verify TypeScript compilation
3. Commit changes

## Success Criteria
- All files created/updated with exact content
- `npm run build` succeeds (TypeScript compiles without errors)
- Error handling and validation middleware ready for use in routes

## Report File
Write your full report to: `.superpowers/sdd/convention-booking-system/task-1.3-report.md`

## Global Constraints (from plan)
- All code must pass TypeScript strict mode
- Zod schemas for all request/response validation
- Consistent error responses across API

## Interfaces from Earlier Tasks
- Task 1.2: Backend structure with @utils/ and @middleware/ path aliases
- Task 1.2: Prisma client available at @config/database
- Task 1.2: Better Auth configured at @config/auth