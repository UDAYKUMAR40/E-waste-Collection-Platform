import { PickupStatus, UserRole } from '@prisma/client';

export const PUBLIC_REGISTRATION_ROLES: UserRole[] = [
  UserRole.CITIZEN,
  UserRole.COLLECTION_CENTER,
  UserRole.RECYCLER,
  UserRole.ORGANIZATION,
];

export const ALL_ROLES: UserRole[] = [
  UserRole.CITIZEN,
  UserRole.COLLECTION_CENTER,
  UserRole.RECYCLER,
  UserRole.ORGANIZATION,
  UserRole.ADMIN,
];

/**
 * Valid pickup status transitions.
 * Enforces lifecycle integrity across citizens, collection centers, recyclers, and admins.
 */
export const ALLOWED_PICKUP_TRANSITIONS: Record<PickupStatus, PickupStatus[]> = {
  [PickupStatus.PENDING]: [
    PickupStatus.ACCEPTED,
    PickupStatus.REJECTED,
    PickupStatus.CANCELLED,
  ],
  [PickupStatus.ACCEPTED]: [
    PickupStatus.SCHEDULED,
    PickupStatus.ASSIGNED,
    PickupStatus.CANCELLED,
  ],
  [PickupStatus.REJECTED]: [],
  [PickupStatus.SCHEDULED]: [
    PickupStatus.ASSIGNED,
    PickupStatus.IN_TRANSIT,
    PickupStatus.CANCELLED,
  ],
  [PickupStatus.ASSIGNED]: [
    PickupStatus.IN_TRANSIT,
    PickupStatus.COLLECTED,
    PickupStatus.CANCELLED,
  ],
  [PickupStatus.IN_TRANSIT]: [
    PickupStatus.COLLECTED,
    PickupStatus.CANCELLED,
  ],
  [PickupStatus.COLLECTED]: [
    PickupStatus.DELIVERED_TO_RECYCLER,
  ],
  [PickupStatus.DELIVERED_TO_RECYCLER]: [],
  [PickupStatus.CANCELLED]: [],
};
