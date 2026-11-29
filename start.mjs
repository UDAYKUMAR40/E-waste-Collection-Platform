// One-command launcher: node start.mjs
// Sets up the database, installs dependencies, seeds demo data and starts backend + frontend.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const be = join(root, 'backend');
const fe = join(root, 'frontend');
const log = (m) => console.log(`\n\x1b[32m▶ ${m}\x1b[0m`);
const run = (cmd, cwd, quiet = false) =>
  spawnSync(cmd, { cwd, shell: true, stdio: quiet ? 'ignore' : 'inherit' }).status === 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const major = Number(process.versions.node.split('.')[0]);
if (major < 18) { console.error('Node.js 18 or newer is required.'); process.exit(1); }

// 1. Backend environment file
if (!existsSync(join(be, '.env'))) {
  log('Creating backend/.env');
  copyFileSync(join(be, '.env.example'), join(be, '.env'));
  const env = readFileSync(join(be, '.env'), 'utf8').replace(
    /JWT_SECRET=".*"/, `JWT_SECRET="${randomBytes(32).toString('hex')}"`
  );
  writeFileSync(join(be, '.env'), env);
}

// 2. Database (Docker if available; otherwise use your own PostgreSQL from backend/.env)
if (run('docker --version', root, true)) {
  log('Starting PostgreSQL with Docker');
  if (!run('docker compose up -d db', root)) run('docker-compose up -d db', root);
} else {
  log('Docker not found – using the PostgreSQL configured in backend/.env (DATABASE_URL)');
}

// 3. Dependencies
for (const [name, dir] of [['backend', be], ['frontend', fe]]) {
  if (!existsSync(join(dir, 'node_modules'))) {
    log(`Installing ${name} dependencies (first run only)`);
    if (!run('npm install', dir)) process.exit(1);
  }
}

// 4. Database schema + demo data (retry while PostgreSQL starts up)
log('Preparing database');
let ready = false;
for (let i = 1; i <= 30 && !ready; i += 1) {
  ready = run('npx prisma db push --skip-generate', be, true);
  if (!ready) { process.stdout.write(`  waiting for database… (${i}/30)\r`); await sleep(2000); }
}
if (!ready) {
  console.error('\nCould not reach PostgreSQL. Start it (or Docker) and check DATABASE_URL in backend/.env, then run again.');
  process.exit(1);
}
if (!run('npx prisma generate', be)) process.exit(1);
log('Seeding demo data');
if (!run('npm run prisma:seed', be)) process.exit(1);

// 5. Start both servers
log('Starting backend (4000) and frontend (5173)');
const procs = [
  spawn('npm run dev', { cwd: be, shell: true, stdio: 'inherit' }),
  spawn('npm run dev', { cwd: fe, shell: true, stdio: 'inherit' }),
];
console.log(`
┌──────────────────────────────────────────────────────────┐
│  App:      http://localhost:5173                         │
│  Admin:    admin@ewaste-epr.dev      / Admin@12345!      │
│  Citizen:  citizen1@ewaste-epr.dev   / Demo@12345!       │
│  Center:   center1@ewaste-epr.dev    / Demo@12345!       │
│  Recycler: recycler1@ewaste-epr.dev  / Demo@12345!       │
│  Org:      org1@ewaste-epr.dev       / Demo@12345!       │
│  Press Ctrl+C to stop                                    │
└──────────────────────────────────────────────────────────┘`);
const stop = () => { procs.forEach((p) => p.kill()); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
