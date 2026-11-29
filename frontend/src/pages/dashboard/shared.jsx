// Columns, filters and small modals shared by several role pages.
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { z } from 'zod';
import Modal from '../../components/Modal';
import Button from '../../components/Button';
import StatusBadge from '../../components/StatusBadge';
import { Input, Textarea } from '../../components/FormField';
import { pickupService, recyclingService, eprService, adminService } from '../../services';
import { weightSchema } from '../../utils/schemas';
import { formatDate, formatKg, formatNumber } from '../../utils/format';

export const PICKUP_STATUSES = ['All', 'Requested', 'Accepted', 'Scheduled', 'Collected', 'Received', 'Verified', 'Completed', 'Rejected', 'Cancelled'];

export const idCol = { key: 'id', header: 'Request ID', render: (r) => <span className="font-semibold text-deep">{r.id}</span> };
export const statusCol = { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} />, exportValue: (r) => r.status };

export const pickupColumns = {
  citizen: [
    idCol,
    { key: 'category', header: 'Category' },
    { key: 'itemCount', header: 'Items' },
    { key: 'estimatedWeight', header: 'Est. weight', render: (r) => formatKg(r.estimatedWeight) },
    { key: 'preferredDate', header: 'Pickup date', render: (r) => formatDate(r.preferredDate) },
    statusCol,
  ],
  center: [
    idCol,
    { key: 'citizenName', header: 'Citizen' },
    { key: 'category', header: 'Category' },
    { key: 'estimatedWeight', header: 'Est. weight', render: (r) => formatKg(r.estimatedWeight) },
    { key: 'address', header: 'Address' },
    { key: 'preferredDate', header: 'Date', render: (r) => formatDate(r.preferredDate) },
    statusCol,
  ],
  recycler: [
    idCol,
    { key: 'centerName', header: 'Collection center' },
    { key: 'category', header: 'Category' },
    { key: 'estimatedWeight', header: 'Est. weight', render: (r) => formatKg(r.estimatedWeight) },
    { key: 'verifiedWeight', header: 'Verified weight', render: (r) => (r.verifiedWeight ? formatKg(r.verifiedWeight) : 'Not verified') },
    statusCol,
  ],
};

export const userColumns = [
  { key: 'name', header: 'Name', render: (r) => <div><p className="font-medium">{r.name}</p><p className="text-xs text-muted">{r.email}</p></div>, exportValue: (r) => r.name },
  { key: 'role', header: 'Role', render: (r) => <span className="capitalize">{r.role}</span> },
  { key: 'phone', header: 'Phone' },
  { key: 'joinedOn', header: 'Joined', render: (r) => formatDate(r.joinedOn) },
  statusCol,
];

// Row actions for user tables (admin): activate / suspend.
export const userActions = (row) => {
  const set = (status, msg) => async () => { await adminService.setUserStatus(row.id, status); return msg; };
  if (row.role === 'admin') return [];
  if (row.status === 'Active')
    return [{ label: 'Suspend', variant: 'danger', confirm: { title: `Suspend ${row.name}?`, text: 'They will lose access until you reactivate the account.' }, run: set('Suspended', `${row.name} suspended`) }];
  return [{ label: row.status === 'Pending' ? 'Approve' : 'Reactivate', variant: 'primary', confirm: { title: `Activate ${row.name}?`, text: 'This account will be able to log in and use the platform.' }, run: set('Active', `${row.name} activated`) }];
};

// ---- Modal: choose a pickup time (collection center) ----
export function ScheduleModal({ row, onClose, onDone }) {
  const [when, setWhen] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!when) return toast.error('Choose a date and time');
    setBusy(true);
    try { await pickupService.updateStatus(row.id, { status: 'Scheduled', scheduledAt: when }); toast.success(`${row.id} scheduled`); onDone(); }
    catch (e) { toast.error(e.message); setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={`Schedule ${row.id}`} size="sm"
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Confirm schedule</Button></>}>
      <p className="mb-3 text-sm text-muted">{row.citizenName} · {row.category} · {row.address}</p>
      <label className="label" htmlFor="when">Pickup date and time</label>
      <input id="when" type="datetime-local" className="input" value={when} onChange={(e) => setWhen(e.target.value)} />
    </Modal>
  );
}

