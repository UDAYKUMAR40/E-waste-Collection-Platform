import { z } from 'zod';
import { ApprovalStatus, CreditTransactionStatus, PickupStatus, Prisma, RecyclingStatus, UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { AppError, BadRequestError, ForbiddenError } from '@/lib/errors';
import { web, ok, parseBody } from '../http';
import {
  and, creditRates, humanize, iso, isoDate, lastMonths, num, pickupInclude, pickupScope, recordWeightKg, round,
  stat, webPickup, webPickupStatus,
} from '../mappers';
import { getSettings } from '../settings';
import { creditRowsFor } from './epr';
import { complianceRows } from './organizations';

type Months = ReturnType<typeof lastMonths>;

interface Scope {
  pickup: Prisma.PickupRequestWhereInput;
  record: Prisma.RecyclingRecordWhereInput;
}

function scopeFor(user: { id: string; role: UserRole; collectionCenterId?: string; recyclerId?: string; organizationId?: string }): Scope {
  switch (user.role) {
    case UserRole.COLLECTION_CENTER:
      return {
        pickup: { collectionCenterId: user.collectionCenterId ?? '__none__' },
        record: { collectionCenterId: user.collectionCenterId ?? '__none__' },
      };
    case UserRole.RECYCLER:
      return {
        pickup: { recyclingRecords: { some: { recyclerId: user.recyclerId ?? '__none__' } } },
        record: { recyclerId: user.recyclerId ?? '__none__' },
      };
    case UserRole.ORGANIZATION:
      return {
        pickup: { organizationId: user.organizationId ?? '__none__' },
        record: { pickupRequest: { organizationId: user.organizationId ?? '__none__' } },
      };
    case UserRole.CITIZEN:
      return { pickup: { citizenId: user.id }, record: { pickupRequest: { citizenId: user.id } } };
    default:
      return { pickup: {}, record: {} };
  }
}

/** collected / recycled / credits per month for a scope. */
async function monthly(months: Months, scope: Scope) {
  const first = months[0].start;
  const [pickups, recs, rates, settings] = await Promise.all([
    prisma.pickupRequest.findMany({
      where: { AND: [scope.pickup, { collectedAt: { gte: first } }] },
      select: { collectedAt: true, actualWeightKg: true, estimatedWeightKg: true },
      take: 5000,
    }),
    prisma.recyclingRecord.findMany({
      where: { AND: [scope.record, { status: RecyclingStatus.COMPLETED, completedAt: { gte: first } }] },
      include: { weightVerification: true },
      take: 5000,
    }),
    creditRates(),
    getSettings(),
  ]);

  return months.map((m) => {
    const collected = pickups
      .filter((p) => p.collectedAt && p.collectedAt >= m.start && p.collectedAt < m.end)
      .reduce((s, p) => s + (num(p.actualWeightKg) || num(p.estimatedWeightKg)), 0);
    const inMonth = recs.filter((r) => r.completedAt && r.completedAt >= m.start && r.completedAt < m.end);
    const recycled = inMonth.reduce((s, r) => s + recordWeightKg(r), 0);
    const credits = inMonth.reduce((s, r) => s + recordWeightKg(r) * (rates.get(r.categoryId) ?? settings.creditPerKg), 0);
    return {
      month: m.label,
      collected: round(collected),
      recycled: round(recycled),
      credits: round(credits),
      rate: collected > 0 ? `${Math.round((recycled / collected) * 100)}%` : '—',
    };
  });
}

const trendChart = (rows: { month: string; collected: number; recycled: number }[]) => ({
  key: 'trend',
  title: 'Monthly e-waste (kg)',
  type: 'area',
  xKey: 'month',
  series: [
    { key: 'collected', label: 'Collected' },
    { key: 'recycled', label: 'Recycled' },
  ],
  data: rows.map((r) => ({ month: r.month, collected: r.collected, recycled: r.recycled })),
});

const creditsChart = (rows: { month: string; credits: number }[]) => ({
  key: 'credits',
  title: 'Credits per month',
  type: 'bar',
  xKey: 'month',
  series: [{ key: 'credits', label: 'Credits' }],
  data: rows.map((r) => ({ month: r.month, credits: r.credits })),
});

async function mixChart(scope: Scope) {
  const pickups = await prisma.pickupRequest.findMany({
    where: scope.pickup,
    select: { actualWeightKg: true, estimatedWeightKg: true, category: { select: { name: true } } },
    take: 5000,
  });
  const byCat = new Map<string, number>();
  for (const p of pickups) {
    byCat.set(p.category.name, (byCat.get(p.category.name) ?? 0) + (num(p.actualWeightKg) || num(p.estimatedWeightKg)));
  }
  return {
    key: 'mix',
    title: 'E-waste by category (kg)',
    type: 'pie',
    xKey: 'name',
    series: [{ key: 'value', label: 'Weight (kg)' }],
    data: [...byCat.entries()].map(([name, value]) => ({ name, value: round(value) })),
  };
}

async function verifiedKg(record: Prisma.RecyclingRecordWhereInput): Promise<number> {
  const recs = await prisma.recyclingRecord.findMany({
    where: { AND: [record, { status: RecyclingStatus.COMPLETED }] },
    include: { weightVerification: true },
    take: 5000,
  });
  return recs.reduce((s, r) => s + recordWeightKg(r), 0);
}

// ---------------------------------------------------------------- dashboards
web.any('GET', '/reports/dashboard', async (ctx) => {
  const user = ctx.user;
  const months = lastMonths(6);
  const scope = scopeFor(user);
  const approved =
    (user.role === UserRole.COLLECTION_CENTER && user.collectionCenterApproval === ApprovalStatus.APPROVED) ||
    (user.role === UserRole.RECYCLER && user.recyclerApproval === ApprovalStatus.APPROVED) ||
    user.role === UserRole.CITIZEN ||
    user.role === UserRole.ORGANIZATION ||
    user.role === UserRole.ADMIN;

  // Recent activity
  const recentPickups = async () => {
    const rows = await prisma.pickupRequest.findMany({
      where: pickupScope(user),
      include: pickupInclude,
      orderBy: { createdAt: 'desc' },
      take: 5,
    });
    return {
      title: user.role === UserRole.RECYCLER ? 'Recent shipments' : 'Recent pickups',
      items: rows.map((p) => ({
        id: p.trackingCode,
        title: `${p.trackingCode} · ${p.category.name}`,
        subtitle: `${p.pickupAddress}, ${p.city}`,
        status: webPickupStatus(p),
        date: isoDate(p.preferredDate ?? p.createdAt),
      })),
    };
  };

  if (user.role === UserRole.CITIZEN) {
    const all = await prisma.pickupRequest.findMany({ where: scope.pickup, include: pickupInclude, take: 500 });
    const mapped = all.map(webPickup);
    const active = mapped.filter((p) => !['Completed', 'Rejected', 'Cancelled'].includes(p.status)).length;
    const kg = mapped.reduce((s, p) => s + (p.status === 'Completed' ? p.verifiedWeight ?? 0 : 0), 0);
    const credits = (await creditRowsFor(user.id, user.role)).reduce((s, r) => s + r.credits, 0);
    return ok(ctx.request, {
      stats: [
        stat('total', 'Total pickups', mapped.length, 'Truck'),
        stat('active', 'Active requests', active, 'Activity'),
        stat('kg', 'Kg recycled', round(kg), 'Recycle'),
        stat('credits', 'Credits earned', round(credits), 'Coins'),
      ],
      charts: [await mixChart(scope)],
      activity: await recentPickups(),
    });
  }

  if (user.role === UserRole.COLLECTION_CENTER) {
    const mine = user.collectionCenterId ?? '__none__';
    const [newReq, scheduled, completed, stored, rows, mix] = await Promise.all([
      approved ? prisma.pickupRequest.count({ where: { status: PickupStatus.PENDING, OR: [{ collectionCenterId: null }, { collectionCenterId: mine }] } }) : 0,
      prisma.pickupRequest.count({ where: { collectionCenterId: mine, status: { in: [PickupStatus.SCHEDULED, PickupStatus.ASSIGNED, PickupStatus.IN_TRANSIT] } } }),
      prisma.pickupRequest.count({ where: { collectionCenterId: mine, status: { in: [PickupStatus.COLLECTED, PickupStatus.DELIVERED_TO_RECYCLER] } } }),
      prisma.pickupRequest.aggregate({ where: { collectionCenterId: mine, status: PickupStatus.COLLECTED }, _sum: { actualWeightKg: true, estimatedWeightKg: true } }),
      monthly(months, scope),
      mixChart(scope),
    ]);
    const stored_kg = num(stored._sum.actualWeightKg) || num(stored._sum.estimatedWeightKg);
    return ok(ctx.request, {
      stats: [
        stat('new', 'New requests', newReq, 'Inbox'),
        stat('scheduled', 'Scheduled', scheduled, 'CalendarClock'),
        stat('completed', 'Collected', completed, 'CheckCheck'),
        stat('inventory', 'In storage (kg)', round(stored_kg), 'Boxes'),
      ],
      charts: [trendChart(rows), mix],
      activity: await recentPickups(),
    });
  }

  if (user.role === UserRole.RECYCLER) {
    const mine = user.recyclerId ?? '__none__';
    const [incoming, awaiting, kg, rows, credits] = await Promise.all([
      approved ? prisma.pickupRequest.count({ where: { status: PickupStatus.DELIVERED_TO_RECYCLER, recyclingRecords: { none: {} } } }) : 0,
      prisma.recyclingRecord.count({ where: { recyclerId: mine, status: { in: [RecyclingStatus.RECEIVED, RecyclingStatus.IN_PROGRESS] } } }),
      verifiedKg({ recyclerId: mine }),
      monthly(months, scope),
      creditRowsFor(user.id, user.role, null, user.recyclerId),
    ]);
    return ok(ctx.request, {
      stats: [
        stat('incoming', 'Incoming shipments', incoming, 'PackageOpen'),
        stat('awaiting', 'Awaiting weight check', awaiting, 'Scale'),
        stat('kg', 'Kg recycled', round(kg), 'Recycle'),
        stat('credits', 'Credits issued', round(credits.reduce((s, r) => s + r.credits, 0)), 'Coins'),
      ],
      charts: [trendChart(rows), creditsChart(rows)],
      activity: await recentPickups(),
    });
  }

  if (user.role === UserRole.ORGANIZATION) {
    const org = await prisma.organization.findUnique({ where: { userId: user.id } });
    const orgId = org?.id ?? '__none__';
    const [kg, txs, quarters, mix] = await Promise.all([
      verifiedKg(scope.record),
      prisma.ePRCreditTransaction.findMany({
        where: { organizationId: orgId, transactionType: 'VERIFIED' },
        orderBy: { createdAt: 'desc' },
        take: 500,
        include: { recyclingRecord: { include: { category: { select: { name: true } } } } },
      }),
      org ? complianceRows(org.id, num(org.eprTargetKg)) : Promise.resolve([]),
      mixChart(scope),
    ]);
    const approvedCredits = txs.filter((t) => t.status === CreditTransactionStatus.APPROVED).reduce((s, t) => s + num(t.creditsEarned), 0);
    const perMonth = months.map((m) => ({
      month: m.label,
      credits: round(
        txs
          .filter((t) => t.status !== CreditTransactionStatus.REJECTED && t.status !== CreditTransactionStatus.REVOKED && t.createdAt >= m.start && t.createdAt < m.end)
          .reduce((s, t) => s + num(t.creditsEarned), 0)
      ),
    }));
    return ok(ctx.request, {
      stats: [
        stat('kg', 'Kg contributed', round(kg), 'Recycle'),
        stat('credits', 'Credits approved', round(approvedCredits), 'Coins'),
        stat('target', 'Annual target (kg)', round(num(org?.eprTargetKg)), 'Target'),
        stat('compliant', 'Compliant quarters', `${quarters.filter((q) => q.status === 'Compliant').length}/${quarters.length}`, 'ShieldCheck'),
      ],
      charts: [creditsChart(perMonth), mix],
      activity: {
        title: 'Recent credit transactions',
        items: txs.slice(0, 5).map((t) => ({
          id: t.transactionCode,
          title: `${t.transactionCode} · ${t.recyclingRecord.category.name}`,
          subtitle: `${round(num(t.creditsEarned))} credits · ${round(num(t.eligibleWeightKg))} kg`,
          status: t.status === CreditTransactionStatus.APPROVED ? 'Issued' : t.status === CreditTransactionStatus.PENDING_APPROVAL ? 'Pending' : 'Rejected',
          date: isoDate(t.createdAt),
        })),
      },
    });
  }

  // ADMIN
  const [users, pickups, kg, pOrg, pCc, pRec, pTx, rows, logs] = await Promise.all([
    prisma.user.count(),
    prisma.pickupRequest.count(),
    verifiedKg({}),
    prisma.organization.count({ where: { approvalStatus: ApprovalStatus.PENDING } }),
    prisma.collectionCenter.count({ where: { approvalStatus: ApprovalStatus.PENDING } }),
    prisma.recycler.count({ where: { approvalStatus: ApprovalStatus.PENDING } }),
    prisma.ePRCreditTransaction.count({ where: { transactionType: 'VERIFIED', status: CreditTransactionStatus.PENDING_APPROVAL } }),
    monthly(months, scope),
    prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 5, include: { actor: { select: { fullName: true } } } }),
  ]);
  return ok(ctx.request, {
    stats: [
      stat('users', 'Total users', users, 'Users'),
      stat('pickups', 'Pickup requests', pickups, 'ClipboardList'),
      stat('kg', 'Kg recycled', round(kg), 'Recycle'),
      stat('approvals', 'Pending approvals', pOrg + pCc + pRec + pTx, 'BadgeCheck'),
    ],
    charts: [trendChart(rows), creditsChart(rows)],
    activity: {
      title: 'Recent audit entries',
      items: logs.map((l) => ({
        id: l.id,
        title: humanize(l.action),
        subtitle: `${l.actor?.fullName ?? 'System'} · ${l.entityType}`,
        status: null,
        date: iso(l.createdAt),
      })),
    },
  });
});

