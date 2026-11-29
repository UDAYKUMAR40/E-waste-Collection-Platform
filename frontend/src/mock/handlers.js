// Mock "backend" logic. Each function mimics what the real API should return.
import * as db from './db';
import { ok, fail } from './db';

const norm = (s) => String(s || '').toLowerCase();
const filterBy = (rows, { status, search }, searchKeys = []) => {
  let out = rows;
  if (status && status !== 'All') {
    const list = String(status).split(',');
    out = out.filter((r) => list.includes(r.status));
  }
  if (search) out = out.filter((r) => searchKeys.some((k) => norm(r[k]).includes(norm(search))));
  return out;
};
// The mock keeps no server session, so it reads the logged-in user saved by AuthContext.
const currentUser = () => {
  let id = db.session.userId;
  try { id = id || JSON.parse(localStorage.getItem('ewaste_user'))?.id; } catch { /* ignore */ }
  return db.users.find((u) => u.id === id) || db.users[0];
};
const stamp = () => new Date().toISOString();

// ---------- Auth ----------
export const auth = {
  async login({ email, password }) {
    const user = db.users.find((u) => norm(u.email) === norm(email));
    if (!user || password !== 'password123') return fail('Invalid email or password.', 'INVALID_CREDENTIALS', 401);
    if (user.status === 'Suspended') return fail('This account is suspended. Contact support.', 'ACCOUNT_SUSPENDED', 403);
    db.session.userId = user.id;
    return ok({ user, token: `mock-token-${user.id}` });
  },
  async register(body) {
    if (db.users.some((u) => norm(u.email) === norm(body.email))) return fail('An account with this email already exists.', 'EMAIL_EXISTS', 409);
    const user = { id: `u-${Date.now()}`, name: body.name, email: body.email, phone: body.phone, role: body.role, status: 'Pending', joinedOn: stamp().slice(0, 10), address: '' };
    db.users.push(user);
    return ok({ user });
  },
  async forgotPassword() { return ok({ message: 'If this email is registered, a reset link has been sent.' }); },
  async me(userId) { return ok({ user: db.users.find((u) => u.id === userId) || currentUser() }); },
};

// ---------- Users / profile ----------
export const usersApi = {
  async profile() { return ok(currentUser()); },
  async updateProfile(body) { Object.assign(currentUser(), body); return ok(currentUser()); },
  async changePassword({ currentPassword }) {
    if (currentPassword !== 'password123') return fail('Current password is incorrect.', 'INVALID_CREDENTIALS', 400);
    return ok({ message: 'Password updated.' });
  },
};

// ---------- Pickups ----------
export const pickupsApi = {
  async list(params = {}) {
    let rows = db.pickups;
    if (params.scope === 'mine') rows = rows.filter((p) => p.citizenId === currentUser().id);
    rows = filterBy(rows, params, ['id', 'citizenName', 'category', 'address']);
    return ok(rows, { total: rows.length });
  },
  async create(body) {
    const p = { id: `PK-${1000 + db.pickups.length + 1}`, citizenId: currentUser().id, citizenName: currentUser().name, ...body, verifiedWeight: null, status: 'Requested', centerName: null, recyclerName: null, createdAt: stamp(), scheduledAt: null };
    db.pickups.unshift(p);
    return ok(p);
  },
  async track(id) {
    const p = db.pickups.find((x) => x.id === id);
    if (!p) return fail('Pickup not found.', 'NOT_FOUND', 404);
    return ok({ pickup: p, timeline: db.trackingFor(p) });
  },
  async updateStatus(id, { status, scheduledAt, reason }) {
    const p = db.pickups.find((x) => x.id === id);
    if (!p) return fail('Pickup not found.', 'NOT_FOUND', 404);
    p.status = status;
    if (status === 'Accepted') p.centerName = 'GreenPoint Collection Hub';
    if (status === 'Scheduled' && scheduledAt) p.scheduledAt = scheduledAt;
    if (status === 'Collected') p.recyclerName = p.recyclerName || 'ReNew Metals Pvt Ltd';
    if (reason) p.notes = reason;
    return ok(p);
  },
};

// ---------- Collection center inventory ----------
export const centersApi = {
  async inventory(params = {}) {
    const rows = filterBy(db.inventory, params, ['id', 'category']);
    return ok(rows, { total: rows.length });
  },
  async dispatch(id) {
    const row = db.inventory.find((i) => i.id === id);
    if (!row) return fail('Inventory item not found.', 'NOT_FOUND', 404);
    row.status = 'Dispatched'; row.updatedOn = stamp().slice(0, 10);
    return ok(row);
  },
};

