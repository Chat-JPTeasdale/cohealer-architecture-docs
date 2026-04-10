# Cohealer — Architecture & Technical Specification

> This document reflects the **current state** of the codebase. For the original aspirational design (PropelAuth, Neo4j, Cloudflare Workflows, dynamic R2-stored workers), see the git history of this file. The platform has been substantially simplified during refactoring.

## 1. Product Summary

Cohealer is a HIPAA-targeted multi-tenant SaaS for functional-medicine practitioners and their clients. A practice (`organization`) contains practitioners (members) who manage clients via care-team assignments. The platform is built around uploading documents (lab results), associating them with clients, and surfacing analysis — but as of this revision, the **lab extraction / graph analysis pipeline is not implemented**. The current code covers auth, multi-tenancy, organization/invitation flows, audit logging, and the API/RLS scaffolding required to safely add features.

## 2. Tech Stack (actual)

| Layer | Choice |
|-------|--------|
| Framework | **TanStack Start** (React 19, file-based routes, SSR) |
| Runtime | **Cloudflare Workers** (`compatibility_date: 2026-03-01`, `nodejs_compat`) |
| Build | Vite + `@cloudflare/vite-plugin` + `@tanstack/react-start/plugin/vite` + Babel React Compiler preset |
| Server API | **Hono** (`@hono/zod-openapi` / `OpenAPIHono`) mounted at `/api/*` |
| Auth | **better-auth** (`admin`, `jwt`, `emailOTP`, `organization` plugins) backed by Drizzle + Cloudflare KV secondary storage |
| Database | **Neon Postgres** via **Cloudflare Hyperdrive** binding (`DB`) |
| ORM | **Drizzle ORM** + `postgres-js` driver (`max: 1` connection, Hyperdrive multiplexes) |
| Storage | **Cloudflare R2** (`STORAGE` binding) — wired in config, not yet used in code |
| Cache / KV | **Cloudflare KV** (`KV` binding) — used as better-auth secondary storage |
| AI | **Cloudflare AI gateway** binding (`AI`, gateway `chatjpt-gateway`) — wired in config, not yet used |
| Validation | Zod (via `@hono/zod-openapi`) + `drizzle-zod` for schema-derived insert/select |
| Frontend data | `openapi-fetch` + `openapi-react-query` + TanStack Query |
| UI | shadcn/ui (`base-nova` style), Tailwind v4, Sonner toasts, Lucide icons, Fontsource (Newsreader, Libre Franklin) |
| Tooling | Biome (format + lint, tab indent), TypeScript strict, Drizzle Kit |
| Tests | Vitest (`happy-dom`), Playwright (e2e in `test_e2e/`), separate Postgres-backed tests in `test_db/` |
| Analytics | PostHog (browser-side, init from `__POSTHOG_KEY__` window globals) |
| Payments | Stripe SDK installed; **no integration code yet** |
| Email | TODO — invitation emails currently `console.log` only |

## 3. Top-Level Architecture

A single Cloudflare Worker handles every request:

```
Request
  │
  ▼
src/lib.ts  (default fetch handler)
  ├── url.pathname.startsWith("/api/")  ──▶  api.fetch (Hono)
  └── otherwise                          ──▶  TanStack Start handler (SSR + server fns)
```

The Worker shares context (`env`, `executionCtx`) with both TanStack Start route loaders/server functions and the Hono app.

### 3.1 Hono API (`src/lib/api/`)

```
api = OpenAPIHono().basePath("/api")
  .onError(handleError)             // converts AppError → JSON
  .use("*", rateLimitMiddleware)    // currently a no-op stub
  .use("*", apiMiddlewareSetup)     // injects { db, auth }

  .route("/health", healthRouter)              // public
  .on(["POST","GET"], "/auth/*", authHandler)  // delegated to better-auth
  .use("/v1/*", apiMiddlewareRequireAuth)      // injects { session, querySystem }
  .route("/v1/invitations", invitationsRouter)
  .route("/v1/client", clientRouter)           // empty placeholder
  .route("/v1/practitioner", practitionerRouter)

  .doc31("/openapi.json", { ... })             // OpenAPI 3.1 spec
```

