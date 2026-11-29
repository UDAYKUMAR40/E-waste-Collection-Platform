// Maps every sidebar item (see constants/navigation.js) to its page, per role.
// Most pages are <DataPage> configurations; custom pages have their own files.
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import DataPage from '../../components/DataPage';
import StatusBadge from '../../components/StatusBadge';
import { pickupService, recyclingService, eprService, organizationService, adminService } from '../../services';
import { downloadBlob } from '../../utils/download';
import { formatDate, formatDateTime, formatKg, formatNumber } from '../../utils/format';
import RoleDashboard from './RoleDashboard';
import RequestPickup from './RequestPickup';
import Notifications from './Notifications';
import Profile from './Profile';
import Reports from './Reports';
import Settings from './Settings';
import TrackingModal from './TrackingModal';
import {
  PICKUP_STATUSES, pickupColumns, userColumns, userActions, statusCol, idCol,
  ScheduleModal, WeightModal, AdjustModal,
} from './shared';

const setStatus = (row, status, msg) => async () => { await pickupService.updateStatus(row.id, { status }); return msg; };
const statusFilter = [{ key: 'status', label: 'Status', options: PICKUP_STATUSES }];

// ---------------------------------------------------------------- CITIZEN
const citizen = {
  dashboard: <RoleDashboard />,
  'request-pickup': <RequestPickup />,
  'my-pickups': (
    <DataPage
      title="My pickups" description="Track every pickup request from booking to recycling."
      load={(p) => pickupService.list({ ...p, scope: 'mine' })}
      columns={pickupColumns.citizen} filters={statusFilter} exportName="my-pickups" searchPlaceholder="Search by ID or category"
      headerActions={<Link to="/citizen/request-pickup" className="btn-primary">New pickup</Link>}
      emptyTitle="No pickups yet" emptyText="Request your first pickup and it will show up here." emptyAction={<Link to="/citizen/request-pickup" className="btn-primary">Request pickup</Link>}
      actions={(row) => [
        { label: 'Track', modal: (props) => <TrackingModal {...props} /> },
        ...(['Requested', 'Accepted'].includes(row.status)
          ? [{ label: 'Cancel', variant: 'danger', confirm: { title: `Cancel ${row.id}?`, text: 'The collection center will be told this pickup is no longer needed.', label: 'Cancel pickup' }, run: setStatus(row, 'Cancelled', `${row.id} cancelled`) }]
          : []),
      ]}
    />
  ),
  history: (
    <DataPage
      title="Recycling history" description="Pickups that are finished, rejected or cancelled."
      load={(p) => pickupService.list({ scope: 'mine', ...p, status: p.status && p.status !== 'All' ? p.status : 'Completed,Rejected,Cancelled' })}
      columns={[...pickupColumns.citizen.slice(0, 4), { key: 'verifiedWeight', header: 'Verified weight', render: (r) => (r.verifiedWeight ? formatKg(r.verifiedWeight) : '—') }, statusCol]}
      filters={[{ key: 'status', label: 'Status', options: ['All', 'Completed', 'Rejected', 'Cancelled'] }]}
      exportName="recycling-history" emptyTitle="No history yet" emptyText="Completed pickups will be listed here."
      actions={() => [{ label: 'Details', modal: (props) => <TrackingModal {...props} /> }]}
    />
  ),
  'epr-credits': (
    <DataPage
      title="EPR credits" description="Credits you earn from verified recycling."
      statsLoad={() => eprService.summary({ scope: 'mine' })} load={(p) => eprService.credits({ ...p, scope: 'mine' })}
      columns={[
        { key: 'id', header: 'Credit ID', render: (r) => <span className="font-semibold text-deep">{r.id}</span> },
        { key: 'date', header: 'Date', render: (r) => formatDate(r.date) },
        { key: 'reference', header: 'Pickup' }, { key: 'category', header: 'Category' },
        { key: 'weightKg', header: 'Verified weight', render: (r) => formatKg(r.weightKg) },
        { key: 'credits', header: 'Credits', render: (r) => <b>{formatNumber(r.credits)}</b> },
        statusCol,
      ]}
      exportName="epr-credits" emptyTitle="No credits yet" emptyText="Credits are issued after the recycler verifies your e-waste."
    />
  ),
  notifications: <Notifications />,
  profile: <Profile />,
};

