# E-WasteEPR – API Contract

This document lists every API the React frontend calls. The Next.js backend must implement these endpoints **exactly as written** (paths, field names, status strings, response shapes). The matching frontend code is in `src/services/*.js`.

- Base URL: `VITE_API_BASE_URL` (default `http://localhost:3000/api`)
- Format: JSON, UTF-8. Dates are ISO 8601 strings (`2026-11-28` or `2026-11-28T10:30:00`).
- IDs are strings.

---

## 0. Conventions

### 0.1 Authentication
All endpoints except those marked **Public** require:

```
Authorization: Bearer <JWT>
```

The token comes from `POST /auth/login`. On `401` the frontend clears the session and redirects to `/login`.

### 0.2 Success envelope
```json
{ "success": true, "data": <object | array>, "meta": { "total": 12 } }
```
`meta` is optional. List endpoints return `data` as an array and `meta.total`.

### 0.3 Error envelope
```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "Human readable message", "details": { "email": "Invalid email" } } }
```
`details` is optional. The frontend shows `error.message` to the user.

| HTTP | code | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` / `BAD_REQUEST` | Invalid body or query |
| 401 | `UNAUTHENTICATED` / `INVALID_CREDENTIALS` | Missing/expired token, wrong login |
| 403 | `FORBIDDEN` / `ACCOUNT_SUSPENDED` | Role not allowed, suspended account |
| 404 | `NOT_FOUND` | Record does not exist |
| 409 | `CONFLICT` / `EMAIL_EXISTS` | Duplicate or invalid state change |
| 500 | `SERVER_ERROR` | Unexpected failure |

Every endpoint below can return `401`, `403` (when roles are restricted) and `500`; only endpoint-specific errors are listed in each section.

### 0.3 Roles
`citizen` · `center` · `recycler` · `organization` · `admin`

### 0.4 List query parameters
All list endpoints accept optional `search` (free text) and `status`. `status` may be a **comma-separated list** (e.g. `Collected,Received`); the value `All` or an empty value means "no filter". Lists are **not paginated**: return all matching rows (cap at 500). The frontend sorts and paginates in the browser.

### 0.5 Shared objects

**User**
```json
{ "id": "u-1", "name": "Aarav Sharma", "email": "a@mail.com", "phone": "98765 43210", "role": "citizen",
  "status": "Active", "joinedOn": "2026-06-12", "address": "14 Model Town, Jalandhar" }
```
`status`: `Active` | `Pending` | `Suspended`

**Pickup**
```json
{ "id": "PK-1001", "citizenId": "u-1", "citizenName": "Aarav Sharma", "category": "Laptops & computers",
  "itemCount": 2, "estimatedWeight": 6.5, "verifiedWeight": null, "address": "14 Model Town, Jalandhar",
  "preferredDate": "2026-11-30", "notes": "", "status": "Requested",
  "centerName": null, "recyclerName": null, "scheduledAt": null, "createdAt": "2026-11-25T09:00:00" }
```
`category` is one of: `Mobile phones`, `Laptops & computers`, `Televisions & monitors`, `Batteries`, `Printers & scanners`, `Small appliances`, `Large appliances`, `Cables & accessories`.

**Pickup status flow** (the only valid order):
`Requested → Accepted → Scheduled → Collected → Received → Verified → Completed`
Side exits: `Requested|Accepted → Rejected` (center), `Requested|Accepted → Cancelled` (citizen).
Weights are in **kg**. EPR credits = `verifiedWeight × creditPerKg` (setting, default 1).

**Stat** (used in dashboards and summaries)
```json
{ "key": "total", "label": "Total pickups", "value": 12, "icon": "Truck" }
```
`icon` is a Lucide icon name. Supported names: `Activity, BadgeCheck, Boxes, Building2, CalendarClock, CheckCheck, ClipboardList, Clock, Coins, Inbox, Leaf, PackageOpen, Recycle, Scale, ShieldCheck, Target, TrendingUp, Truck, Users`. `value` is a number or a preformatted string (e.g. `"58%"`).

**Chart spec**
```json
{ "key": "trend", "title": "Monthly e-waste (kg)", "type": "area", "xKey": "month",
  "series": [{ "key": "collected", "label": "Collected" }, { "key": "recycled", "label": "Recycled" }],
  "data": [{ "month": "Jun", "collected": 1850, "recycled": 1620 }] }
