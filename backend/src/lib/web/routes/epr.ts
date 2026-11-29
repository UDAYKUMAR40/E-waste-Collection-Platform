import { CreditTransactionStatus, RecyclingStatus, UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';
import { web, ok, list, WebCtx } from '../http';
import { creditRates, creditTxStatus, isoDate, num, rateOf, recordWeightKg, round, stat } from '../mappers';
import { getSettings } from '../settings';

/**
 * Credit model used by the web app
 *  - Organizations: credits are EPRCreditTransaction rows (created when recycling completes, approved by an admin).
 *  - Citizens / recyclers: credits are derived from COMPLETED recycling records x the active EPR rule (credits/kg),
 *    plus any manual admin adjustments.
 */

export interface CreditRow {
  id: string;
  date: string | null;
  reference: string;
  category: string;
  weightKg: number;
  credits: number;
  status: string;
}

const recordInclude = {
  category: { select: { id: true, name: true } },
  weightVerification: true,
  pickupRequest: { select: { trackingCode: true, citizenId: true, organizationId: true } },
  recycler: { select: { userId: true, facilityName: true } },
} as const;

/** Credit rows for the logged-in (or given) user. */
export async function creditRowsFor(userId: string, role: UserRole, orgId?: string | null, recyclerId?: string | null): Promise<CreditRow[]> {
  const [rates, settings] = await Promise.all([creditRates(), getSettings()]);
  const rows: CreditRow[] = [];

  if (role === UserRole.ORGANIZATION) {
    const txs = await prisma.ePRCreditTransaction.findMany({
      where: { organizationId: orgId ?? '__none__', transactionType: 'VERIFIED' },
      orderBy: { createdAt: 'desc' },
      take: 500,
      include: { recyclingRecord: { include: { category: { select: { name: true } }, pickupRequest: { select: { trackingCode: true } } } } },
    });
    for (const t of txs) {
      rows.push({
        id: t.transactionCode,
        date: isoDate(t.createdAt),
        reference: t.recyclingRecord.pickupRequest.trackingCode,
        category: t.recyclingRecord.category.name,
        weightKg: num(t.eligibleWeightKg),
        credits: num(t.creditsEarned),
        status: creditTxStatus(t.status),
      });
    }
  } else {
    const where =
      role === UserRole.RECYCLER
        ? { status: RecyclingStatus.COMPLETED, recyclerId: recyclerId ?? '__none__' }
        : role === UserRole.CITIZEN
          ? { status: RecyclingStatus.COMPLETED, pickupRequest: { citizenId: userId } }
          : { status: RecyclingStatus.COMPLETED };
    const recs = await prisma.recyclingRecord.findMany({
      where,
      orderBy: { completedAt: 'desc' },
      take: 500,
      include: recordInclude,
    });
    for (const r of recs) {
      const kg = recordWeightKg(r);
      rows.push({
        id: `CR-${r.batchCode}`,
        date: isoDate(r.completedAt ?? r.updatedAt),
        reference: r.pickupRequest.trackingCode,
        category: r.category.name,
        weightKg: kg,
        credits: round(kg * (rates.get(r.categoryId) ?? settings.creditPerKg)),
        status: 'Issued',
      });
    }
    if (role === UserRole.CITIZEN || role === UserRole.RECYCLER) {
      const adjustments = await prisma.creditAdjustment.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
      for (const a of adjustments) {
        rows.push({
          id: `ADJ-${a.id.slice(0, 6).toUpperCase()}`,
          date: isoDate(a.createdAt),
          reference: 'Admin adjustment',
          category: a.reason,
          weightKg: 0,
          credits: num(a.credits),
          status: 'Issued',
        });
      }
    }
  }
  return rows;
}

async function ctxCredits(ctx: WebCtx): Promise<CreditRow[]> {
  return creditRowsFor(ctx.user.id, ctx.user.role, ctx.user.organizationId, ctx.user.recyclerId);
}

web.roles('GET', '/epr/credits', [UserRole.CITIZEN, UserRole.RECYCLER, UserRole.ORGANIZATION, UserRole.ADMIN], async (ctx) => {
  let rows = await ctxCredits(ctx);
  const q = ctx.query.get('search')?.trim().toLowerCase();
  if (q) rows = rows.filter((r) => `${r.id} ${r.reference} ${r.category}`.toLowerCase().includes(q));
  const status = ctx.query.get('status');
  if (status && status !== 'All') rows = rows.filter((r) => r.status === status);
  return list(ctx.request, rows);
});

web.roles('GET', '/epr/summary', [UserRole.CITIZEN, UserRole.RECYCLER, UserRole.ADMIN], async (ctx) => {
  const rows = await ctxCredits(ctx);
  const total = rows.reduce((s, r) => s + r.credits, 0);
  const weight = rows.reduce((s, r) => s + r.weightKg, 0);
  const pickups = new Set(rows.filter((r) => r.weightKg > 0).map((r) => r.reference)).size;
  return ok(ctx.request, [
    stat('total', 'Total credits', round(total), 'Coins'),
    stat('pickups', 'Pickups credited', pickups, 'ClipboardList'),
    stat('weight', 'Verified weight (kg)', round(weight), 'Scale'),
  ]);
});

web.roles('GET', '/epr/organization-summary', [UserRole.ORGANIZATION], async (ctx) => {
  const org = await prisma.organization.findUnique({ where: { userId: ctx.user.id } });
  const rows = await ctxCredits(ctx);
  const approved = rows.filter((r) => r.status === 'Issued').reduce((s, r) => s + r.credits, 0);
  const pending = rows.filter((r) => r.status === 'Pending').reduce((s, r) => s + r.credits, 0);
  const verifiedKg = rows.filter((r) => r.status === 'Issued').reduce((s, r) => s + r.weightKg, 0);
  const target = num(org?.eprTargetKg);
  const progress = target > 0 ? `${Math.min(100, Math.round((verifiedKg / target) * 100))}%` : '—';
  return ok(ctx.request, [
    stat('available', 'Credits approved', round(approved), 'Coins'),
    stat('pending', 'Awaiting approval', round(pending), 'Clock'),
    stat('target', 'Annual target (kg)', round(target), 'Target'),
    stat('progress', 'Target progress', progress, 'TrendingUp'),
  ]);
});

web.roles('GET', '/epr/transactions', [UserRole.ORGANIZATION, UserRole.ADMIN], async (ctx) => {
  const txs = await prisma.ePRCreditTransaction.findMany({
    where: {
      transactionType: 'VERIFIED',
      ...(ctx.user.role === UserRole.ORGANIZATION ? { organizationId: ctx.user.organizationId ?? '__none__' } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 500,
    include: { recyclingRecord: { include: { recycler: { select: { facilityName: true } } } } },
  });
  let rows = txs.map((t) => ({
    id: t.transactionCode,
    date: isoDate(t.createdAt),
    type: 'Earned',
    counterparty: t.recyclingRecord.recycler.facilityName,
    credits: num(t.creditsEarned),
    amountInr: null as number | null,
    status:
      t.status === CreditTransactionStatus.APPROVED
        ? 'Completed'
        : t.status === CreditTransactionStatus.REJECTED || t.status === CreditTransactionStatus.REVOKED
          ? 'Rejected'
          : 'Pending',
  }));
  const status = ctx.query.get('status');
  if (status && status !== 'All') rows = rows.filter((r) => status.split(',').includes(r.status));
  const q = ctx.query.get('search')?.trim().toLowerCase();
  if (q) rows = rows.filter((r) => `${r.id} ${r.counterparty}`.toLowerCase().includes(q));
  return list(ctx.request, rows);
});

// The platform has no credit marketplace: credits are earned through verified recycling only.
web.roles('POST', '/epr/purchase', [UserRole.ORGANIZATION], async () => {
  throw new AppError(
    'Buying credits is not available. EPR credits are earned from verified recycling of your e-waste.',
    501,
    'NOT_IMPLEMENTED'
  );
});

void rateOf;
