# Technology Stack

**Complete overview of Cohealer's technology choices and their purpose.**

---

## Frontend

### Core Framework
- **React 19** - UI library
  - Why: Industry standard, excellent ecosystem
  - Version 19 features: React Compiler, improved server components

### Routing
- **TanStack Router** - Type-safe routing
  - Why: Full type safety, powerful data loading, edge-compatible
  - Alternative considered: Next.js App Router (too heavyweight, Vercel-specific)

### Build Tool
- **Vite** - Fast dev server and bundler
  - Why: Instant HMR, native ESM, better DX than Webpack
  - Plugins: `@tanstack/react-start`, `@vitejs/plugin-react`, `@cloudflare/vite-plugin`

### Styling
- **Tailwind CSS** - Utility-first CSS
  - Why: Rapid prototyping, design consistency, small bundle size
  - Config: Custom design tokens, dark mode support

- **shadcn/ui** - Copy-paste component library
  - Why: Tailwind-native, customizable, no vendor lock-in
  - Based on: @base-ui/react (Radix UI primitives)

- **class-variance-authority (cva)** - Type-safe variant system
  - Why: Better than manual conditional classes

### State Management

**Server State:**
- **TanStack Query** - Async state management
  - Why: Caching, automatic refetching, optimistic updates
  - `openapi-react-query` - Auto-generated hooks from OpenAPI spec

**Client State:**
- **React useState/useContext** - Local component state
  - Why: Simple, no over-engineering

**Forms:**
- **Controlled inputs + useState** - Form state
  - Why: Simple forms don't need heavy libraries
  - Alternative considered: React Hook Form, TanStack Form (overkill for our use case)

### Type Safety
- **TypeScript 6** - Static typing
  - Why: Catch errors at compile-time
  - `openapi-typescript` - Generate types from OpenAPI spec
  - `drizzle-zod` - Zod schemas from Drizzle tables

### Analytics
- **PostHog** - Product analytics
  - Why: Open-source, privacy-friendly, feature flags

---

## Backend

### API Framework
- **Hono** - Lightweight web framework
  - Why: Edge-first, type-safe, fast cold starts
  - Alternative considered: Express (Node.js-only, heavyweight)

- **@hono/zod-openapi** - OpenAPI-first API design
  - Why: Auto-generated docs, type-safe validation

### Database

**ORM:**
- **Drizzle ORM** - SQL-first ORM
  - Why: Edge-compatible, lightweight, RLS support
  - Alternative considered: Prisma (requires Data Proxy for Workers)

**Database:**
- **PostgreSQL** (Neon Serverless)
  - Why: Relational data model, ACID, RLS
  - Connection: Cloudflare Hyperdrive (edge connection pooling)

**Migrations:**
- **drizzle-kit** - Schema migrations
  - Commands: `npm run db:generate`, `npm run db:migrate`

### Authentication
- **better-auth** - Auth library
  - Why: Edge-compatible, type-safe, multi-tenancy
  - Plugins: `emailOTP`, `jwt`, `organization`, `admin`
  - Adapter: Drizzle
  - Session storage: Cloudflare KV

### Validation
- **Zod** - Schema validation
  - Why: Type-safe, composable, great DX
  - Used in: API validation, form validation, env parsing

---

## Infrastructure

### Deployment Platform
- **Cloudflare Workers** - Edge compute
  - Why: Global edge, no cold starts, low cost
  - Runtime: V8 (not Node.js)
  - CPU limit: 10ms per request

### Storage

**Object Storage:**
- **Cloudflare R2** - S3-compatible storage
  - Why: No egress fees, S3-compatible API
  - Use case: Lab result PDFs, profile images

**Key-Value Store:**
- **Cloudflare KV** - Global KV store
  - Why: Fast edge reads, low latency
  - Use case: Session storage, rate limiting

**Database Connection:**
- **Cloudflare Hyperdrive** - Postgres connection pooling
  - Why: Edge-optimized Postgres connections
  - Reduces latency for Neon/Supabase

### AI/LLM
- **Cloudflare AI Gateway** - AI model proxy
  - Why: Caching, rate limiting, cost tracking
  - Models: Claude (Anthropic)
  - Use case: Health insights, biomarker analysis

### Monitoring
- **Cloudflare Workers Analytics** - Built-in metrics
  - Why: Free, real-time, no setup

---

## Developer Experience

### Testing
- **Vitest** - Unit/integration testing
  - Why: Vite-native, instant HMR, Jest-compatible API

- **@testing-library/react** - Component testing
  - Why: Best practices (test user behavior, not implementation)

- **Playwright** - E2E testing
  - Why: Cross-browser, reliable, fast

