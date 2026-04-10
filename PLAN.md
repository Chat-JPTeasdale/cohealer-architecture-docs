# Cohealer — Current State & Open Work

> The original task-by-task build plan (PropelAuth, Cloudflare Workflows, dynamic workers, Neo4j, Stripe) has been superseded. See `git log -- docs/PLAN.md` for the original. This file tracks the **post-refactor** state and the highest-value remaining work.

## What exists today

- TanStack Start app on Cloudflare Workers (`src/lib.ts`).
- Hono OpenAPI API at `/api/*` (`src/lib/api/`).
- better-auth (credentials + email OTP + organization + admin + jwt plugins) backed by Drizzle and Cloudflare KV.
- Drizzle schema for better-auth tables, `careTeamAssignment`, `auditLog`, `files` / `userDocument`.
- Postgres roles (`ch_admin`, `ch_practitioner`, `ch_client`, `ch_system`) plus a Hyperdrive visitor LOGIN role; per-transaction `SET LOCAL ROLE` + `set_config('app.current_user_id', ...)` context.
- Declarative RLS policy generators (`rlsOrgMember`, `rlsCareTeamAccess`, `rlsOrgAdmin`, `rlsCurrentUser`, `rlsSystem`, `rlsSoftDelete`).
- Generic `createRESTRoute(table)` that produces a typed CRUD router from any Drizzle Postgres table.
- Practitioner-scoped middleware (`/api/v1/practitioner/*`) that injects a role-scoped query and an audit-logging middleware.
- TanStack Router routes for landing, auth (sign-in / sign-up / forgot password), `/me`, `/practice`, `/practice/settings`, and invitation acceptance pages.
- Frontend API client based on `openapi-fetch` + `openapi-react-query` against the generated `v1.d.ts` types.
- Biome formatting/linting, Vitest, Playwright e2e harness, drizzle-kit migrations.

See `docs/SPEC.md` for the full architecture.

## What was deliberately removed

- PropelAuth (replaced by better-auth)
- Clerk references (still leaking into a few config files — see Refactor Debt below)
- Cloudflare Workflows + dynamic R2-stored workers
- Neo4j integration
- Stripe checkout / webhook code (SDK is still in deps; no integration)
- Lab PDF upload + Claude extraction
- Dashboard, billing, settings UIs
- Most colocated component tests (deleted in the API refactor; not yet rewritten)

## Feature roadmap (rough order)

The codebase is back to a clean foundation. The next layers, in approximate dependency order:

1. **Practice / care-team management UI**
   - Practice creation flow on first sign-in (better-auth `organization` plugin already supports this; needs a UI step + onboarding route).
   - Practitioner invitation flow end-to-end (the API route exists; the email handler is a `console.log`).
   - Client invitation flow (same — `careTeamAssignment` is auto-created on accept).
   - Replace placeholder `/api/v1/practitioner/clients` with a real `client` resource that lists users assigned via `careTeamAssignment`.
2. **Document upload**
   - Wire R2 (`STORAGE` binding) for uploads → `files` row + `userDocument` link row.
   - Per-org / per-client folder layout, signed URL retrieval.
   - Audit each upload/download via the existing audit middleware.
3. **Email**
   - Replace the `sendInvitationEmail` `console.log` with an SES (or other) transport.
   - Pull `EMAIL_FROM_ADDRESS`, `AWS_*` from env.
4. **AI extraction**
   - Use the existing `AI` binding (Cloudflare AI gateway) to call Claude on uploaded PDFs.
   - Store extraction results in a new schema module (with RLS) — do NOT bring back dynamic R2 workers.
5. **Billing**
   - Stripe checkout for paid features. New Hono route under `/api/v1/billing/*`. Webhook at `/api/webhooks/stripe` (separate from `/v1/*`, signature-verified, no auth middleware).
6. **Dashboards & analysis UIs**
   - Practitioner dashboard, client dashboard, results pages.
7. **Hardening**
   - Real rate limiting.
   - Restore meaningful component / API tests with the new structure.
   - HIPAA compliance pass: BAAs (Cloudflare, Neon, Anthropic), no-PHI-in-logs grep, session expiry policy.

## Conventions to preserve when adding code

These are the things that any new feature should follow without exception:

- **All DB access goes through a role-scoped query** (`createPractitionerDb` / `createClientDb` / `createSystemDb`). Never call `db.query.*` from inside an HTTP handler — use the `c.get("query")` injected by the router middleware.
- **Every new table gets RLS policies in its `pgTable` definition** using the helpers in `schema/shared/policies.ts`. Tables with `timestampsWithSoftDelete` must include `rlsSoftDelete()`.
- **Use `keyId()`, `fkOrganization()`, `fkUser()`, and `timestampsWithSoftDelete`** from `schema/shared/key.ts` and `schema/shared/timestamps.ts` for column shape consistency.
- **Throw `AppError`** for known failure modes; bare errors become `500 INTERNAL`.
- **Place all new API logic under `src/lib/api/routes/<resourceRouter>/`** and mount in `src/lib/api/index.ts`. The audit middleware will pick it up automatically as long as the path is under `/v1/practitioner/*`.
- **Run `npm run gen:api` after touching API routes** so `v1.d.ts` stays in sync (after fixing the script's stale paths).
- **Frontend data fetching uses `useApiQuery` / `useApiMutation`** from `src/lib/api/client.ts`, never raw `fetch`.