// ---------- Recycling ----------
export const recyclingApi = {
  async list(params = {}) { return pickupsApi.list(params); }, // recycler views reuse pickup records
  async receive(id) { return pickupsApi.updateStatus(id, { status: 'Received' }); },
  async verifyWeight(id, { verifiedWeight }) {
    const p = db.pickups.find((x) => x.id === id);
    if (!p) return fail('Record not found.', 'NOT_FOUND', 404);
    p.verifiedWeight = Number(verifiedWeight); p.status = 'Verified';
    return ok(p);
  },
  async complete(id) {
    const p = db.pickups.find((x) => x.id === id);
    if (!p) return fail('Record not found.', 'NOT_FOUND', 404);
    p.status = 'Completed';
    return ok({ pickup: p, creditsIssued: p.verifiedWeight });
  },
};

// ---------- EPR credits ----------
const completed = () => db.pickups.filter((p) => p.status === 'Completed');
export const eprApi = {
  async summary(scope) {
    const rows = scope === 'mine' ? completed().filter((p) => p.citizenId === 'u-citizen') : completed();
    const total = rows.reduce((s, p) => s + p.verifiedWeight, 0);
    return ok([
      { key: 'total', label: 'Total credits earned', value: Math.round(total * 10) / 10, icon: 'Leaf' },
      { key: 'pickups', label: 'Completed recycling jobs', value: rows.length, icon: 'Recycle' },
      { key: 'weight', label: 'E-waste recycled (kg)', value: Math.round(total * 10) / 10, icon: 'Scale' },
    ]);
  },
  async credits(params = {}) {
    let rows = completed();
    if (params.scope === 'mine') rows = rows.filter((p) => p.citizenId === 'u-citizen');
    const out = rows.map((p) => ({ id: `CR-${p.id.slice(3)}`, date: p.preferredDate, reference: p.id, category: p.category, weightKg: p.verifiedWeight, credits: p.verifiedWeight, status: 'Issued' }));
    return ok(out, { total: out.length });
  },
  async transactions(params = {}) {
    const rows = filterBy(db.transactions, params, ['id', 'counterparty', 'type']);
    return ok(rows, { total: rows.length });
  },
  async orgSummary() {
    const { creditsAvailable, creditsRetired, annualTarget } = db.orgState;
    return ok([
      { key: 'available', label: 'Credits available', value: creditsAvailable, icon: 'Coins' },
      { key: 'retired', label: 'Credits retired', value: creditsRetired, icon: 'ShieldCheck' },
      { key: 'target', label: 'Annual EPR target', value: annualTarget, icon: 'Target' },
      { key: 'progress', label: 'Target progress', value: `${Math.round(((creditsAvailable + creditsRetired) / annualTarget) * 100)}%`, icon: 'TrendingUp' },
    ]);
  },
  async purchase({ credits }) {
    const n = Number(credits);
    const tx = { id: `TX-${9000 + db.transactions.length + 1}`, date: stamp().slice(0, 10), type: 'Purchase', counterparty: 'ReNew Metals Pvt Ltd', credits: n, amountInr: n * 80, status: 'Pending' };
    db.transactions.unshift(tx);
    return ok(tx);
  },
  async adminLedger(params = {}) {
    const rows = filterBy(db.adminCredits, params, ['holder', 'role']);
    return ok(rows, { total: rows.length });
  },
  async adjust(id, { credits }) {
    const row = db.adminCredits.find((c) => c.id === id);
    if (!row) return fail('Ledger entry not found.', 'NOT_FOUND', 404);
    row.earned = Math.max(0, row.earned + Number(credits));
    return ok(row);
  },
};

// ---------- Organizations ----------
export const orgApi = {
  async contributions(params = {}) { const r = filterBy(db.contributions, params, ['id', 'category', 'recycler']); return ok(r, { total: r.length }); },
  async compliance(params = {}) { const r = filterBy(db.compliance, params, ['period']); return ok(r, { total: r.length }); },
  async generateReport() {
    return ok({ message: 'Compliance report for Q4 2026 is being generated. You will be notified when it is ready.' });
  },
  async certificates(params = {}) { const r = filterBy(db.certificates, params, ['id', 'title']); return ok(r, { total: r.length }); },
  async downloadCertificate(id) {
    await db.delay(300);
    const c = db.certificates.find((x) => x.id === id);
    const html = `<html><body style="font-family:sans-serif;padding:48px;border:8px solid #063B32"><h1 style="color:#063B32">Certificate of EPR Compliance</h1><p>${c?.title}</p><p>Certificate no. ${id}</p><p>Credits: ${c?.credits}</p><p>Issued: ${c?.issuedOn}</p></body></html>`;
    return { blob: new Blob([html], { type: 'text/html' }), filename: `${id}.html` };
  },
};

