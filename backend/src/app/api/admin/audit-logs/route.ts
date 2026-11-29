import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { handleApiError } from '@/lib/errors';
import { paginatedResponse } from '@/lib/response';
import { authenticateRequest, requireRole } from '@/middleware/auth';
import { auditRepository } from '@/repositories/audit.repository';
import { parsePagination } from '@/utils/codes';

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    requireRole(user, [UserRole.ADMIN]);

    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action') || undefined;
    const entityType = searchParams.get('entityType') || undefined;
    const actorId = searchParams.get('actorId') || undefined;
    const pagination = parsePagination(request);

    const { items, total } = await auditRepository.findMany({
      skip: pagination.skip,
      take: pagination.limit,
      action,
      entityType,
      actorId,
    });

    return paginatedResponse(request, items, {
      page: pagination.page,
      limit: pagination.limit,
      total,
    });
  } catch (error) {
    return handleApiError(error, request);
  }
}
