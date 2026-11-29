import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { withCors } from './cors';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(message: string, statusCode = 500, code = 'INTERNAL_ERROR', details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Bad request', details?: unknown) {
    super(message, 400, 'BAD_REQUEST', details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to perform this action') {
    super(message, 403, 'FORBIDDEN');
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(message, 404, 'NOT_FOUND');
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Resource already exists') {
    super(message, 409, 'CONFLICT');
  }
}

export function handleApiError(error: unknown, request?: NextRequest): NextResponse {
  if (error instanceof AppError) {
    const res = NextResponse.json(
      {
        success: false,
        error: {
          code: error.code,
          message: error.message,
          ...(error.details !== undefined ? { details: error.details } : {}),
        },
      },
      { status: error.statusCode }
    );
    return request ? withCors(request, res) : res;
  }

  if (error instanceof ZodError) {
    const res = NextResponse.json(
      {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request data',
          details: error.flatten().fieldErrors,
        },
      },
      { status: 400 }
    );
    return request ? withCors(request, res) : res;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      const res = NextResponse.json(
        {
          success: false,
          error: {
            code: 'CONFLICT',
            message: 'A record with the provided unique value already exists.',
          },
        },
        { status: 409 }
      );
      return request ? withCors(request, res) : res;
    }

    if (error.code === 'P2025') {
      const res = NextResponse.json(
        {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'The requested record was not found.',
          },
        },
        { status: 404 }
      );
      return request ? withCors(request, res) : res;
    }

    if (error.code === 'P2003') {
      const res = NextResponse.json(
        {
          success: false,
          error: {
            code: 'BAD_REQUEST',
            message: 'Referenced record does not exist.',
          },
        },
        { status: 400 }
      );
      return request ? withCors(request, res) : res;
    }
  }

  console.error('[API Error]', error);
  const res = NextResponse.json(
    {
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected internal server error occurred.',
      },
    },
    { status: 500 }
  );
  return request ? withCors(request, res) : res;
}
