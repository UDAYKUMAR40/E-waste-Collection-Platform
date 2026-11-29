import { NextRequest } from 'next/server';
import { RecyclingStatus, UserRole } from '@prisma/client';
import { handleApiError } from '@/lib/errors';
import { createdResponse, paginatedResponse } from '@/lib/response';
import {
  authenticateRequest,
  getRequestMeta,
  requireApprovedEntity,
  requireRole,
} from '@/middleware/auth';
import { createRecyclingRecordSchema } from '@/validations/recycling';
import { recyclingService } from '@/services/recycling.service';
import { parsePagination } from '@/utils/codes';

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get('status');
    const eligibleOnly = searchParams.get('eligibleOnly') === 'true';
    const pagination = parsePagination(request);

    const status =
      statusParam && Object.values(RecyclingStatus).includes(statusParam as RecyclingStatus)
        ? (statusParam as RecyclingStatus)
        : undefined;

    const { items, total } = await recyclingService.listRecords(
      user,
      { status, eligibleOnly },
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

export async function POST(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    requireRole(user, [UserRole.RECYCLER, UserRole.ADMIN]);
    if (user.role === UserRole.RECYCLER) {
      requireApprovedEntity(user);
    }

    const body = await request.json();
    const input = createRecyclingRecordSchema.parse(body);
    const meta = getRequestMeta(request);

    const record = await recyclingService.createRecord(user, input, meta);
    return createdResponse(request, record, 'Recycling record created.');
  } catch (error) {
    return handleApiError(error, request);
  }
}
