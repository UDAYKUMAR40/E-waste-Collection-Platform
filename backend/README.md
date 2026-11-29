# E-WasteEPR Backend

Backend API for **E-WasteEPR – E-Waste Collection & EPR Credit Management Platform**, built with Next.js App Router, PostgreSQL, Prisma ORM, JWT HttpOnly cookie authentication, bcryptjs, and Zod.

> **Note:** This repository contains **only** the backend API. The React + Vite frontend is developed separately and connects via REST + CORS.

## Tech Stack

- **Framework:** Next.js 15 (App Router, API Routes)
- **Runtime:** Node.js + TypeScript
- **Database:** PostgreSQL + Prisma ORM
- **Validation:** Zod
- **Authentication & Security:** JWT (`HttpOnly` cookies + `Bearer` fallback), `bcryptjs`, RBAC, CORS, Audit Logging

## Project Structure

```text
backend/
  src/
    app/api/          # Next.js App Router REST endpoints
    constants/        # Role and status transition constants
    lib/              # Prisma client, JWT, bcrypt, cookies, CORS, errors, response helpers
    middleware/       # Auth & RBAC guards
    middleware.ts     # Global API CORS & security headers
    repositories/     # Database query & transaction helpers
    services/         # Business logic & transaction orchestration
    utils/            # Code generators, pagination, file upload validation
    validations/      # Zod request schemas
  prisma/
    schema.prisma     # PostgreSQL schema (15 models)
    seed.js           # Development/demo seed script
  public/uploads/     # Local file upload storage
  .env.example        # Environment variable template
  API_DOCUMENTATION.md
  DATABASE_SCHEMA.md
```

## Setup Instructions

1. **Install dependencies:**
   ```bash
   cd backend
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and update `DATABASE_URL`, `JWT_SECRET`, `ADMIN_BOOTSTRAP_SECRET`, and `CORS_ALLOWED_ORIGINS`.

3. **Run PostgreSQL migrations & generate Prisma client:**
   ```bash
   npx prisma generate
   npx prisma migrate dev --name init
   ```

4. **Seed development/demo data:**
   ```bash
   npm run prisma:seed
   ```

5. **Start the backend server:**
   ```bash
   npm run dev
   ```
   The API will run on `http://localhost:4000` (e.g., `http://localhost:4000/api/health`).

## Development / Demo Accounts (from `prisma/seed.js`)

| Role | Email | Password | Status |
| :--- | :--- | :--- | :--- |
| `ADMIN` | `admin@ewaste-epr.dev` | `Admin@12345!` | Active |
| `CITIZEN` | `citizen1@ewaste-epr.dev` | `Demo@12345!` | Active |
| `CITIZEN` | `citizen2@ewaste-epr.dev` | `Demo@12345!` | Active |
| `COLLECTION_CENTER` | `center1@ewaste-epr.dev` | `Demo@12345!` | Approved |
| `COLLECTION_CENTER` | `center2@ewaste-epr.dev` | `Demo@12345!` | Approved |
| `RECYCLER` | `recycler1@ewaste-epr.dev` | `Demo@12345!` | Approved |
| `RECYCLER` | `recycler2@ewaste-epr.dev` | `Demo@12345!` | Pending |
| `ORGANIZATION` | `org1@ewaste-epr.dev` | `Demo@12345!` | Approved |
| `ORGANIZATION` | `org2@ewaste-epr.dev` | `Demo@12345!` | Approved |
