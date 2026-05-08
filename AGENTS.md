# Citizenwatch - Development Guide

## Cursor Cloud specific instructions

### Architecture

- **Web frontend** (`/workspace/web`): Next.js 16 + React 19 + Tailwind CSS 4 + Leaflet maps (port 3000)
- **API backend** (`/workspace/apps/api`): Express 5 + Prisma ORM + TypeScript (port 3001)
- **Database**: PostgreSQL 15 + PostGIS 3.4 via Docker (port 5433)

### Starting Services

1. **Docker (PostgreSQL + Redis):** `sudo dockerd &>/tmp/dockerd.log &` then `sudo docker compose up -d` from `/workspace`
2. **API backend:** `cd /workspace/apps/api && npx nodemon --exec "npx ts-node --transpile-only" src/index.ts`
   - Must use `--transpile-only` flag because the codebase has pre-existing type errors in `notifications.ts` that block `ts-node` in strict mode
   - Requires `.env` file at `/workspace/apps/api/.env` with `DATABASE_URL="postgresql://user:password@localhost:5433/citizenwatch-db"`
3. **Web frontend:** `cd /workspace/web && npm run dev`

### Key Gotchas

- The API uses OTP-based auth. OTPs are printed to the server console (stdout) as `[MOCK SMS] -> OTP for <email> is: <code>`. Read server logs to get OTPs during testing.
- The `--transpile-only` flag is required for ts-node because Prisma-generated types have minor incompatibilities with strict TypeScript checking (e.g., `id` field in `NotificationWhereUniqueInput`).
- The web frontend hardcodes `http://localhost:3001` as the API URL in multiple files.
- After `npm install` in `/workspace/apps/api`, always run `npx prisma generate` to generate the Prisma client. If the database schema changed, run `npx prisma db push`.
- Seed data: `cd /workspace/apps/api && npx ts-node prisma/seed.ts` — creates test users with password `password123`.

### Lint / Build / Test

- **Lint (web):** `cd /workspace/web && npm run lint`
- **Build (web):** `cd /workspace/web && npm run build`
- No automated test suite exists for either service.
