// =====================================================================
// MOCK DATABASE (UI development only)
// ---------------------------------------------------------------------
// Everything in this folder is temporary. When the Next.js backend is
// ready, set VITE_USE_MOCK=false in .env and none of this code is used.
// The services in src/services call this file ONLY through withMock().
// =====================================================================

export const delay = (ms = 450) => new Promise((r) => setTimeout(r, ms));

// Every API response uses the same envelope: { success: true, data, meta? }
export const ok = async (data, meta) => {
  await delay();
  return JSON.parse(JSON.stringify({ success: true, data, ...(meta ? { meta } : {}) }));
};

// Errors use: { message, code, status } (same shape the Axios client produces)
export const fail = async (message, code = 'BAD_REQUEST', status = 400) => {
  await delay(300);
  throw { message, code, status };
};

// ---------- Users ----------
export const users = [
  { id: 'u-citizen', name: 'Aarav Sharma', email: 'citizen@demo.com', phone: '98765 43210', role: 'citizen', status: 'Active', joinedOn: '2026-06-12', address: '14 Model Town, Jalandhar, Punjab' },
  { id: 'u-center', name: 'GreenPoint Collection Hub', email: 'center@demo.com', phone: '98140 11223', role: 'center', status: 'Active', joinedOn: '2026-05-02', address: 'Industrial Area Phase 2, Jalandhar' },
  { id: 'u-recycler', name: 'ReNew Metals Pvt Ltd', email: 'recycler@demo.com', phone: '99880 55661', role: 'recycler', status: 'Active', joinedOn: '2026-04-20', address: 'Focal Point, Ludhiana' },
  { id: 'u-org', name: 'TechNova Systems', email: 'org@demo.com', phone: '98723 00911', role: 'organization', status: 'Active', joinedOn: '2026-05-18', address: 'Sector 17, Chandigarh' },
  { id: 'u-admin', name: 'Meera Kapoor', email: 'admin@demo.com', phone: '98155 77009', role: 'admin', status: 'Active', joinedOn: '2026-01-05', address: 'Head Office, Chandigarh' },
  { id: 'u-6', name: 'Rohan Gill', email: 'rohan.gill@mail.com', phone: '97811 22334', role: 'citizen', status: 'Active', joinedOn: '2026-07-21', address: 'Civil Lines, Ludhiana' },
  { id: 'u-7', name: 'Simran Kaur', email: 'simran.k@mail.com', phone: '98760 99887', role: 'citizen', status: 'Pending', joinedOn: '2026-11-24', address: 'Lawrence Road, Amritsar' },
  { id: 'u-8', name: 'EcoCollect Center', email: 'hello@ecocollect.in', phone: '98150 44556', role: 'center', status: 'Active', joinedOn: '2026-06-03', address: 'GT Road, Ludhiana' },
  { id: 'u-9', name: 'CleanLoop Depot', email: 'ops@cleanloop.in', phone: '98888 12345', role: 'center', status: 'Pending', joinedOn: '2026-11-20', address: 'Ranjit Avenue, Amritsar' },
  { id: 'u-10', name: 'EcoCycle Industries', email: 'plant@ecocycle.in', phone: '99141 66770', role: 'recycler', status: 'Active', joinedOn: '2026-05-29', address: 'Mohali Phase 8' },
  { id: 'u-11', name: 'Lumina Electronics', email: 'esg@lumina.com', phone: '98765 12000', role: 'organization', status: 'Active', joinedOn: '2026-08-09', address: 'Sector 62, Mohali' },
  { id: 'u-12', name: 'BlueWave Telecom', email: 'compliance@bluewave.in', phone: '98100 33445', role: 'organization', status: 'Suspended', joinedOn: '2026-07-02', address: 'Model Town, Patiala' },
];