// ---------- Admin ----------
export const adminApi = {
  async users(params = {}) {
    let rows = db.users;
    if (params.role && params.role !== 'All') rows = rows.filter((u) => u.role === params.role);
    rows = filterBy(rows, { status: params.status, search: params.search }, ['name', 'email']);
    return ok(rows, { total: rows.length });
  },
  async setUserStatus(id, status) {
    const u = db.users.find((x) => x.id === id);
    if (!u) return fail('User not found.', 'NOT_FOUND', 404);
    u.status = status;
    return ok(u);
  },
  async approvals(params = {}) { const r = filterBy(db.approvals, params, ['entity', 'type']); return ok(r, { total: r.length }); },
  async decide(id, { decision }) {
    const a = db.approvals.find((x) => x.id === id);
    if (!a) return fail('Approval not found.', 'NOT_FOUND', 404);
    a.status = decision === 'approve' ? 'Approved' : 'Rejected';
    return ok(a);
  },
  async auditLogs(params = {}) { const r = filterBy(db.auditLogs, params, ['actor', 'action', 'target']); return ok(r, { total: r.length }); },
  async getSettings() { return ok(db.settings); },
  async saveSettings(body) { Object.assign(db.settings, body); return ok(db.settings); },
};

// ---------- Notifications ----------
export const notificationsApi = {
  async list() { return ok(db.notifications, { unread: db.notifications.filter((n) => !n.read).length }); },
  async markRead(id) { const n = db.notifications.find((x) => x.id === id); if (n) n.read = true; return ok(n); },
  async markAllRead() { db.notifications.forEach((n) => (n.read = true)); return ok({ updated: db.notifications.length }); },
  async remove(id) { const i = db.notifications.findIndex((x) => x.id === id); if (i >= 0) db.notifications.splice(i, 1); return ok({ id }); },
};

// ---------- Reports & dashboards (all numbers are computed from the mock records) ----------
const sum = (rows, f) => rows.reduce((s, r) => s + f(r), 0);
const r1 = (n) => Math.round(n * 10) / 10;
const trend = { key: 'trend', title: 'Monthly e-waste collected vs recycled (kg)', type: 'area', xKey: 'month', series: [{ key: 'collected', label: 'Collected' }, { key: 'recycled', label: 'Recycled' }], data: db.monthly };
const mix = { key: 'mix', title: 'E-waste by category (%)', type: 'pie', xKey: 'name', series: [{ key: 'value', label: 'Share' }], data: db.categoryBreakdown };
const creditsBar = { key: 'credits', title: 'EPR credits issued per month', type: 'bar', xKey: 'month', series: [{ key: 'credits', label: 'Credits' }], data: db.monthly };

