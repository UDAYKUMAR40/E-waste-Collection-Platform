import { NextRequest } from 'next/server';
import { PickupStatus, UserRole } from '@prisma/client';
import { handleApiError } from '@/lib/errors';
import { createdResponse, paginatedResponse } from '@/lib/response';
import {
  authenticateRequest,
  getRequestMeta,
  requireApprovedEntity,
  requireRole,
} from '@/middleware/auth';
import { createPickupSchema } from '@/validations/pickup';
import { pickupService } from '@/services/pickup.service';
import { parsePagination } from '@/utils/codes';

export async function POST(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    requireRole(user, [UserRole.CITIZEN, UserRole.ORGANIZATION, UserRole.ADMIN]);
    if (user.role === UserRole.ORGANIZATION) {
      requireApprovedEntity(user);
    }

    const body = await request.json();
    const input = createPickupSchema.parse(body);
    const meta = getRequestMeta(request);

    const pickup = await pickupService.createPickup(user, input, meta);
    return createdResponse(request, pickup, 'Pickup request created.');
  } catch (error) {
    return handleApiError(error, request);
  }
}

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get('status');
    const search = searchParams.get('search') || undefined;
    const pagination = parsePagination(request);

    const status =
      statusParam && Object.values(PickupStatus).includes(statusParam as PickupStatus)
        ? (statusParam as PickupStatus)
        : undefined;

    const { items, total } = await pickupService.listPickups(
      user,
      { status, search },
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
