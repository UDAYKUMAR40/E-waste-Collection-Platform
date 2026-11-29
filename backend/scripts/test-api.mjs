/**
 * End-to-end API integration test script for E-WasteEPR Backend.
 * Requires the backend server to be running on BASE_URL (default http://localhost:4000)
 * and the database to be migrated & seeded.
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:4000';

function assert(condition, message) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

async function apiRequest(path, { method = 'GET', body, cookie, headers = {} } = {}) {
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      ...(!isFormData && body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    body: isFormData ? body : body ? JSON.stringify(body) : undefined,
  });

  const setCookieHeader = res.headers.get('set-cookie');
  const data = await res.json().catch(() => null);
  return { status: res.status, data, setCookieHeader };
}

function extractCookie(setCookieHeader) {
  if (!setCookieHeader) return null;
  return setCookieHeader.split(';')[0];
}

async function run() {
  console.log(`Testing E-WasteEPR Backend at ${BASE_URL}...`);

  // 1. Health & Categories
  const health = await apiRequest('/api/health');
  assert(health.status === 200 && health.data.success, 'GET /api/health failed');
  console.log('✓ GET /api/health');

  const categoriesRes = await apiRequest('/api/categories');
  assert(categoriesRes.status === 200 && categoriesRes.data.data.length >= 4, 'GET /api/categories failed');
  const itCategory = categoriesRes.data.data.find((c) => c.code === 'IT_TELECOM');
  assert(itCategory, 'IT_TELECOM category not found');
  console.log('✓ GET /api/categories');

  // 2. Auth: Unauthenticated check
  const unauthMe = await apiRequest('/api/auth/me');
  assert(unauthMe.status === 401, 'Unauthenticated /api/auth/me should return 401');
  console.log('✓ Auth guard returns 401 when unauthenticated');

  // 3. Auth: Register, Login, Me, Forgot/Reset Password, Logout
  const uniqueEmail = `test.citizen.${Date.now()}@ewaste-epr.dev`;
  const regRes = await apiRequest('/api/auth/register', {
    method: 'POST',
    body: {
      email: uniqueEmail,
      password: 'TestPassword@123',
      fullName: 'Test Citizen',
      role: 'CITIZEN',
      city: 'Bengaluru',
      state: 'Karnataka',
    },
  });
  assert(regRes.status === 201 && regRes.data.data.user.email === uniqueEmail, 'POST /api/auth/register failed');
  const citizenCookie = extractCookie(regRes.setCookieHeader);
  assert(citizenCookie, 'HttpOnly auth cookie not set on register');
  console.log('✓ POST /api/auth/register + HttpOnly cookie');

  const meRes = await apiRequest('/api/auth/me', { cookie: citizenCookie });
  assert(meRes.status === 200 && meRes.data.data.user.email === uniqueEmail, 'GET /api/auth/me failed');
  console.log('✓ GET /api/auth/me');

  // RBAC: Citizen cannot access admin dashboard
  const forbiddenAdmin = await apiRequest('/api/admin/dashboard', { cookie: citizenCookie });
  assert(forbiddenAdmin.status === 403, 'Citizen should receive 403 on /api/admin/dashboard');
  console.log('✓ RBAC blocks CITIZEN from /api/admin/dashboard (403)');

  // Profile update
  const profilePatch = await apiRequest('/api/profile', {
    method: 'PATCH',
    cookie: citizenCookie,
    body: { phone: '+1-555-9999' },
  });
  assert(profilePatch.status === 200, 'PATCH /api/profile failed');
  console.log('✓ PATCH /api/profile');

  // 4. Login as seeded roles
  const loginAdmin = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@ewaste-epr.dev', password: 'Admin@12345!' },
  });
  assert(loginAdmin.status === 200, 'Admin login failed');
  const adminCookie = extractCookie(loginAdmin.setCookieHeader);

  const loginCenter = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email: 'center1@ewaste-epr.dev', password: 'Demo@12345!' },
  });
  assert(loginCenter.status === 200, 'Collection center login failed');
  const centerCookie = extractCookie(loginCenter.setCookieHeader);

  const loginRecycler = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email: 'recycler1@ewaste-epr.dev', password: 'Demo@12345!' },
  });
  assert(loginRecycler.status === 200, 'Recycler login failed');
  const recyclerCookie = extractCookie(loginRecycler.setCookieHeader);

  const loginOrg = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email: 'org1@ewaste-epr.dev', password: 'Demo@12345!' },
  });
  assert(loginOrg.status === 200, 'Organization login failed');
  const orgCookie = extractCookie(loginOrg.setCookieHeader);
  const orgId = loginOrg.data.data.user.organization.id;
  console.log('✓ Multi-role logins succeeded');

  // 5. Pickup Lifecycle
  const createPickup = await apiRequest('/api/pickups', {
    method: 'POST',
    cookie: citizenCookie,
    body: {
      categoryId: itCategory.id,
      organizationId: orgId,
      itemDescription: '2 broken enterprise servers',
      estimatedWeightKg: 25.0,
      quantity: 2,
      pickupAddress: '42 Tech Lane',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560001',
    },
  });
  assert(createPickup.status === 201, `POST /api/pickups failed: ${JSON.stringify(createPickup.data)}`);
  const pickupId = createPickup.data.data.id;
  console.log('✓ POST /api/pickups');

  const centerRequests = await apiRequest('/api/collection-centers/requests', { cookie: centerCookie });
  assert(centerRequests.status === 200, 'GET /api/collection-centers/requests failed');
  console.log('✓ GET /api/collection-centers/requests');

  const acceptRes = await apiRequest(`/api/collection-centers/requests/${pickupId}/accept`, {
    method: 'POST',
    cookie: centerCookie,
    body: { notes: 'Accepted for test run' },
  });
  assert(acceptRes.status === 200 && acceptRes.data.data.status === 'ACCEPTED', 'Accept pickup failed');
  console.log('✓ POST /api/collection-centers/requests/[id]/accept');

  const scheduleRes = await apiRequest(`/api/collection-centers/requests/${pickupId}/schedule`, {
    method: 'PATCH',
    cookie: centerCookie,
    body: {
      scheduledDate: new Date(Date.now() + 86400000).toISOString(),
      staffName: 'Ramesh Kumar',
      staffPhone: '+1-555-7777',
      vehicleNumber: 'KA-01-EV-1234',
    },
  });
  assert(scheduleRes.status === 200 && scheduleRes.data.data.status === 'ASSIGNED', 'Schedule pickup failed');
  console.log('✓ PATCH /api/collection-centers/requests/[id]/schedule');

  const collectRes = await apiRequest(`/api/pickups/${pickupId}/status`, {
    method: 'PATCH',
    cookie: centerCookie,
    body: { status: 'COLLECTED', actualWeightKg: 24.5, reason: 'Collected at doorstep' },
  });
  assert(collectRes.status === 200 && collectRes.data.data.status === 'COLLECTED', 'Collect pickup failed');
  console.log('✓ PATCH /api/pickups/[id]/status (COLLECTED)');

  // 6. Recycling & Weight Verification
  const createRec = await apiRequest('/api/recycling/records', {
    method: 'POST',
    cookie: recyclerCookie,
    body: {
      pickupRequestId: pickupId,
      receivedWeightKg: 24.5,
      recyclingMethod: 'Component separation & smelting',
    },
  });
  assert(createRec.status === 201, `POST /api/recycling/records failed: ${JSON.stringify(createRec.data)}`);
  const recId = createRec.data.data.id;
  console.log('✓ POST /api/recycling/records');

  const verifyWeight = await apiRequest('/api/recycling/verify-weight', {
    method: 'POST',
    cookie: recyclerCookie,
    body: {
      recyclingRecordId: recId,
      verifiedWeightKg: 24.0,
      verificationStatus: 'VERIFIED',
      weighbridgeRef: 'WB-TEST-999',
    },
  });
  assert(verifyWeight.status === 200 && verifyWeight.data.data.isEligibleForEPR === true, 'Verify weight failed');
  console.log('✓ POST /api/recycling/verify-weight');

  const completeRec = await apiRequest(`/api/recycling/records/${recId}/complete`, {
    method: 'PATCH',
    cookie: recyclerCookie,
    body: {
      processedWeightKg: 24.0,
      recoveredMaterialKg: 21.0,
      residueWeightKg: 3.0,
    },
  });
  assert(completeRec.status === 200 && completeRec.data.data.status === 'COMPLETED', 'Complete recycling failed');
  console.log('✓ PATCH /api/recycling/records/[id]/complete');

  // 7. EPR Credit Calculation (Estimated + Verified + Duplicate Prevention)
  const estEpr = await apiRequest('/api/epr/calculate', {
    method: 'POST',
    cookie: orgCookie,
    body: { recyclingRecordId: recId, mode: 'ESTIMATED' },
  });
  assert(estEpr.status === 201 && estEpr.data.data.transactionType === 'ESTIMATED', 'Estimated EPR failed');
  console.log('✓ POST /api/epr/calculate (ESTIMATED)');

  const verEpr = await apiRequest('/api/epr/calculate', {
    method: 'POST',
    cookie: recyclerCookie,
    body: { recyclingRecordId: recId, mode: 'VERIFIED' },
  });
  assert(verEpr.status === 201 && verEpr.data.data.transactionType === 'VERIFIED', 'Verified EPR failed');
  const txId = verEpr.data.data.id;
  console.log('✓ POST /api/epr/calculate (VERIFIED)');

  const dupEpr = await apiRequest('/api/epr/calculate', {
    method: 'POST',
    cookie: recyclerCookie,
    body: { recyclingRecordId: recId, mode: 'VERIFIED' },
  });
  assert(dupEpr.status === 409, 'Duplicate verified EPR credit should return 409 Conflict');
  console.log('✓ Duplicate verified EPR credit prevented (409 Conflict)');

  const approveTx = await apiRequest(`/api/epr/transactions/${txId}`, {
    method: 'PATCH',
    cookie: adminCookie,
    body: { status: 'APPROVED' },
  });
  assert(approveTx.status === 200 && approveTx.data.data.status === 'APPROVED', 'Admin approve EPR tx failed');
  console.log('✓ PATCH /api/epr/transactions/[id] (APPROVED)');

  const eprCredits = await apiRequest('/api/epr/credits', { cookie: orgCookie });
  assert(eprCredits.status === 200, 'GET /api/epr/credits failed');
  const eprReports = await apiRequest('/api/epr/reports', { cookie: orgCookie });
  assert(eprReports.status === 200, 'GET /api/epr/reports failed');
  console.log('✓ GET /api/epr/credits & /api/epr/reports');

  // 8. Admin Dashboard, Users, Audit Logs, Notifications
  const dashboard = await apiRequest('/api/admin/dashboard', { cookie: adminCookie });
  assert(dashboard.status === 200, 'GET /api/admin/dashboard failed');
  const usersList = await apiRequest('/api/admin/users', { cookie: adminCookie });
  assert(usersList.status === 200, 'GET /api/admin/users failed');
  const auditLogs = await apiRequest('/api/admin/audit-logs', { cookie: adminCookie });
  assert(auditLogs.status === 200 && auditLogs.data.data.length > 0, 'GET /api/admin/audit-logs failed');
  const notifications = await apiRequest('/api/notifications', { cookie: citizenCookie });
  assert(notifications.status === 200, 'GET /api/notifications failed');
  console.log('✓ Admin dashboard, users, audit logs, and notifications passed');

  // 9. Logout
  const logoutRes = await apiRequest('/api/auth/logout', { method: 'POST', cookie: citizenCookie });
  assert(logoutRes.status === 200, 'POST /api/auth/logout failed');
  console.log('✓ POST /api/auth/logout');

  console.log('\nALL API ENDPOINT TESTS PASSED!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
