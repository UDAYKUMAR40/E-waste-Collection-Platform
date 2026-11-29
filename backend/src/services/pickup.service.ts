import { NotificationType, PickupStatus, Prisma, UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '@/lib/errors';
import { ALLOWED_PICKUP_TRANSITIONS } from '@/constants/roles';
import { AuthenticatedUser, RequestMeta } from '@/middleware/auth';
import { pickupInclude, pickupRepository } from '@/repositories/pickup.repository';
import { auditRepository } from '@/repositories/audit.repository';
import { notificationRepository } from '@/repositories/notification.repository';
import { generateCode } from '@/utils/codes';

export const pickupService = {
  async createPickup(
    user: AuthenticatedUser,
    input: {
      categoryId: string;
      collectionCenterId?: string;
      organizationId?: string;
      itemDescription: string;
      estimatedWeightKg: number;
      quantity: number;
      pickupAddress: string;
      city: string;
      state: string;
      postalCode: string;
      preferredDate?: string;
      notes?: string;
    },
    meta: RequestMeta
  ) {
    const category = await prisma.eWasteCategory.findUnique({
      where: { id: input.categoryId },
    });
    if (!category || !category.isActive) {
      throw new BadRequestError('Invalid or inactive e-waste category.');
    }

    let targetCenterUserId: string | null = null;
    if (input.collectionCenterId) {
      const center = await prisma.collectionCenter.findUnique({
        where: { id: input.collectionCenterId },
      });
      if (!center || center.approvalStatus !== 'APPROVED') {
        throw new BadRequestError('Selected collection center is not available or not approved.');
      }
      targetCenterUserId = center.userId;
    }

    const effectiveOrgId =
      user.role === UserRole.ORGANIZATION ? user.organizationId : input.organizationId;

    if (effectiveOrgId) {
      const org = await prisma.organization.findUnique({ where: { id: effectiveOrgId } });
      if (!org) {
        throw new BadRequestError('Referenced organization does not exist.');
      }
    }

    const trackingCode = generateCode('PKP');

    const created = await prisma.$transaction(async (tx) => {
      const pickup = await tx.pickupRequest.create({
        data: {
          trackingCode,
          citizenId: user.id,
          organizationId: effectiveOrgId ?? null,
          collectionCenterId: input.collectionCenterId ?? null,
          categoryId: input.categoryId,
          itemDescription: input.itemDescription,
          estimatedWeightKg: input.estimatedWeightKg,
          quantity: input.quantity,
          pickupAddress: input.pickupAddress,
          city: input.city,
          state: input.state,
          postalCode: input.postalCode,
          preferredDate: input.preferredDate ? new Date(input.preferredDate) : null,
          notes: input.notes,
          status: PickupStatus.PENDING,
        },
        include: pickupInclude,
      });

      await tx.pickupStatusHistory.create({
        data: {
          pickupRequestId: pickup.id,
          fromStatus: null,
          toStatus: PickupStatus.PENDING,
          changedById: user.id,
          reason: 'Pickup request submitted',
        },
      });

      if (targetCenterUserId) {
        await notificationRepository.create(
          {
            userId: targetCenterUserId,
            type: NotificationType.PICKUP_UPDATE,
            title: 'New Pickup Request',
            message: `Pickup ${trackingCode} (${input.estimatedWeightKg} kg) has been requested.`,
            link: `/pickups/${pickup.id}`,
          },
          tx
        );
      }

      await auditRepository.create(
        {
          actorId: user.id,
          actorRole: user.role,
          action: 'PICKUP_CREATED',
          entityType: 'PickupRequest',
          entityId: pickup.id,
          details: { trackingCode, estimatedWeightKg: input.estimatedWeightKg },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );

      return pickup;
    });

    return created;
  },

  async listPickups(
    user: AuthenticatedUser,
    filters: { status?: PickupStatus; search?: string },
    pagination: { skip: number; take: number }
  ) {
    const where: Prisma.PickupRequestWhereInput = {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.search
        ? {
            OR: [
              { trackingCode: { contains: filters.search, mode: 'insensitive' } },
              { itemDescription: { contains: filters.search, mode: 'insensitive' } },
              { city: { contains: filters.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    if (user.role === UserRole.CITIZEN) {
      where.citizenId = user.id;
    } else if (user.role === UserRole.ORGANIZATION) {
      where.organizationId = user.organizationId ?? '__none__';
    } else if (user.role === UserRole.COLLECTION_CENTER) {
      where.collectionCenterId = user.collectionCenterId ?? '__none__';
    } else if (user.role === UserRole.RECYCLER) {
      where.status = filters.status ?? {
        in: [PickupStatus.COLLECTED, PickupStatus.DELIVERED_TO_RECYCLER],
      };
    }

    return pickupRepository.findMany({
      where,
      skip: pagination.skip,
      take: pagination.take,
    });
  },

  async getPickupById(user: AuthenticatedUser, pickupId: string) {
    const pickup = await pickupRepository.findById(pickupId);
    if (!pickup) {
      throw new NotFoundError('Pickup request not found.');
    }

    if (user.role === UserRole.ADMIN) {
      return pickup;
    }

    const isOwner = pickup.citizenId === user.id;
    const isAssignedCenter =
      user.role === UserRole.COLLECTION_CENTER &&
      (pickup.collectionCenterId === user.collectionCenterId ||
        (pickup.collectionCenterId === null && pickup.status === PickupStatus.PENDING));
    const isLinkedOrg =
      user.role === UserRole.ORGANIZATION && pickup.organizationId === user.organizationId;
    const isRecycler =
      user.role === UserRole.RECYCLER &&
      (pickup.status === PickupStatus.COLLECTED ||
        pickup.status === PickupStatus.DELIVERED_TO_RECYCLER);

    if (!isOwner && !isAssignedCenter && !isLinkedOrg && !isRecycler) {
      throw new ForbiddenError('You are not authorized to view this pickup request.');
    }

    return pickup;
  },

  async updatePickupStatus(
    user: AuthenticatedUser,
    pickupId: string,
    input: {
      status: PickupStatus;
      actualWeightKg?: number;
      reason?: string;
      notes?: string;
    },
    meta: RequestMeta
  ) {
    const pickup = await pickupRepository.findById(pickupId);
    if (!pickup) {
      throw new NotFoundError('Pickup request not found.');
    }

    if (user.role === UserRole.CITIZEN) {
      if (pickup.citizenId !== user.id) {
        throw new ForbiddenError('You can only modify your own pickup requests.');
      }
      if (input.status !== PickupStatus.CANCELLED) {
        throw new ForbiddenError('Citizens can only cancel their pickup requests.');
      }
    } else if (user.role === UserRole.COLLECTION_CENTER) {
      if (pickup.collectionCenterId !== user.collectionCenterId) {
        throw new ForbiddenError('This pickup is not assigned to your collection center.');
      }
    } else if (user.role === UserRole.RECYCLER) {
      if (input.status !== PickupStatus.DELIVERED_TO_RECYCLER) {
        throw new ForbiddenError('Recyclers can only mark collected pickups as delivered to recycler.');
      }
    } else if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenError('You are not authorized to update pickup status.');
    }

    const allowedNext = ALLOWED_PICKUP_TRANSITIONS[pickup.status];
    if (!allowedNext.includes(input.status)) {
      throw new BadRequestError(
        `Invalid status transition from ${pickup.status} to ${input.status}.`
      );
    }

    if (input.status === PickupStatus.COLLECTED && !input.actualWeightKg && !pickup.actualWeightKg) {
      throw new BadRequestError('actualWeightKg is required when marking pickup as COLLECTED.');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const result = await pickupRepository.updateStatusInTx(tx, {
        pickupId: pickup.id,
        fromStatus: pickup.status,
        toStatus: input.status,
        changedById: user.id,
        reason: input.reason,
        data: {
          ...(input.actualWeightKg !== undefined ? { actualWeightKg: input.actualWeightKg } : {}),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
          ...(input.status === PickupStatus.COLLECTED ? { collectedAt: new Date() } : {}),
          ...(input.status === PickupStatus.REJECTED && input.reason
            ? { rejectionReason: input.reason }
            : {}),
        },
      });

      await notificationRepository.create(
        {
          userId: pickup.citizenId,
          type: NotificationType.PICKUP_UPDATE,
          title: `Pickup ${pickup.trackingCode} Updated`,
          message: `Your pickup status changed from ${pickup.status} to ${input.status}.`,
          link: `/pickups/${pickup.id}`,
        },
        tx
      );

      await auditRepository.create(
        {
          actorId: user.id,
          actorRole: user.role,
          action: 'PICKUP_STATUS_UPDATED',
          entityType: 'PickupRequest',
          entityId: pickup.id,
          details: { fromStatus: pickup.status, toStatus: input.status },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );

      return result;
    });

    return updated;
  },

  async listCollectionCenterRequests(
    user: AuthenticatedUser,
    filters: { status?: PickupStatus; includeUnassigned?: boolean },
    pagination: { skip: number; take: number }
  ) {
    if (!user.collectionCenterId) {
      throw new ForbiddenError('Collection center profile is required.');
    }

    const where: Prisma.PickupRequestWhereInput = {
      ...(filters.status ? { status: filters.status } : {}),
      OR: [
        { collectionCenterId: user.collectionCenterId },
        ...(filters.includeUnassigned !== false
          ? [{ collectionCenterId: null, status: PickupStatus.PENDING }]
          : []),
      ],
    };

    return pickupRepository.findMany({
      where,
      skip: pagination.skip,
      take: pagination.take,
    });
  },

  async acceptPickupRequest(
    user: AuthenticatedUser,
    pickupId: string,
    input: { notes?: string; scheduledDate?: string },
    meta: RequestMeta
  ) {
    if (!user.collectionCenterId) {
      throw new ForbiddenError('Collection center profile is required.');
    }

    const pickup = await pickupRepository.findById(pickupId);
    if (!pickup) {
      throw new NotFoundError('Pickup request not found.');
    }

    if (
      pickup.collectionCenterId &&
      pickup.collectionCenterId !== user.collectionCenterId
    ) {
      throw new ForbiddenError('This pickup is assigned to another collection center.');
    }

    if (pickup.status !== PickupStatus.PENDING) {
      throw new BadRequestError(`Cannot accept pickup in ${pickup.status} status.`);
    }

    const targetStatus = input.scheduledDate ? PickupStatus.SCHEDULED : PickupStatus.ACCEPTED;

    const updated = await prisma.$transaction(async (tx) => {
      const result = await pickupRepository.updateStatusInTx(tx, {
        pickupId: pickup.id,
        fromStatus: pickup.status,
        toStatus: targetStatus,
        changedById: user.id,
        reason: 'Accepted by collection center',
        data: {
          collectionCenter: { connect: { id: user.collectionCenterId! } },
          ...(input.scheduledDate ? { scheduledDate: new Date(input.scheduledDate) } : {}),
          ...(input.notes ? { notes: input.notes } : {}),
        },
      });

      await notificationRepository.create(
        {
          userId: pickup.citizenId,
          type: NotificationType.PICKUP_UPDATE,
          title: `Pickup ${pickup.trackingCode} Accepted`,
          message: input.scheduledDate
            ? `Your pickup was accepted and scheduled for ${new Date(input.scheduledDate).toLocaleDateString()}.`
            : 'Your pickup request has been accepted by the collection center.',
          link: `/pickups/${pickup.id}`,
        },
        tx
      );

      await auditRepository.create(
        {
          actorId: user.id,
          actorRole: user.role,
          action: 'PICKUP_ACCEPTED',
          entityType: 'PickupRequest',
          entityId: pickup.id,
          details: { collectionCenterId: user.collectionCenterId, targetStatus },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );

      return result;
    });

    return updated;
  },

  async rejectPickupRequest(
    user: AuthenticatedUser,
    pickupId: string,
    input: { reason: string },
    meta: RequestMeta
  ) {
    if (!user.collectionCenterId) {
      throw new ForbiddenError('Collection center profile is required.');
    }

    const pickup = await pickupRepository.findById(pickupId);
    if (!pickup) {
      throw new NotFoundError('Pickup request not found.');
    }

    if (
      pickup.collectionCenterId &&
      pickup.collectionCenterId !== user.collectionCenterId
    ) {
      throw new ForbiddenError('This pickup is assigned to another collection center.');
    }

    if (pickup.status !== PickupStatus.PENDING) {
      throw new BadRequestError(`Cannot reject pickup in ${pickup.status} status.`);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const result = await pickupRepository.updateStatusInTx(tx, {
        pickupId: pickup.id,
        fromStatus: pickup.status,
        toStatus: PickupStatus.REJECTED,
        changedById: user.id,
        reason: input.reason,
        data: {
          collectionCenter: { connect: { id: user.collectionCenterId! } },
          rejectionReason: input.reason,
        },
      });

      await notificationRepository.create(
        {
          userId: pickup.citizenId,
          type: NotificationType.PICKUP_UPDATE,
          title: `Pickup ${pickup.trackingCode} Rejected`,
          message: `Your pickup request was rejected: ${input.reason}`,
          link: `/pickups/${pickup.id}`,
        },
        tx
      );

      await auditRepository.create(
        {
          actorId: user.id,
          actorRole: user.role,
          action: 'PICKUP_REJECTED',
          entityType: 'PickupRequest',
          entityId: pickup.id,
          details: { reason: input.reason },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );

      return result;
    });

    return updated;
  },

  async schedulePickupRequest(
    user: AuthenticatedUser,
    pickupId: string,
    input: {
      scheduledDate: string;
      staffName?: string;
      staffPhone?: string;
      vehicleNumber?: string;
      staffUserId?: string;
      notes?: string;
    },
    meta: RequestMeta
  ) {
    if (!user.collectionCenterId) {
      throw new ForbiddenError('Collection center profile is required.');
    }

    const pickup = await pickupRepository.findById(pickupId);
    if (!pickup) {
      throw new NotFoundError('Pickup request not found.');
    }

    if (pickup.collectionCenterId !== user.collectionCenterId) {
      throw new ForbiddenError('This pickup is not assigned to your collection center.');
    }

    const allowedInitial: PickupStatus[] = [
      PickupStatus.ACCEPTED,
      PickupStatus.SCHEDULED,
      PickupStatus.ASSIGNED,
    ];
    if (!allowedInitial.includes(pickup.status)) {
      throw new BadRequestError(`Cannot schedule pickup in ${pickup.status} status.`);
    }

    const hasStaff = Boolean(input.staffName && input.staffPhone);
    const nextStatus = hasStaff ? PickupStatus.ASSIGNED : PickupStatus.SCHEDULED;

    const updated = await prisma.$transaction(async (tx) => {
      if (hasStaff) {
        await tx.pickupAssignment.updateMany({
          where: { pickupRequestId: pickup.id, isActive: true },
          data: { isActive: false },
        });

        await tx.pickupAssignment.create({
          data: {
            pickupRequestId: pickup.id,
            staffUserId: input.staffUserId ?? null,
            staffName: input.staffName!,
            staffPhone: input.staffPhone!,
            vehicleNumber: input.vehicleNumber ?? null,
            assignedById: user.id,
            notes: input.notes ?? null,
          },
        });
      }

      const result = await pickupRepository.updateStatusInTx(tx, {
        pickupId: pickup.id,
        fromStatus: pickup.status,
        toStatus: nextStatus,
        changedById: user.id,
        reason: hasStaff
          ? `Scheduled and assigned to ${input.staffName}`
          : 'Pickup scheduled',
        data: {
          scheduledDate: new Date(input.scheduledDate),
          ...(input.notes ? { notes: input.notes } : {}),
        },
      });

      await notificationRepository.create(
        {
          userId: pickup.citizenId,
          type: NotificationType.ASSIGNMENT,
          title: `Pickup ${pickup.trackingCode} Scheduled`,
          message: hasStaff
            ? `Scheduled for ${new Date(input.scheduledDate).toLocaleDateString()} with staff ${input.staffName} (${input.staffPhone}).`
            : `Scheduled for ${new Date(input.scheduledDate).toLocaleDateString()}.`,
          link: `/pickups/${pickup.id}`,
        },
        tx
      );

      await auditRepository.create(
        {
          actorId: user.id,
          actorRole: user.role,
          action: 'PICKUP_SCHEDULED',
          entityType: 'PickupRequest',
          entityId: pickup.id,
          details: {
            scheduledDate: input.scheduledDate,
            staffName: input.staffName ?? null,
          },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx
      );

      return result;
    });

    return updated;
  },
};
