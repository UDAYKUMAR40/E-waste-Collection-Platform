import {
  NotificationType,
  PickupStatus,
  Prisma,
  RecyclingStatus,
  UserRole,
  VerificationStatus,
} from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '@/lib/errors';
import { AuthenticatedUser, RequestMeta } from '@/middleware/auth';
import { auditRepository } from '@/repositories/audit.repository';
import { notificationRepository } from '@/repositories/notification.repository';
import { generateCode } from '@/utils/codes';

const recyclingInclude = {
  pickupRequest: {
    select: {
      id: true,
      trackingCode: true,
      citizenId: true,
      organizationId: true,
      collectionCenterId: true,
      estimatedWeightKg: true,
      actualWeightKg: true,
      status: true,
    },
  },
  recycler: {
    select: {
      id: true,
      facilityName: true,
      certificationNumber: true,
    },
  },
  collectionCenter: {
    select: {
      id: true,
      name: true,
    },
  },
  category: {
    select: {
      id: true,
      code: true,
      name: true,
    },
  },
  weightVerification: true,
  creditTransactions: {
    select: {
      id: true,
      transactionCode: true,
      transactionType: true,
      status: true,
      creditsEarned: true,
    },
  },
  documents: true,
} satisfies Prisma.RecyclingRecordInclude;

