import { NextRequest, NextResponse } from 'next/server';
import { withCors } from './cors';

export function successResponse<T>(
  request: NextRequest,
  data: T,
  status = 200,
  message?: string
): NextResponse {
  const res = NextResponse.json(
    {
      success: true,
      ...(message ? { message } : {}),
      data,
    },
    { status }
  );
  return withCors(request, res);
}

export function createdResponse<T>(
  request: NextRequest,
  data: T,
  message = 'Created successfully'
): NextResponse {
  return successResponse(request, data, 201, message);
}

export function paginatedResponse<T>(
  request: NextRequest,
  items: T[],
  pagination: {
    page: number;
    limit: number;
    total: number;
  }
): NextResponse {
  const totalPages = Math.ceil(pagination.total / pagination.limit) || 1;
  const res = NextResponse.json(
    {
      success: true,
      data: items,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total: pagination.total,
        totalPages,
      },
    },
    { status: 200 }
  );
  return withCors(request, res);
}
