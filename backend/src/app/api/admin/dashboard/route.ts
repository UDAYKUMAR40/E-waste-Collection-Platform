import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { handleApiError } from '@/lib/errors';
import { successResponse } from '@/lib/response';
import { authenticateRequest, requireRole } from '@/middleware/auth';
import { adminService } from '@/services/admin.service';

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    requireRole(user, [UserRole.ADMIN]);

    const stats = await adminService.getDashboardStats();
    return successResponse(request, stats);
  } catch (error) {
    return handleApiError(error, request);
  }
}
