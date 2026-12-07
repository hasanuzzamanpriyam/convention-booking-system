import { PrismaClientKnownRequestError } from '@prisma/client/runtime/library';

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
    if (error instanceof PrismaClientKnownRequestError) {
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