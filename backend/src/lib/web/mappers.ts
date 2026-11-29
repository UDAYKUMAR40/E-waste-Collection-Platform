import {
  ApprovalStatus,
  PickupStatus,
  Prisma,
  RecyclingStatus,
  UserRole,
  VerificationStatus,
} from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { NotFoundError } from '@/lib/errors';
import type { AuthenticatedUser } from '@/middleware/auth';

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
export const num = (v: unknown): number => (v === null || v === undefined ? 0 : Number(v));
export const round = (n: number, d = 2): number => Number(n.toFixed(d));
export const iso = (d?: Date | null): string | null => (d ? d.toISOString() : null);
export const isoDate = (d?: Date | null): string | null => (d ? d.toISOString().slice(0, 10) : null);
export const shortRef = (prefix: string, id: string): string =>
  `${prefix}-${id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;

export function parseList(value: string | null | undefined): string[] {
  if (!value) return [];
  return value
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s && s.toLowerCase() !== 'all');
}

export function stat(key: string, label: string, value: number | string, icon: string) {
  return { key, label, value, icon };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/** The last `n` calendar months, oldest first. */
export function lastMonths(n: number) {
  const out: { key: string; label: string; start: Date; end: Date }[] = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i -= 1) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
    out.push({ key: monthKey(start), label: MONTHS[start.getMonth()], start, end });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Roles & users
// ---------------------------------------------------------------------------
export const ROLE_TO_WEB: Record<UserRole, string> = {
  CITIZEN: 'citizen',
  COLLECTION_CENTER: 'center',
  RECYCLER: 'recycler',
  ORGANIZATION: 'organization',
  ADMIN: 'admin',
};

export const ROLE_FROM_WEB: Record<string, UserRole> = {
  citizen: UserRole.CITIZEN,
  center: UserRole.COLLECTION_CENTER,
  recycler: UserRole.RECYCLER,
  organization: UserRole.ORGANIZATION,
  admin: UserRole.ADMIN,
};

export const userInclude = {
  organization: true,
  collectionCenter: true,
  recycler: true,
} satisfies Prisma.UserInclude;

export type UserWithProfiles = Prisma.UserGetPayload<{ include: typeof userInclude }>;

export function approvalOf(u: UserWithProfiles): ApprovalStatus | null {
  return (
    u.organization?.approvalStatus ??
    u.collectionCenter?.approvalStatus ??
    u.recycler?.approvalStatus ??
    null
  );
}

export function webUserStatus(u: UserWithProfiles): 'Active' | 'Pending' | 'Suspended' {
  if (!u.isActive) return 'Suspended';
  const approval = approvalOf(u);
  if (approval === ApprovalStatus.PENDING) return 'Pending';
  if (approval === ApprovalStatus.REJECTED || approval === ApprovalStatus.SUSPENDED) return 'Suspended';
  return 'Active';
}

export function webUser(u: UserWithProfiles) {
  return {
    id: u.id,
    name: u.fullName,
    email: u.email,
    phone: u.phone ?? '',
    role: ROLE_TO_WEB[u.role],
    status: webUserStatus(u),
    joinedOn: isoDate(u.createdAt),
    address: u.address ?? '',
    organizationName: u.organization?.companyName ?? u.collectionCenter?.name ?? u.recycler?.facilityName ?? null,
  };
}

export async function loadUser(id: string): Promise<UserWithProfiles> {
  const user = await prisma.user.findUnique({ where: { id }, include: userInclude });
  if (!user) throw new NotFoundError('User not found.');
  return user;
}

// ---------------------------------------------------------------------------
// Pickups: the frontend sees ONE "pickup" that spans the backend's PickupRequest
// and its RecyclingRecord. These helpers translate between the two models.
// ---------------------------------------------------------------------------
export const pickupInclude = {
  citizen: { select: { id: true, fullName: true, email: true } },
  category: { select: { id: true, name: true, code: true } },
  collectionCenter: { select: { id: true, name: true } },
  organization: { select: { id: true, companyName: true } },
  recyclingRecords: {
    orderBy: { createdAt: 'desc' as const },
    take: 1,
    include: {
      recycler: { select: { id: true, facilityName: true } },
      weightVerification: true,
    },
  },
} satisfies Prisma.PickupRequestInclude;

export type PickupFull = Prisma.PickupRequestGetPayload<{ include: typeof pickupInclude }>;

export const FLOW = ['Requested', 'Accepted', 'Scheduled', 'Collected', 'Received', 'Verified', 'Completed'];

export function webPickupStatus(p: {
  status: PickupStatus;
  recyclingRecords?: { status: RecyclingStatus }[];
}): string {
  const rec = p.recyclingRecords?.[0];
  if (rec) {
    switch (rec.status) {
      case RecyclingStatus.RECEIVED:
      case RecyclingStatus.IN_PROGRESS:
        return 'Received';
      case RecyclingStatus.VERIFIED:
        return 'Verified';
      case RecyclingStatus.COMPLETED:
        return 'Completed';
      case RecyclingStatus.REJECTED:
        return 'Rejected';
      default:
        break;
    }
  }
  switch (p.status) {
    case PickupStatus.PENDING:
      return 'Requested';
    case PickupStatus.ACCEPTED:
      return 'Accepted';
    case PickupStatus.REJECTED:
      return 'Rejected';
    case PickupStatus.SCHEDULED:
    case PickupStatus.ASSIGNED:
    case PickupStatus.IN_TRANSIT:
      return 'Scheduled';
    case PickupStatus.COLLECTED:
    case PickupStatus.DELIVERED_TO_RECYCLER:
      return 'Collected';
    case PickupStatus.CANCELLED:
      return 'Cancelled';
    default:
      return 'Requested';
  }
}

export function verifiedWeightOf(p: PickupFull): number | null {
  const v = p.recyclingRecords[0]?.weightVerification;
  return v && v.verificationStatus === VerificationStatus.VERIFIED ? num(v.verifiedWeightKg) : null;
}

export function webPickup(p: PickupFull) {
  const rec = p.recyclingRecords[0];
  return {
    id: p.trackingCode,
    citizenId: p.citizenId,
    citizenName: p.citizen.fullName,
    category: p.category.name,
    itemCount: p.quantity,
    estimatedWeight: num(p.estimatedWeightKg),
    verifiedWeight: verifiedWeightOf(p),
    address: `${p.pickupAddress}, ${p.city}`,
    preferredDate: isoDate(p.preferredDate),
    notes: p.notes ?? '',
    status: webPickupStatus(p),
    centerName: p.collectionCenter?.name ?? null,
    recyclerName: rec?.recycler.facilityName ?? null,
    organizationName: p.organization?.companyName ?? null,
    scheduledAt: iso(p.scheduledDate),
    createdAt: iso(p.createdAt),
  };
}

/** Pickups are shown to the frontend by tracking code; the raw uuid also works. */
export async function findPickupByRef(ref: string) {
  const pickup = await prisma.pickupRequest.findFirst({
    where: { OR: [{ trackingCode: ref }, { id: ref }] },
    include: pickupInclude,
  });
  if (!pickup) throw new NotFoundError('Pickup request not found.');
  return pickup;
}

const NONE: Prisma.PickupRequestWhereInput = { id: '__none__' };
const NO_RECORD: Prisma.PickupRequestWhereInput = { recyclingRecords: { none: {} } };

/** Which pickups a given user may see. */
export function pickupScope(user: AuthenticatedUser): Prisma.PickupRequestWhereInput {
  switch (user.role) {
    case UserRole.CITIZEN:
      return { citizenId: user.id };
    case UserRole.ORGANIZATION:
      return { OR: [{ citizenId: user.id }, { organizationId: user.organizationId ?? '__none__' }] };
    case UserRole.COLLECTION_CENTER:
      if (!user.collectionCenterId || user.collectionCenterApproval !== ApprovalStatus.APPROVED) return NONE;
      return {
        OR: [
          { collectionCenterId: user.collectionCenterId },
          { status: PickupStatus.PENDING, collectionCenterId: null },
        ],
      };
    case UserRole.RECYCLER:
      if (!user.recyclerId || user.recyclerApproval !== ApprovalStatus.APPROVED) return NONE;
      return {
        OR: [
          { status: PickupStatus.DELIVERED_TO_RECYCLER, ...NO_RECORD },
          { recyclingRecords: { some: { recyclerId: user.recyclerId } } },
        ],
      };
    default:
      return {};
  }
}

/** Translate frontend status names (e.g. "Collected,Received") into a Prisma filter. */
export function statusWhere(statuses: string[], role: UserRole): Prisma.PickupRequestWhereInput | null {
  const ors: Prisma.PickupRequestWhereInput[] = [];
  for (const s of statuses) {
    switch (s) {
      case 'Requested':
        ors.push({ status: PickupStatus.PENDING });
        break;
      case 'Accepted':
        ors.push({ status: PickupStatus.ACCEPTED });
        break;
      case 'Scheduled':
        ors.push({
          status: { in: [PickupStatus.SCHEDULED, PickupStatus.ASSIGNED, PickupStatus.IN_TRANSIT] },
        });
        break;
      case 'Collected':
        ors.push(
          role === UserRole.RECYCLER
            ? { status: PickupStatus.DELIVERED_TO_RECYCLER, ...NO_RECORD }
            : {
                status: { in: [PickupStatus.COLLECTED, PickupStatus.DELIVERED_TO_RECYCLER] },
                ...NO_RECORD,
              }
        );
        break;
      case 'Received':
        ors.push({
          recyclingRecords: {
            some: { status: { in: [RecyclingStatus.RECEIVED, RecyclingStatus.IN_PROGRESS] } },
          },
        });
        break;
      case 'Verified':
        ors.push({ recyclingRecords: { some: { status: RecyclingStatus.VERIFIED } } });
        break;
      case 'Completed':
        ors.push({ recyclingRecords: { some: { status: RecyclingStatus.COMPLETED } } });
        break;
      case 'Rejected':
        ors.push({ status: PickupStatus.REJECTED });
        ors.push({ recyclingRecords: { some: { status: RecyclingStatus.REJECTED } } });
        break;
      case 'Cancelled':
        ors.push({ status: PickupStatus.CANCELLED });
        break;
      default:
        break;
    }
  }
  return ors.length ? { OR: ors } : null;
}

export function pickupSearchWhere(search: string | null): Prisma.PickupRequestWhereInput | null {
  const q = search?.trim();
  if (!q) return null;
  return {
    OR: [
      { trackingCode: { contains: q, mode: 'insensitive' } },
      { itemDescription: { contains: q, mode: 'insensitive' } },
      { pickupAddress: { contains: q, mode: 'insensitive' } },
      { city: { contains: q, mode: 'insensitive' } },
      { category: { name: { contains: q, mode: 'insensitive' } } },
      { citizen: { fullName: { contains: q, mode: 'insensitive' } } },
    ],
  };
}

export function and(...parts: (Prisma.PickupRequestWhereInput | null | undefined)[]): Prisma.PickupRequestWhereInput {
  const real = parts.filter((p): p is Prisma.PickupRequestWhereInput => !!p);
  return real.length ? { AND: real } : {};
}

// ---------------------------------------------------------------------------
// EPR credit helpers
// ---------------------------------------------------------------------------
/** credits per kg (incl. recovery bonus) by category id, from the active EPR rules. */
export async function creditRates(): Promise<Map<string, number>> {
  const now = new Date();
  const rules = await prisma.ePRCreditRule.findMany({
    where: {
      isActive: true,
      effectiveFrom: { lte: now },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: now } }],
    },
    orderBy: { effectiveFrom: 'asc' },
  });
  const map = new Map<string, number>();
  for (const r of rules) map.set(r.categoryId, num(r.creditsPerKg) * num(r.recoveryBonusFactor));
  return map;
}

export const rateOf = (rates: Map<string, number>, categoryId: string): number => rates.get(categoryId) ?? 1;

export function creditTxStatus(status: string): 'Issued' | 'Pending' | 'Rejected' {
  if (status === 'APPROVED') return 'Issued';
  if (status === 'REJECTED' || status === 'REVOKED') return 'Rejected';
  return 'Pending';
}

/** Verified weight (kg) of a completed record, or its received weight as a fallback. */
export function recordWeightKg(rec: {
  receivedWeightKg: unknown;
  weightVerification: { verifiedWeightKg: unknown } | null;
}): number {
  return rec.weightVerification ? num(rec.weightVerification.verifiedWeightKg) : num(rec.receivedWeightKg);
}

export function humanize(action: string): string {
  const s = action.toLowerCase().replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
