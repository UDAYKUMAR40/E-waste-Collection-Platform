import { NextRequest, NextResponse } from 'next/server';
import { env } from './env';

const SEVEN_DAYS_SECONDS = 7 * 24 * 60 * 60;

export function setAuthCookie(response: NextResponse, token: string): void {
  response.cookies.set(env.cookieName, token, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
    maxAge: SEVEN_DAYS_SECONDS,
  });
}

export function clearAuthCookie(response: NextResponse): void {
  response.cookies.set(env.cookieName, '', {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
    maxAge: 0,
  });
}

export function extractAuthToken(request: NextRequest): string | null {
  const cookieToken = request.cookies.get(env.cookieName)?.value;
  if (cookieToken) {
    return cookieToken;
  }

  const authHeader = request.headers.get('authorization');
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim() || null;
  }

  return null;
}