```
`type`: `area` | `bar` | `pie` (pie uses one series; `xKey` is the slice name).

---

## 1. Authentication

### POST `/auth/login` — Public
Request:
```json
{ "email": "citizen@demo.com", "password": "password123" }
```
Response `200`:
```json
{ "success": true, "data": { "token": "<jwt>", "user": { /* User */ } } }
```
Errors: `401 INVALID_CREDENTIALS`, `403 ACCOUNT_SUSPENDED`. Users with `status: "Pending"` may be allowed to log in or rejected with `403 ACCOUNT_PENDING` (backend decision; the frontend shows the message).

### POST `/auth/register` — Public
Request:
```json
{ "name": "Aarav Sharma", "email": "a@mail.com", "phone": "98765 43210", "role": "citizen", "password": "min8chars", "confirmPassword": "min8chars" }
```
`role` is `citizen` | `center` | `recycler` | `organization` (never `admin`). Response `201`: `{ "success": true, "data": { "user": { /* User */ } } }`
Errors: `400 VALIDATION_ERROR`, `409 EMAIL_EXISTS`.
Note: non-citizen accounts should be created with `status: "Pending"` until an admin approves them.

### POST `/auth/forgot-password` — Public
Request: `{ "email": "a@mail.com" }`
Response `200`: `{ "success": true, "data": { "message": "If this email is registered, a reset link has been sent." } }`
Always return `200` even if the email is unknown.

### GET `/auth/me` — Any role
Response `200`: `{ "success": true, "data": { "user": { /* User */ } } }`

### POST `/auth/logout` — Any role
Response `200`: `{ "success": true, "data": {} }`

---

## 2. Users / Profile

### GET `/users/profile` — Any role
Response: `{ "success": true, "data": { /* User */ } }`

### PUT `/users/profile` — Any role
Request: `{ "name": "Aarav S.", "phone": "98765 43210", "address": "…" }` (email and role cannot change)
Response: `{ "success": true, "data": { /* User (updated) */ } }`
Errors: `400 VALIDATION_ERROR`.

### PUT `/users/change-password` — Any role
Request: `{ "currentPassword": "old", "newPassword": "newmin8chars" }`
Response: `{ "success": true, "data": { "message": "Password updated." } }`
Errors: `400 INVALID_CREDENTIALS` (current password wrong).

---

## 3. Pickup requests

### POST `/pickups` — `citizen`
Request:
```json
{ "category": "Mobile phones", "itemCount": 5, "estimatedWeight": 1.2, "address": "14 Model Town, Jalandhar",
  "preferredDate": "2026-12-05", "notes": "Gate code 4421" }
```
Response `201`: `{ "success": true, "data": { /* Pickup, status "Requested" */ } }`
Errors: `400 VALIDATION_ERROR`.

### GET `/pickups` — `citizen`, `center`, `recycler`, `admin`
Query: `scope`, `status`, `search`.
- `scope=mine` → only pickups of the logged-in citizen (citizens must always be restricted to their own, regardless of `scope`).
- `center`: sees all `Requested` pickups plus pickups assigned to its own center.
- `recycler`: sees pickups assigned to it (`Collected` onward).
- `admin`: sees everything.

Response: `{ "success": true, "data": [ /* Pickup */ ], "meta": { "total": 14 } }`

### GET `/pickups/:id/tracking` — Owner citizen, `center`, `recycler`, `admin`
Response:
```json
{ "success": true, "data": {
  "pickup": { /* Pickup */ },
  "timeline": [ { "status": "Requested", "note": "Pickup request submitted", "done": true },
                { "status": "Accepted",  "note": "Accepted by GreenPoint", "done": true },
                { "status": "Scheduled", "note": "Pickup slot confirmed", "done": false } ] } }
