import { NextRequest } from 'next/server';
import { dispatch } from '@/lib/web/http';
import { handleCorsPreflight } from '@/lib/cors';
import '@/lib/web/routes';

// One catch-all route serves every endpoint of the React frontend (/api/web/*).
// The individual endpoints are registered in src/lib/web/routes/*.ts.

type Ctx = { params: Promise<{ path: string[] }> };

async function handle(request: NextRequest, context: Ctx) {
  const { path } = await context.params;
  return dispatch(request, path ?? []);
}

export function OPTIONS(request: NextRequest) {
  return handleCorsPreflight(request);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