// ---------- Pickups ----------
// Status flow: Requested -> Accepted -> Scheduled -> Collected -> Received -> Verified -> Completed
const P = (id, citizenId, citizenName, category, itemCount, estimatedWeight, verifiedWeight, address, preferredDate, status, center, recycler) => ({
  id, citizenId, citizenName, category, itemCount, estimatedWeight, verifiedWeight, address, preferredDate, status,
  centerName: center, recyclerName: recycler, createdAt: preferredDate, scheduledAt: null, notes: '',
});
export const pickups = [
  P('PK-1001', 'u-citizen', 'Aarav Sharma', 'Laptops & computers', 2, 6.5, null, '14 Model Town, Jalandhar', '2026-11-30', 'Requested', null, null),
  P('PK-1002', 'u-citizen', 'Aarav Sharma', 'Mobile phones', 5, 1.2, null, '14 Model Town, Jalandhar', '2026-11-27', 'Scheduled', 'GreenPoint Collection Hub', null),
  P('PK-1003', 'u-citizen', 'Aarav Sharma', 'Batteries', 12, 4.0, null, '14 Model Town, Jalandhar', '2026-11-22', 'Collected', 'GreenPoint Collection Hub', 'ReNew Metals Pvt Ltd'),
  P('PK-1004', 'u-citizen', 'Aarav Sharma', 'Televisions & monitors', 1, 9.0, 8.6, '14 Model Town, Jalandhar', '2026-11-12', 'Completed', 'GreenPoint Collection Hub', 'ReNew Metals Pvt Ltd'),
  P('PK-1005', 'u-citizen', 'Aarav Sharma', 'Printers & scanners', 1, 7.5, 7.2, '14 Model Town, Jalandhar', '2026-10-18', 'Completed', 'GreenPoint Collection Hub', 'EcoCycle Industries'),
  P('PK-1006', 'u-6', 'Rohan Gill', 'Small appliances', 4, 11.0, null, 'Civil Lines, Ludhiana', '2026-11-29', 'Requested', null, null),
  P('PK-1007', 'u-6', 'Rohan Gill', 'Laptops & computers', 3, 9.8, null, 'Civil Lines, Ludhiana', '2026-11-26', 'Accepted', 'GreenPoint Collection Hub', null),
  P('PK-1008', 'u-7', 'Simran Kaur', 'Cables & accessories', 20, 3.5, null, 'Lawrence Road, Amritsar', '2026-12-01', 'Requested', null, null),
  P('PK-1009', 'u-6', 'Rohan Gill', 'Large appliances', 1, 32.0, 30.4, 'Civil Lines, Ludhiana', '2026-11-18', 'Received', 'GreenPoint Collection Hub', 'ReNew Metals Pvt Ltd'),
  P('PK-1010', 'u-6', 'Rohan Gill', 'Televisions & monitors', 2, 18.0, 17.4, 'Civil Lines, Ludhiana', '2026-11-10', 'Verified', 'GreenPoint Collection Hub', 'ReNew Metals Pvt Ltd'),
  P('PK-1011', 'u-7', 'Simran Kaur', 'Mobile phones', 8, 2.1, 2.0, 'Lawrence Road, Amritsar', '2026-09-30', 'Completed', 'GreenPoint Collection Hub', 'ReNew Metals Pvt Ltd'),
  P('PK-1012', 'u-citizen', 'Aarav Sharma', 'Small appliances', 2, 5.0, null, '14 Model Town, Jalandhar', '2026-09-14', 'Rejected', null, null),
  P('PK-1013', 'u-6', 'Rohan Gill', 'Batteries', 30, 14.0, 13.6, 'Civil Lines, Ludhiana', '2026-10-05', 'Completed', 'GreenPoint Collection Hub', 'ReNew Metals Pvt Ltd'),
  P('PK-1014', 'u-7', 'Simran Kaur', 'Laptops & computers', 2, 5.6, null, 'Lawrence Road, Amritsar', '2026-11-25', 'Collected', 'GreenPoint Collection Hub', 'ReNew Metals Pvt Ltd'),
];
pickups.find((p) => p.id === 'PK-1002').scheduledAt = '2026-11-29T10:30:00';
pickups.find((p) => p.id === 'PK-1007').notes = 'Gate code 4421';

// Tracking history shown in the pickup tracking modal
export const trackingFor = (p) => {
  const steps = ['Requested', 'Accepted', 'Scheduled', 'Collected', 'Received', 'Verified', 'Completed'];
  const notes = {
    Requested: 'Pickup request submitted',
    Accepted: `Accepted by ${p.centerName || 'collection center'}`,
    Scheduled: 'Pickup slot confirmed',
    Collected: 'Items collected from your address',
    Received: `Received at ${p.recyclerName || 'recycler'}`,
    Verified: `Weight verified: ${p.verifiedWeight ?? '—'} kg`,
    Completed: 'Recycling completed and credits issued',
  };
  if (p.status === 'Rejected' || p.status === 'Cancelled')
    return [{ status: 'Requested', note: notes.Requested, done: true }, { status: p.status, note: p.status === 'Rejected' ? 'Request could not be accepted in your area' : 'Request cancelled by you', done: true }];
  const idx = steps.indexOf(p.status);
  return steps.map((s, i) => ({ status: s, note: notes[s], done: i <= idx }));
};

