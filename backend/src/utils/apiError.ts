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
}