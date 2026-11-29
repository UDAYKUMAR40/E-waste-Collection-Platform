import { NextRequest } from 'next/server';
import { ApprovalStatus, UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { handleApiError } from '@/lib/errors';
import { successResponse } from '@/lib/response';
import { authenticateRequest, getRequestMeta, requireRole } from '@/middleware/auth';
import { approvalDecisionSchema } from '@/validations/admin';
import { adminService } from '@/services/admin.service';

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    requireRole(user, [UserRole.ADMIN]);

    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get('status');
    const statusFilter =
      statusParam && Object.values(ApprovalStatus).includes(statusParam as ApprovalStatus)
        ? (statusParam as ApprovalStatus)
        : undefined;

    const where = statusFilter ? { approvalStatus: statusFilter } : {};

    const [collectionCenters, recyclers, organizations] = await Promise.all([
      prisma.collectionCenter.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { id: true, fullName: true, email: true } } },
      }),
      prisma.recycler.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { id: true, fullName: true, email: true } } },
      }),
      prisma.organization.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { id: true, fullName: true, email: true } } },
      }),
    ]);

    return successResponse(request, {
      collectionCenters,
      recyclers,
      organizations,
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
    const input = approvalDecisionSchema.parse(body);
    const meta = getRequestMeta(request);

    const result = await adminService.processApproval(user, input, meta);
    return successResponse(request, result, 200, `Entity ${input.decision.toLowerCase()} successfully.`);
  } catch (error) {
    return handleApiError(error, request);
  }
}