// ---------- Inventory (collection center) ----------
export const inventory = [
  { id: 'INV-201', category: 'Laptops & computers', items: 24, weightKg: 96, status: 'In storage', updatedOn: '2026-11-26' },
  { id: 'INV-202', category: 'Mobile phones', items: 140, weightKg: 28, status: 'Ready to dispatch', updatedOn: '2026-11-27' },
  { id: 'INV-203', category: 'Televisions & monitors', items: 11, weightKg: 142, status: 'Ready to dispatch', updatedOn: '2026-11-25' },
  { id: 'INV-204', category: 'Batteries', items: 210, weightKg: 85, status: 'In storage', updatedOn: '2026-11-24' },
  { id: 'INV-205', category: 'Small appliances', items: 37, weightKg: 74, status: 'Dispatched', updatedOn: '2026-11-20' },
];

// ---------- EPR credits & transactions ----------
export const transactions = [
  { id: 'TX-9001', date: '2026-11-20', type: 'Purchase', counterparty: 'ReNew Metals Pvt Ltd', credits: 1200, amountInr: 96000, status: 'Completed' },
  { id: 'TX-9002', date: '2026-11-08', type: 'Purchase', counterparty: 'EcoCycle Industries', credits: 800, amountInr: 66400, status: 'Completed' },
  { id: 'TX-9003', date: '2026-10-15', type: 'Retirement', counterparty: 'CPCB Annual Filing', credits: 1500, amountInr: 0, status: 'Completed' },
  { id: 'TX-9004', date: '2026-09-29', type: 'Purchase', counterparty: 'ReNew Metals Pvt Ltd', credits: 2000, amountInr: 158000, status: 'Completed' },
  { id: 'TX-9005', date: '2026-11-26', type: 'Purchase', counterparty: 'EcoCycle Industries', credits: 500, amountInr: 42500, status: 'Pending' },
];
export const orgState = { creditsAvailable: 3500, creditsRetired: 1500, annualTarget: 6000 };

export const contributions = [
  { id: 'CN-301', date: '2026-11-18', category: 'Laptops & computers', weightKg: 420, recycler: 'ReNew Metals Pvt Ltd', credits: 420 },
  { id: 'CN-302', date: '2026-11-02', category: 'Televisions & monitors', weightKg: 610, recycler: 'EcoCycle Industries', credits: 610 },
  { id: 'CN-303', date: '2026-10-14', category: 'Batteries', weightKg: 260, recycler: 'ReNew Metals Pvt Ltd', credits: 260 },
  { id: 'CN-304', date: '2026-09-25', category: 'Mobile phones', weightKg: 95, recycler: 'EcoCycle Industries', credits: 95 },
  { id: 'CN-305', date: '2026-08-30', category: 'Printers & scanners', weightKg: 340, recycler: 'ReNew Metals Pvt Ltd', credits: 340 },
];
export const compliance = [
  { id: 'CR-Q3', period: 'Jul – Sep 2026', target: 1500, achieved: 1620, status: 'Compliant', filedOn: '2026-10-15' },
  { id: 'CR-Q2', period: 'Apr – Jun 2026', target: 1500, achieved: 1510, status: 'Compliant', filedOn: '2026-07-12' },
  { id: 'CR-Q4', period: 'Oct – Dec 2026', target: 1500, achieved: 1130, status: 'At risk', filedOn: null },
  { id: 'CR-Q1', period: 'Jan – Mar 2026', target: 1500, achieved: 1180, status: 'Shortfall', filedOn: '2026-04-10' },
];
export const certificates = [
  { id: 'CERT-2026-031', title: 'Quarterly EPR Compliance – Q3 2026', credits: 1620, issuedOn: '2026-10-16', status: 'Issued' },
  { id: 'CERT-2026-018', title: 'Quarterly EPR Compliance – Q2 2026', credits: 1510, issuedOn: '2026-07-13', status: 'Issued' },
  { id: 'CERT-2026-007', title: 'Responsible Recycling Certificate', credits: 700, issuedOn: '2026-03-02', status: 'Issued' },
  { id: 'CERT-2026-044', title: 'Quarterly EPR Compliance – Q4 2026', credits: 0, issuedOn: null, status: 'Pending' },
];

