# E-WasteEPR REST API Documentation

Base URL: `http://localhost:4000/api`

## Authentication & Security

- **Session Mechanism:** JWT signed with `JWT_SECRET`, delivered in an `HttpOnly` cookie (`ewaste_epr_token` by default). Also accepts `Authorization: Bearer <token>` header for API clients.
- **CORS:** Configured via `CORS_ALLOWED_ORIGINS` with `Access-Control-Allow-Credentials: true`.
- **Standard Response Format:**
  - Success: `{ "success": true, "message"?: string, "data": ... }`
  - Paginated: `{ "success": true, "data": [...], "pagination": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 } }`
  - Error: `{ "success": false, "error": { "code": "ERROR_CODE", "message": "...", "details"?: ... } }`

---

## 1. Health & Reference

### `GET /api/health`
- **Role:** Public
- **Response:** `{ "status": "healthy", "service": "ewaste-epr-backend", "timestamp": "..." }`

### `GET /api/categories`
- **Role:** Public
- **Response:** List of active `EWasteCategory` records.

### `POST /api/categories`
- **Role:** `ADMIN`
- **Request Body:** `{ "code": "SMALL_IT", "name": "Small IT", "hazardousLevel": "LOW" }`

---

## 2. Authentication & Profile

### `POST /api/auth/register`
- **Role:** Public (`CITIZEN`, `COLLECTION_CENTER`, `RECYCLER`, `ORGANIZATION`; `ADMIN` is blocked)
- **Request Body:** `{ "email", "password", "fullName", "role", "organizationProfile"?, "collectionCenterProfile"?, "recyclerProfile"? }`
- **Response (`201`):** `{ "user": { ... } }` + `Set-Cookie`

### `POST /api/auth/login`
- **Role:** Public
- **Request Body:** `{ "email", "password" }`
- **Response (`200`):** `{ "user": { ... } }` + `Set-Cookie`

### `POST /api/auth/logout`
- **Role:** Public
- **Response (`200`):** `{ "loggedOut": true }` (clears auth cookie)

### `GET /api/auth/me`
- **Role:** Authenticated
- **Response (`200`):** `{ "user": { ... } }`

### `POST /api/auth/forgot-password`
- **Role:** Public
- **Request Body:** `{ "email" }`
- **Response (`200`):** `{ "message": "..." }` (includes `devResetToken` in `development` mode only)

### `POST /api/auth/reset-password`
- **Role:** Public
- **Request Body:** `{ "token", "newPassword" }`
- **Response (`200`):** `{ "message": "Password has been reset successfully." }`

### `POST /api/auth/admin-bootstrap`
- **Role:** Bootstrap Secret (`X-Admin-Bootstrap-Secret` header)
- **Request Body:** `{ "email", "password", "fullName", "phone"? }`
- **Response (`201`):** `{ "user": { ... } }`

### `GET /api/profile` & `PATCH /api/profile`
- **Role:** Authenticated
- **PATCH Body:** `{ "fullName"?, "phone"?, "address"?, "city"?, "state"?, "postalCode"? }`

---

## 3. Pickup Management

### `POST /api/pickups`
- **Role:** `CITIZEN`, `ORGANIZATION` (approved), `ADMIN`
- **Request Body:** `{ "categoryId", "collectionCenterId"?, "organizationId"?, "itemDescription", "estimatedWeightKg", "quantity"?, "pickupAddress", "city", "state", "postalCode", "preferredDate"?, "notes"? }`
- **Response (`201`):** Created `PickupRequest` with `trackingCode` and initial `PickupStatusHistory`.

### `GET /api/pickups`
- **Role:** Authenticated (scoped by role)
- **Query Params:** `status`, `search`, `page`, `limit`

### `GET /api/pickups/[id]`
- **Role:** Owner, assigned `COLLECTION_CENTER`, linked `ORGANIZATION`, `RECYCLER` (if collected/delivered), `ADMIN`

### `PATCH /api/pickups/[id]/status`
- **Role:** `CITIZEN` (cancel only), `COLLECTION_CENTER` (approved), `RECYCLER` (approved), `ADMIN`
- **Request Body:** `{ "status", "actualWeightKg"?, "reason"?, "notes"? }`

---

## 4. Collection Center Operations

### `GET /api/collection-centers/requests`
- **Role:** `COLLECTION_CENTER` (approved)
- **Query Params:** `status`, `includeUnassigned` (`true`/`false`), `page`, `limit`

### `POST /api/collection-centers/requests/[id]/accept`
- **Role:** `COLLECTION_CENTER` (approved)
- **Request Body:** `{ "notes"?, "scheduledDate"? }`

### `POST /api/collection-centers/requests/[id]/reject`
- **Role:** `COLLECTION_CENTER` (approved)
- **Request Body:** `{ "reason" }`

