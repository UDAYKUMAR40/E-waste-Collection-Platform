import { z } from 'zod';
import { PickupStatus, RecyclingStatus, UserRole, NotificationType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { pickupService } from '@/services/pickup.service';
import { recyclingService } from '@/services/recycling.service';
import { eprService } from '@/services/epr.service';
import { requireApprovedEntity } from '@/middleware/auth';
import { AppError, BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '@/lib/errors';
import { web, ok, list, parseBody, WebCtx } from '../http';
import {
  FLOW, and, creditRates, findPickupByRef, iso, isoDate, num, parseList, pickupInclude, pickupScope,
  pickupSearchWhere, rateOf, round, statusWhere, webPickup, webPickupStatus,
} from '../mappers';
import { notifyApproved, notifyUser } from '../notify';
import { getSettings } from '../settings';

const ALL_PICKUP_ROLES = [
  UserRole.CITIZEN, UserRole.ORGANIZATION, UserRole.COLLECTION_CENTER, UserRole.RECYCLER, UserRole.ADMIN,
];

async function listPickups(ctx: WebCtx) {
  const where = and(
    pickupScope(ctx.user),
    statusWhere(parseList(ctx.query.get('status')), ctx.user.role),
    pickupSearchWhere(ctx.query.get('search'))
  );
  const rows = await prisma.pickupRequest.findMany({
    where,
    include: pickupInclude,
    orderBy: { createdAt: 'desc' },
    take: 500,
  });
  return list(ctx.request, rows.map(webPickup));
}

web.roles('GET', '/pickups', ALL_PICKUP_ROLES, listPickups);
// Recycling lists are the same "pickup + recycling record" objects, scoped by role.
web.roles('GET', '/recycling', [UserRole.RECYCLER, UserRole.ORGANIZATION, UserRole.ADMIN], listPickups);

// ---------------------------------------------------------------- create
const createBody = z.object({
  category: z.string().trim().min(1, 'Choose an e-waste category'),
  itemCount: z.coerce.number().int().min(1).max(10000).default(1),
  estimatedWeight: z.coerce.number().positive('Enter an estimated weight').max(100000),
  address: z.string().trim().min(5, 'Enter the full pickup address').max(300),
  city: z.string().trim().min(2, 'Enter the city').max(100),
  state: z.string().trim().min(2, 'Enter the state').max(100),
  postalCode: z.string().trim().min(3, 'Enter the PIN code').max(20),
  preferredDate: z.string().trim().optional(),
  notes: z.string().trim().max(1000).optional(),
});

web.roles('POST', '/pickups', [UserRole.CITIZEN, UserRole.ORGANIZATION, UserRole.ADMIN], async (ctx) => {
  requireApprovedEntity(ctx.user);
  const v = await parseBody(ctx, createBody);
  const settings = await getSettings();
  if (v.estimatedWeight < settings.minPickupWeight) {
    throw new AppError(`Minimum pickup weight is ${settings.minPickupWeight} kg.`, 400, 'VALIDATION_ERROR');
  }

  const category = await prisma.eWasteCategory.findFirst({
    where: { name: { equals: v.category, mode: 'insensitive' }, isActive: true },
  });
  if (!category) throw new BadRequestError(`Unknown e-waste category "${v.category}".`);

  let preferredDate: string | undefined;
  if (v.preferredDate) {
    const d = new Date(`${v.preferredDate.slice(0, 10)}T00:00:00.000Z`);
    if (Number.isNaN(d.getTime())) throw new BadRequestError('Preferred date is not valid.');
    preferredDate = d.toISOString();
  }

  const created = await pickupService.createPickup(
    ctx.user,
    {
      categoryId: category.id,
      itemDescription: `${v.itemCount} item(s) – ${category.name}`,
      estimatedWeightKg: v.estimatedWeight,
      quantity: v.itemCount,
      pickupAddress: v.address,
      city: v.city,
      state: v.state,
      postalCode: v.postalCode,
      preferredDate,
      notes: v.notes,
    },
    ctx.meta
  );

  await notifyApproved('COLLECTION_CENTER', {
    title: 'New pickup request',
    message: `${created.trackingCode}: ${v.itemCount} item(s), about ${v.estimatedWeight} kg of ${category.name}.`,
  });

  return ok(ctx.request, webPickup(await findPickupByRef(created.id)), 201);
});

// ---------------------------------------------------------------- status changes
const statusBody = z.object({
  status: z.enum(['Accepted', 'Rejected', 'Scheduled', 'Collected', 'Cancelled']),
  scheduledAt: z.string().trim().optional(),
  reason: z.string().trim().max(500).optional(),
});

web.roles('PATCH', '/pickups/:id/status', [UserRole.CITIZEN, UserRole.COLLECTION_CENTER, UserRole.ADMIN], async (ctx) => {
  requireApprovedEntity(ctx.user);
  const v = await parseBody(ctx, statusBody);
  const pickup = await findPickupByRef(ctx.params.id);

  switch (v.status) {
    case 'Cancelled':
      await pickupService.updatePickupStatus(
        ctx.user, pickup.id, { status: PickupStatus.CANCELLED, reason: v.reason ?? 'Cancelled by requester' }, ctx.meta
      );
      break;
    case 'Accepted':
      await pickupService.acceptPickupRequest(ctx.user, pickup.id, {}, ctx.meta);
      break;
    case 'Rejected':
      await pickupService.rejectPickupRequest(
        ctx.user, pickup.id, { reason: v.reason?.trim() || 'Declined by the collection center' }, ctx.meta
      );
      break;
    case 'Scheduled': {
      const when = v.scheduledAt ? new Date(v.scheduledAt) : null;
      if (!when || Number.isNaN(when.getTime())) {
        throw new AppError('Choose a valid date and time.', 400, 'VALIDATION_ERROR');
      }
      await pickupService.schedulePickupRequest(ctx.user, pickup.id, { scheduledDate: when.toISOString() }, ctx.meta);
      break;
    }
    case 'Collected': {
      if (pickup.status === PickupStatus.SCHEDULED) {
        await pickupService.updatePickupStatus(
          ctx.user, pickup.id, { status: PickupStatus.IN_TRANSIT, reason: 'Collector on the way' }, ctx.meta
        );
      }
      await pickupService.updatePickupStatus(
        ctx.user,
        pickup.id,
        {
          status: PickupStatus.COLLECTED,
          actualWeightKg: num(pickup.actualWeightKg) || num(pickup.estimatedWeightKg),
          reason: v.reason ?? 'Collected by the collection center',
        },
        ctx.meta
      );
      break;
    }
    default:
      throw new BadRequestError('Unsupported status.');
  }

  return ok(ctx.request, webPickup(await findPickupByRef(pickup.id)));
});

// ---------------------------------------------------------------- tracking timeline
web.roles('GET', '/pickups/:id/tracking', ALL_PICKUP_ROLES, async (ctx) => {
  const found = await findPickupByRef(ctx.params.id);
  await pickupService.getPickupById(ctx.user, found.id); // authorisation check (throws 403/404)

  const history = await prisma.pickupStatusHistory.findMany({
    where: { pickupRequestId: found.id },
    orderBy: { createdAt: 'asc' },
  });
  const at = (statuses: PickupStatus[]) => history.find((h) => statuses.includes(h.toStatus))?.createdAt ?? null;
  const rec = found.recyclingRecords[0];
  const status = webPickupStatus(found);
  const center = found.collectionCenter?.name ?? 'a collection center';

  if (status === 'Rejected' || status === 'Cancelled') {
    const finalAt = at([PickupStatus.REJECTED, PickupStatus.CANCELLED]);
    return ok(ctx.request, {
      pickup: webPickup(found),
      timeline: [
        { status: 'Requested', note: 'Pickup request submitted', done: true, at: iso(found.createdAt) },
        {
          status,
          note: found.rejectionReason ?? (status === 'Cancelled' ? 'Cancelled by the requester' : 'Rejected'),
          done: true,
          at: iso(finalAt),
        },
      ],
    });
  }

  const times: Record<string, Date | null> = {
    Requested: found.createdAt,
    Accepted: at([PickupStatus.ACCEPTED, PickupStatus.SCHEDULED, PickupStatus.ASSIGNED]),
    Scheduled: at([PickupStatus.SCHEDULED, PickupStatus.ASSIGNED]),
    Collected: found.collectedAt ?? at([PickupStatus.COLLECTED]),
    Received: rec?.receivedAt ?? null,
    Verified: rec?.weightVerification?.verifiedAt ?? null,
    Completed: rec?.completedAt ?? null,
  };
  const notes: Record<string, string> = {
    Requested: 'Pickup request submitted',
    Accepted: `Accepted by ${center}`,
    Scheduled: found.scheduledDate ? `Pickup slot confirmed for ${found.scheduledDate.toDateString()}` : 'Pickup slot confirmed',
    Collected: 'E-waste collected from the pickup address',
    Received: `Received at ${rec?.recycler.facilityName ?? 'the recycling facility'}`,
    Verified: 'Weight verified at the recycler',
    Completed: 'Recycling completed and credits issued',
  };
  const idx = FLOW.indexOf(status);
  return ok(ctx.request, {
    pickup: webPickup(found),
    timeline: FLOW.map((s, i) => ({
      status: s,
      note: i <= idx ? notes[s] : 'Waiting',
      done: i <= idx,
      at: i <= idx ? iso(times[s]) : null,
    })),
  });
});

// ---------------------------------------------------------------- collection center inventory
function inventoryRow(p: Awaited<ReturnType<typeof findPickupByRef>>) {
  return {
    id: p.trackingCode,
    category: p.category.name,
    items: p.quantity,
    weightKg: num(p.actualWeightKg) || num(p.estimatedWeightKg),
    status: p.status === PickupStatus.COLLECTED ? 'In storage' : 'Dispatched',
    updatedOn: isoDate(p.updatedAt),
  };
}

web.roles('GET', '/centers/inventory', [UserRole.COLLECTION_CENTER], async (ctx) => {
  requireApprovedEntity(ctx.user);
  const statuses = parseList(ctx.query.get('status'));
  const rows = await prisma.pickupRequest.findMany({
    where: and(
      {
        collectionCenterId: ctx.user.collectionCenterId ?? '__none__',
        status: { in: [PickupStatus.COLLECTED, PickupStatus.DELIVERED_TO_RECYCLER] },
      },
      pickupSearchWhere(ctx.query.get('search'))
    ),
    include: pickupInclude,
    orderBy: { updatedAt: 'desc' },
    take: 500,
  });
  const mapped = rows.map(inventoryRow).filter((r) => !statuses.length || statuses.includes(r.status));
  return list(ctx.request, mapped);
});

web.roles('PATCH', '/centers/inventory/:id/dispatch', [UserRole.COLLECTION_CENTER], async (ctx) => {
  requireApprovedEntity(ctx.user);
  const pickup = await findPickupByRef(ctx.params.id);
  if (pickup.collectionCenterId !== ctx.user.collectionCenterId) throw new NotFoundError('Inventory batch not found.');
  if (pickup.status !== PickupStatus.COLLECTED) throw new ConflictError('This batch has already been dispatched.');

  await pickupService.updatePickupStatus(
    ctx.user, pickup.id, { status: PickupStatus.DELIVERED_TO_RECYCLER, reason: 'Dispatched to recycler' }, ctx.meta
  );
  await notifyApproved('RECYCLER', {
    title: 'Incoming shipment',
    message: `${pickup.trackingCode} (${pickup.category.name}, ${num(pickup.actualWeightKg) || num(pickup.estimatedWeightKg)} kg) was dispatched to recyclers.`,
    type: NotificationType.RECYCLING_UPDATE,
  });
  return ok(ctx.request, inventoryRow(await findPickupByRef(pickup.id)));
});

// ---------------------------------------------------------------- recycler workflow
function ownRecord(pickup: Awaited<ReturnType<typeof findPickupByRef>>, recyclerId?: string) {
  const rec = pickup.recyclingRecords[0];
  if (!rec) throw new ConflictError('This shipment has not been received yet.');
  if (rec.recyclerId !== recyclerId) throw new ForbiddenError('This shipment belongs to another recycler.');
  return rec;
}

web.roles('PATCH', '/recycling/:id/receive', [UserRole.RECYCLER], async (ctx) => {
  requireApprovedEntity(ctx.user);
  const pickup = await findPickupByRef(ctx.params.id);
  if (pickup.recyclingRecords.length) throw new ConflictError('This shipment has already been received.');
  if (pickup.status !== PickupStatus.DELIVERED_TO_RECYCLER && pickup.status !== PickupStatus.COLLECTED) {
    throw new ConflictError('This shipment is not ready to be received.');
  }
  await recyclingService.createRecord(
    ctx.user,
    { pickupRequestId: pickup.id, receivedWeightKg: num(pickup.actualWeightKg) || num(pickup.estimatedWeightKg) },
    ctx.meta
  );
  await notifyUser(pickup.citizenId, {
    title: `${pickup.trackingCode} received`,
    message: 'Your e-waste has arrived at the recycling facility.',
    type: NotificationType.RECYCLING_UPDATE,
  });
  return ok(ctx.request, webPickup(await findPickupByRef(pickup.id)));
});

const verifyBody = z.object({
  verifiedWeight: z.coerce.number().positive('Enter the verified weight in kg').max(100000),
  remarks: z.string().trim().max(1000).optional(),
});

web.roles('POST', '/recycling/:id/verify-weight', [UserRole.RECYCLER], async (ctx) => {
  requireApprovedEntity(ctx.user);
  const v = await parseBody(ctx, verifyBody);
  const pickup = await findPickupByRef(ctx.params.id);
  const rec = ownRecord(pickup, ctx.user.recyclerId);
  if (rec.status !== RecyclingStatus.RECEIVED && rec.status !== RecyclingStatus.IN_PROGRESS) {
    throw new ConflictError('Weight can only be verified for shipments in the "Received" state.');
  }
  await recyclingService.verifyWeight(
    ctx.user,
    { recyclingRecordId: rec.id, verifiedWeightKg: v.verifiedWeight, verificationStatus: 'VERIFIED', notes: v.remarks },
    ctx.meta
  );
  await notifyUser(pickup.citizenId, {
    title: `${pickup.trackingCode}: weight verified`,
    message: `The recycler verified ${v.verifiedWeight} kg.`,
    type: NotificationType.RECYCLING_UPDATE,
  });
  return ok(ctx.request, webPickup(await findPickupByRef(pickup.id)));
});

const completeBody = z.object({
  recoveredMaterialKg: z.coerce.number().nonnegative().optional(),
  residueWeightKg: z.coerce.number().nonnegative().optional(),
});

web.roles('POST', '/recycling/:id/complete', [UserRole.RECYCLER], async (ctx) => {
  requireApprovedEntity(ctx.user);
  const v = await parseBody(ctx, completeBody);
  const pickup = await findPickupByRef(ctx.params.id);
  const rec = ownRecord(pickup, ctx.user.recyclerId);
  if (rec.status !== RecyclingStatus.VERIFIED || !rec.weightVerification) {
    throw new ConflictError('Verify the weight before completing recycling.');
  }
  const processed = num(rec.weightVerification.verifiedWeightKg);
  await recyclingService.completeRecord(
    ctx.user,
    rec.id,
    {
      processedWeightKg: processed,
      // The UI does not collect material recovery yet: assume everything was processed unless told otherwise.
      recoveredMaterialKg: v.recoveredMaterialKg ?? processed,
      residueWeightKg: v.residueWeightKg ?? 0,
    },
    ctx.meta
  );

  // Organization-linked pickups also generate a VERIFIED credit transaction (admin approves it later).
  if (pickup.organizationId) {
    try {
      await eprService.calculateCredits(ctx.user, { recyclingRecordId: rec.id, mode: 'VERIFIED' }, ctx.meta);
    } catch (error) {
      console.error('[complete] EPR credit calculation failed', error);
    }
  }

  const [rates, settings] = await Promise.all([creditRates(), getSettings()]);
  const rate = rates.get(pickup.categoryId) ?? settings.creditPerKg;
  await notifyUser(pickup.citizenId, {
    title: `${pickup.trackingCode} recycled`,
    message: `Recycling is complete. ${round(processed * rate)} EPR credits were issued for ${processed} kg.`,
    type: NotificationType.CREDIT_UPDATE,
  });

  return ok(ctx.request, {
    pickup: webPickup(await findPickupByRef(pickup.id)),
    creditsIssued: round(processed * rate),
  });
});

void rateOf; // exported helper kept for other route modules