### Code Quality
- **Biome** - Linter + formatter
  - Why: Faster than ESLint + Prettier, zero-config
  - Alternative considered: ESLint + Prettier (slower)

- **TypeScript** - Type checking
  - Command: `npm run check`

### Version Control
- **Git** - Version control
- **GitHub** - Repository hosting
- **Conventional Commits** - Commit message format

### Package Manager
- **npm** - Package manager
  - Why: Default, reliable, lockfile v3

---

## Third-Party Services

### Payments
- **Stripe** - Payment processing
  - Why: Industry standard, excellent API
  - Use case: Subscription billing, one-time payments

### Email
- **TBD** (Planned: Resend or AWS SES)
  - Use case: Transactional emails (OTP, password reset, invitations)

### External APIs
- **Neo4j** (Planned) - Graph database
  - Use case: Health knowledge graph, biomarker relationships

---

## Development Tools

### IDE
- **VS Code** - Recommended
  - Extensions: Biome, Tailwind IntelliSense, Drizzle Kit, TypeScript

### Local Development
- **Docker Compose** - Local Postgres
  - File: `docker-compose.yml`
  - Command: `docker-compose up -d`

### API Testing
- **Hoppscotch / Postman** - API client
  - Import: `/api/openapi.json`

### Database Management
- **Drizzle Studio** - Visual database browser
  - Command: `npx drizzle-kit studio`

---

## Deployment Workflow

```bash
# Local development
npm run dev                # Vite dev server

# Testing
npm run test               # Vitest unit tests
npm run test:e2e           # Playwright E2E tests

# Code quality
npm run lint               # Biome linting
npm run check              # TypeScript type check

# Database
npm run db:generate        # Generate migration
npm run db:migrate         # Apply migration

# Build & deploy
npm run build              # Vite build
npm run deploy             # Wrangler deploy to Cloudflare Workers
```

---

## Environment Variables

### Required Secrets (Wrangler)
```bash
BETTER_AUTH_SECRET         # Auth encryption key
STRIPE_SECRET_KEY          # Stripe API key
STRIPE_WEBHOOK_SECRET      # Stripe webhook signing key
AWS_SECRET_ACCESS_KEY      # AWS credentials (if using SES)
POSTHOG_API_KEY            # PostHog API key
```

### Public Variables
```jsonc
{
  "vars": {
    "APP_ENV": "production",
    "APP_URL": "https://cohealer.johnteasdale.com",
    "EMAIL_FROM_ADDRESS": "noreply@cohealer.com",
    "AWS_ACCESS_KEY_ID": "..."
  }
}
```

### Local Development (`.env.local`)
```env
DATABASE_URL=postgresql://...
BETTER_AUTH_URL=http://localhost:5173
BETTER_AUTH_SECRET=...
```

---

## Package.json Scripts

```json
{
  "dev": "vite dev",
  "build": "vite build",
  "test": "vitest run --coverage",
  "test:e2e": "playwright test",
  "lint": "biome check .",
  "lint:fix": "biome check --write .",
  "check": "tsc --noEmit",
  "deploy": "npm run build && wrangler deploy",
  "db:generate": "drizzle-kit generate",
  "db:migrate": "drizzle-kit migrate",
  "db:init": "tsx scripts/db-init.ts",
  "gen:auth": "npx @better-auth/cli@latest generate",
  "gen:api": "tsx scripts/gen-api-types.ts",
  "gen:cf": "wrangler types"
}
```

---

## Design Decisions Summary

| Category | Choice | Why |
|----------|--------|-----|
| **Routing** | TanStack Router | Type safety, edge-compatible |
| **API** | Hono | Lightweight, edge-first |
| **ORM** | Drizzle | SQL-first, RLS support |
| **Auth** | better-auth | Edge-compatible, type-safe |
| **Deployment** | Cloudflare Workers | Global edge, no cold starts |
| **Database** | PostgreSQL + RLS | Relational data, security |
| **Styling** | Tailwind + shadcn | Rapid development, customizable |
| **Testing** | Vitest + Playwright | Vite-native, fast |
| **Linting** | Biome | Faster than ESLint + Prettier |

---

## Future Considerations

### Planned Additions
- **Real-time features** - Consider Cloudflare Durable Objects or Partykit
- **Background jobs** - Cloudflare Queues or Durable Objects
- **Caching layer** - Redis (Upstash) or Cloudflare KV
- **Email service** - Resend or AWS SES
- **Graph database** - Neo4j for health knowledge graph

### Potential Migrations
- **Neon → CockroachDB** - If we need multi-region writes
- **Cloudflare KV → Upstash Redis** - If we need advanced data structures
- **Cloudflare AI → OpenRouter** - If we need more model flexibility

---

**Last Updated:** 2026-04-10
