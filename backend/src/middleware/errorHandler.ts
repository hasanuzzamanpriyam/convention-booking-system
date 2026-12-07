import { Request, Response, NextFunction } from 'express';
import { ApiError } from '@utils/apiError';
import { error as apiError } from '@utils/apiResponse';
import { ZodError } from 'zod';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/library';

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

  if (err instanceof PrismaClientKnownRequestError) {
    const apiErrorInstance = ApiError.fromPrismaError(err);
    res.status(apiErrorInstance.statusCode).json(apiError(apiErrorInstance.code, apiErrorInstance.message, apiErrorInstance.details));
    return;
  }

  res.status(500).json(apiError('INTERNAL_ERROR', 'An unexpected error occurred'));
}