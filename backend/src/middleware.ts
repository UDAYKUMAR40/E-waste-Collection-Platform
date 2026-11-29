import { NextRequest, NextResponse } from 'next/server';
import { handleCorsPreflight, withCors } from '@/lib/cors';

export function middleware(request: NextRequest) {
  if (request.method === 'OPTIONS') {
    return handleCorsPreflight(request);
  }

  const response = NextResponse.next();
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  return withCors(request, response);
}

export const config = {
  matcher: '/api/:path*',
};