export const recyclingService = {
  async listRecords(
    user: AuthenticatedUser,
    filters: { status?: RecyclingStatus; eligibleOnly?: boolean },
    pagination: { skip: number; take: number }
  ) {
    const where: Prisma.RecyclingRecordWhereInput = {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.eligibleOnly ? { isEligibleForEPR: true } : {}),
    };

    if (user.role === UserRole.RECYCLER) {
      where.recyclerId = user.recyclerId ?? '__none__';
    } else if (user.role === UserRole.COLLECTION_CENTER) {
      where.collectionCenterId = user.collectionCenterId ?? '__none__';
    } else if (user.role === UserRole.ORGANIZATION) {
      where.pickupRequest = { organizationId: user.organizationId ?? '__none__' };
    } else if (user.role === UserRole.CITIZEN) {
      where.pickupRequest = { citizenId: user.id };
    }

    const [items, total] = await Promise.all([
      prisma.recyclingRecord.findMany({
        where,
        skip: pagination.skip,
        take: pagination.take,
        orderBy: { createdAt: 'desc' },
        include: recyclingInclude,
      }),
      prisma.recyclingRecord.count({ where }),
    ]);

    return { items, total };
  },

  async createRecord(
    user: AuthenticatedUser,
    input: {
      pickupRequestId: string;
      categoryId?: string;
      receivedWeightKg: number;
      recyclingMethod?: string;
      notes?: string;
    },
    meta: RequestMeta
  ) {
    if (!user.recyclerId && user.role !== UserRole.ADMIN) {
      throw new ForbiddenError('Only an approved recycler can create recycling records.');
    }

    const pickup = await prisma.pickupRequest.findUnique({
      where: { id: input.pickupRequestId },
    });
    if (!pickup) {
      throw new NotFoundError('Pickup request not found.');
    }

    if (
      pickup.status !== PickupStatus.COLLECTED &&
      pickup.status !== PickupStatus.DELIVERED_TO_RECYCLER
    ) {
      throw new BadRequestError(
        `Pickup request must be COLLECTED or DELIVERED_TO_RECYCLER before creating a recycling record (current: ${pickup.status}).`
      );
    }

    const targetCategoryId = input.categoryId ?? pickup.categoryId;
    const category = await prisma.eWasteCategory.findUnique({ where: { id: targetCategoryId } });
    if (!category) {
      throw new BadRequestError('Invalid e-waste category.');
    }

    const recyclerId = user.recyclerId;
    if (!recyclerId) {
      throw new BadRequestError('Recycler profile ID is required.');
    }

    const batchCode = generateCode('REC');

    const record = await prisma.$transaction(async (tx) => {
      if (pickup.status === PickupStatus.COLLECTED) {
        await tx.pickupRequest.update({
          where: { id: pickup.id },
          data: { status: PickupStatus.DELIVERED_TO_RECYCLER },
        });
        await tx.pickupStatusHistory.create({
          data: {
            pickupRequestId: pickup.id,
            fromStatus: PickupStatus.COLLECTED,
            toStatus: PickupStatus.DELIVERED_TO_RECYCLER,
            changedById: user.id,
            reason: `Received by recycler (Batch ${batchCode})`,
          },
        });
      }

      const created = await tx.recyclingRecord.create({
        data: {
          batchCode,
          pickupRequestId: pickup.id,
          recyclerId,
          collectionCenterId: pickup.collectionCenterId,
          categoryId: targetCategoryId,
          receivedWeightKg: input.receivedWeightKg,
          recyclingMethod: input.recyclingMethod,
          status: RecyclingStatus.RECEIVED,
          isEligibleForEPR: false,
          notes: input.notes,
        },
        include: recyclingInclude,
      });

      await auditRepository.create(
        {
          actorId: user.id,
          actorRole: user.role,
          action: 'RECYCLING_RECORD_CREATED',
          entityType: 'RecyclingRecord',
          entityId: created.id,
          details: { batchCode, receivedWeightKg: input.receivedWeightKg },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );

      return created;
    });

    return record;
  },

  async verifyWeight(
    user: AuthenticatedUser,
    input: {
      recyclingRecordId: string;
      verifiedWeightKg: number;
      verificationStatus: VerificationStatus;
      weighbridgeRef?: string;
      notes?: string;
    },
    meta: RequestMeta
  ) {
    const record = await prisma.recyclingRecord.findUnique({
      where: { id: input.recyclingRecordId },
      include: { pickupRequest: true },
    });

    if (!record) {
      throw new NotFoundError('Recycling record not found.');
    }

    if (user.role === UserRole.RECYCLER && record.recyclerId !== user.recyclerId) {
      throw new ForbiddenError('You can only verify weight for your own facility records.');
    }

    const expectedWeight = Number(record.receivedWeightKg);
    const varianceKg = Number((input.verifiedWeightKg - expectedWeight).toFixed(3));
    const variancePercent =
      expectedWeight > 0
        ? Number(((varianceKg / expectedWeight) * 100).toFixed(2))
        : 0;

    const isEligible = input.verificationStatus === VerificationStatus.VERIFIED;

    const result = await prisma.$transaction(async (tx) => {
      const verification = await tx.weightVerification.upsert({
        where: { recyclingRecordId: record.id },
        create: {
          recyclingRecordId: record.id,
          expectedWeightKg: expectedWeight,
          verifiedWeightKg: input.verifiedWeightKg,
          varianceKg,
          variancePercent,
          verificationStatus: input.verificationStatus,
          weighbridgeRef: input.weighbridgeRef,
          verifiedById: user.id,
          notes: input.notes,
        },
        update: {
          expectedWeightKg: expectedWeight,
          verifiedWeightKg: input.verifiedWeightKg,
          varianceKg,
          variancePercent,
          verificationStatus: input.verificationStatus,
          weighbridgeRef: input.weighbridgeRef,
          verifiedById: user.id,
          verifiedAt: new Date(),
          notes: input.notes,
        },
      });

      const nextStatus =
        input.verificationStatus === VerificationStatus.VERIFIED
          ? record.status === RecyclingStatus.COMPLETED
            ? RecyclingStatus.COMPLETED
            : RecyclingStatus.VERIFIED
          : input.verificationStatus === VerificationStatus.REJECTED
            ? RecyclingStatus.REJECTED
            : RecyclingStatus.IN_PROGRESS;

      await tx.recyclingRecord.update({
        where: { id: record.id },
        data: {
          isEligibleForEPR: isEligible,
          status: nextStatus,
        },
      });

      await auditRepository.create(
        {
          actorId: user.id,
          actorRole: user.role,
          action: 'WEIGHT_VERIFIED',
          entityType: 'WeightVerification',
          entityId: verification.id,
          details: {
            recyclingRecordId: record.id,
            verifiedWeightKg: input.verifiedWeightKg,
            verificationStatus: input.verificationStatus,
            isEligibleForEPR: isEligible,
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );

      return tx.recyclingRecord.findUniqueOrThrow({
        where: { id: record.id },
        include: recyclingInclude,
      });
    });

    return result;
  },

  async completeRecord(
    user: AuthenticatedUser,
    recordId: string,
    input: {
      processedWeightKg: number;
      recoveredMaterialKg: number;
      residueWeightKg: number;
      recyclingMethod?: string;
      notes?: string;
    },
    meta: RequestMeta
  ) {
    const record = await prisma.recyclingRecord.findUnique({
      where: { id: recordId },
      include: {
        weightVerification: true,
        pickupRequest: {
          include: { organization: true },
        },
      },
    });

    if (!record) {
      throw new NotFoundError('Recycling record not found.');
    }

    if (user.role === UserRole.RECYCLER && record.recyclerId !== user.recyclerId) {
      throw new ForbiddenError('You can only complete your own facility recycling records.');
    }

    if (!record.weightVerification || record.weightVerification.verificationStatus !== VerificationStatus.VERIFIED) {
      throw new BadRequestError(
        'Weight must be verified (VERIFIED) before completing a recycling record.'
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const completed = await tx.recyclingRecord.update({
        where: { id: record.id },
        data: {
          processedWeightKg: input.processedWeightKg,
          recoveredMaterialKg: input.recoveredMaterialKg,
          residueWeightKg: input.residueWeightKg,
          recyclingMethod: input.recyclingMethod ?? record.recyclingMethod,
          notes: input.notes ?? record.notes,
          status: RecyclingStatus.COMPLETED,
          completedAt: new Date(),
          isEligibleForEPR: true,
        },
        include: recyclingInclude,
      });

      await notificationRepository.create(
        {
          userId: record.pickupRequest.citizenId,
          type: NotificationType.RECYCLING_UPDATE,
          title: `Recycling Completed (${record.batchCode})`,
          message: `Your e-waste batch ${record.batchCode} has been safely recycled.`,
          link: `/recycling/${record.id}`,
        },
        tx
      );

      if (record.pickupRequest.organization) {
        await notificationRepository.create(
          {
            userId: record.pickupRequest.organization.userId,
            type: NotificationType.RECYCLING_UPDATE,
            title: `Recycling Completed (${record.batchCode})`,
            message: `Batch ${record.batchCode} is completed and eligible for verified EPR credit calculation.`,
            link: `/recycling/${record.id}`,
          },
          tx
        );
      }

      await auditRepository.create(
        {
          actorId: user.id,
          actorRole: user.role,
          action: 'RECYCLING_COMPLETED',
          entityType: 'RecyclingRecord',
          entityId: record.id,
          details: {
            batchCode: record.batchCode,
            processedWeightKg: input.processedWeightKg,
            recoveredMaterialKg: input.recoveredMaterialKg,
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );

      return completed;
    });

    return updated;
  },
};