// ---- Modal: verify the weight of a received shipment (recycler) ----
export function WeightModal({ row, onClose, onDone }) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(weightSchema), defaultValues: { verifiedWeight: row.estimatedWeight, remarks: '' },
  });
  const submit = async (v) => {
    try { await recyclingService.verifyWeight(row.id, v); toast.success(`Weight verified for ${row.id}`); onDone(); }
    catch (e) { toast.error(e.message); }
  };
  return (
    <Modal open onClose={onClose} title={`Verify weight · ${row.id}`}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={isSubmitting} onClick={handleSubmit(submit)}>Save verified weight</Button></>}>
      <div className="mb-4 rounded-md bg-canvas p-3 text-sm">
        <p className="font-medium">{row.category} · {row.itemCount} items</p>
        <p className="text-xs text-muted">Estimated by citizen: {formatKg(row.estimatedWeight)}</p>
      </div>
      <div className="space-y-4">
        <Input label="Verified weight (kg)" type="number" step="0.1" error={errors.verifiedWeight?.message} hint="Credits are issued from this weight." {...register('verifiedWeight')} />
        <Textarea label="Remarks (optional)" rows={2} {...register('remarks')} />
      </div>
    </Modal>
  );
}

// ---- Modal: buy EPR credits (organization) ----
const buySchema = z.object({ credits: z.coerce.number().int().min(100, 'Minimum purchase is 100 credits') });
export function BuyCreditsModal({ onClose, onDone }) {
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(buySchema), defaultValues: { credits: 500 } });
  const credits = Number(watch('credits')) || 0;
  const submit = async (v) => {
    try { await eprService.purchase(v); toast.success('Purchase request submitted'); onDone(); }
    catch (e) { toast.error(e.message); }
  };
  return (
    <Modal open onClose={onClose} title="Buy EPR credits" size="sm"
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={isSubmitting} onClick={handleSubmit(submit)}>Place order</Button></>}>
      <Input label="Credits to buy" type="number" step="100" error={errors.credits?.message} {...register('credits')} />
      <p className="mt-3 text-sm text-muted">Estimated cost: <b className="text-ink">₹{formatNumber(credits * 80)}</b> at ₹80 per credit. The final price is confirmed by the recycler.</p>
    </Modal>
  );
}

// ---- Modal: admin adjusts a credit balance ----
const adjustSchema = z.object({ credits: z.coerce.number().refine((n) => n !== 0, 'Enter a non-zero amount'), reason: z.string().min(5, 'Add a short reason for the audit log') });
export function AdjustModal({ row, onClose, onDone }) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(adjustSchema), defaultValues: { credits: '', reason: '' } });
  const submit = async (v) => {
    try { await adminService.adjustCredits(row.id, v); toast.success(`Balance updated for ${row.holder}`); onDone(); }
    catch (e) { toast.error(e.message); }
  };
  return (
    <Modal open onClose={onClose} title={`Adjust credits · ${row.holder}`} size="sm"
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={isSubmitting} onClick={handleSubmit(submit)}>Apply adjustment</Button></>}>
      <div className="space-y-4">
        <Input label="Credits to add (use a minus to remove)" type="number" step="any" error={errors.credits?.message} {...register('credits')} />
        <Textarea label="Reason" rows={2} error={errors.reason?.message} {...register('reason')} />
      </div>
    </Modal>
  );
}

// Button + modal combo for the organization "Buy credits" header action.
export function BuyCreditsButton({ onDone }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Buy credits</Button>
      {open && <BuyCreditsModal onClose={() => setOpen(false)} onDone={() => { setOpen(false); onDone(); }} />}
    </>
  );
}