// ---------------------------------------------------------------- reports (center / recycler / admin)
const REPORT_ROLE: Record<string, UserRole> = {
  center: UserRole.COLLECTION_CENTER,
  recycler: UserRole.RECYCLER,
  admin: UserRole.ADMIN,
};

web.roles('GET', '/reports/:type', [UserRole.COLLECTION_CENTER, UserRole.RECYCLER, UserRole.ADMIN], async (ctx) => {
  const type = ctx.params.type;
  if (!REPORT_ROLE[type]) throw new BadRequestError('Unknown report type.');
  if (REPORT_ROLE[type] !== ctx.user.role) throw new ForbiddenError('This report is not available for your role.');

  const range = ctx.query.get('range') === '3m' ? 3 : 6;
  const rows = await monthly(lastMonths(range), scopeFor(ctx.user));
  const total = (k: 'collected' | 'recycled' | 'credits') => rows.reduce((s, r) => s + r[k], 0);
  return ok(ctx.request, {
    type,
    stats: [
      stat('collected', 'Collected (kg)', round(total('collected')), 'Boxes'),
      stat('recycled', 'Recycled (kg)', round(total('recycled')), 'Recycle'),
      stat('credits', 'Credits issued', round(total('credits')), 'Coins'),
    ],
    chart: trendChart(rows),
    rows,
  });
});