// ---------------------------------------------------------------- COLLECTION CENTER
const centerList = (status, extra) => (p) => pickupService.list({ ...p, status: p.status && p.status !== 'All' ? p.status : status, ...extra });
const center = {
  dashboard: <RoleDashboard />,
  'new-requests': (
    <DataPage
      title="New requests" description="Pickup requests waiting for a collection center."
      load={centerList('Requested')} columns={pickupColumns.center} exportName="new-requests" searchPlaceholder="Search requests"
      emptyTitle="No new requests" emptyText="New citizen requests in your area will appear here."
      actions={(row) => [
        { label: 'Accept', variant: 'primary', confirm: { title: `Accept ${row.id}?`, text: `You will collect ${row.category} from ${row.citizenName}.` }, run: setStatus(row, 'Accepted', `${row.id} accepted`) },
        { label: 'Reject', variant: 'danger', confirm: { title: `Reject ${row.id}?`, text: 'The citizen will be notified that this request can’t be collected.' }, run: setStatus(row, 'Rejected', `${row.id} rejected`) },
      ]}
    />
  ),
  accepted: (
    <DataPage
      title="Accepted requests" description="Accepted pickups that still need a time slot."
      load={centerList('Accepted')} columns={pickupColumns.center} exportName="accepted-requests"
      emptyTitle="Nothing to schedule" emptyText="Accept a request first, then schedule it here."
      actions={() => [{ label: 'Schedule', variant: 'primary', modal: (props) => <ScheduleModal {...props} /> }]}
    />
  ),
  scheduled: (
    <DataPage
      title="Scheduled pickups" description="Pickups with a confirmed slot."
      load={centerList('Scheduled')}
      columns={[...pickupColumns.center.slice(0, 5), { key: 'scheduledAt', header: 'Scheduled for', render: (r) => formatDateTime(r.scheduledAt) }, statusCol]}
      exportName="scheduled-pickups" emptyTitle="No scheduled pickups" emptyText="Scheduled pickups will be listed here."
      actions={(row) => [{ label: 'Mark collected', variant: 'primary', confirm: { title: `Mark ${row.id} as collected?`, text: 'Confirm that the items were handed over and are now with your center.' }, run: setStatus(row, 'Collected', `${row.id} marked as collected`) }]}
    />
  ),
  completed: (
    <DataPage
      title="Completed pickups" description="Pickups you have collected, including those already recycled."
      load={centerList('Collected,Received,Verified,Completed')} columns={pickupColumns.center}
      filters={[{ key: 'status', label: 'Status', options: ['All', 'Collected', 'Received', 'Verified', 'Completed'] }]}
      exportName="completed-pickups" emptyTitle="No completed pickups yet"
      actions={() => [{ label: 'Track', modal: (props) => <TrackingModal {...props} /> }]}
    />
  ),
  inventory: (
    <DataPage
      title="Inventory" description="E-waste stored at your center, grouped by category."
      load={(p) => pickupService.inventory(p)} exportName="inventory"
      filters={[{ key: 'status', label: 'Status', options: ['All', 'In storage', 'Ready to dispatch', 'Dispatched'] }]}
      columns={[
        { key: 'id', header: 'Batch', render: (r) => <span className="font-semibold text-deep">{r.id}</span> },
        { key: 'category', header: 'Category' }, { key: 'items', header: 'Items' },
        { key: 'weightKg', header: 'Weight', render: (r) => formatKg(r.weightKg) },
        { key: 'updatedOn', header: 'Updated', render: (r) => formatDate(r.updatedOn) }, statusCol,
      ]}
      emptyTitle="Inventory is empty" emptyText="Collected e-waste is added here automatically."
      actions={(row) => (row.status === 'Dispatched' ? [] : [{ label: 'Dispatch', variant: 'primary', confirm: { title: `Dispatch ${row.id}?`, text: 'This batch will be sent to the next available recycler.' }, run: async () => { await pickupService.dispatchInventory(row.id); return `${row.id} dispatched`; } }])}
    />
  ),
  reports: <Reports type="center" title="Reports" description="Collection volumes and recycling rate for your center." />,
  profile: <Profile />,
};