```
`timeline` always lists the full flow (`Requested … Completed`) with `done` true up to the current status. For `Rejected`/`Cancelled`, return only `Requested` and the final status. Optionally add `"at": "<ISO date>"` to each entry.
Errors: `404 NOT_FOUND`.

### PATCH `/pickups/:id/status`
Request: `{ "status": "Scheduled", "scheduledAt": "2026-11-29T10:30", "reason": "optional" }`
Allowed transitions:

| From → To | Role |
|---|---|
| `Requested` → `Accepted` / `Rejected` | `center` (set `centerName` when accepting) |
| `Accepted` → `Scheduled` (requires `scheduledAt`) | `center` |
| `Scheduled` → `Collected` | `center` |
| `Requested` / `Accepted` → `Cancelled` | owner `citizen` |

Response: `{ "success": true, "data": { /* Pickup (updated) */ } }`
Errors: `409 CONFLICT` (invalid transition), `403 FORBIDDEN`, `404 NOT_FOUND`. Create a notification for the citizen on every change.

---

## 4. Collection centers

### GET `/centers/inventory` — `center`
Query: `status` (`In storage` | `Ready to dispatch` | `Dispatched`), `search`.
Response:
```json
{ "success": true, "data": [ { "id": "INV-201", "category": "Laptops & computers", "items": 24, "weightKg": 96,
  "status": "In storage", "updatedOn": "2026-11-26" } ], "meta": { "total": 5 } }
```

### PATCH `/centers/inventory/:id/dispatch` — `center`
Response: `{ "success": true, "data": { /* inventory row with status "Dispatched" */ } }`
Errors: `404 NOT_FOUND`, `409 CONFLICT` (already dispatched).

---

## 5. Recycling & weight verification

### GET `/recycling` — `recycler`, `organization`, `admin`
Same query and response as `GET /pickups` (array of **Pickup**), restricted by role: recycler → its shipments, organization → jobs linked to its contributions, admin → all. Frontend status filters:
- Incoming waste: `status=Collected`
- Received materials: `status=Received,Verified,Completed`
- Weight verification: `status=Received`
- Recycling records: `status=Completed`

### PATCH `/recycling/:id/receive` — `recycler`
Moves `Collected → Received`. Response: `{ "success": true, "data": { /* Pickup */ } }`
Errors: `409 CONFLICT`, `404 NOT_FOUND`.

### POST `/recycling/:id/verify-weight` — `recycler`
Request: `{ "verifiedWeight": 29.5, "remarks": "optional" }`
Moves `Received → Verified` and stores `verifiedWeight`. Response: `{ "success": true, "data": { /* Pickup */ } }`
Errors: `400 VALIDATION_ERROR` (weight ≤ 0), `409 CONFLICT`.

### POST `/recycling/:id/complete` — `recycler`
Moves `Verified → Completed` and issues EPR credits.
Response: `{ "success": true, "data": { "pickup": { /* Pickup */ }, "creditsIssued": 29.5 } }`
Errors: `409 CONFLICT` (weight not verified yet).

---

## 6. EPR credits

### GET `/epr/summary` — `citizen`, `recycler`, `admin`
Query: `scope=mine` (citizen). Response: `{ "success": true, "data": [ /* Stat */ ] }` — the frontend expects stats with keys `total`, `pickups`, `weight` but renders whatever list is returned.

### GET `/epr/credits` — `citizen`, `recycler`, `organization`, `admin`
Query: `scope`, `search`, `status`. Response:
```json
{ "success": true, "data": [ { "id": "CR-1004", "date": "2026-11-12", "reference": "PK-1004",
  "category": "Televisions & monitors", "weightKg": 8.6, "credits": 8.6, "status": "Issued" } ], "meta": { "total": 4 } }
```

### GET `/epr/organization-summary` — `organization`
Response: `{ "success": true, "data": [ /* Stat */ ] }` (e.g. credits available, retired, annual target, progress).

### GET `/epr/transactions` — `organization`, `admin`
Query: `status` (`Completed` | `Pending`), `search`. Response:
```json
{ "success": true, "data": [ { "id": "TX-9001", "date": "2026-11-20", "type": "Purchase",
  "counterparty": "ReNew Metals Pvt Ltd", "credits": 1200, "amountInr": 96000, "status": "Completed" } ], "meta": { "total": 5 } }
```
`type`: `Purchase` | `Retirement`.

### POST `/epr/purchase` — `organization`
Request: `{ "credits": 500 }` (integer, minimum 100)
Response `201`: `{ "success": true, "data": { /* transaction, status "Pending" */ } }`
Errors: `400 VALIDATION_ERROR`.

---

## 7. Organizations

### GET `/organizations/contributions` — `organization`
Query: `search`. Response:
```json
{ "success": true, "data": [ { "id": "CN-301", "date": "2026-11-18", "category": "Laptops & computers",
  "weightKg": 420, "recycler": "ReNew Metals Pvt Ltd", "credits": 420 } ], "meta": { "total": 5 } }