`/v1/practitioner/*` adds:

1. A scoped middleware that requires `session.session.activeOrganizationId` and constructs a **practitioner-roled** DB query (`createPractitionerDb`) injected as `c.get("query")`.
2. The `/v1/practitioner/practices` REST router (built from the `organization` table).
3. An `apiMiddlewarePractitionerAudit` middleware (registered _after_ `/practices`, _before_ `/clients`) that fires an `auditLog` insert as `ctx.waitUntil`-style work after each response.
4. The `/v1/practitioner/clients` REST router (currently bound to the `user` table — likely a placeholder).

### 3.2 Auto-generated REST routes

`src/lib/api/utils/api-rest-route.ts` exports `createRESTRoute(table)`. Given any Drizzle Postgres table with an `id` integer PK, it returns a fully-typed `OpenAPIHono` router with:

- `POST /` — create (body schema from `drizzle-zod` `createInsertSchema`)
- `GET /` — list, page/pageSize query, returns `{ data, total, page, pageSize }`
- `GET /{id}` — get by id
- `PATCH /{id}` — partial update
- `DELETE /{id}` — hard delete (does **not** use the `softDelete` helper)

All handlers use the per-request `c.get("query")` (the role-scoped Drizzle transaction). New tables get a router by adding two lines.

### 3.3 TanStack Start app (`src/routes/`)

File-based routes:

| Path | Auth | Purpose |
|---|---|---|
| `/` | public | Marketing landing page (composed of `landing-*` blocks) |
| `/auth/sign-in`, `/auth/sign-up`, `/auth/forgot-password` | public | better-auth credentials + email OTP flow |
| `/me` | required | Client/patient portal shell |
| `/me/work-with-me/$inviteId` | public | Client invitation acceptance |
| `/practice` | required | Practitioner shell (redirects to `/auth/sign-in` if no session) |
| `/practice/` (index) | required | Lists practices via `useApiQuery("get", "/api/v1/practitioner/practices")` |
| `/practice/settings` | required | Practice settings page |
| `/join-my-practice/$inviteId` | public | Practitioner invitation acceptance |

The root route (`__root.tsx`) calls `getSession()` (a server function) in `beforeLoad` and exposes `{ session, user }` on the route context. `useAuth()` reads it via `Route.useRouteContext()`.

### 3.4 Auth (`src/lib/auth/`)

- **`better-auth.ts`** — exports `betterAuthOptions` (used for CLI codegen) and `createAuth(db, env, ctx)` which wires in the `organization` plugin with hooks:
  - `afterAcceptInvitation`: when an invite with `role === "client"` is accepted, inserts a `careTeamAssignment` row linking the inviter (practitioner) and the new user (client).
  - `sendInvitationEmail`: builds `/me/work-with-me/{id}` (clients) or `/join-my-practice/{id}` (practitioners) URLs. Currently `console.log` — TODO email integration.
  - Secondary storage uses Cloudflare KV with `auth:` prefix.
  - `backgroundTasks.handler` is wired to `ctx.waitUntil`.
  - IDs are serial integers (`generateId: "serial"`), not UUIDs.
- **`auth-client.ts`** — `createAuthClient` for the browser, with the same plugin set.
- **`auth.functions.ts`** — `getSession` and `ensureSession` TanStack Start server functions, used by route loaders.
- **`auth-hooks.ts`** — `useAuth()` reads from the root route context and exposes `signOut`.

### 3.5 Database & RLS (`src/lib/db/`)

#### Connection factory

