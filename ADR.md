# Architecture Decision Records (ADR)

**Documenting the "why" behind Cohealer's technical stack and architectural choices.**

---

## Table of Contents

1. [TanStack Router over Next.js](#1-tanstack-router-over-nextjs)
2. [Hono over Express](#2-hono-over-express)
3. [Drizzle over Prisma](#3-drizzle-over-prisma)
4. [better-auth over NextAuth/Auth.js](#4-better-auth-over-nextauthauth)
5. [Cloudflare Workers over traditional hosting](#5-cloudflare-workers-over-traditional-hosting)
6. [PostgreSQL with RLS over Firebase/Supabase](#6-postgresql-with-rls-over-firebasesupabase)
7. [shadcn/ui over MUI/Chakra](#7-shadcnui-over-muichakra)
8. [OpenAPI-first API design](#8-openapi-first-api-design)
9. [Vitest over Jest](#9-vitest-over-jest)
10. [R2 over S3](#10-r2-over-s3)

---

## 1. TanStack Router over Next.js

### Decision
Use **TanStack Router** for client-side routing instead of Next.js App Router.

### Context
- **Next.js** is the de facto standard for React applications, offering file-based routing, SSR, and server components.
- **TanStack Router** is a newer, type-safe router designed for single-page applications with powerful data loading and caching.

### Rationale

**Why TanStack Router:**
1. **Type Safety** - Route params, search params, and context are fully typed
2. **beforeLoad** - Powerful data loading and auth checks before rendering
3. **Framework Agnostic** - Not tied to Next.js; works with Vite
4. **Explicit Control** - No "magic" — you control when/how data loads
5. **Edge-First** - Designed for Cloudflare Workers (no Node.js required)

**Why NOT Next.js:**
1. **Server Components Complexity** - Added cognitive overhead for our use case
2. **Cloudflare Workers** - Next.js on Workers is experimental and limited
3. **Bundle Size** - Next.js is heavier; we wanted a lean SPA
4. **Vendor Lock-in** - Vercel-optimized; harder to self-host

### Consequences

**Positive:**
- Full type safety across routes
- Faster development with Vite HMR
- Easier deployment to Cloudflare Workers
- Smaller bundle size

**Negative:**
- No SSR (client-side only)
- Smaller community/ecosystem than Next.js
- Need to handle SEO manually (meta tags, etc.)

### Status
**Accepted** - TanStack Router is the routing layer for Cohealer.

---

## 2. Hono over Express

### Decision
Use **Hono** for the API layer instead of Express or Fastify.

### Context
- **Express** is the standard Node.js web framework, widely used and battle-tested.
- **Hono** is a modern, lightweight framework designed for edge runtimes (Cloudflare Workers, Deno, Bun).

### Rationale

**Why Hono:**
1. **Edge-First** - Built for Cloudflare Workers (no Node.js dependencies)
2. **Lightweight** - ~12KB; Express is 200KB+
3. **Type Safety** - First-class TypeScript support
4. **OpenAPI Support** - `@hono/zod-openapi` for schema-first APIs
5. **Fast** - Minimal overhead; optimized for edge

**Why NOT Express:**
1. **Node.js-only** - Doesn't run on Cloudflare Workers without polyfills
2. **No Native Type Safety** - Requires extra libraries for types
3. **Heavyweight** - Slower cold starts on serverless

### Consequences

**Positive:**
- Runs natively on Cloudflare Workers
- Excellent type inference with context
- Built-in OpenAPI support
- Faster cold starts

**Negative:**
- Smaller ecosystem than Express
- Fewer third-party middleware packages
- Less Stack Overflow answers

### Status
**Accepted** - Hono is the API framework for Cohealer.

---

## 3. Drizzle over Prisma

### Decision
Use **Drizzle ORM** instead of Prisma.

### Context
- **Prisma** is the most popular TypeScript ORM, with great developer experience and tooling.
- **Drizzle** is a newer, lightweight ORM that generates SQL and supports edge runtimes.

### Rationale

**Why Drizzle:**
1. **Edge-Compatible** - Works on Cloudflare Workers (Prisma doesn't without Data Proxy)
2. **Lightweight** - No Rust engine; just SQL generation
3. **SQL-First** - Closer to raw SQL; easier to optimize
4. **RLS Support** - First-class Row-Level Security (Postgres policies)
5. **No Client Generation** - Instant schema changes without `prisma generate`

**Why NOT Prisma:**
1. **Rust Engine** - Requires Data Proxy for Workers (adds latency)
2. **Limited RLS** - Prisma doesn't natively support Postgres RLS
3. **Heavier** - Larger runtime footprint

### Consequences

**Positive:**
- Full control over SQL queries
- Native RLS support for multi-tenancy
- Faster cold starts (no Prisma Client)
- Better edge runtime support

**Negative:**
- Smaller community than Prisma
- Manual migration writing (though `drizzle-kit` helps)
- Less polished Drizzle Studio (vs. Prisma Studio)

### Status
**Accepted** - Drizzle is the ORM for Cohealer.

---

## 4. better-auth over NextAuth/Auth.js

### Decision
Use **better-auth** instead of NextAuth.js (Auth.js).

### Context
- **NextAuth.js** (now Auth.js) is the standard auth library for Next.js, with built-in OAuth providers.
- **better-auth** is a newer, framework-agnostic auth library with first-class TypeScript and edge support.

### Rationale

**Why better-auth:**
1. **Framework Agnostic** - Works with any framework (not tied to Next.js)
2. **Edge-First** - Designed for Cloudflare Workers
3. **Type-Safe** - Full TypeScript inference
4. **Plugin System** - Modular (email OTP, JWT, organizations, etc.)
5. **Drizzle Adapter** - Native support for our ORM
6. **Multi-Tenancy** - Built-in organization plugin

**Why NOT NextAuth:**
1. **Next.js-Centric** - Harder to use with TanStack Router
2. **Node.js Required** - Doesn't run on Workers without adapters
3. **Less Flexible** - Harder to customize session storage (we use KV)

### Consequences

**Positive:**
- Works seamlessly with Hono + Drizzle
- KV-backed sessions (no database writes on every request)
- Full control over auth flow
- Native multi-tenancy

**Negative:**
- Smaller community than NextAuth
- Fewer OAuth providers out-of-the-box
- Less mature (but actively developed)

### Status
**Accepted** - better-auth is the authentication layer for Cohealer.

---

## 5. Cloudflare Workers over traditional hosting

### Decision
Deploy on **Cloudflare Workers** instead of Vercel, AWS Lambda, or VPS.

### Context
- **Vercel** is the default for Next.js apps, with instant deployments and serverless functions.
- **AWS Lambda** is the most powerful serverless platform.
- **Cloudflare Workers** is a V8-based edge platform with global distribution.

### Rationale

**Why Cloudflare Workers:**
1. **Edge Network** - 300+ locations worldwide (low latency)
2. **No Cold Starts** - Workers start in <1ms (vs. Lambda's 100ms+)
3. **Cost-Effective** - 100k requests/day free; $5/mo for 10M requests
4. **Hyperdrive** - Postgres connection pooling at the edge
5. **R2 Storage** - S3-compatible object storage (no egress fees)
6. **AI Gateway** - Built-in AI model routing/caching
7. **KV** - Global key-value store for sessions

**Why NOT Vercel:**
1. **Cost** - More expensive at scale
2. **Vendor Lock-in** - Harder to migrate off
3. **Cold Starts** - Slower than Workers

**Why NOT AWS:**
1. **Complexity** - Requires managing VPC, API Gateway, etc.
2. **Cold Starts** - Slower than Workers
3. **Cost** - Egress fees add up

### Consequences

**Positive:**
- Global edge deployment
- Sub-10ms response times
- Lower cost at scale
- Unified platform (compute + storage + KV + AI)

**Negative:**
- V8 runtime (no Node.js native modules)
- 10ms CPU limit per request (can use Durable Objects for longer tasks)
- Smaller ecosystem than AWS

### Status
**Accepted** - Cloudflare Workers is the deployment platform for Cohealer.

---

## 6. PostgreSQL with RLS over Firebase/Supabase

### Decision
Use **PostgreSQL with Row-Level Security (RLS)** instead of Firebase or Supabase.

### Context
- **Firebase** is a BaaS with real-time database and auth.
- **Supabase** is an open-source Firebase alternative with Postgres + RLS.
- **Neon/Hyperdrive** is a serverless Postgres with edge connection pooling.

### Rationale

**Why Postgres + RLS:**
1. **Relational Data Model** - Complex queries (joins, transactions, etc.)
2. **Row-Level Security** - Enforce access control at the database level
3. **Hyperdrive** - Cloudflare's edge connection pooling (low latency)
4. **SQL Flexibility** - Full control over queries
5. **Data Integrity** - Foreign keys, constraints, triggers

**Why NOT Firebase:**
1. **NoSQL Limitations** - Hard to model relational data
2. **Vendor Lock-in** - Harder to migrate off
3. **Cost** - Expensive at scale

**Why NOT Supabase:**
1. **Self-Hosting Complexity** - We wanted more control
2. **Hyperdrive Integration** - Better edge performance with Cloudflare

### Consequences

**Positive:**
- Full control over data model
- RLS enforces security at DB level (no middleware bugs)
- Hyperdrive = fast edge queries
- Postgres = battle-tested reliability

**Negative:**
- Need to manage migrations
- RLS policies require SQL knowledge
- No built-in real-time (would need to add)

### Status
**Accepted** - PostgreSQL with RLS is the database for Cohealer.

---

## 7. shadcn/ui over MUI/Chakra

### Decision
Use **shadcn/ui** instead of Material-UI (MUI) or Chakra UI.

### Context
- **Material-UI** is the most popular React component library, with a complete design system.
- **Chakra UI** is a simpler, accessible component library.
- **shadcn/ui** is a collection of unstyled components built on Radix UI, styled with Tailwind CSS.

### Rationale

**Why shadcn/ui:**
1. **Copy-Paste Components** - No npm install; you own the code
2. **Tailwind CSS** - Full design control (no theme object)
3. **Radix UI Primitives** - Accessible, unstyled components
4. **Lightweight** - No runtime CSS-in-JS (unlike MUI)
5. **Customizable** - Easy to modify styles

**Why NOT MUI:**
1. **Heavyweight** - Large bundle size
2. **Theme System** - Harder to customize deeply
3. **CSS-in-JS** - Runtime overhead

**Why NOT Chakra:**
1. **Less Control** - Theme abstraction is limiting
2. **Bundle Size** - Larger than shadcn

### Consequences

**Positive:**
- Full design control
- Smaller bundle size
- No vendor lock-in (you own the code)
- Tailwind integration

**Negative:**
- Need to manually copy/update components
- No official component library docs
- Requires Tailwind knowledge

### Status
**Accepted** - shadcn/ui is the component library for Cohealer.

---

## 8. OpenAPI-first API design

### Decision
Design APIs with **OpenAPI schemas first**, using `@hono/zod-openapi`.

### Context
- **Code-First** - Define routes, then generate docs.
- **Schema-First** - Define OpenAPI spec, then implement.

### Rationale

**Why OpenAPI-first:**
1. **Auto-Generated Types** - `openapi-typescript` generates TS types
2. **Client SDKs** - `openapi-fetch` + `openapi-react-query` for type-safe hooks
3. **Documentation** - Free API docs from `/openapi.json`
4. **Contract-Driven** - Frontend/backend can develop in parallel
5. **Validation** - Zod schemas validate requests/responses

### Consequences

**Positive:**
- End-to-end type safety (API → client)
- Auto-generated documentation
- Better API design (forced to think about schema)

**Negative:**
- More upfront work (define schemas)
- Schema changes require re-generating types

### Status
**Accepted** - OpenAPI-first is the API design pattern for Cohealer.

---

## 9. Vitest over Jest

### Decision
Use **Vitest** instead of Jest for testing.

### Context
- **Jest** is the standard testing framework for JavaScript/TypeScript.
- **Vitest** is a Vite-native testing framework with instant HMR.

### Rationale

**Why Vitest:**
1. **Vite Integration** - Uses same config as Vite (no separate setup)
2. **Instant HMR** - Faster test re-runs
3. **ESM Support** - Native ES modules (no transform)
4. **Compatible API** - Drop-in replacement for Jest

**Why NOT Jest:**
1. **Slower** - Requires Babel/SWC transform
2. **No Vite Integration** - Separate config

### Consequences

**Positive:**
- Faster tests
- Shared Vite config
- Better ESM support

**Negative:**
- Smaller ecosystem than Jest
- Some Jest plugins don't work

### Status
**Accepted** - Vitest is the testing framework for Cohealer.

---

## 10. R2 over S3

### Decision
Use **Cloudflare R2** instead of AWS S3 for object storage.

### Context
- **AWS S3** is the standard for object storage.
- **Cloudflare R2** is an S3-compatible storage service with no egress fees.

### Rationale

**Why R2:**
1. **No Egress Fees** - S3 charges for downloads; R2 doesn't
2. **S3-Compatible** - Same API as S3
3. **Cloudflare Integration** - Same platform as Workers
4. **Cost-Effective** - $0.015/GB storage (vs. S3's $0.023/GB)

**Why NOT S3:**
1. **Egress Costs** - Expensive at scale
2. **AWS Complexity** - IAM roles, buckets, etc.

### Consequences

**Positive:**
- Lower cost (especially for downloads)
- Unified Cloudflare platform
- S3-compatible API

**Negative:**
- Fewer features than S3 (no Glacier, etc.)
- Cloudflare-specific (harder to migrate)

### Status
**Accepted** - R2 is the object storage for Cohealer.

---

## Summary

Cohealer's architecture is optimized for:
- ✅ **Edge-first deployment** (Cloudflare Workers)
- ✅ **Type safety** (TypeScript, Drizzle, OpenAPI)
- ✅ **Developer experience** (Vite, Vitest, TanStack Router)
- ✅ **Cost efficiency** (R2, Workers, Postgres)
- ✅ **Security** (RLS, better-auth)
- ✅ **Performance** (Hono, Drizzle, Hyperdrive)

These decisions trade off some ecosystem size (Next.js, Prisma) for **edge performance, type safety, and cost efficiency**.

---

**Last Updated:** 2026-04-10
