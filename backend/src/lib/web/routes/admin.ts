import { z } from 'zod';
import { ApprovalStatus, CreditTransactionStatus, NotificationType, RecyclingStatus, UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { adminService } from '@/services/admin.service';
import { eprService } from '@/services/epr.service';
import { auditRepository } from '@/repositories/audit.repository';
import { BadRequestError, ConflictError, NotFoundError } from '@/lib/errors';
import { web, ok, list, parseBody } from '../http';
import {
  ROLE_FROM_WEB, ROLE_TO_WEB, creditRates, humanize, iso, isoDate, loadUser, num, recordWeightKg, round,
  shortRef, userInclude, webUser, webUserStatus,
} from '../mappers';
import { getSettings, saveSettings } from '../settings';
import { notifyUser } from '../notify';

const ADMIN = [UserRole.ADMIN];

// ---------------------------------------------------------------- users
web.roles('GET', '/admin/users', ADMIN, async (ctx) => {
  const role = ctx.query.get('role');
  const status = ctx.query.get('status');
  const search = ctx.query.get('search')?.trim();
  const users = await prisma.user.findMany({
    where: {
      ...(role && role !== 'All' && ROLE_FROM_WEB[role] ? { role: ROLE_FROM_WEB[role] } : {}),
      ...(search
        ? { OR: [{ fullName: { contains: search, mode: 'insensitive' } }, { email: { contains: search, mode: 'insensitive' } }] }
        : {}),
    },
    include: userInclude,
    orderBy: { createdAt: 'desc' },
    take: 500,
  });
  let rows = users.map(webUser);
  if (status && status !== 'All') rows = rows.filter((r) => r.status === status);
  return list(ctx.request, rows);
});

async function setProfileApproval(userId: string, status: ApprovalStatus, adminId: string, onlyIf?: ApprovalStatus[]) {
  const data = {
    approvalStatus: status,
    approvedAt: status === ApprovalStatus.APPROVED ? new Date() : null,
    approvedById: adminId,
    rejectionReason: null,
  };
  const where = { userId, ...(onlyIf ? { approvalStatus: { in: onlyIf } } : {}) };
  await Promise.all([
    prisma.organization.updateMany({ where, data }),
    prisma.collectionCenter.updateMany({ where, data }),
    prisma.recycler.updateMany({ where, data }),
  ]);
}

const userStatusBody = z.object({ status: z.enum(['Active', 'Suspended']) });

web.roles('PATCH', '/admin/users/:id/status', ADMIN, async (ctx) => {
  const { status } = await parseBody(ctx, userStatusBody);
  const target = await loadUser(ctx.params.id);
  if (target.role === UserRole.ADMIN) throw new ConflictError('Administrator accounts cannot be changed here.');

  if (status === 'Active') {
    await adminService.updateUserStatus(ctx.user, { userId: target.id, isActive: true }, ctx.meta);
    await setProfileApproval(target.id, ApprovalStatus.APPROVED, ctx.user.id);
  } else {
    await adminService.updateUserStatus(ctx.user, { userId: target.id, isActive: false }, ctx.meta);
    await setProfileApproval(target.id, ApprovalStatus.SUSPENDED, ctx.user.id, [ApprovalStatus.APPROVED]);
  }
  await notifyUser(target.id, {
    title: status === 'Active' ? 'Account activated' : 'Account suspended',
    message: status === 'Active' ? 'Your account is active. You can use the platform.' : 'Your account was suspended by an administrator.',
    type: NotificationType.APPROVAL_UPDATE,
  });
  return ok(ctx.request, webUser(await loadUser(target.id)));
});

// ---------------------------------------------------------------- approvals
const approvalStatus = (s: ApprovalStatus) =>
  s === ApprovalStatus.PENDING ? 'Pending' : s === ApprovalStatus.APPROVED ? 'Approved' : 'Rejected';

web.roles('GET', '/admin/approvals', ADMIN, async (ctx) => {
  const [orgs, centers, recyclers, txs] = await Promise.all([
    prisma.organization.findMany({ include: { _count: { select: { documents: true } } }, orderBy: { createdAt: 'desc' }, take: 200 }),
    prisma.collectionCenter.findMany({ include: { _count: { select: { documents: true } } }, orderBy: { createdAt: 'desc' }, take: 200 }),
    prisma.recycler.findMany({ include: { _count: { select: { documents: true } } }, orderBy: { createdAt: 'desc' }, take: 200 }),
    prisma.ePRCreditTransaction.findMany({
      where: { transactionType: 'VERIFIED', status: CreditTransactionStatus.PENDING_APPROVAL },
      include: { organization: { select: { companyName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    }),
  ]);

  let rows = [
    ...orgs.map((o) => ({ id: `ORG:${o.id}`, ref: shortRef('AP-ORG', o.id), entity: o.companyName, type: 'Organization', submittedOn: isoDate(o.createdAt), documents: o._count.documents, status: approvalStatus(o.approvalStatus) })),
    ...centers.map((c) => ({ id: `CC:${c.id}`, ref: shortRef('AP-CC', c.id), entity: c.name, type: 'Collection Center', submittedOn: isoDate(c.createdAt), documents: c._count.documents, status: approvalStatus(c.approvalStatus) })),
    ...recyclers.map((r) => ({ id: `REC:${r.id}`, ref: shortRef('AP-REC', r.id), entity: r.facilityName, type: 'Recycler', submittedOn: isoDate(r.createdAt), documents: r._count.documents, status: approvalStatus(r.approvalStatus) })),
    ...txs.map((t) => ({ id: `TX:${t.id}`, ref: shortRef('AP-CR', t.id), entity: `${t.organization.companyName} · ${round(num(t.creditsEarned))} credits`, type: 'Credit approval', submittedOn: isoDate(t.createdAt), documents: 0, status: 'Pending' })),
  ];
  const status = ctx.query.get('status');
  if (status && status !== 'All') rows = rows.filter((r) => r.status === status);
  const q = ctx.query.get('search')?.trim().toLowerCase();
  if (q) rows = rows.filter((r) => `${r.ref} ${r.entity} ${r.type}`.toLowerCase().includes(q));
  rows.sort((a, b) => String(b.submittedOn).localeCompare(String(a.submittedOn)));
  return list(ctx.request, rows);
});

const decisionBody = z.object({ decision: z.enum(['approve', 'reject']) });

web.roles('PATCH', '/admin/approvals/:id', ADMIN, async (ctx) => {
  const { decision } = await parseBody(ctx, decisionBody);
  const [kind, entityId] = ctx.params.id.split(':');
  if (!kind || !entityId) throw new BadRequestError('Invalid approval id.');
  const approve = decision === 'approve';

  if (kind === 'TX') {
    await eprService.approveOrRejectTransaction(
      ctx.user,
      entityId,
      approve
        ? { status: CreditTransactionStatus.APPROVED }
        : { status: CreditTransactionStatus.REJECTED, rejectionReason: 'Rejected by administrator' },
      ctx.meta
    );
    return ok(ctx.request, { id: ctx.params.id, status: approve ? 'Approved' : 'Rejected' });
  }

  const map = { ORG: 'ORGANIZATION', CC: 'COLLECTION_CENTER', REC: 'RECYCLER' } as const;
  const entityType = map[kind as keyof typeof map];
  if (!entityType) throw new BadRequestError('Unknown approval type.');

  const current =
    entityType === 'ORGANIZATION'
      ? await prisma.organization.findUnique({ where: { id: entityId } })
      : entityType === 'COLLECTION_CENTER'
        ? await prisma.collectionCenter.findUnique({ where: { id: entityId } })
        : await prisma.recycler.findUnique({ where: { id: entityId } });
  if (!current) throw new NotFoundError('Approval case not found.');
  if (current.approvalStatus !== ApprovalStatus.PENDING) throw new ConflictError('This case has already been decided.');

  await adminService.processApproval(
    ctx.user,
    {
      entityType,
      entityId,
      decision: approve ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED,
      rejectionReason: approve ? undefined : 'Rejected by administrator',
    },
    ctx.meta
  );
  if (approve) await prisma.user.update({ where: { id: current.userId }, data: { isActive: true } });
  return ok(ctx.request, { id: ctx.params.id, status: approve ? 'Approved' : 'Rejected' });
});

// ---------------------------------------------------------------- audit logs
web.roles('GET', '/admin/audit-logs', ADMIN, async (ctx) => {
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 500,
    include: { actor: { select: { fullName: true } } },
  });
  let rows = logs.map((l) => {
    const d = (l.details ?? {}) as Record<string, unknown>;
    const ref = (d.trackingCode ?? d.batchCode ?? d.period) as string | undefined;
    return {
      id: l.id,
      time: iso(l.createdAt),
      actor: l.actor?.fullName ?? 'System',
      action: humanize(l.action),
      target: ref ?? `${l.entityType}${l.entityId ? ` ${l.entityId.slice(0, 8)}` : ''}`,
      ip: l.ipAddress ?? '—',
    };
  });
  const q = ctx.query.get('search')?.trim().toLowerCase();
  if (q) rows = rows.filter((r) => `${r.actor} ${r.action} ${r.target}`.toLowerCase().includes(q));
  return list(ctx.request, rows);
});

// ---------------------------------------------------------------- settings
const settingsBody = z.object({
  platformName: z.string().trim().min(2, 'Enter a platform name').max(80),
  creditPerKg: z.coerce.number().positive('Must be greater than 0').max(1000),
  minPickupWeight: z.coerce.number().nonnegative().max(1000),
  allowRegistrations: z.boolean(),
  emailNotifications: z.boolean(),
  autoApproveCenters: z.boolean(),
});

web.roles('GET', '/admin/settings', ADMIN, async (ctx) => ok(ctx.request, await getSettings()));

web.roles('PUT', '/admin/settings', ADMIN, async (ctx) => {
  const v = await parseBody(ctx, settingsBody);
  const saved = await saveSettings(v);
  await auditRepository.create({
    actorId: ctx.user.id,
    actorRole: ctx.user.role,
    action: 'SETTINGS_UPDATED',
    entityType: 'PlatformSetting',
    entityId: 'platform',
    details: { ...saved },
    ipAddress: ctx.meta.ipAddress,
    userAgent: ctx.meta.userAgent,
  });
  return ok(ctx.request, saved);
});

// ---------------------------------------------------------------- credit ledger
async function ledgerRows() {
  const [users, recs, txs, adjs, rates, settings] = await Promise.all([
    prisma.user.findMany({
      where: { role: { in: [UserRole.CITIZEN, UserRole.RECYCLER, UserRole.ORGANIZATION] } },
      include: userInclude,
      orderBy: { createdAt: 'desc' },
      take: 500,
    }),
    prisma.recyclingRecord.findMany({
      where: { status: RecyclingStatus.COMPLETED },
      include: { weightVerification: true, pickupRequest: { select: { citizenId: true } }, recycler: { select: { userId: true } } },
    }),
    prisma.ePRCreditTransaction.findMany({
      where: { transactionType: 'VERIFIED', status: CreditTransactionStatus.APPROVED },
      include: { organization: { select: { userId: true } } },
    }),
    prisma.creditAdjustment.findMany(),
    creditRates(),
    getSettings(),
  ]);

  const earned = new Map<string, number>();
  const bump = (id: string, n: number) => earned.set(id, (earned.get(id) ?? 0) + n);
  for (const r of recs) {
    const credits = recordWeightKg(r) * (rates.get(r.categoryId) ?? settings.creditPerKg);
    bump(r.pickupRequest.citizenId, credits);
    bump(r.recycler.userId, credits);
  }
  for (const t of txs) bump(t.organization.userId, num(t.creditsEarned));
  for (const a of adjs) bump(a.userId, num(a.credits));

  return users.map((u) => ({
    id: u.id,
    ref: shortRef('CL', u.id),
    holder: u.fullName,
    role: ROLE_TO_WEB[u.role],
    earned: round(earned.get(u.id) ?? 0),
    status: webUserStatus(u),
  }));
}

web.roles('GET', '/admin/epr', ADMIN, async (ctx) => {
  let rows = await ledgerRows();
  const q = ctx.query.get('search')?.trim().toLowerCase();
  if (q) rows = rows.filter((r) => `${r.holder} ${r.role} ${r.ref}`.toLowerCase().includes(q));
  return list(ctx.request, rows);
});

const adjustBody = z.object({
  credits: z.coerce.number().refine((n) => n !== 0, 'Enter a non-zero amount').refine((n) => Math.abs(n) <= 1_000_000, 'Amount is too large'),
  reason: z.string().trim().min(5, 'Add a short reason for the audit log').max(300),
});

web.roles('POST', '/admin/epr/:id/adjust', ADMIN, async (ctx) => {
  const v = await parseBody(ctx, adjustBody);
  const target = await prisma.user.findUnique({ where: { id: ctx.params.id } });
  if (!target || ![UserRole.CITIZEN, UserRole.RECYCLER, UserRole.ORGANIZATION].includes(target.role as never)) {
    throw new NotFoundError('Ledger account not found.');
  }
  await prisma.creditAdjustment.create({
    data: { userId: target.id, credits: v.credits, reason: v.reason, createdById: ctx.user.id },
  });
  await auditRepository.create({
    actorId: ctx.user.id,
    actorRole: ctx.user.role,
    action: 'CREDITS_ADJUSTED',
    entityType: 'User',
    entityId: target.id,
    details: { credits: v.credits, reason: v.reason },
    ipAddress: ctx.meta.ipAddress,
    userAgent: ctx.meta.userAgent,
  });
  await notifyUser(target.id, {
    title: 'Credit balance adjusted',
    message: `An administrator adjusted your balance by ${v.credits} credits: ${v.reason}`,
    type: NotificationType.CREDIT_UPDATE,
  });
  const row = (await ledgerRows()).find((r) => r.id === target.id);
  return ok(ctx.request, row);
});