// ---------------------------------------------------------------- RECYCLER
const recyclerList = (status) => (p) => recyclingService.list({ ...p, status: p.status && p.status !== 'All' ? p.status : status });
const verifyAction = { label: 'Verify weight', variant: 'primary', modal: (props) => <WeightModal {...props} /> };
const recycler = {
  dashboard: <RoleDashboard />,
  incoming: (
    <DataPage
      title="Incoming waste" description="Shipments on their way from collection centers."
      load={recyclerList('Collected')} columns={pickupColumns.recycler} exportName="incoming-waste"
      emptyTitle="No incoming shipments" emptyText="Shipments dispatched to you will appear here."
      actions={(row) => [{ label: 'Mark received', variant: 'primary', confirm: { title: `Receive ${row.id}?`, text: 'Confirm that this shipment has arrived at your facility.' }, run: async () => { await recyclingService.receive(row.id); return `${row.id} received`; } }]}
    />
  ),
  received: (
    <DataPage
      title="Received materials" description="Everything that has arrived at your facility."
      load={recyclerList('Received,Verified,Completed')} columns={pickupColumns.recycler} exportName="received-materials"
      filters={[{ key: 'status', label: 'Status', options: ['All', 'Received', 'Verified', 'Completed'] }]}
      emptyTitle="Nothing received yet"
      actions={(row) => (row.status === 'Received' ? [verifyAction] : row.status === 'Verified'
        ? [{ label: 'Complete recycling', variant: 'primary', confirm: { title: `Complete recycling for ${row.id}?`, text: `EPR credits will be issued for ${formatKg(row.verifiedWeight)}.` }, run: async () => { const r = await recyclingService.complete(row.id); return `Recycling completed · ${r.data.creditsIssued} credits issued`; } }] : [])}
    />
  ),
  'weight-verification': (
    <DataPage
      title="Weight verification" description="Weigh each shipment and record the verified weight."
      load={recyclerList('Received')} columns={pickupColumns.recycler} exportName="weight-verification"
      emptyTitle="No shipments to verify" emptyText="Mark incoming shipments as received to verify their weight."
      actions={() => [verifyAction]}
    />
  ),
  records: (
    <DataPage
      title="Recycling records" description="Completed recycling jobs and credits issued."
      load={recyclerList('Completed')}
      columns={[...pickupColumns.recycler.slice(0, 4), { key: 'verifiedWeight', header: 'Credits issued', render: (r) => <b>{formatNumber(r.verifiedWeight)}</b> }, statusCol]}
      exportName="recycling-records" emptyTitle="No completed jobs yet" emptyText="Complete a verified shipment to create a record."
      actions={() => [{ label: 'Details', modal: (props) => <TrackingModal {...props} /> }]}
    />
  ),
  'epr-credits': (
    <DataPage
      title="EPR credits" description="Credits issued from the weight you verified."
      statsLoad={() => eprService.summary({})} load={(p) => eprService.credits(p)}
      columns={[
        { key: 'id', header: 'Credit ID' }, { key: 'date', header: 'Date', render: (r) => formatDate(r.date) },
        { key: 'reference', header: 'Shipment' }, { key: 'category', header: 'Category' },
        { key: 'weightKg', header: 'Weight', render: (r) => formatKg(r.weightKg) },
        { key: 'credits', header: 'Credits', render: (r) => <b>{formatNumber(r.credits)}</b> }, statusCol,
      ]}
      exportName="recycler-credits" emptyTitle="No credits issued yet"
    />
  ),
  reports: <Reports type="recycler" title="Reports" description="Processing volumes and credits issued by your facility." />,
  profile: <Profile />,
};

