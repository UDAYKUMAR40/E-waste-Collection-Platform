# E-WasteEPR – Frontend

React + Vite frontend for the E-Waste Collection & EPR Credit Management Platform.
It has public pages, five role-based dashboards (Citizen, Collection Center, Recycler, Organization, Admin) and is ready to connect to a separate Next.js backend.

**Stack:** React 18, Vite, JavaScript, Tailwind CSS 3, React Router DOM 6, Axios, Lucide React, Recharts, React Hook Form, Zod, Sonner.

## 1. Install and run (Windows PowerShell)

Install Node.js 18 or newer from https://nodejs.org first. Then run these commands **one line at a time**.

Check Node is installed:
```powershell
node --version
```
Go into the project folder (change the path to wherever you unzipped it):
```powershell
cd C:\path\to\e-waste-epr
```
Install the packages (takes a minute or two):
```powershell
npm install
```
Create your environment file:
```powershell
Copy-Item .env.example .env
```
Start the website:
```powershell
npm run dev
```
Open **http://localhost:5173** in your browser. Press `Ctrl + C` in the terminal to stop it.

Other commands:
```powershell
npm run build      # production build into /dist
npm run preview    # serve the production build locally
```

## 2. Demo mode (no backend needed)

`.env` contains `VITE_USE_MOCK=true`, so the app uses built-in sample data from `src/mock/`. On the login page click a role button (Citizen, Center, Recycler, Organization, Admin). Password for all demo accounts: `password123`.

Changes you make (accept a request, verify a weight, buy credits…) are kept in memory and reset when you refresh the page.

## 3. Connecting the real backend

1. Build the endpoints listed in **API_CONTRACT.md** in your Next.js project.
2. Edit `.env`:
   ```
   VITE_API_BASE_URL=http://localhost:3000/api
   VITE_USE_MOCK=false
   ```
3. Restart `npm run dev` (Vite only reads `.env` at startup).
4. Allow CORS for `http://localhost:5173` in the backend.

Nothing else changes. Components never call Axios directly; they call the files in `src/services/`, and those call the one Axios client in `src/api/client.js`.

## 4. Folder structure

```
src/
  api/          client.js (the only Axios instance), withMock.js (mock on/off switch)
  assets/       (empty, for images you add later)
  components/   Navbar, Sidebar, DataTable, DataPage, Modal, StatCard, Charts, FormField, ...
  constants/    roles.js, navigation.js (sidebar items for every role)
  context/      AuthContext.jsx (logged-in user)
  hooks/        useFetch.js, useDebounce.js
  layouts/      PublicLayout, AuthLayout, DashboardLayout
  mock/         db.js + handlers.js  <- TEMPORARY sample data, only used when VITE_USE_MOCK=true
  pages/        public pages + pages/dashboard/ (role pages)
  routes/       AppRoutes.jsx, ProtectedRoute.jsx
  services/     authService, pickupService, recyclingService, eprService, organizationService, adminService, ...
  styles/       index.css (Tailwind + shared classes)
  utils/        schemas.js (Zod), format.js, download.js
```

## 5. How the pieces fit

- **Sidebar and routes** come from `src/constants/navigation.js`. Each item's `key` becomes the URL, e.g. `/recycler/weight-verification`.
- **Which page shows for each key** is set in `src/pages/dashboard/pageRegistry.jsx`.
- Most dashboard list pages use `<DataPage>`: you give it a `load` function, `columns`, optional `filters` and row `actions`, and it handles search, filters, sorting, pagination, CSV export, confirmation dialogs, loading, empty and error states.
- **Route protection:** `ProtectedRoute` sends logged-out users to `/login` and sends users with the wrong role to their own dashboard.
- **To add a new page:** add an item in `navigation.js`, add the page in `pageRegistry.jsx`, and add a service function if it needs data.

## 6. Notes

- The reference screenshots were not included with the request, so the design follows the written colour palette and the layout described in the brief. Update colours in `tailwind.config.js` and shared button/card styles in `src/styles/index.css`.
- The font (Public Sans) loads from Google Fonts; the app falls back to the system font when offline.
- Certificates download as simple HTML files in demo mode; the real endpoint should return a PDF.
