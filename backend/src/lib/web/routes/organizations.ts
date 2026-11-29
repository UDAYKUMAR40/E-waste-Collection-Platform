import { CreditTransactionStatus, RecyclingStatus, UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { auditRepository } from '@/repositories/audit.repository';
import { NotFoundError, ConflictError, ForbiddenError } from '@/lib/errors';
import { web, ok, list, binary } from '../http';
import { creditRates, isoDate, num, recordWeightKg, round } from '../mappers';
import { getSettings } from '../settings';
import { notifyUser } from '../notify';
import { simplePdf } from '../pdf';

async function requireOrg(userId: string) {
  const org = await prisma.organization.findUnique({ where: { userId } });
  if (!org) throw new ForbiddenError('An organization profile is required.');
  return org;
}

web.roles('GET', '/organizations/contributions', [UserRole.ORGANIZATION], async (ctx) => {
  const org = await requireOrg(ctx.user.id);
  const [rates, settings] = await Promise.all([creditRates(), getSettings()]);
  const recs = await prisma.recyclingRecord.findMany({
    where: { status: RecyclingStatus.COMPLETED, pickupRequest: { organizationId: org.id } },
    orderBy: { completedAt: 'desc' },
    take: 500,
    include: {
      category: { select: { name: true } },
      weightVerification: true,
      recycler: { select: { facilityName: true } },
      creditTransactions: { where: { transactionType: 'VERIFIED' }, select: { creditsEarned: true } },
    },
  });
  let rows = recs.map((r) => {
    const kg = recordWeightKg(r);
    const tx = r.creditTransactions[0];
    return {
      id: `CN-${r.batchCode}`,
      date: isoDate(r.completedAt ?? r.updatedAt),
      category: r.category.name,
      weightKg: kg,
      recycler: r.recycler.facilityName,
      credits: tx ? num(tx.creditsEarned) : round(kg * (rates.get(r.categoryId) ?? settings.creditPerKg)),
    };
  });
  const q = ctx.query.get('search')?.trim().toLowerCase();
  if (q) rows = rows.filter((r) => `${r.id} ${r.category} ${r.recycler}`.toLowerCase().includes(q));
  return list(ctx.request, rows);
});

function quarterOf(d: Date) {
  const q = Math.floor(d.getMonth() / 3);
  return { key: `${d.getFullYear()}-Q${q + 1}`, year: d.getFullYear(), q };
}
const QUARTER_LABEL = ['Jan – Mar', 'Apr – Jun', 'Jul – Sep', 'Oct – Dec'];

export async function complianceRows(orgId: string, targetKgYear: number) {
  const now = new Date();
  const quarters: { key: string; year: number; q: number }[] = [];
  for (let i = 3; i >= 0; i -= 1) quarters.push(quarterOf(new Date(now.getFullYear(), now.getMonth() - i * 3, 1)));

  const txs = await prisma.ePRCreditTransaction.findMany({
    where: {
      organizationId: orgId,
      transactionType: 'VERIFIED',
      status: { in: [CreditTransactionStatus.APPROVED, CreditTransactionStatus.PENDING_APPROVAL] },
    },
    select: { createdAt: true, eligibleWeightKg: true },
  });
  const filed = await prisma.auditLog.findMany({
    where: { action: 'COMPLIANCE_REPORT_GENERATED', entityType: 'Organization', entityId: orgId },
    orderBy: { createdAt: 'desc' },
  });

  const target = round(targetKgYear / 4);
  return quarters.map((qt) => {
    const achieved = round(
      txs.filter((t) => quarterOf(t.createdAt).key === qt.key).reduce((s, t) => s + num(t.eligibleWeightKg), 0)
    );
    const ratio = target > 0 ? achieved / target : 1;
    const status = ratio >= 1 ? 'Compliant' : ratio >= 0.7 ? 'At risk' : 'Shortfall';
    const log = filed.find((f) => (f.details as { period?: string } | null)?.period === qt.key);
    return {
      id: `CR-${qt.key}`,
      period: `${QUARTER_LABEL[qt.q]} ${qt.year}`,
      target,
      achieved,
      status,
      filedOn: log ? isoDate(log.createdAt) : null,
      key: qt.key,
    };
  });
}

web.roles('GET', '/organizations/compliance', [UserRole.ORGANIZATION], async (ctx) => {
  const org = await requireOrg(ctx.user.id);
  let rows = await complianceRows(org.id, num(org.eprTargetKg));
  const status = ctx.query.get('status');
  if (status && status !== 'All') rows = rows.filter((r) => r.status === status);
  return list(ctx.request, rows.map(({ key: _k, ...r }) => r));
});

web.roles('POST', '/organizations/compliance/generate', [UserRole.ORGANIZATION], async (ctx) => {
  const org = await requireOrg(ctx.user.id);
  const period = quarterOf(new Date()).key;
  await auditRepository.create({
    actorId: ctx.user.id,
    actorRole: ctx.user.role,
    action: 'COMPLIANCE_REPORT_GENERATED',
    entityType: 'Organization',
    entityId: org.id,
    details: { period },
    ipAddress: ctx.meta.ipAddress,
    userAgent: ctx.meta.userAgent,
  });
  await notifyUser(ctx.user.id, {
    title: 'Compliance report generated',
    message: `Your compliance report for ${period} was generated from your latest verified credits.`,
  });
  return ok(ctx.request, { message: `Compliance report for ${period} generated from your latest verified credits.` }, 202);
});

// Certificates = one per EPR credit transaction (issued once an admin approves it).
web.roles('GET', '/organizations/certificates', [UserRole.ORGANIZATION], async (ctx) => {
  const org = await requireOrg(ctx.user.id);
  const txs = await prisma.ePRCreditTransaction.findMany({
    where: { organizationId: org.id, transactionType: 'VERIFIED', status: { in: [CreditTransactionStatus.APPROVED, CreditTransactionStatus.PENDING_APPROVAL] } },
    orderBy: { createdAt: 'desc' },
    take: 200,
    include: { recyclingRecord: { include: { category: { select: { name: true } } } } },
  });
  return list(
    ctx.request,
    txs.map((t) => ({
      id: t.transactionCode,
      title: `EPR credit certificate – ${t.recyclingRecord.category.name}`,
      credits: num(t.creditsEarned),
      issuedOn: isoDate(t.approvedAt ?? t.createdAt),
      status: t.status === CreditTransactionStatus.APPROVED ? 'Issued' : 'Pending',
    }))
  );
});

web.roles('GET', '/organizations/certificates/:id/download', [UserRole.ORGANIZATION], async (ctx) => {
  const org = await requireOrg(ctx.user.id);
  const tx = await prisma.ePRCreditTransaction.findFirst({
    where: { transactionCode: ctx.params.id, organizationId: org.id },
    include: { recyclingRecord: { include: { category: { select: { name: true } }, pickupRequest: { select: { trackingCode: true } } } }, rule: true },
  });
  if (!tx) throw new NotFoundError('Certificate not found.');
  if (tx.status !== CreditTransactionStatus.APPROVED) throw new ConflictError('This certificate has not been issued yet.');
  const pdf = simplePdf('EPR Credit Certificate', [
    `Certificate no: ${tx.transactionCode}`,
    `Issued to: ${org.companyName}`,
    `Registration no: ${org.registrationNumber}`,
    `Category: ${tx.recyclingRecord.category.name}`,
    `Pickup reference: ${tx.recyclingRecord.pickupRequest.trackingCode}`,
    `Verified weight: ${num(tx.eligibleWeightKg)} kg`,
    `Credits: ${num(tx.creditsEarned)}`,
    `Rule: ${tx.rule.name}`,
    `Issued on: ${isoDate(tx.approvedAt ?? tx.createdAt)}`,
    '',
    'Configurable platform credit - not an official government certificate.',
  ]);
  return binary(ctx.request, pdf, 'application/pdf', `${tx.transactionCode}.pdf`);
});
