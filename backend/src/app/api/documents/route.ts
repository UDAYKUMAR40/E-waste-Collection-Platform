import { NextRequest } from 'next/server';
import { DocumentType, UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { BadRequestError, handleApiError } from '@/lib/errors';
import { createdResponse, paginatedResponse } from '@/lib/response';
import { authenticateRequest, getRequestMeta } from '@/middleware/auth';
import { auditRepository } from '@/repositories/audit.repository';
import { parsePagination } from '@/utils/codes';
import { validateAndSaveFile } from '@/utils/fileUpload';

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    const { searchParams } = new URL(request.url);
    const pickupRequestId = searchParams.get('pickupRequestId') || undefined;
    const recyclingRecordId = searchParams.get('recyclingRecordId') || undefined;
    const pagination = parsePagination(request);

    const where = {
      ...(pickupRequestId ? { pickupRequestId } : {}),
      ...(recyclingRecordId ? { recyclingRecordId } : {}),
      ...(user.role !== UserRole.ADMIN ? { uploadedById: user.id } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.document.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.document.count({ where }),
    ]);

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
    const meta = getRequestMeta(request);

    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      throw new BadRequestError('Multipart field "file" is required.');
    }

    const docTypeRaw = String(formData.get('documentType') || DocumentType.OTHER);
    const documentType = Object.values(DocumentType).includes(docTypeRaw as DocumentType)
      ? (docTypeRaw as DocumentType)
      : DocumentType.OTHER;

    const pickupRequestId = formData.get('pickupRequestId')
      ? String(formData.get('pickupRequestId'))
      : null;
    const recyclingRecordId = formData.get('recyclingRecordId')
      ? String(formData.get('recyclingRecordId'))
      : null;

    const saved = await validateAndSaveFile(file);

    const doc = await prisma.$transaction(async (tx) => {
      const created = await tx.document.create({
        data: {
          ...saved,
          documentType,
          uploadedById: user.id,
          pickupRequestId,
          recyclingRecordId,
          organizationId: user.organizationId ?? null,
          collectionCenterId: user.collectionCenterId ?? null,
          recyclerId: user.recyclerId ?? null,
        },
      });

      await auditRepository.create(
        {
          actorId: user.id,
          actorRole: user.role,
          action: 'DOCUMENT_UPLOADED',
          entityType: 'Document',
          entityId: created.id,
          details: { documentType, originalName: saved.originalName },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );

      return created;
    });

    return createdResponse(request, doc, 'Document uploaded successfully.');
  } catch (error) {
    return handleApiError(error, request);
  }
}