// ---------------------------------------------------------------- public
web.public('GET', '/public/stats', async (ctx) => {
  const [kg, completed, centers, recs, rates, settings] = await Promise.all([
    verifiedKg({}),
    prisma.recyclingRecord.count({ where: { status: RecyclingStatus.COMPLETED } }),
    prisma.collectionCenter.count({ where: { approvalStatus: ApprovalStatus.APPROVED } }),
    prisma.recyclingRecord.findMany({ where: { status: RecyclingStatus.COMPLETED }, include: { weightVerification: true }, take: 5000 }),
    creditRates(),
    getSettings(),
  ]);
  const credits = recs.reduce((s, r) => s + recordWeightKg(r) * (rates.get(r.categoryId) ?? settings.creditPerKg), 0);
  return ok(ctx.request, [
    { key: 'kg', label: 'Kilograms recycled', value: round(kg) },
    { key: 'credits', label: 'EPR credits issued', value: round(credits) },
    { key: 'pickups', label: 'Pickups completed', value: completed },
    { key: 'centers', label: 'Verified collection centers', value: centers },
  ]);
});

const contactBody = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(120),
  email: z.string().trim().email('Enter a valid email address').max(200),
  subject: z.string().trim().min(3, 'Add a subject').max(200),
  message: z.string().trim().min(10, 'Write at least 10 characters').max(5000),
});

web.public('POST', '/contact', async (ctx) => {
  const v = await parseBody(ctx, contactBody);
  await prisma.contactMessage.create({ data: v });
  return ok(ctx.request, {}, 201);
});

void and;
void AppError;