```ts
createDb(connectionString)            // base Drizzle client (postgres-js, max:1)
createClientDb(db, jwt)               // wraps every call in a tx with SET LOCAL ROLE ch_client
createPractitionerDb(db, userId, practiceId)  // SET LOCAL ROLE ch_practitioner + context vars
createSystemDb(db)                    // SET LOCAL ROLE ch_system (privileged)
softDelete(tx, table, where)          // UPDATE … SET deleted_at = NOW()
```

Every role-scoped query opens a transaction, sets the Postgres role, and sets `app.current_user_id` / `app.current_organization_id` via `set_config(..., true)` (transaction-local). RLS policies read these via `current_setting('app.current_*', true)`.

The Hyperdrive visitor is a `LOGIN` Postgres role that has been `GRANT`ed every `ch_*` data role; the application switches roles per transaction.

#### Roles (`scripts/db-init.ts` + `scripts/db-init-roles.ts`)

| Role | LOGIN | Privileges |
|---|---|---|
| `ch_admin` | NO | full CRUD on all tables |
| `ch_practitioner` | NO | full CRUD; differentiation enforced **only** by RLS policies |
| `ch_client` | NO | `SELECT` only |
| `ch_system` | NO | full CRUD; used for audit writes and background work |
| visitor (`{HYPERDRIVE_USER}`) | YES | granted all four `ch_*` roles |

`npm run db:init` is idempotent and safe to re-run.

#### Schema (`src/lib/db/schema/`)

| Module | Tables |
|---|---|
| `auth.ts` | `user`, `session`, `account`, `verification`, `organization`, `member`, `invitation`, `jwks` (better-auth canonical tables) |
| `clients.ts` | `careTeamAssignment` (+ `clientStatusEnum`: `active` / `discharged` / `archived`) |
| `audit.ts` | `auditLog` (append-only; `ch_system` insert/select, `ch_practitioner` admin select) |
| `files.ts` | `files`, `userDocument` (R2 metadata + per-user document linkage) |

Helpers in `schema/shared/`:

- `key.ts` — `keyId()`, `keySlug()`, `fkOrganization()`, `fkUser()`, `fkUserNamed(name)` — every table uses `keyId()` (`integer`, `generatedAlwaysAsIdentity`).
- `timestamps.ts` — `timestampOptimized(name)` (`timestamptz(3)`), `timestamps`, `timestampsWithSoftDelete`.
- `roles.ts` — `pgRole(...).existing()` references for the four `ch_*` roles.
- `policies.ts` — declarative RLS policy generators applied directly inside `pgTable` constraints arrays:
  - `rlsOrgMember(col, ...perms)` — practitioner row matches `current_organization_id`
  - `rlsCurrentUser(col, ...perms)` — client row matches `current_user_id`
  - `rlsCareTeamAccess(clientCol, ...perms)` — practitioner needs an `active` `care_team_assignment` for that client
  - `rlsOrgAdmin(orgCol, ...perms)` — practitioner has `member.role = 'admin'` in that org
  - `rlsOrgAdminReadDischarged(clientCol)` — admin can read discharged client rows
  - `rlsSystem(...perms)` — `ch_system` allow-all
  - `rlsSoftDelete()` — restrictive policy that hides rows with `deleted_at IS NOT NULL` for **all** roles
- `policies.ts` `pgPolicySafe()` automatically clears `withCheck` on `select`/`delete` and `using` on `insert` to satisfy Postgres.

> RLS context variable names: code uses `app.current_user_id` and `app.current_organization_id` (set in `createPractitionerDb`). The helper `sqlCurrentPracticeId` reads `app.current_organization_id` — these names must agree; treat this as a known consistency issue.

#### Migrations

- Single Drizzle migration: `drizzle/0000_quiet_lady_ursula.sql`.
- `drizzle.config.ts` currently has `schema: "./src/lib/db/schema"` — **stale path** from the pre-refactor layout. Drizzle Kit will not pick up the schema until this is fixed to `./src/lib/db/schema`.

### 3.6 Audit logging

`apiMiddlewarePractitionerAudit` runs `await next()` then derives:

