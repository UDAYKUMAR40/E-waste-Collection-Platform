import { NextRequest } from 'next/server';
import { handleApiError } from '@/lib/errors';
import { createdResponse } from '@/lib/response';
import { getRequestMeta } from '@/middleware/auth';
import { createAdminSchema } from '@/validations/auth';
import { authService } from '@/services/auth.service';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = createAdminSchema.parse(body);
    const bootstrapSecret = request.headers.get('x-admin-bootstrap-secret');
    const meta = getRequestMeta(request);

    const admin = await authService.createAdmin(input, bootstrapSecret, meta);
    return createdResponse(request, { user: admin }, 'Admin account created.');
  } catch (error) {
    return handleApiError(error, request);
  }
}