// ---------- Admin data ----------
export const approvals = [
  { id: 'AP-501', entity: 'CleanLoop Depot', type: 'Collection Center', submittedOn: '2026-11-20', documents: 4, status: 'Pending' },
  { id: 'AP-502', entity: 'Sunrise E-Recyclers', type: 'Recycler', submittedOn: '2026-11-22', documents: 6, status: 'Pending' },
  { id: 'AP-503', entity: 'Lumina Electronics', type: 'Organization', submittedOn: '2026-11-25', documents: 3, status: 'Pending' },
  { id: 'AP-504', entity: 'PK-1009 weight dispute', type: 'Weight dispute', submittedOn: '2026-11-26', documents: 1, status: 'Pending' },
  { id: 'AP-498', entity: 'EcoCollect Center', type: 'Collection Center', submittedOn: '2026-11-10', documents: 4, status: 'Approved' },
];
export const auditLogs = [
  { id: 'LG-9101', time: '2026-11-28T09:12:00', actor: 'Meera Kapoor', action: 'Approved collection center', target: 'EcoCollect Center', ip: '103.21.58.14' },
  { id: 'LG-9100', time: '2026-11-28T08:47:00', actor: 'ReNew Metals Pvt Ltd', action: 'Verified weight', target: 'PK-1010', ip: '49.36.112.7' },
  { id: 'LG-9099', time: '2026-11-27T17:30:00', actor: 'GreenPoint Collection Hub', action: 'Scheduled pickup', target: 'PK-1002', ip: '117.200.8.91' },
  { id: 'LG-9098', time: '2026-11-27T15:05:00', actor: 'Meera Kapoor', action: 'Suspended user', target: 'BlueWave Telecom', ip: '103.21.58.14' },
  { id: 'LG-9097', time: '2026-11-26T11:40:00', actor: 'TechNova Systems', action: 'Purchased EPR credits', target: 'TX-9005', ip: '14.139.60.2' },
  { id: 'LG-9096', time: '2026-11-25T10:02:00', actor: 'Aarav Sharma', action: 'Created pickup request', target: 'PK-1001', ip: '106.51.33.80' },
];
export const settings = {
  platformName: 'E-WasteEPR', creditPerKg: 1, minPickupWeight: 1,
  allowRegistrations: true, emailNotifications: true, autoApproveCenters: false,
};
export const adminCredits = [
  { id: 'CL-701', holder: 'Aarav Sharma', role: 'citizen', earned: 15.8, status: 'Active' },
  { id: 'CL-702', holder: 'Rohan Gill', role: 'citizen', earned: 31.0, status: 'Active' },
  { id: 'CL-703', holder: 'ReNew Metals Pvt Ltd', role: 'recycler', earned: 4820, status: 'Active' },
  { id: 'CL-704', holder: 'EcoCycle Industries', role: 'recycler', earned: 3150, status: 'Active' },
  { id: 'CL-705', holder: 'TechNova Systems', role: 'organization', earned: 3500, status: 'Active' },
];

// ---------- Notifications ----------
export const notifications = [
  { id: 'N-1', title: 'Pickup scheduled', message: 'PK-1002 is scheduled for 29 Nov, 10:30 AM.', type: 'info', read: false, createdAt: '2026-11-27T17:30:00' },
  { id: 'N-2', title: 'Credits issued', message: 'You earned 8.6 EPR credits for pickup PK-1004.', type: 'success', read: false, createdAt: '2026-11-14T12:10:00' },
  { id: 'N-3', title: 'Request rejected', message: 'PK-1012 was rejected: outside the service area.', type: 'warning', read: true, createdAt: '2026-09-15T09:00:00' },
  { id: 'N-4', title: 'Welcome to E-WasteEPR', message: 'Your account is ready. Request your first pickup.', type: 'info', read: true, createdAt: '2026-06-12T08:00:00' },
];

// ---------- Monthly trend used by charts (Jun – Nov 2026) ----------
export const monthly = [
  { month: 'Jun', collected: 1850, recycled: 1620, credits: 1500 },
  { month: 'Jul', collected: 2310, recycled: 2040, credits: 1980 },
  { month: 'Aug', collected: 2780, recycled: 2490, credits: 2400 },
  { month: 'Sep', collected: 3120, recycled: 2860, credits: 2790 },
  { month: 'Oct', collected: 3640, recycled: 3310, credits: 3200 },
  { month: 'Nov', collected: 4010, recycled: 3580, credits: 3490 },
];
export const categoryBreakdown = [
  { name: 'Laptops & computers', value: 32 },
  { name: 'Televisions & monitors', value: 24 },
  { name: 'Mobile phones', value: 14 },
  { name: 'Batteries', value: 12 },
  { name: 'Appliances', value: 18 },
];

export const session = { userId: null };
