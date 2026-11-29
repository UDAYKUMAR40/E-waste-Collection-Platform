import { NextRequest } from 'next/server';
import { PickupStatus, UserRole } from '@prisma/client';
import { handleApiError } from '@/lib/errors';
import { paginatedResponse } from '@/lib/response';
import { authenticateRequest, requireApprovedEntity, requireRole } from '@/middleware/auth';
import { pickupService } from '@/services/pickup.service';
import { parsePagination } from '@/utils/codes';

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    requireRole(user, [UserRole.COLLECTION_CENTER]);
    requireApprovedEntity(user);

    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get('status');
    const includeUnassigned = searchParams.get('includeUnassigned') !== 'false';
    const pagination = parsePagination(request);

    const status =
      statusParam && Object.values(PickupStatus).includes(statusParam as PickupStatus)
        ? (statusParam as PickupStatus)
        : undefined;

    const { items, total } = await pickupService.listCollectionCenterRequests(
      user,
      { status, includeUnassigned },
      { skip: pagination.skip, take: pagination.limit }
    );

    return paginatedResponse(request, items, {
      page: pagination.page,
      limit: pagination.limit,
      total,
    });
  } catch (error) {
    return handleApiError(error, request);
  }
}