```

### GET `/organizations/compliance` — `organization`
Query: `status` (`Compliant` | `At risk` | `Shortfall`). Response:
```json
{ "success": true, "data": [ { "id": "CR-Q3", "period": "Jul – Sep 2026", "target": 1500, "achieved": 1620,
  "status": "Compliant", "filedOn": "2026-10-15" } ], "meta": { "total": 4 } }
```
`filedOn` is `null` if not filed.

### POST `/organizations/compliance/generate` — `organization`
Response `202`: `{ "success": true, "data": { "message": "Compliance report is being generated. You will be notified when it is ready." } }`

### GET `/organizations/certificates` — `organization`
Response:
```json
{ "success": true, "data": [ { "id": "CERT-2026-031", "title": "Quarterly EPR Compliance – Q3 2026",
  "credits": 1620, "issuedOn": "2026-10-16", "status": "Issued" } ], "meta": { "total": 4 } }
```
`status`: `Issued` | `Pending`.

### GET `/organizations/certificates/:id/download` — `organization`
Response: the file itself (`Content-Type: application/pdf`, binary body). The frontend requests it with `responseType: blob` and saves it as `<id>.pdf`.
Errors: `404 NOT_FOUND`, `409 CONFLICT` (certificate not issued yet; error is JSON).

---

## 8. Admin

All endpoints in this section require role `admin`.

### GET `/admin/users`
Query: `role` (`citizen|center|recycler|organization|admin|All`), `status` (`Active|Pending|Suspended|All`), `search` (name or email).
Response: `{ "success": true, "data": [ /* User */ ], "meta": { "total": 12 } }`
The frontend also uses this endpoint with `role=center`, `role=recycler`, `role=organization` for the *Collection Centers*, *Recyclers* and *Organizations* pages.

### PATCH `/admin/users/:id/status`
Request: `{ "status": "Active" }` (`Active` | `Suspended`). Response: `{ "success": true, "data": { /* User */ } }`
Errors: `404 NOT_FOUND`, `409 CONFLICT` (cannot change an admin).

### GET `/admin/approvals`
Query: `status` (`Pending|Approved|Rejected`), `search`. Response:
```json
{ "success": true, "data": [ { "id": "AP-501", "entity": "CleanLoop Depot", "type": "Collection Center",
  "submittedOn": "2026-11-20", "documents": 4, "status": "Pending" } ], "meta": { "total": 5 } }
```
`type`: `Collection Center` | `Recycler` | `Organization` | `Weight dispute`.

### PATCH `/admin/approvals/:id`
Request: `{ "decision": "approve" }` (`approve` | `reject`). Approving an onboarding case must also set the related user's `status` to `Active`.
Response: `{ "success": true, "data": { /* approval with updated status */ } }`
Errors: `404 NOT_FOUND`, `409 CONFLICT` (already decided).

### GET `/admin/audit-logs`
Query: `search`. Response:
```json
{ "success": true, "data": [ { "id": "LG-9101", "time": "2026-11-28T09:12:00", "actor": "Meera Kapoor",
  "action": "Approved collection center", "target": "EcoCollect Center", "ip": "103.21.58.14" } ], "meta": { "total": 6 } }
```
Newest first. The backend should write a log entry for every state-changing endpoint in this document.

### GET `/admin/settings`
Response:
```json
{ "success": true, "data": { "platformName": "E-WasteEPR", "creditPerKg": 1, "minPickupWeight": 1,
  "allowRegistrations": true, "emailNotifications": true, "autoApproveCenters": false } }
