import { NextRequest } from 'next/server';
import { handleApiError } from '@/lib/errors';
import { successResponse } from '@/lib/response';
import { authenticateRequest } from '@/middleware/auth';
import { notificationRepository } from '@/repositories/notification.repository';
import { markNotificationReadSchema } from '@/validations/admin';
import { parsePagination } from '@/utils/codes';

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    const { searchParams } = new URL(request.url);
    const unreadOnly = searchParams.get('unreadOnly') === 'true';
    const pagination = parsePagination(request);

    const result = await notificationRepository.findForUser({
      userId: user.id,
      unreadOnly,
      skip: pagination.skip,
      take: pagination.limit,
    });

    return successResponse(request, {
      notifications: result.items,
      unreadCount: result.unreadCount,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total: result.total,
        totalPages: Math.ceil(result.total / pagination.limit) || 1,
      },
    });
  } catch (error) {
    return handleApiError(error, request);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    const body = await request.json();
    const input = markNotificationReadSchema.parse(body);

    const updated = await notificationRepository.markRead(
      user.id,
      input.notificationIds,
      input.markAll
    );

    return successResponse(request, { updatedCount: updated.count }, 200, 'Notifications updated.');
  } catch (error) {
    return handleApiError(error, request);
  }
}
