import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { handleApiError } from '@/lib/errors';
import { createdResponse, successResponse } from '@/lib/response';
import { authenticateRequest, requireRole } from '@/middleware/auth';

const createCategorySchema = z.object({
  code: z.string().trim().min(2).max(30).toUpperCase(),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional(),
  hazardousLevel: z.enum(['LOW', 'MODERATE', 'HIGH', 'CRITICAL']).default('MODERATE'),
  handlingNotes: z.string().trim().max(500).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const categories = await prisma.eWasteCategory.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
    return successResponse(request, categories);
  } catch (error) {
    return handleApiError(error, request);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    requireRole(user, [UserRole.ADMIN]);

    const body = await request.json();
    const input = createCategorySchema.parse(body);

    const category = await prisma.eWasteCategory.create({ data: input });
    return createdResponse(request, category, 'E-waste category created.');
  } catch (error) {
    return handleApiError(error, request);
  }
}