### `PATCH /api/collection-centers/requests/[id]/schedule`
- **Role:** `COLLECTION_CENTER` (approved)
- **Request Body:** `{ "scheduledDate", "staffName"?, "staffPhone"?, "vehicleNumber"?, "staffUserId"?, "notes"? }`

---

## 5. Recycling & Weight Verification

### `GET /api/recycling/records`
- **Role:** Authenticated (scoped by role)
- **Query Params:** `status`, `eligibleOnly`, `page`, `limit`

### `POST /api/recycling/records`
- **Role:** `RECYCLER` (approved), `ADMIN`
- **Request Body:** `{ "pickupRequestId", "categoryId"?, "receivedWeightKg", "recyclingMethod"?, "notes"? }`

### `POST /api/recycling/verify-weight`
- **Role:** `RECYCLER` (approved), `ADMIN`
- **Request Body:** `{ "recyclingRecordId", "verifiedWeightKg", "verificationStatus": "VERIFIED"|"DISCREPANCY"|"REJECTED", "weighbridgeRef"?, "notes"? }`

### `PATCH /api/recycling/records/[id]/complete`
- **Role:** `RECYCLER` (approved), `ADMIN`
- **Request Body:** `{ "processedWeightKg", "recoveredMaterialKg", "residueWeightKg", "recyclingMethod"?, "notes"? }`

---

## 6. EPR Credit Management

### `GET /api/epr/credits`
- **Role:** `ORGANIZATION`, `RECYCLER`, `ADMIN`
- **Response:** Summary clearly separating `estimatedCredits`, `pendingApprovalCredits`, `approvedCredits`, `rejectedCredits`, `verifiedWeightKg`, and `activeRules`.

### `GET /api/epr/transactions`
- **Role:** `ORGANIZATION`, `RECYCLER`, `ADMIN`
- **Query Params:** `organizationId`, `status`, `transactionType` (`ESTIMATED`|`VERIFIED`), `page`, `limit`

### `PATCH /api/epr/transactions/[id]`
- **Role:** `ADMIN`
- **Request Body:** `{ "status": "APPROVED"|"REJECTED"|"REVOKED", "rejectionReason"? }`

### `POST /api/epr/calculate`
- **Role:** `ORGANIZATION` (approved), `RECYCLER` (approved), `ADMIN`
- **Request Body:** `{ "recyclingRecordId", "organizationId"?, "ruleId"?, "mode": "ESTIMATED"|"VERIFIED", "calculationNotes"? }`
- **Notes:** `VERIFIED` mode requires `isEligibleForEPR === true` and `WeightVerification.verificationStatus === VERIFIED`, and prevents duplicate generation via DB unique constraint + transaction.

### `GET /api/epr/reports`
- **Role:** `ORGANIZATION`, `ADMIN`
- **Response:** Organization-wise EPR target fulfillment & credit summary.

### `GET /api/epr/rules` & `POST /api/epr/rules` & `PATCH /api/epr/rules/[id]`
- **GET Role:** Authenticated
- **POST / PATCH Role:** `ADMIN`

---

## 7. Documents & Notifications

### `GET /api/documents` & `POST /api/documents`
- **Role:** Authenticated
- **POST:** `multipart/form-data` with `file` (`.pdf`, `.jpg`, `.jpeg`, `.png`, `.webp`, `.csv`, max 5MB), `documentType`, `pickupRequestId`?, `recyclingRecordId`?

### `GET /api/notifications` & `PATCH /api/notifications`
- **Role:** Authenticated
- **PATCH Body:** `{ "notificationIds"?: string[], "markAll"?: boolean }`

---

## 8. Admin Management

### `GET /api/admin/dashboard`
- **Role:** `ADMIN`

### `GET /api/admin/users` & `PATCH /api/admin/users`
- **Role:** `ADMIN`
- **PATCH Body:** `{ "userId", "isActive": boolean }`

### `GET /api/admin/approvals` & `PATCH /api/admin/approvals`
- **Role:** `ADMIN`
- **PATCH Body:** `{ "entityType": "COLLECTION_CENTER"|"RECYCLER"|"ORGANIZATION", "entityId", "decision": "APPROVED"|"REJECTED"|"SUSPENDED", "rejectionReason"? }`

### `GET /api/admin/audit-logs`
- **Role:** `ADMIN`
- **Query Params:** `action`, `entityType`, `actorId`, `page`, `limit`


---

## 9. Web app compatibility layer (`/api/web/*`)

The React frontend talks to `/api/web/*`, a thin layer over the services above that returns the shapes described in `frontend/API_CONTRACT.md`. Source: `src/lib/web/` and `src/app/api/web/[...path]/route.ts`. Auth is `Authorization: Bearer <token>` (token returned by `POST /api/web/auth/login`).