export const reportsApi = {
  async publicStats() {
    const done = db.pickups.filter((p) => p.status === 'Completed');
    return ok([
      { key: 'kg', label: 'Kilograms recycled', value: Math.round(done.reduce((a, p) => a + p.verifiedWeight, 0) * 10) / 10 },
      { key: 'credits', label: 'EPR credits issued', value: db.monthly.reduce((a, m) => a + m.credits, 0) },
      { key: 'pickups', label: 'Pickups completed', value: done.length },
      { key: 'centers', label: 'Verified collection centers', value: db.users.filter((u) => u.role === 'center' && u.status === 'Active').length },
    ]);
  },
  async dashboard(role) {
    const mine = db.pickups.filter((p) => p.citizenId === 'u-citizen');
    const done = (rows) => rows.filter((p) => p.status === 'Completed');
    const act = (rows) => ({ title: 'Recent pickups', items: rows.slice(0, 5).map((p) => ({ id: p.id, title: `${p.id} · ${p.category}`, subtitle: p.address, status: p.status, date: p.preferredDate })) });
    const byRole = {
      citizen: () => ({
        stats: [
          { key: 'total', label: 'Total pickups', value: mine.length, icon: 'Truck' },
          { key: 'active', label: 'Active requests', value: mine.filter((p) => ['Requested', 'Accepted', 'Scheduled', 'Collected', 'Received', 'Verified'].includes(p.status)).length, icon: 'Clock' },
          { key: 'kg', label: 'E-waste recycled (kg)', value: r1(sum(done(mine), (p) => p.verifiedWeight)), icon: 'Recycle' },
          { key: 'cr', label: 'EPR credits earned', value: r1(sum(done(mine), (p) => p.verifiedWeight)), icon: 'Leaf' },
        ],
        charts: [{ ...mix, title: 'What you have recycled (% of items)' }], activity: act(mine),
      }),
      center: () => ({
        stats: [
          { key: 'new', label: 'New requests', value: db.pickups.filter((p) => p.status === 'Requested').length, icon: 'Inbox' },
          { key: 'sch', label: 'Scheduled pickups', value: db.pickups.filter((p) => p.status === 'Scheduled').length, icon: 'CalendarClock' },
          { key: 'done', label: 'Pickups completed', value: db.pickups.filter((p) => ['Collected', 'Received', 'Verified', 'Completed'].includes(p.status)).length, icon: 'CheckCheck' },
          { key: 'inv', label: 'Inventory on hand (kg)', value: sum(db.inventory.filter((i) => i.status !== 'Dispatched'), (i) => i.weightKg), icon: 'Boxes' },
        ],
        charts: [trend, mix], activity: act(db.pickups.filter((p) => p.centerName || p.status === 'Requested')),
      }),
      recycler: () => ({
        stats: [
          { key: 'inc', label: 'Incoming shipments', value: db.pickups.filter((p) => p.status === 'Collected').length, icon: 'PackageOpen' },
          { key: 'ver', label: 'Awaiting weight check', value: db.pickups.filter((p) => p.status === 'Received').length, icon: 'Scale' },
          { key: 'rec', label: 'Recycled this period (kg)', value: r1(sum(done(db.pickups), (p) => p.verifiedWeight)), icon: 'Recycle' },
          { key: 'cr', label: 'EPR credits issued', value: r1(sum(done(db.pickups), (p) => p.verifiedWeight)), icon: 'Leaf' },
        ],
        charts: [trend, creditsBar], activity: act(db.pickups.filter((p) => ['Collected', 'Received', 'Verified'].includes(p.status))),
      }),
      organization: () => ({
        stats: [
          { key: 'kg', label: 'E-waste contributed (kg)', value: sum(db.contributions, (c) => c.weightKg), icon: 'Building2' },
          { key: 'av', label: 'EPR credits available', value: db.orgState.creditsAvailable, icon: 'Coins' },
          { key: 'tg', label: 'Annual EPR target', value: db.orgState.annualTarget, icon: 'Target' },
          { key: 'cmp', label: 'Compliant quarters', value: db.compliance.filter((c) => c.status === 'Compliant').length, icon: 'ShieldCheck' },
        ],
        charts: [creditsBar, mix],
        activity: { title: 'Recent transactions', items: db.transactions.slice(0, 5).map((t) => ({ id: t.id, title: `${t.type} · ${t.credits} credits`, subtitle: t.counterparty, status: t.status, date: t.date })) },
      }),
      admin: () => ({
        stats: [
          { key: 'usr', label: 'Registered users', value: db.users.length, icon: 'Users' },
          { key: 'pk', label: 'Pickup requests', value: db.pickups.length, icon: 'ClipboardList' },
          { key: 'kg', label: 'E-waste recycled (kg)', value: r1(sum(done(db.pickups), (p) => p.verifiedWeight)), icon: 'Recycle' },
          { key: 'ap', label: 'Pending approvals', value: db.approvals.filter((a) => a.status === 'Pending').length, icon: 'BadgeCheck' },
        ],
        charts: [trend, creditsBar],
        activity: { title: 'Recent platform activity', items: db.auditLogs.slice(0, 5).map((l) => ({ id: l.id, title: `${l.actor} · ${l.action}`, subtitle: l.target, status: null, date: l.time.slice(0, 10) })) },
      }),
    };
    return ok(byRole[role]());
  },
  async report(type, { range = '6m' } = {}) {
    const months = range === '3m' ? db.monthly.slice(-3) : db.monthly;
    const rows = months.map((m) => ({ month: m.month, collected: m.collected, recycled: m.recycled, credits: m.credits, rate: `${Math.round((m.recycled / m.collected) * 100)}%` }));
    return ok({
      type,
      stats: [
        { key: 'c', label: 'Total collected (kg)', value: sum(months, (m) => m.collected), icon: 'Boxes' },
        { key: 'r', label: 'Total recycled (kg)', value: sum(months, (m) => m.recycled), icon: 'Recycle' },
        { key: 'cr', label: 'Credits issued', value: sum(months, (m) => m.credits), icon: 'Leaf' },
      ],
      chart: { ...trend, data: months },
      rows,
    });
  },
};
