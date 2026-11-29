import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError } from '@/lib/errors';
import { successResponse } from '@/lib/response';

export async function GET(request: NextRequest) {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return successResponse(request, {
      status: 'healthy',
      service: 'ewaste-epr-backend',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return handleApiError(error, request);
  }
}