- `action = "{method}.{resourceType}"`
- `resourceType = first segment after `/api/v1/`
- `resourceId = second segment, or `"list"`
- `metadata = { status, method, path }`
- IP from `cf-connecting-ip`, user agent from header

It writes via `querySystem` (so the insert happens as `ch_system`). It does **not** await the insert — the response is already streamed at this point. PHI must never be placed in the action/path/resourceId.

### 3.7 Frontend API client (`src/lib/api/client.ts`)

```ts
import createFetchClient from "openapi-fetch";
import createQueryHooks from "openapi-react-query";
import type { paths } from "./v1";

const fetchClient = createFetchClient<paths>({ baseUrl: "" });
fetchClient.use({
  async onRequest({ request }) {
    const session = await authClient.getSession();
    const token = session.data?.session?.token;
    if (token) request.headers.set("Authorization", `Bearer ${token}`);
    return request;
  },
});

export const { useQuery: useApiQuery, useMutation: useApiMutation } =
  createQueryHooks(fetchClient);
```

Components call `useApiQuery("get", "/api/v1/practitioner/practices")` etc. — paths and bodies are type-checked against `src/lib/api/v1.d.ts`.

`v1.d.ts` is generated by `npm run gen:api` (`scripts/gen-api-types.ts`), which imports the Hono app and runs `openapi-typescript` against `getOpenAPI31Document()`. **The script currently imports from `../src/lib/api`, which no longer exists.** It needs to be updated to import from `~/lib/api` (and the output path `src/lib/api/v1.d.ts` needs to be `src/lib/api/v1.d.ts`).

## 4. Errors

`src/lib/app-error.ts` defines a single `AppError` class with the union code:

```
"UNAUTHORIZED" | "FORBIDDEN" | "NOT_FOUND" | "VALIDATION"
| "CONFLICT" | "EXTERNAL_SERVICE" | "RATE_LIMITED" | "INTERNAL"
```

`handleError` in `middleware/error-handler.ts` serializes any `AppError` to JSON with its `status`, falls back to `500 INTERNAL` for everything else. **Always throw `AppError`** in API code; do not throw bare `Error` for known failure modes.

## 5. Environment & Bindings

Cloudflare bindings (`wrangler.jsonc`):

| Binding | Type | Purpose |
|---|---|---|
| `DB` | Hyperdrive (Neon Postgres) | All database access |
| `STORAGE` | R2 bucket (`cohealer-storage` / `cohealer-storage-preview`) | Document storage |
| `KV` | KV namespace | better-auth secondary storage |
| `AI` | AI binding (gateway `chatjpt-gateway`, `remote: true`) | Claude / model calls |

Vars: `APP_ENV` (`production` / `preview`).

Secrets (see `.env.example`, `.env.local.example`):

- `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
- `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `EMAIL_FROM_ADDRESS` (SES)
- `POSTHOG_API_KEY`, `VITE_POSTHOG_KEY`
- Local-only: `DATABASE_URL` (owner role for Drizzle Kit), `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_DB` (visitor role)

The previous reliance on `CLERK_SECRET_KEY` / `PROPELAUTH_*` / `NEO4J_*` / `ANTHROPIC_API_KEY` is gone. Some legacy references remain in `docs/DEPLOYMENT.md` and `.github/workflows/ci.yml` (see Known Issues below).

## 6. Testing

| Suite | Runner | Location | Notes |
|---|---|---|---|
| Unit / component | Vitest + happy-dom | colocated `*.test.ts(x)` next to source | Setup file: `./test/setup.ts` (currently missing — referenced by `vitest.config.ts`) |
| End-to-end | Playwright (Chromium only) | `test_e2e/` | Spins up `npm run dev` against `http://localhost:5173` |
| Database / RLS | Vitest with a real Postgres | `test_db/` | Excluded from the unit run; run separately against a live DB |

`vitest.config.ts` currently has stale `coverage.include` / `coverage.exclude` paths under `src/lib/**` (pre-refactor). Coverage thresholds are commented out.