```

### PUT `/admin/settings`
Request: same object as above. Response: the saved object in `data`. Errors: `400 VALIDATION_ERROR`.

### GET `/admin/epr`
Credit ledger by account. Query: `search`. Response:
```json
{ "success": true, "data": [ { "id": "CL-701", "holder": "Aarav Sharma", "role": "citizen", "earned": 15.8, "status": "Active" } ], "meta": { "total": 5 } }
```

### POST `/admin/epr/:id/adjust`
Request: `{ "credits": -5, "reason": "Duplicate entry correction" }` (non-zero number, reason ≥ 5 characters)
Response: `{ "success": true, "data": { /* ledger row with new balance in "earned" */ } }`
Errors: `400 VALIDATION_ERROR`, `404 NOT_FOUND`.

*Other admin pages reuse:* `GET /pickups` (Pickup Requests), `GET /recycling?status=Completed` (Recycling Records), `GET /reports/admin` (Reports & Analytics).

---

## 9. Notifications

### GET `/notifications` — Any role
Response:
```json
{ "success": true, "data": [ { "id": "N-1", "title": "Pickup scheduled", "message": "PK-1002 is scheduled for 29 Nov, 10:30 AM.",
  "type": "info", "read": false, "createdAt": "2026-11-27T17:30:00" } ], "meta": { "unread": 2 } }
```
`type`: `info` | `success` | `warning`. Newest first. `meta.unread` drives the bell badge.

### PATCH `/notifications/:id/read` — Any role
Response: `{ "success": true, "data": { /* notification */ } }`

### PATCH `/notifications/read-all` — Any role
Response: `{ "success": true, "data": { "updated": 4 } }`

### DELETE `/notifications/:id` — Any role
Response: `{ "success": true, "data": { "id": "N-1" } }`

---

## 10. Reports & dashboards

### GET `/reports/dashboard` — Any role
Returns the dashboard for the **logged-in user's role** (derive the role from the token).
Response:
```json
{ "success": true, "data": {
  "stats":  [ /* 4 × Stat */ ],
  "charts": [ /* 1–2 × Chart spec */ ],
  "activity": { "title": "Recent pickups",
    "items": [ { "id": "PK-1001", "title": "PK-1001 · Laptops & computers", "subtitle": "14 Model Town, Jalandhar",
                 "status": "Requested", "date": "2026-11-30" } ] } } }
```
`activity.items[].status` may be `null`. Suggested content per role:

| Role | Stats | Charts | Activity |
|---|---|---|---|
| citizen | total pickups, active requests, kg recycled, credits earned | category mix (pie) | recent pickups |
| center | new requests, scheduled, completed, inventory kg | monthly trend (area), category mix (pie) | recent pickups |
| recycler | incoming, awaiting weight check, kg recycled, credits issued | monthly trend (area), credits per month (bar) | recent shipments |
| organization | kg contributed, credits available, annual target, compliant quarters | credits per month (bar), category mix (pie) | recent transactions |
| admin | users, pickup requests, kg recycled, pending approvals | monthly trend (area), credits per month (bar) | recent audit entries |

### GET `/reports/:type` — `center` (type `center`), `recycler` (type `recycler`), `admin` (type `admin`)
Query: `range` = `3m` | `6m`. Response:
```json
{ "success": true, "data": {
  "type": "center",
  "stats": [ /* 3 × Stat */ ],
  "chart": { /* Chart spec, type "area", xKey "month", series collected + recycled */ },
  "rows": [ { "month": "Nov", "collected": 4010, "recycled": 3580, "credits": 3490, "rate": "89%" } ] } }
```
Rows are oldest → newest. `rate` is `recycled / collected` as a percentage string.
Errors: `400 BAD_REQUEST` (unknown type), `403 FORBIDDEN` (type does not match role).

Table CSV export and *Print / Save PDF* are done in the browser; no endpoint is needed.

---

## 11. Public endpoints

### GET `/public/stats` — Public
Home page statistics. Response:
```json
{ "success": true, "data": [ { "key": "kg", "label": "Kilograms recycled", "value": 31.4 },
  { "key": "credits", "label": "EPR credits issued", "value": 15360 },
  { "key": "pickups", "label": "Pickups completed", "value": 4 },
  { "key": "centers", "label": "Verified collection centers", "value": 2 } ] }
```
The frontend renders four items in the order returned.

### POST `/contact` — Public
Request: `{ "name": "…", "email": "…", "subject": "…", "message": "…" }` (message ≥ 10 characters)
Response `201`: `{ "success": true, "data": {} }`
Errors: `400 VALIDATION_ERROR`.

---

## 12. CORS & backend notes
- Allow the frontend origin (`http://localhost:5173` in development) and the `Authorization` header.
- Tokens are sent as `Bearer` headers (not cookies). If you prefer cookies, tell the frontend developer; `src/api/client.js` needs `withCredentials: true`.
- Keep every status string identical to this document: the frontend colours badges and decides which action buttons to show from them.