// ---------------------------------------------------------------- ORGANIZATION
const organization = {
  dashboard: <RoleDashboard />,
  'request-pickup': <RequestPickup />,
  pickups: (
    <DataPage
      title="My pickups" description="Pickups requested by your organization."
      load={(p) => pickupService.list(p)} columns={pickupColumns.citizen} filters={statusFilter} exportName="org-pickups"
      emptyTitle="No pickups yet" emptyText="Request a pickup and its credits will be linked to your organization."
      headerActions={<Link to="/organization/request-pickup" className="btn-primary">New pickup</Link>}
      actions={() => [{ label: 'Track', modal: (props) => <TrackingModal {...props} /> }]}
    />
  ),
  contributions: (
    <DataPage
      title="E-waste contributions" description="E-waste recycled on your behalf."
      load={(p) => organizationService.contributions(p)} exportName="contributions" searchPlaceholder="Search by category or recycler"
      columns={[
        { key: 'id', header: 'Ref', render: (r) => <span className="font-semibold text-deep">{r.id}</span> },
        { key: 'date', header: 'Date', render: (r) => formatDate(r.date) }, { key: 'category', header: 'Category' },
        { key: 'weightKg', header: 'Weight', render: (r) => formatKg(r.weightKg) }, { key: 'recycler', header: 'Recycler' },
        { key: 'credits', header: 'Credits', render: (r) => <b>{formatNumber(r.credits)}</b> },
      ]}
      emptyTitle="No contributions yet" emptyText="Contributions appear once recyclers complete work for your organization."
    />
  ),
  records: (
    <DataPage
      title="Recycling records" description="Verified recycling jobs linked to your contributions."
      load={(p) => recyclingService.list({ ...p, status: 'Completed' })} exportName="org-recycling-records"
      columns={[idCol, { key: 'category', header: 'Category' }, { key: 'recyclerName', header: 'Recycler' }, { key: 'verifiedWeight', header: 'Verified weight', render: (r) => formatKg(r.verifiedWeight) }, statusCol]}
      emptyTitle="No recycling records yet"
    />
  ),
  'epr-credits': (
    <DataPage
      title="EPR credits" description="Your credit balance and progress against the annual target."
      statsLoad={() => eprService.orgSummary()} load={(p) => eprService.credits(p)} exportName="org-epr-credits"
      columns={[
        { key: 'id', header: 'Credit ID' }, { key: 'date', header: 'Date', render: (r) => formatDate(r.date) },
        { key: 'category', header: 'Category' }, { key: 'weightKg', header: 'Weight', render: (r) => formatKg(r.weightKg) },
        { key: 'credits', header: 'Credits', render: (r) => <b>{formatNumber(r.credits)}</b> }, statusCol,
      ]}
      emptyTitle="No credits on record" emptyText="Credits appear once recycling of your e-waste is verified."
    />
  ),
  transactions: (
    <DataPage
      title="Transactions" description="Credits earned from verified recycling."
      load={(p) => eprService.transactions(p)} exportName="transactions"
      filters={[{ key: 'status', label: 'Status', options: ['All', 'Completed', 'Pending'] }]}
      columns={[
        { key: 'id', header: 'Transaction', render: (r) => <span className="font-semibold text-deep">{r.id}</span> },
        { key: 'date', header: 'Date', render: (r) => formatDate(r.date) },
        { key: 'type', header: 'Type', render: (r) => <StatusBadge status={r.type} /> }, { key: 'counterparty', header: 'Counterparty' },
        { key: 'credits', header: 'Credits', render: (r) => formatNumber(r.credits) },
        { key: 'amountInr', header: 'Amount', render: (r) => (r.amountInr ? `₹${formatNumber(r.amountInr)}` : '—') }, statusCol,
      ]}
      emptyTitle="No transactions yet"
    />
  ),
  compliance: (
    <DataPage
      title="Compliance reports" description="Quarterly EPR target versus credits achieved."
      load={(p) => organizationService.compliance(p)} exportName="compliance-reports" searchable={false}
      filters={[{ key: 'status', label: 'Status', options: ['All', 'Compliant', 'At risk', 'Shortfall'] }]}
      headerActions={({ refresh }) => (
        <button className="btn-primary" onClick={async () => { try { const r = await organizationService.generateReport(); toast.success(r.data.message); refresh(); } catch (e) { toast.error(e.message); } }}>Generate report</button>
      )}
      columns={[
        { key: 'period', header: 'Period' }, { key: 'target', header: 'Target', render: (r) => formatNumber(r.target) },
        { key: 'achieved', header: 'Achieved', render: (r) => formatNumber(r.achieved) },
        { key: 'filedOn', header: 'Filed on', render: (r) => formatDate(r.filedOn) }, statusCol,
      ]}
      emptyTitle="No reports yet"
    />
  ),
  certificates: (
    <DataPage
      title="Certificates" description="Compliance and recycling certificates issued to you."
      load={(p) => organizationService.certificates(p)} exportName="certificates"
      columns={[
        { key: 'id', header: 'Certificate no.', render: (r) => <span className="font-semibold text-deep">{r.id}</span> },
        { key: 'title', header: 'Title' }, { key: 'credits', header: 'Credits', render: (r) => formatNumber(r.credits) },
        { key: 'issuedOn', header: 'Issued', render: (r) => formatDate(r.issuedOn) }, statusCol,
      ]}
      emptyTitle="No certificates yet"
      actions={(row) => (row.status === 'Issued' ? [{ label: 'Download', immediate: true, run: async () => { const f = await organizationService.downloadCertificate(row.id); downloadBlob(f.blob, f.filename); return `${row.id} downloaded`; } }] : [])}
    />
  ),
  profile: <Profile />,
};

