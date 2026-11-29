# E-Waste EPR – combined project

```
ewaste-epr/
├── frontend/   React + Vite   → http://localhost:5173
└── backend/    Next.js + Prisma + PostgreSQL → http://localhost:4000
```
Open `ewaste-epr.code-workspace` in VS Code to see both folders together.

## Quickest way: one command
Install **Node 18+** and **Docker Desktop** (or have your own PostgreSQL), then:

* Windows: double-click `start.bat`
* Mac/Linux: `./start.sh`   (or `node start.mjs` anywhere)

It creates `backend/.env`, starts PostgreSQL in Docker, installs dependencies, creates the tables, seeds demo data and starts both servers. Open http://localhost:5173.

## Manual setup
### 1. Run the backend
Needs Node 18+ and a running PostgreSQL.

```bash
cd backend
cp .env.example .env          # set DATABASE_URL and JWT_SECRET (CORS already allows localhost:5173)
npm install
npx prisma migrate dev --name init
npm run prisma:seed           # demo accounts + e-waste categories + credit rules
npm run dev                   # http://localhost:4000
```

### 2. Run the frontend
```bash
cd frontend
npm install
npm run dev                   # http://localhost:5173
```
`frontend/.env` is already set to the real backend:
```
VITE_API_BASE_URL=http://localhost:4000/api/web
VITE_USE_MOCK=false
```
(Set `VITE_USE_MOCK=true` to go back to the offline mock data.)

## Demo logins (from the seed)
| Role | Email | Password |
|---|---|---|
| Admin | admin@ewaste-epr.dev | Admin@12345! |
| Citizen | citizen1@ewaste-epr.dev | Demo@12345! |
| Collection center | center1@ewaste-epr.dev | Demo@12345! |
| Recycler | recycler1@ewaste-epr.dev | Demo@12345! |
| Organization | org1@ewaste-epr.dev | Demo@12345! |

## How the two halves are connected
The backend already had its own API (`/api/*`). The frontend was built against a different contract
(`frontend/API_CONTRACT.md`), so a **compatibility layer** was added to the backend at **`/api/web/*`**:

* `backend/src/app/api/web/[...path]/route.ts` – single catch-all route
* `backend/src/lib/web/` – router, mappers and one file per area (`routes/*.ts`)

It reuses the backend's existing services (pickup, recycling, EPR, admin, auth) so all business rules,
audit logs and notifications still apply, and only translates the data into the shapes the UI expects
(role names `center`, status names `Requested → … → Completed`, etc.). The original `/api/*` routes are untouched.

Auth uses a Bearer token returned by `POST /api/web/auth/login` (the frontend stores it), not the cookie.

## End-to-end test flow
1. Citizen → *Request pickup* (needs city / state / PIN).
2. Center → *New requests* → Accept → *Accepted* → Schedule → *Scheduled* → Mark collected → *Inventory* → Dispatch.
3. Recycler → *Incoming waste* → Mark received → *Weight verification* → Verify → *Received materials* → Complete recycling.
4. Citizen sees credits under *EPR credits*. For pickups requested by an **organization**, a credit transaction is
   created; Admin → *Verification & approvals* → approve the "Credit approval" case, and the organization sees it as issued.
5. New centers / recyclers / organizations register with extra business details and wait in *Pending* until an admin approves them.

## Behaviour notes (things that differ from the old mock)
* **Credits**: organizations receive credit transactions (admin-approved). Citizens and recyclers see credits derived from
  completed recycling × the active EPR rule (credits/kg) – these are configurable demo rules, not government figures.
* **Buy credits** was removed: the backend has no credit marketplace.
* **Certificates** are generated as PDFs from approved credit transactions.
* **Compliance reports** compare the organization's annual kg target (÷4 per quarter) with verified kg.
* **Inventory** is derived from collected pickups; "Dispatch" hands a batch to recyclers.
* When a recycler completes a job the UI doesn't ask for recovered/residue kg, so the full verified weight is recorded as processed.
* New DB tables: `PlatformSetting`, `CreditAdjustment`, `ContactMessage` (run the migration above).
* Pickup IDs shown in the UI are the backend tracking codes (e.g. `PKP-20261129-AB12CD`).