The git status shows a wave of test files were deleted recently (component `*.test.tsx` files alongside the API rewrite). Test coverage of the new Hono API is **minimal** and needs to be rebuilt.

## 7. Build, Lint, Type Check

| Command | What it does |
|---|---|
| `npm run dev` | `vite dev` (TanStack Start + Cloudflare Vite plugin) |
| `npm run build` | `vite build` |
| `npm run check` | `tsc --noEmit` |
| `npm run lint` / `lint:fix` | `biome check [--write] .` |
| `npm test` | `vitest run --coverage` |
| `npm run test:e2e` | `playwright test` |
| `npm run db:generate` | `drizzle-kit generate` |
| `npm run db:migrate` | `drizzle-kit migrate` |
| `npm run db:check` | `drizzle-kit check` |
| `npm run db:init` | `tsx scripts/db-init.ts` — creates `ch_*` roles + visitor login |
| `npm run db:seed` | `tsx scripts/seed.ts` — **script not present** in the repo |
| `npm run gen:auth` | better-auth Drizzle schema generator (writes to `./src/lib/db/schema/auth.ts` — stale path) |
| `npm run gen:api` | Generates `v1.d.ts` from the Hono OpenAPI spec — currently broken (stale import path) |
| `npm run gen:cf` | `wrangler types --env-file .env.example` (regenerates `worker-configuration.d.ts`) |
| `npm run deploy` | `npm run build && wrangler deploy` |

## 8. Out of scope (not implemented in code)

The following appeared in the original spec but **do not exist in the current codebase**:

- Lab PDF upload (`uploadLab`, R2 PDF helpers)
- Claude / Anthropic extraction client
- Neo4j HTTP client and Cypher queries
- Cloudflare Workflows + dynamic R2-stored worker code
- Stripe checkout flow + webhook
- Email notifications (just `console.log` placeholders)
- Dashboard / billing pages
- Symptom tracking, lab results table, analysis panel UI
- Per-analysis billing ($4.99) — payment events table
- Per-org Stripe customer linkage

If/when these come back, build them on top of the existing Hono + RLS scaffolding (new schema module → `createRESTRoute` or hand-written router → audit middleware automatically logs).

## 9. Known Issues / Refactor Debt

1. **Stale `src/lib/...` paths** in:
   - `drizzle.config.ts` (`schema: "./src/lib/db/schema"`)
   - `vitest.config.ts` (`coverage.include` and `exclude` lists)
   - `scripts/gen-api-types.ts` (imports `../src/lib/api`, writes `src/lib/api/v1.d.ts`)
   - `package.json` `gen:auth` script (`--output ./src/lib/db/schema/auth.ts`)
2. **Stale Clerk references** in `docs/DEPLOYMENT.md` and `.github/workflows/ci.yml` (`CLERK_SECRET_KEY`).
3. **RLS context var name mismatch**: `createPractitionerDb` writes `app.current_organization_id`; `sqlCurrentPracticeId` reads `app.current_organization_id`. Pick one and align both sides.
4. **`createRESTRoute` exposes raw tables** with no scoping/validation beyond Drizzle types. The `practitioner-clients` router is currently bound to the `user` table — clearly a placeholder. Use it as a starting point only; always wrap with auth + audit + role-scoped query.
5. **`rateLimitMiddleware` is a no-op stub** — implement before any production traffic.
6. **`scripts/seed.ts` is referenced by `npm run db:seed` but does not exist.**
7. **The CI `e2e` job references `CLERK_SECRET_KEY`** — should be removed.
8. **`src/lib/api/routes/clientRouter/index.ts` calls `clientRouter.use("*")` with no handler** — likely a typo; this no-ops but is suspicious.
9. **`/api/v1/practitioner/clients` is wired to the `user` table** via `createRESTRoute(user)` — exposes the entire user table CRUD to any practitioner inside the audit middleware. Replace with a real client-management router.
