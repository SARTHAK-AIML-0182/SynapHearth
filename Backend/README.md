# Multi-Business Management Platform

A production-oriented, secure, responsive multi-business operations platform supporting:
1. **PG Management** — *Ashiyana Space – Premium PG* (and PG Resident Portal)
2. **Mess Management** — *Suhani Kitchen* (and Mess Customer Portal)

Designed with extensible multi-tenant business isolation so future categories (Hotels, Supermarkets, Retail, Restaurants) plug into the shared auth, membership, RBAC, QR, document, notification, and audit core.

---

## Architecture

- **Frontend (`apps/web`)**: Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui-style primitives, React Hook Form, Zod.
- **Backend (`apps/api`)**: NestJS, TypeScript, REST APIs (`/api/v1`), JWT access tokens + rotating HttpOnly refresh token sessions, server-side RBAC & business isolation guards, Helmet, strict CORS, rate limiting.
- **Database (`prisma`)**: PostgreSQL + Prisma ORM with strict relational foreign keys, indexes, transactions, and separated PG and Mess operational schemas.
- **Infrastructure**: Redis (rate limiting & session revocation cache, with explicit dev-only in-memory fallback when `REDIS_URL` is omitted outside production), Private Document Storage (`local_private` with HMAC-signed short-lived links, extensible to S3), Docker Compose.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/BACKUP_AND_RECOVERY.md](docs/BACKUP_AND_RECOVERY.md).

---

## Installation Instructions

1. **Prerequisites**:
   - Node.js `>= 22` and npm `>= 10`
   - PostgreSQL `16` and Redis `7` (or Docker Compose)

2. **Install dependencies & build shared packages**:
```bash
npm install
npm run prisma:generate
npm run build --workspace=@platform/types
npm run build --workspace=@platform/validation
npm run build --workspace=@platform/shared
```

---

## Environment Variables

Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Key variables:
- `DATABASE_URL`: PostgreSQL connection string.
- `REDIS_URL`: Redis connection string (`redis://localhost:6379`). Required in production.
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `DOCUMENT_SIGNING_SECRET`, `QR_TOKEN_PEPPER`, `CSRF_SECRET`: Cryptographic secrets (minimum 32 chars in production).
- `OTP_PROVIDER`: Set `dev_mock` only in development/test (clearly labelled in UI/API; never sends real SMS). Production requires a configured SMS provider.
- `PAYMENT_PROVIDER`: `unconfigured` by default; owner verification/recording is used until a real gateway is configured.
- `ALLOW_DEV_SEED`: `true` only in non-production environments to seed development demo accounts.

---

## Database Setup, Migrations & Seeding

1. **Start PostgreSQL & Redis via Docker**:
```bash
docker compose up -d postgres redis
```

2. **Run Prisma migrations**:
```bash
npm run prisma:migrate
```
For production deployments:
```bash
npm run prisma:deploy
```

3. **Seed initial data** (*Ashiyana Space – Premium PG* with all floors, facilities, and 32 residential rooms; *Suhani Kitchen* Mess; roles & permissions; and dev-only accounts when `ALLOW_DEV_SEED=true` and `NODE_ENV!=production`):
```bash
npm run prisma:seed
```

### Seeded Development Accounts (Non-Production Only)
When `ALLOW_DEV_SEED=true` and `NODE_ENV !== "production"`, `prisma/seed.ts` creates:
- PG Owner (`Ashiyana Space – Premium PG`): `dev.pg.owner@ashiyana.local` / `+919000000001`
- Mess Owner (`Suhani Kitchen`): `dev.mess.owner@suhani.local` / `+919000000002`
- Platform Admin: `dev.admin@platform.local` / `+919000000000`
- Password: value of `DEV_SEED_PASSWORD` env var (defaults to `DevOnly!Pass2026` in dev only).

---

## Development Startup Commands

Start both NestJS API (port `4000`) and Next.js Web (port `3000`):
```bash
npm run dev
```

Or individually:
```bash
npm run dev:api
npm run dev:web
```

---

## Testing Commands

1. **Backend Unit Tests (Jest)**:
```bash
npm test
```

2. **Backend Integration & Security E2E Tests (Jest + Supertest + PostgreSQL)**:
```bash
npm run test:e2e --workspace=@platform/api
```

3. **Frontend End-to-End Tests (Playwright)**:
```bash
npm run test:e2e
```

---

## Deployment Instructions

1. Set strong production secrets in `.env` (`NODE_ENV=production`, `COOKIE_SECURE=true`, `ALLOW_DEV_SEED=false`, real `OTP_PROVIDER`, real `REDIS_URL`, real `DATABASE_URL`).
2. Run database migrations:
```bash
npm run prisma:deploy
npm run prisma:seed
```
3. Build and launch all containers:
```bash
docker compose up -d --build
```
