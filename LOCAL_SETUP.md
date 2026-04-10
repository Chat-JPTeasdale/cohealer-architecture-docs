# Local Development Setup

## Prerequisites

- Node.js 22+
- PostgreSQL 16+ (local Docker or [Neon](https://neon.tech))
- Cloudflare account (for `wrangler dev` and Hyperdrive in remote mode)

> Neo4j and a Clerk account were required by an earlier version of the project — neither is needed today.

## 1. Clone and install

```bash
git clone https://github.com/JPTeasdale/cohealer.git
cd cohealer
npm install
git config core.hooksPath .githooks
```

## 2. Environment variables

There are two env files, both gitignored:

- **`.env`** — secrets and shared values (Stripe, AWS SES, PostHog, Better Auth). See `.env.example`.
- **`.env.local`** — local-only values that don't belong in CI or prod (`DATABASE_URL`, the local Hyperdrive visitor connection string). See `.env.local.example`.

```bash
cp .env.example .env
cp .env.local.example .env.local
# Fill in the values in both files
```

### What each variable is for

**`.env` (shared / production-shaped)**

| Variable | Required | Notes |
|---|---|---|
| `BETTER_AUTH_SECRET` | yes | `openssl rand -base64 30` |
| `BETTER_AUTH_URL` | yes | e.g. `http://localhost:5173` for local |
| `STRIPE_SECRET_KEY` | yes (eventually) | Stripe test key (`sk_test_...`) |
| `STRIPE_WEBHOOK_SECRET` | yes (eventually) | From Stripe Dashboard → Webhooks |
| `AWS_ACCESS_KEY_ID` | optional | SES sender (email is currently a `console.log` stub) |
| `AWS_SECRET_ACCESS_KEY` | optional | |
| `EMAIL_FROM_ADDRESS` | optional | |
| `POSTHOG_API_KEY` | optional | Server-side key |

**`.env.local` (local only)**

| Variable | Notes |
|---|---|
| `DATABASE_URL` | Owner connection used by Drizzle Kit migrations and `db:init`. Format: `postgresql://owner:pass@host:5432/cohealer?sslmode=require` |
| `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_DB` | Visitor connection used by the Worker locally. The username here is the LOGIN role created by `db:init`. |
| `VITE_POSTHOG_KEY` | Build-time PostHog key |

## 3. Provision Postgres roles

Cohealer relies on Postgres role + RLS isolation. After your database is reachable via `DATABASE_URL`, run:

```bash
npm run db:init
```

This is idempotent and:

- creates the four data roles `ch_admin`, `ch_practitioner`, `ch_client`, `ch_system` (`NOLOGIN`)
- creates (or updates the password of) the LOGIN visitor role from `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_DB`
- grants every data role to the visitor role and assigns table/sequence privileges
- sets default privileges so future tables inherit the same grants

## 4. Apply migrations

```bash
npm run db:migrate
```

> If this fails with "no schema found", note that `drizzle.config.ts` still points to the pre-refactor path `./src/lib/db/schema`. Update it to `./src/lib/db/schema` first.

## 5. Run the dev server

```bash
npm run dev
# App at http://localhost:5173
# Health check:
curl http://localhost:5173/api/health
# {"status":"ok","version":"1.0.0","timestamp":"..."}
# OpenAPI spec:
curl http://localhost:5173/api/openapi.json
```

## 6. Tests

```bash
npm test          # vitest (unit + component, happy-dom)
npm run test:e2e  # playwright (Chromium against npm run dev)
```

The DB-backed RLS validation suite in `test_db/` is excluded from `npm test`. Run it directly with `npx vitest run test_db/` against a database that has migrations applied.

## 7. Lint, format, type check

```bash
npm run lint        # biome check
npm run lint:fix    # biome check --write
npm run check       # tsc --noEmit
```

Biome is the source of truth for both formatting (tabs, double quotes) and linting. Use it via your IDE plugin if possible — files outside `src/routeTree.gen.ts` and `worker-configuration.d.ts` are all in scope.

## 8. Regenerating types

| Command | Output |
|---|---|
| `npm run gen:cf` | `worker-configuration.d.ts` from `wrangler.jsonc` + `.env.example` |
| `npm run gen:auth` | better-auth Drizzle schema from `better-auth.config.ts` |
| `npm run gen:api` | OpenAPI types in `src/lib/api/v1.d.ts` (currently broken — see PLAN.md) |
