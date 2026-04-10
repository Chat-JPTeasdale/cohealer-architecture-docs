# Production Deployment

## Prerequisites

- Cloudflare Workers paid plan
- Neon Postgres (Scale plan if you intend to sign a HIPAA BAA)
- Stripe account (for billing once it's wired up)
- PostHog account (optional, analytics)
- AWS SES (or another email transport — currently the invitation email handler is a `console.log` stub)

> The previous spec required Clerk Enterprise, Anthropic Enterprise, and Neo4j Aura. None of these are currently used.

## 1. Cloudflare resources

### R2 bucket

```bash
wrangler r2 bucket create cohealer-storage
wrangler r2 bucket create cohealer-storage-preview  # for the preview environment
```

### KV namespace

```bash
wrangler kv namespace create KV
wrangler kv namespace create KV --preview
```

Update the `id` and `preview_id` values in `wrangler.jsonc` accordingly.

### Hyperdrive (Neon)

```bash
wrangler hyperdrive create cohealer-db --connection-string="postgresql://VISITOR_USER:VISITOR_PASSWORD@HOST:5432/cohealer?sslmode=require"
# Note the returned ID; update wrangler.jsonc → hyperdrive[].id
```

The connection string must point to the **visitor** LOGIN role created by `npm run db:init`, **not** the database owner.

### AI gateway

In the Cloudflare dashboard, AI → AI Gateway:

1. Create or reuse a gateway (the `wrangler.jsonc` is configured for `chatjpt-gateway`).
2. The `AI` binding is already declared with `remote: true` and `gateway.id`.
3. Update the gateway id in `wrangler.jsonc` if you want a different one.

## 2. Database

Run migrations against the production owner connection (NOT through Hyperdrive):

```bash
DATABASE_URL=postgresql://owner:pass@host/db?sslmode=require npm run db:migrate
```

If this is a fresh database, run `npm run db:init` first to create the `ch_*` roles and the visitor LOGIN role.

> `drizzle.config.ts` still references the pre-refactor schema path `./src/lib/db/schema`. Update it to `./src/lib/db/schema` before running migrations or generating new ones.

## 3. Secrets

```bash
wrangler secret put BETTER_AUTH_SECRET

# Billing — set when Stripe integration lands
wrangler secret put STRIPE_SECRET_KEY
wrangler secret put STRIPE_WEBHOOK_SECRET

# Email (optional until invitation emails are wired up)
wrangler secret put AWS_SECRET_ACCESS_KEY

```

`APP_ENV` is set as a public var directly in `wrangler.jsonc` (`production` / `preview`).

## 4. Deploy

```bash
npm run deploy
# = npm run build && wrangler deploy
```

The preview environment is defined under `wrangler.jsonc` `env.preview`. Deploy a preview with:

```bash
wrangler deploy --env preview
```

## 5. Verify

```bash
curl https://your-domain/api/health
# {"status":"ok","version":"1.0.0","timestamp":"..."}

curl https://your-domain/api/openapi.json | jq '.info'
# Should return Cohealer API metadata

curl https://your-domain/
# Should return the landing page HTML
```

## 6. GitHub CI

Repo Settings → Secrets and Variables → Actions:

| Secret | Used in |
|---|---|
| `CLOUDFLARE_API_TOKEN` | wrangler dry-run / deploy |
| `CLOUDFLARE_ACCOUNT_ID` | wrangler |

Repo variables:

| Variable | Used in |
|---|---|
| `VITE_POSTHOG_KEY` | `npm run build` step |

## HIPAA Compliance Checklist

This app handles PHI in principle (client records, document uploads); none of the integrations below are signed today.

- [ ] Cloudflare Enterprise BAA
- [ ] Neon Scale plan BAA
- [ ] Email provider BAA (SES requires Enterprise Support; alternative: a HIPAA-friendly transactional email service)
- [ ] Anthropic BAA (only relevant once AI extraction lands)
- [ ] Encryption at rest verified (Neon, R2 — both AES-256 by default)
- [ ] Audit logging active for all PHI-touching endpoints (already wired for `/api/v1/practitioner/*` via `apiMiddlewarePractitionerAudit`)
- [ ] No PHI in application logs (grep `console.log`/`console.error` call sites; current invitation handler logs the invite URL but not PHI)
- [ ] Session expiry policy configured in better-auth
- [ ] Real rate limiting in `apiMiddlewareRateLimit` (current implementation is a no-op stub)
