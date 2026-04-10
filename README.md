# Cohealer Architecture Documentation

**Comprehensive architecture patterns, decisions, and tech stack documentation for the Cohealer platform.**

This repository serves as the canonical reference for Cohealer's architecture, extracted from the production codebase.

## 📚 Contents

### Core Documentation

- **[PATTERNS.md](PATTERNS.md)** (30KB) - Complete pattern catalog
  - Project structure
  - Routing patterns (TanStack Router)
  - Component patterns (shadcn/ui)
  - API patterns (Hono)
  - Database patterns (Drizzle)
  - Authentication (better-auth)
  - State management (TanStack Query)
  - Testing patterns (Vitest)
  - Type safety
  - DevOps & deployment (Cloudflare Workers)

- **[ADR.md](ADR.md)** (13KB) - Architecture Decision Records
  - Why TanStack Router over Next.js
  - Why Hono over Express
  - Why Drizzle over Prisma
  - Why better-auth
  - Why Cloudflare Workers
  - And more...

- **[TECH_STACK.md](TECH_STACK.md)** (8.5KB) - Technology choices and rationale
  - Frontend stack
  - Backend stack
  - Database
  - Deployment
  - Testing

### Example Implementations

The `patterns/` directory contains working code examples for each pattern:

```
patterns/
├── routing/           # TanStack Router examples
├── components/        # React component patterns
├── api/              # Hono API patterns
├── database/         # Drizzle ORM patterns
├── auth/             # better-auth patterns
├── state/            # TanStack Query patterns
├── testing/          # Vitest test patterns
└── deployment/       # Cloudflare Workers config
```

### Project Documentation

- **[SPEC.md](SPEC.md)** - Product specification
- **[PLAN.md](PLAN.md)** - Project roadmap
- **[LOCAL_SETUP.md](LOCAL_SETUP.md)** - Local development setup
- **[DEPLOYMENT.md](DEPLOYMENT.md)** - Deployment guide

## 🎯 Purpose

This documentation serves as:

1. **Onboarding material** - New developers can understand the architecture quickly
2. **Reference guide** - Lookup patterns when implementing features
3. **Decision log** - Understand why technologies were chosen
4. **Code examples** - Copy/paste patterns into new code

## 🏗️ Tech Stack Summary

- **Frontend:** TanStack Router, TanStack Query, React Hook Form, shadcn/ui, Tailwind CSS
- **Backend:** Hono, Drizzle ORM, better-auth, Zod
- **Database:** PostgreSQL (Neon + Hyperdrive)
- **Deployment:** Cloudflare Workers
- **Testing:** Vitest, Testing Library

## 📖 How to Use

### Starting a New Feature

1. Read **PATTERNS.md** to find the relevant pattern category
2. Check **`patterns/`** for working examples
3. Follow the established conventions
4. Reference **ADR.md** if you need to understand why something was chosen

### Understanding a Technology Choice

1. Check **TECH_STACK.md** for high-level rationale
2. Read **ADR.md** for detailed decision records
3. Look at **`patterns/`** for implementation examples

### Proposing a Change

1. Read the relevant ADR to understand current decisions
2. Document your proposal with the same level of detail
3. Update patterns and examples if the change is accepted

## 🔗 Related

- **Source Code:** [github.com/JPTeasdale/cohealer](https://github.com/JPTeasdale/cohealer)
- **Production:** [cohealer.com](https://cohealer.com) _(coming soon)_

## 📝 Maintenance

This documentation is extracted from the production codebase and should be kept in sync with major architectural changes.

**Last Updated:** 2026-04-10  
**Based on:** Cohealer v1.0  
**Extracted by:** OpenClaw sub-agent

---

**Note:** This is a reference repository. For contributing to the actual codebase, see [github.com/JPTeasdale/cohealer](https://github.com/JPTeasdale/cohealer).
