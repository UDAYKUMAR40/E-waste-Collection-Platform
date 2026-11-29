import { NextRequest, NextResponse } from 'next/server';
import { env } from './env';

export function getAllowedOrigin(request: NextRequest): string | null {
  const origin = request.headers.get('origin');
  if (!origin) return null;
  if (env.corsAllowedOrigins.includes('*') || env.corsAllowedOrigins.includes(origin)) {
    return origin;
  }
  return null;
}

export function withCors(request: NextRequest, response: NextResponse): NextResponse {
  const allowedOrigin = getAllowedOrigin(request);
  if (allowedOrigin) {
    response.headers.set('Access-Control-Allow-Origin', allowedOrigin);
    response.headers.set('Access-Control-Allow-Credentials', 'true');
    response.headers.set(
      'Access-Control-Allow-Methods',
      'GET, POST, PUT, PATCH, DELETE, OPTIONS'
    );
    response.headers.set(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, X-Requested-With, X-Admin-Bootstrap-Secret'
    );
    response.headers.set('Vary', 'Origin');
  }
  return response;
}

export function handleCorsPreflight(request: NextRequest): NextResponse {
  const response = new NextResponse(null, { status: 204 });
  return withCors(request, response);
}