// ---------------------------------------------------------------- ADMIN
const roleUsers = (role) => (p) => adminService.users({ ...p, role });
const entityPage = (title, description, role, exportName) => (
  <DataPage
    title={title} description={description} load={roleUsers(role)} columns={userColumns} exportName={exportName} actions={userActions}
    filters={[{ key: 'status', label: 'Status', options: ['All', 'Active', 'Pending', 'Suspended'] }]} searchPlaceholder="Search by name or email"
    emptyTitle={`No ${title.toLowerCase()} found`}
  />
);
const admin = {
  dashboard: <RoleDashboard />,
  users: (
    <DataPage
      title="Users management" description="Every account on the platform."
      load={(p) => adminService.users(p)} columns={userColumns} actions={userActions} exportName="users" searchPlaceholder="Search by name or email"
      filters={[
        { key: 'role', label: 'Role', options: ['All', 'citizen', 'center', 'recycler', 'organization', 'admin'] },
        { key: 'status', label: 'Status', options: ['All', 'Active', 'Pending', 'Suspended'] },
      ]}
      emptyTitle="No users found"
    />
  ),
  centers: entityPage('Collection centers', 'Registered collection centers and their approval status.', 'center', 'collection-centers'),
  recyclers: entityPage('Recyclers', 'Authorised recycling facilities.', 'recycler', 'recyclers'),
  organizations: entityPage('Organizations', 'Producers and organizations with EPR obligations.', 'organization', 'organizations'),
  pickups: (
    <DataPage
      title="Pickup requests" description="All pickup requests across the platform."
      load={(p) => pickupService.list(p)} columns={[...pickupColumns.center.slice(0, 3), { key: 'centerName', header: 'Center', render: (r) => r.centerName || 'Unassigned' }, { key: 'preferredDate', header: 'Date', render: (r) => formatDate(r.preferredDate) }, statusCol]}
      filters={statusFilter} exportName="all-pickups" emptyTitle="No pickup requests"
      actions={() => [{ label: 'Track', modal: (props) => <TrackingModal {...props} /> }]}
    />
  ),
  records: (
    <DataPage
      title="Recycling records" description="Completed recycling jobs across all recyclers."
      load={(p) => recyclingService.list({ ...p, status: 'Completed' })} exportName="admin-recycling-records"
      columns={[idCol, { key: 'category', header: 'Category' }, { key: 'centerName', header: 'Center' }, { key: 'recyclerName', header: 'Recycler' }, { key: 'verifiedWeight', header: 'Verified weight', render: (r) => formatKg(r.verifiedWeight) }, statusCol]}
      emptyTitle="No recycling records"
    />
  ),
  epr: (
    <DataPage
      title="EPR credit management" description="Credit balances by account. Adjustments are written to the audit log."
      load={(p) => adminService.creditLedger(p)} exportName="credit-ledger" searchPlaceholder="Search by holder"
      columns={[
        { key: 'id', header: 'Ledger ID', render: (r) => r.ref || r.id }, { key: 'holder', header: 'Holder' },
        { key: 'role', header: 'Role', render: (r) => <span className="capitalize">{r.role}</span> },
        { key: 'earned', header: 'Credit balance', render: (r) => <b>{formatNumber(r.earned)}</b> }, statusCol,
      ]}
      emptyTitle="No ledger entries"
      actions={() => [{ label: 'Adjust', modal: (props) => <AdjustModal {...props} /> }]}
    />
  ),
  approvals: (
    <DataPage
      title="Verification & approvals" description="Review onboarding documents and weight disputes."
      load={(p) => adminService.approvals(p)} exportName="approvals"
      filters={[{ key: 'status', label: 'Status', options: ['All', 'Pending', 'Approved', 'Rejected'] }]}
      columns={[
        { key: 'id', header: 'Case', render: (r) => <span className="font-semibold text-deep">{r.ref || r.id}</span> },
        { key: 'entity', header: 'Subject' }, { key: 'type', header: 'Type' }, { key: 'documents', header: 'Documents' },
        { key: 'submittedOn', header: 'Submitted', render: (r) => formatDate(r.submittedOn) }, statusCol,
      ]}
      emptyTitle="No cases to review" emptyText="New verification requests will appear here."
      actions={(row) => (row.status !== 'Pending' ? [] : [
        { label: 'Approve', variant: 'primary', confirm: { title: `Approve ${row.entity}?`, text: 'The applicant will be notified and gain access immediately.' }, run: async () => { await adminService.decide(row.id, { decision: 'approve' }); return `${row.entity} approved`; } },
        { label: 'Reject', variant: 'danger', confirm: { title: `Reject ${row.entity}?`, text: 'The applicant will be told the request was rejected.' }, run: async () => { await adminService.decide(row.id, { decision: 'reject' }); return `${row.entity} rejected`; } },
      ])}
    />
  ),
  reports: <Reports type="admin" title="Reports & analytics" description="Platform-wide collection, recycling and credit trends." />,
  'audit-logs': (
    <DataPage
      title="Audit logs" description="A record of who did what, and when."
      load={(p) => adminService.auditLogs(p)} exportName="audit-logs" searchPlaceholder="Search actor, action or target"
      columns={[
        { key: 'time', header: 'Time', render: (r) => formatDateTime(r.time) }, { key: 'actor', header: 'Actor' },
        { key: 'action', header: 'Action' }, { key: 'target', header: 'Target' }, { key: 'ip', header: 'IP address' },
      ]}
      emptyTitle="No log entries"
    />
  ),
  settings: <Settings />,
};

export const PAGE_REGISTRY = { citizen, center, recycler, organization, admin };
// Notifications are reachable from the top-bar bell for every role.
Object.keys(PAGE_REGISTRY).forEach((role) => { PAGE_REGISTRY[role].notifications ||= <Notifications />; PAGE_REGISTRY[role].profile ||= <Profile />; });
