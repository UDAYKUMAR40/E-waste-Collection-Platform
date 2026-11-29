import { NextRequest, NextResponse } from 'next/server';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import {
  authenticateRequest,
  AuthenticatedUser,
  getRequestMeta,
  RequestMeta,
  requireRole,
} from '@/middleware/auth';
import { AppError, BadRequestError, handleApiError, NotFoundError } from '@/lib/errors';
import { withCors } from '@/lib/cors';

/**
 * Tiny router for the frontend-facing API (/api/web/*).
 * Every response follows the contract in frontend/API_CONTRACT.md:
 *   { success: true, data, meta? }   or   { success: false, error: { code, message } }
 */

export interface WebCtx {
  request: NextRequest;
  user: AuthenticatedUser;
  meta: RequestMeta;
  params: Record<string, string>;
  query: URLSearchParams;
  body: () => Promise<unknown>;
}

export interface PublicCtx extends Omit<WebCtx, 'user'> {
  user: AuthenticatedUser | null;
}

export function ok(
  request: NextRequest,
  data: unknown,
  status = 200,
  meta?: Record<string, unknown>
): NextResponse {
  const res = NextResponse.json(
    { success: true, data, ...(meta ? { meta } : {}) },
    { status }
  );
  return withCors(request, res);
}

export function binary(
  request: NextRequest,
  bytes: Uint8Array,
  contentType: string,
  filename: string
): NextResponse {
  const res = new NextResponse(bytes as unknown as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
  return withCors(request, res);
}

export function list<T>(request: NextRequest, rows: T[]): NextResponse {
  return ok(request, rows, 200, { total: rows.length });
}

export async function parseBody<S extends z.ZodTypeAny>(
  ctx: { body: () => Promise<unknown> },
  schema: S
): Promise<z.infer<S>> {
  return schema.parse(await ctx.body());
}

type Handler = (ctx: WebCtx) => Promise<NextResponse>;
type PublicHandler = (ctx: PublicCtx) => Promise<NextResponse>;

interface RouteDef {
  method: string;
  parts: string[];
  roles: UserRole[] | 'any' | 'public';
  handler: Handler | PublicHandler;
}

const routes: RouteDef[] = [];

function add(method: string, path: string, roles: RouteDef['roles'], handler: Handler | PublicHandler) {
  routes.push({ method, parts: path.split('/').filter(Boolean), roles, handler });
}

export const web = {
  /** Anyone, no login needed. */
  public(method: string, path: string, handler: PublicHandler) {
    add(method, path, 'public', handler);
  },
  /** Any logged-in user. */
  any(method: string, path: string, handler: Handler) {
    add(method, path, 'any', handler);
  },
  /** Logged-in user with one of the given roles. */
  roles(method: string, path: string, roles: UserRole[], handler: Handler) {
    add(method, path, roles, handler);
  },
};

function match(def: RouteDef, method: string, segments: string[]): Record<string, string> | null {
  if (def.method !== method || def.parts.length !== segments.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < def.parts.length; i += 1) {
    const p = def.parts[i];
    if (p.startsWith(':')) params[p.slice(1)] = decodeURIComponent(segments[i]);
    else if (p !== segments[i]) return null;
  }
  return params;
}

export async function dispatch(request: NextRequest, segments: string[]): Promise<NextResponse> {
  try {
    const method = request.method.toUpperCase();
    let params: Record<string, string> | null = null;
    let def: RouteDef | undefined;
    for (const r of routes) {
      const m = match(r, method, segments);
      if (m) {
        def = r;
        params = m;
        break;
      }
    }
    if (!def || !params) {
      throw new NotFoundError(`No route for ${method} /${segments.join('/')}`);
    }

    let cachedBody: unknown;
    let bodyRead = false;
    const body = async () => {
      if (!bodyRead) {
        bodyRead = true;
        try {
          cachedBody = await request.json();
        } catch {
          cachedBody = {};
        }
      }
      return cachedBody;
    };

    const base = {
      request,
      meta: getRequestMeta(request),
      params,
      query: new URL(request.url).searchParams,
      body,
    };

    if (def.roles === 'public') {
      let user: AuthenticatedUser | null = null;
      try {
        user = await authenticateRequest(request);
      } catch {
        user = null;
      }
      return await (def.handler as PublicHandler)({ ...base, user });
    }

    const user = await authenticateRequest(request);
    if (def.roles !== 'any') requireRole(user, def.roles);
    return await (def.handler as Handler)({ ...base, user });
  } catch (error) {
    return handleApiError(error, request);
  }
}

export { AppError, BadRequestError, NotFoundError };
