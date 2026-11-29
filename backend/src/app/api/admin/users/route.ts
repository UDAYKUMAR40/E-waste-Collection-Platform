import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { handleApiError } from '@/lib/errors';
import { paginatedResponse, successResponse } from '@/lib/response';
import { authenticateRequest, getRequestMeta, requireRole } from '@/middleware/auth';
import { adminService } from '@/services/admin.service';
import { updateUserStatusSchema } from '@/validations/admin';
import { parsePagination } from '@/utils/codes';

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    requireRole(user, [UserRole.ADMIN]);

    const { searchParams } = new URL(request.url);
    const roleParam = searchParams.get('role');
    const isActiveParam = searchParams.get('isActive');
    const search = searchParams.get('search') || undefined;
    const pagination = parsePagination(request);

    const role =
      roleParam && Object.values(UserRole).includes(roleParam as UserRole)
        ? (roleParam as UserRole)
        : undefined;

    const isActive =
      isActiveParam === 'true' ? true : isActiveParam === 'false' ? false : undefined;

    const { items, total } = await adminService.listUsers(
      { role, isActive, search },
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

export async function PATCH(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    requireRole(user, [UserRole.ADMIN]);

    const body = await request.json();
    const input = updateUserStatusSchema.parse(body);
    const meta = getRequestMeta(request);

    const updated = await adminService.updateUserStatus(user, input, meta);
    return successResponse(request, updated, 200, 'User status updated.');
  } catch (error) {
    return handleApiError(error, request);
  }
}
