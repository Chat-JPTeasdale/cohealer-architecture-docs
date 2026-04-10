# Cohealer Architecture Patterns

**A comprehensive taxonomy of architectural patterns, best practices, and code conventions from the Cohealer codebase.**

---

## Table of Contents

1. [Project Structure](#1-project-structure)
2. [Routing Patterns](#2-routing-patterns)
3. [Component Patterns](#3-component-patterns)
4. [API Patterns](#4-api-patterns)
5. [Database Patterns](#5-database-patterns)
6. [Authentication Patterns](#6-authentication-patterns)
7. [State Management](#7-state-management)
8. [Testing Patterns](#8-testing-patterns)
9. [Type Safety](#9-type-safety)
10. [DevOps & Deployment](#10-devops--deployment)
11. [Error Handling](#11-error-handling)
12. [Utilities & Helpers](#12-utilities--helpers)

---

## 1. Project Structure

### Directory Organization

```
src/
├── components/          # UI components
│   ├── blocks/         # Composite business components
│   └── ui/             # shadcn/ui primitives
├── lib/                # Core utilities and configuration
│   ├── api/           # API definition and client
│   ├── auth/          # Authentication logic
│   ├── db/            # Database schemas and queries
│   └── email/         # Email templates
├── routes/            # TanStack Router file-based routes
└── types/             # Global TypeScript types
```

**Key Principles:**
- **`components/ui`** - Pure presentation components (shadcn/ui)
- **`components/blocks`** - Business logic components (composed from ui/)
- **`lib/`** - Framework-agnostic utilities
- **`routes/`** - Route-level components and logic
- **Shared code** lives in `lib/`, not in routes or components

**Import Alias:**
- `~/` maps to `src/` (configured in tsconfig.json)
- Enables clean imports: `import { Button } from "~/components/ui/button"`

**Example Files:**
- [`patterns/project-structure/file-organization.md`](patterns/project-structure/file-organization.md)

---

## 2. Routing Patterns

**Framework:** TanStack Router (file-based routing with type safety)

### 2.1 File-Based Routing

Routes are defined by file structure:
- `src/routes/index.tsx` → `/`
- `src/routes/practice/index.tsx` → `/practice`
- `src/routes/me/work-with-me/$inviteId.tsx` → `/me/work-with-me/:inviteId`

### 2.2 Root Route (`__root.tsx`)

The root route wraps all pages with global providers.

**When to use:**
- Global providers (QueryClient, Toaster, ErrorBoundary)
- Global layout that persists across route changes
- Session loading before any route renders

**Pattern:**
```tsx
export const Route = createRootRoute({
  head: () => ({ meta, links }), // SEO & assets
  beforeLoad: async () => {
    const session = await getSession();
    return { session: session?.session, user: session?.user };
  },
  component: RootComponent,
});
```

**Example:** [`patterns/routing/root-route.example.tsx`](patterns/routing/root-route.example.tsx)

### 2.3 Protected Routes

Routes that require authentication use `beforeLoad` to check session and redirect.

**When to use:**
- Any route requiring a logged-in user
- Role-based access control

**Pattern:**
```tsx
export const Route = createFileRoute("/me")({
  beforeLoad: async ({ location }) => {
    const session = await getSession();
    if (!session) {
      throw redirect({
        to: "/auth/sign-in",
        search: { redirect: location.pathname },
      });
    }
  },
  component: RouteComponent,
});
```

**Example:** [`patterns/routing/protected-route.example.tsx`](patterns/routing/protected-route.example.tsx)

### 2.4 Nested Layouts

Parent routes render `<Outlet />` to nest child routes.

**When to use:**
- Shared navigation/sidebar for a section
- Persistent UI across related pages

**Pattern:**
```tsx
// src/routes/practice/route.tsx (layout)
export const Route = createFileRoute("/practice")({
  component: PracticeShell, // wraps children with <Outlet />
  beforeLoad: async ({ location, context }) => {
    if (!context.session) {
      throw redirect({ to: "/auth/sign-in", search: { redirect: location.pathname } });
    }
  },
});

// src/routes/practice/settings.tsx (child)
export const Route = createFileRoute("/practice/settings")({
  component: SettingsPage,
});
```

**Example:** [`patterns/routing/nested-layout.example.tsx`](patterns/routing/nested-layout.example.tsx)

### 2.5 Route Parameters & Search Params

**Dynamic params:**
```tsx
// src/routes/me/work-with-me/$inviteId.tsx
export const Route = createFileRoute("/me/work-with-me/$inviteId")({
  component: () => {
    const { inviteId } = Route.useParams();
    return <div>Invite: {inviteId}</div>;
  },
});
```

**Search params:**
```tsx
export const Route = createFileRoute("/auth/sign-in")({
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: (search.redirect as string) ?? undefined,
  }),
  component: () => {
    const { redirect } = Route.useSearch();
    // ...
  },
});
```

**Example:** [`patterns/routing/route-params.example.tsx`](patterns/routing/route-params.example.tsx)

### 2.6 beforeLoad Hook

Runs before the route component renders. Used for:
- Authentication checks
- Data preloading
- Context injection

**Example:** [`patterns/routing/before-load.example.tsx`](patterns/routing/before-load.example.tsx)

---

## 3. Component Patterns

### 3.1 shadcn/ui Composition

Cohealer uses shadcn/ui components built on top of **@base-ui/react** (previously Radix UI primitives).

**Key principle:** Components are composable and unstyled at the primitive level, styled with **Tailwind CSS** and **class-variance-authority (cva)**.

**Button Example:**
```tsx
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "~/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center rounded-lg ...",
  {
    variants: {
      variant: { default: "bg-primary ...", outline: "border ...", ... },
      size: { default: "h-8 px-2.5", lg: "h-9 ...", ... },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

function Button({ className, variant, size, ...props }: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return <ButtonPrimitive className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}
```

**When to use:**
- Reusable UI primitives (buttons, inputs, dialogs, etc.)
- Consistent design system across the app

**Example:** [`patterns/components/shadcn-button.example.tsx`](patterns/components/shadcn-button.example.tsx)

### 3.2 Form Patterns

Forms use plain React state management with controlled inputs and manual validation.

**Pattern:**
```tsx
function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    setLoading(true);

    const { error } = await authClient.signIn.email({ email, password });

    setLoading(false);

    if (error) {
      setErrors({ form: [error.message] });
      return;
    }

    navigate({ to: "/me" });
  }

  return (
    <form onSubmit={handleSubmit}>
      <FieldError errors={errors.form} />
      <Label htmlFor="email">Email</Label>
      <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      {/* ... */}
      <Button type="submit" disabled={loading}>
        {loading ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}
```

**When to use:**
- Simple forms with a few fields
- Forms with custom validation logic

**Example:** [`patterns/components/form-pattern.example.tsx`](patterns/components/form-pattern.example.tsx)

### 3.3 Error Boundary

Catch React errors and display a fallback UI.

**Pattern:**
```tsx
export function ErrorBoundary({ children }: { children: React.ReactNode }) {
  return (
    <ReactErrorBoundary
      FallbackComponent={ErrorFallback}
      onError={(error, info) => {
        console.error("Error boundary caught:", error, info);
      }}
    >
      {children}
    </ReactErrorBoundary>
  );
}
```

**When to use:**
- Wrap entire app (in `__root.tsx`)
- Around high-risk components (e.g., third-party integrations)

**Example:** [`patterns/components/error-boundary.example.tsx`](patterns/components/error-boundary.example.tsx)

### 3.4 Layout Components

**AuthLayout:**
Consistent layout for auth pages (sign-in, sign-up, etc.)

**PracticeShell:**
Dashboard layout with navigation for `/practice/*` routes

**When to use:**
- Shared layouts for route groups
- Render `<Outlet />` in route.tsx files

**Example:** [`patterns/components/layout-component.example.tsx`](patterns/components/layout-component.example.tsx)

---

## 4. API Patterns

**Framework:** Hono (OpenAPI-first) with `@hono/zod-openapi`

### 4.1 Hono App Structure

The main API is defined in `src/lib/api/index.ts`:

```tsx
const api = new OpenAPIHono<ApiContext>().basePath("/api");

api.onError(handleError);
api.use("*", rateLimitMiddleware);
api.use("*", apiMiddlewareSetup);
api.use("*", apiMiddlewareRequestLogger);

api.route("/health", healthRouter);
api.on(["POST", "GET"], "/auth/*", (c) => {
  const auth = c.get("auth");
  return auth.handler(c.req.raw);
});

api.use("/v1/*", apiMiddlewareRequireAuth);
api.route("/v1/invitations", invitationsRouter);
api.route("/v1/client", clientRouter);
api.route("/v1/practitioner", practitionerRouter);

api.doc31("/openapi.json", { openapi: "3.1.0", info: { title: "Cohealer API", version: "1.0.0" } });
```

**Key principles:**
- **OpenAPI-first:** All routes are defined with `createRoute()` and schemas
- **Middleware chain:** Global → route-specific
- **Type-safe context:** `ApiContext` provides typed access to `db`, `auth`, `session`, etc.

**Example:** [`patterns/api/hono-app-structure.example.ts`](patterns/api/hono-app-structure.example.ts)

### 4.2 OpenAPI Route Definition

```tsx
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";

const HealthResponse = z.object({
  status: z.string(),
  version: z.string(),
  timestamp: z.string(),
}).openapi("Health");

const getHealth = createRoute({
  method: "get",
  path: "/",
  tags: ["Health"],
  responses: {
    200: {
      description: "Service health status",
      content: { "application/json": { schema: HealthResponse } },
    },
  },
});

const healthRouter = new OpenAPIHono();

healthRouter.openapi(getHealth, (c) => {
  return c.json({
    status: "ok",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
  }, 200);
});
```

**When to use:**
- Every API endpoint
- Automatic OpenAPI spec generation
- Type-safe request/response validation

**Example:** [`patterns/api/openapi-route.example.ts`](patterns/api/openapi-route.example.ts)

### 4.3 Middleware Patterns

**Setup Middleware (apiMiddlewareSetup):**
```tsx
export const apiMiddlewareSetup = createMiddleware<ApiContext>(async (c, next) => {
  const ctx = apiExecutionContext(c);
  const db = createDb(c.env.DB.connectionString);
  const auth = createAuth(db, c.env, ctx);
  c.set("db", db);
  c.set("auth", auth);
  await next();
});
```

**Auth Middleware (apiMiddlewareRequireAuth):**
```tsx
export const apiMiddlewareRequireAuth = createMiddleware<ApiContext>(async (c, next) => {
  const auth = c.get("auth");
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    throw new AppError("UNAUTHORIZED", 401, "Unauthorized");
  }
  const querySystem = createSystemDb(c.get("db"));
  c.set("session", session);
  c.set("querySystem", querySystem);
  await next();
});
```

**When to use:**
- Global setup (database, auth)
- Route-specific (require auth, role checks)
- Logging, rate limiting, error handling

**Example:** [`patterns/api/middleware.example.ts`](patterns/api/middleware.example.ts)

### 4.4 REST Route Factory

Cohealer has a `createRESTRoute()` helper that generates CRUD endpoints for any Drizzle table:

```tsx
export function createRESTRoute(table: TableWithId) {
  const router = new OpenAPIHono<ApiContext>();
  const selectSchema = createSelectSchema(table);
  const insertSchema = createInsertSchema(table);

  // POST / - Create
  // GET / - List (paginated)
  // GET /:id - Get by ID
  // PATCH /:id - Update
  // DELETE /:id - Delete

  return router;
}
```

**When to use:**
- Simple CRUD on a table
- Rapid prototyping

**When NOT to use:**
- Complex business logic
- Custom query patterns

**Example:** [`patterns/api/rest-route-factory.example.ts`](patterns/api/rest-route-factory.example.ts)

### 4.5 Error Handling

```tsx
export class AppError extends Error {
  constructor(
    public code: "UNAUTHORIZED" | "FORBIDDEN" | "NOT_FOUND" | "VALIDATION" | "CONFLICT" | "EXTERNAL_SERVICE" | "RATE_LIMITED" | "INTERNAL",
    public status: number,
    message: string,
    public details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function handleError(err: Error, c: Context): Response {
  if (err instanceof AppError) {
    return c.json({ code: err.code, message: err.message, details: err.details }, err.status);
  }
  return c.json({ code: "INTERNAL", message: "Internal server error" }, 500);
}
```

**When to use:**
- Structured error responses
- Client-friendly error codes

**Example:** [`patterns/api/error-handling.example.ts`](patterns/api/error-handling.example.ts)

---

## 5. Database Patterns

**ORM:** Drizzle ORM (PostgreSQL)

### 5.1 Schema Organization

Schemas are organized by domain in `src/lib/db/schema/`:
- `auth.ts` - User, session, organization (better-auth tables)
- `clients.ts` - Care team assignments
- `files.ts` - File uploads (R2)
- `audit.ts` - Audit logs
- `shared/` - Reusable column helpers and policies

**Example:** [`patterns/database/schema-organization.example.ts`](patterns/database/schema-organization.example.ts)

### 5.2 Drizzle Table Definition

```tsx
import { pgTable, integer, text, timestamp, index } from "drizzle-orm/pg-core";
import { keyId, fkOrganization } from "./shared/key";
import { timestampsWithSoftDelete } from "./shared/timestamps";
import { rlsOrgMember, rlsSoftDelete } from "./shared/policies";

export const careTeamAssignment = pgTable(
  "care_team_assignment",
  {
    ...keyId(),
    ...fkOrganization(),
    practitionerId: fkUser("practitioner_id"),
    clientId: fkUser("client_id"),
    status: clientStatusEnum("status").notNull().default("active"),
    ...timestampsWithSoftDelete,
  },
  (table) => [
    index("care_team_assignment_org_status_idx").on(table.organizationId, table.status),
    ...rlsOrgMember(table.organizationId, "select"),
    rlsSoftDelete(),
  ]
);
```

**Key patterns:**
- **`keyId()`** - Auto-increment ID
- **`fkOrganization()`** - Foreign key to organization
- **`timestampsWithSoftDelete`** - created_at, updated_at, deleted_at
- **RLS policies** - Row-level security in Postgres

**Example:** [`patterns/database/drizzle-table.example.ts`](patterns/database/drizzle-table.example.ts)

### 5.3 Shared Column Helpers

**`keyId()`:**
```tsx
export function keyId<T extends number = number>() {
  return {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity().$type<T>(),
  };
}
```

**`timestampsWithSoftDelete`:**
```tsx
export const timestampsWithSoftDelete = {
  createdAt: timestampOptimized("created_at").notNull().defaultNow(),
  updatedAt: timestampOptimized("updated_at").notNull().defaultNow().$onUpdate(() => sql`(CURRENT_TIMESTAMP)`),
  deletedAt: timestampOptimized("deleted_at"),
};
```

**When to use:**
- Every table needs `keyId()`
- Most tables need `timestampsWithSoftDelete`

**Example:** [`patterns/database/shared-columns.example.ts`](patterns/database/shared-columns.example.ts)

### 5.4 Row-Level Security (RLS)

Cohealer uses **Postgres RLS** with database roles (`ch_client`, `ch_practitioner`, `ch_system`, `ch_admin`) to enforce access control at the database level.

**RLS Policy Helpers:**
```tsx
export function rlsOrgMember(practiceIdColumn: AnyPgColumn, ...permissions: Permission[]) {
  const check = sql`${practiceIdColumn} = ${sqlCurrentPracticeId}`;
  return permissions.map((perm) =>
    pgPolicy(`rls-practice-owned-${perm}`, {
      as: "permissive",
      to: rolePractitioner,
      for: perm,
      using: check,
      withCheck: check,
    }),
  );
}

export function rlsCurrentUser(ownerColumn: AnyPgColumn, ...permissions: Permission[]) {
  const check = sql`${ownerColumn} = ${sqlCurrentUserId}`;
  return permissions.map((perm) =>
    pgPolicy(`rls-client-owned-${perm}`, {
      as: "permissive",
      to: roleClient,
      for: perm,
      using: check,
      withCheck: check,
    }),
  );
}
```

**When to use:**
- Every table that has organization-scoped data
- Client-owned data (health records, etc.)
- Care team access (practitioners see only assigned clients)

**Example:** [`patterns/database/rls-policies.example.ts`](patterns/database/rls-policies.example.ts)

### 5.5 Role-Based Query Functions

Instead of running raw queries, Cohealer uses **role-based query wrappers** that set the correct Postgres role and context variables:

```tsx
export function createClientDb(db: Database, jwt: JWTPayload): DatabaseQuery {
  return <T>(fn: (tx: Transaction) => Promise<T>) =>
    db.transaction((_tx) => {
      _tx.execute(sql`SET LOCAL ROLE ${roleClient}`);
      _tx.execute(sql`SELECT set_config('app.current_user_id', ${jwt.sub}, true)`);
      return fn(_tx);
    });
}

export function createPractitionerDb(db: Database, userId: number, practiceId: number): DatabaseQuery {
  return <T>(fn: (tx: Transaction) => Promise<T>) =>
    db.transaction((_tx) => {
      _tx.execute(sql`SET LOCAL ROLE ${rolePractitioner}`);
      _tx.execute(sql`SELECT set_config('app.current_user_id', ${userId}, true)`);
      _tx.execute(sql`SELECT set_config('app.current_organization_id', ${practiceId}, true)`);
      return fn(_tx);
    });
}
```

**When to use:**
- **`createClientDb`** - For client-facing endpoints
- **`createPractitionerDb`** - For practitioner-facing endpoints
- **`createSystemDb`** - For admin/background tasks

**Example:** [`patterns/database/role-based-queries.example.ts`](patterns/database/role-based-queries.example.ts)

### 5.6 Soft Deletes

Tables with `timestampsWithSoftDelete` use `deleted_at` instead of hard deletes.

**Helper function:**
```tsx
export function softDelete<T extends PgTable & { deletedAt: unknown }>(
  tx: Transaction,
  table: T,
  where: SQL,
) {
  return tx
    .update(table)
    .set({ deletedAt: sql`NOW()` } as Partial<T["$inferInsert"]>)
    .where(where);
}
```

**RLS policy automatically filters soft-deleted rows:**
```tsx
export function rlsSoftDelete() {
  return pgPolicy("rls-soft-delete", {
    as: "restrictive",
    for: "all",
    to: "public",
    using: sql`deleted_at IS NULL`,
  });
}
```

**When to use:**
- Any table where you want to preserve deleted data
- Audit trails

**Example:** [`patterns/database/soft-delete.example.ts`](patterns/database/soft-delete.example.ts)

### 5.7 Migrations

Migrations are generated with `drizzle-kit`:

```bash
npm run db:generate  # Generate migration
npm run db:migrate   # Apply migration
```

**When to use:**
- Every schema change
- Manual SQL for RLS policies, functions, triggers

**Example:** [`patterns/database/migrations.example.ts`](patterns/database/migrations.example.ts)

---

## 6. Authentication Patterns

**Framework:** better-auth with Drizzle adapter

### 6.1 better-auth Configuration

```tsx
export const betterAuthOptions = {
  appName: "Cohealer",
  basePath: "/api/auth",
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
  },
  advanced: {
    database: { generateId: "serial" },
  },
  plugins: [
    admin(),
    jwt(),
    emailOTP({ async sendVerificationOTP({ email, otp, type }) { /* ... */ } }),
    organization({ /* ... */ }),
  ],
};

export const createAuth = (db: Database, env: Env, ctx: ExecutionContext) => {
  return betterAuth({
    ...betterAuthOptions,
    database: drizzleAdapter(db, { provider: "pg" }),
    secondaryStorage: { /* KV for sessions */ },
    baseURL: env.APP_URL,
    secret: env.BETTER_AUTH_SECRET,
  });
};
```

**When to use:**
- Server-side auth creation (in middleware)

**Example:** [`patterns/auth/better-auth-setup.example.ts`](patterns/auth/better-auth-setup.example.ts)

### 6.2 Auth Client (Frontend)

```tsx
import { createAuthClient } from "better-auth/react";
import { organizationClient, adminClient, emailOTPClient, jwtClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [organizationClient(), adminClient(), emailOTPClient(), jwtClient()],
});
```

**Usage in components:**
```tsx
const { error } = await authClient.signIn.email({ email, password });
const session = await authClient.getSession();
```

**Example:** [`patterns/auth/auth-client.example.ts`](patterns/auth/auth-client.example.ts)

### 6.3 Protected Routes (Frontend)

```tsx
export const Route = createFileRoute("/me")({
  beforeLoad: async ({ location }) => {
    const session = await getSession();
    if (!session) {
      throw redirect({ to: "/auth/sign-in", search: { redirect: location.pathname } });
    }
  },
  component: RouteComponent,
});
```

**Example:** [`patterns/auth/protected-route.example.tsx`](patterns/auth/protected-route.example.tsx)

### 6.4 Protected API Endpoints

```tsx
export const apiMiddlewareRequireAuth = createMiddleware<ApiContext>(async (c, next) => {
  const auth = c.get("auth");
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    throw new AppError("UNAUTHORIZED", 401, "Unauthorized");
  }
  c.set("session", session);
  await next();
});
```

**When to use:**
- Apply to `/v1/*` routes

**Example:** [`patterns/auth/protected-api.example.ts`](patterns/auth/protected-api.example.ts)

### 6.5 Organization (Multi-Tenancy)

better-auth's organization plugin handles multi-tenancy:
- Each user can belong to multiple organizations
- Session tracks `activeOrganizationId`
- RLS policies enforce organization-scoped data access

**Example:** [`patterns/auth/organization.example.ts`](patterns/auth/organization.example.ts)

---

## 7. State Management

### 7.1 TanStack Query (Server State)

Cohealer uses **openapi-react-query** to auto-generate hooks from the OpenAPI spec.

**Setup:**
```tsx
import createFetchClient from "openapi-fetch";
import createQueryHooks from "openapi-react-query";
import type { paths } from "./v1";

const fetchClient = createFetchClient<paths>({ baseUrl: "" });

fetchClient.use({
  async onRequest({ request }) {
    const session = await authClient.getSession();
    const token = session.data?.session?.token;
    if (token) {
      request.headers.set("Authorization", `Bearer ${token}`);
    }
    return request;
  },
});

export const { useQuery: useApiQuery, useMutation: useApiMutation } = createQueryHooks(fetchClient);
```

**Usage:**
```tsx
const { data, isLoading, error } = useApiQuery({
  path: "/api/v1/practitioner/clients",
  method: "get",
});

const mutation = useApiMutation({
  path: "/api/v1/practitioner/clients",
  method: "post",
});
```

**When to use:**
- Fetching data from APIs
- Caching and synchronization
- Optimistic updates

**Example:** [`patterns/state/tanstack-query.example.tsx`](patterns/state/tanstack-query.example.tsx)

### 7.2 Form State (Local State)

Forms use React's `useState` for local state:

```tsx
const [email, setEmail] = useState("");
const [password, setPassword] = useState("");
const [loading, setLoading] = useState(false);
const [errors, setErrors] = useState<Record<string, string[]>>({});
```

**When to use:**
- Form inputs
- UI toggles (modals, dropdowns)

**Example:** [`patterns/state/form-state.example.tsx`](patterns/state/form-state.example.tsx)

### 7.3 Global State (Context + Session)

Session state is loaded in `__root.tsx` and passed via TanStack Router context:

```tsx
export const Route = createRootRoute({
  beforeLoad: async () => {
    const session = await getSession();
    return { session: session?.session, user: session?.user };
  },
});
```

**Access in routes:**
```tsx
const { session, user } = Route.useRouteContext();
```

**When to use:**
- User session
- Global settings

**Example:** [`patterns/state/global-context.example.tsx`](patterns/state/global-context.example.tsx)

---

## 8. Testing Patterns

**Framework:** Vitest + Testing Library

### 8.1 Component Tests

```tsx
import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { Button } from "./button";

describe("Button", () => {
  it("renders with default variant", () => {
    render(<Button>Click me</Button>);
    expect(screen.getByRole("button")).toHaveTextContent("Click me");
  });
});
```

**Example:** [`patterns/testing/component-test.example.tsx`](patterns/testing/component-test.example.tsx)

### 8.2 API Tests

```tsx
import { describe, it, expect, beforeEach } from "vitest";
import { api } from "~/lib/api";

describe("GET /api/health", () => {
  it("returns 200 OK", async () => {
    const res = await api.request("/health");
    expect(res.status).toBe(200);
  });
});
```

**Example:** [`patterns/testing/api-test.example.ts`](patterns/testing/api-test.example.ts)

### 8.3 Database Tests

```tsx
import { describe, it, expect, beforeEach } from "vitest";
import { createDb } from "~/lib/db";
import { user } from "~/lib/db/schema";

describe("User schema", () => {
  let db: Database;

  beforeEach(() => {
    db = createDb(process.env.TEST_DATABASE_URL);
  });

  it("creates a user", async () => {
    const [newUser] = await db.insert(user).values({ email: "test@example.com" }).returning();
    expect(newUser.email).toBe("test@example.com");
  });
});
```

**Example:** [`patterns/testing/database-test.example.ts`](patterns/testing/database-test.example.ts)

---

## 9. Type Safety

### 9.1 End-to-End Type Safety

**OpenAPI → TypeScript:**
```bash
npm run gen:api  # Generates types from OpenAPI spec
```

**Usage:**
```tsx
import type { paths } from "~/lib/api/v1";

const fetchClient = createFetchClient<paths>({ baseUrl: "" });
// Full type safety from API → client
```

### 9.2 Drizzle Inferred Types

```tsx
import { user } from "~/lib/db/schema";
import type { InferSelectModel, InferInsertModel } from "drizzle-orm";

type User = InferSelectModel<typeof user>;
type NewUser = InferInsertModel<typeof user>;
```

### 9.3 Zod Schemas (Validation)

```tsx
import { createSelectSchema, createInsertSchema } from "drizzle-zod";
import { user } from "~/lib/db/schema";

const selectUserSchema = createSelectSchema(user);
const insertUserSchema = createInsertSchema(user);
```

**Example:** [`patterns/type-safety/zod-schemas.example.ts`](patterns/type-safety/zod-schemas.example.ts)

---

## 10. DevOps & Deployment

### 10.1 Cloudflare Workers

**Configuration (`wrangler.jsonc`):**
```jsonc
{
  "name": "cohealer",
  "compatibility_date": "2026-03-01",
  "main": "src/server.ts",
  "hyperdrive": [{ "binding": "DB", "id": "..." }],
  "r2_buckets": [{ "bucket_name": "cohealer-storage", "binding": "STORAGE" }],
  "ai": { "binding": "AI", "remote": true },
  "kv_namespaces": [{ "binding": "KV", "id": "..." }]
}
```

**Deployment:**
```bash
npm run build  # Vite build
npm run deploy # Wrangler deploy
```

**Example:** [`patterns/deployment/cloudflare-workers.example.jsonc`](patterns/deployment/cloudflare-workers.example.jsonc)

### 10.2 Environment Variables

**Secret management:**
```bash
wrangler secret put BETTER_AUTH_SECRET
wrangler secret put STRIPE_SECRET_KEY
```

**Public vars:**
```jsonc
{
  "vars": {
    "APP_ENV": "production",
    "APP_URL": "https://cohealer.johnteasdale.com"
  }
}
```

**Example:** [`patterns/deployment/env-vars.example.md`](patterns/deployment/env-vars.example.md)

---

## 11. Error Handling

### 11.1 AppError Class

```tsx
export class AppError extends Error {
  constructor(
    public code: "UNAUTHORIZED" | "FORBIDDEN" | "NOT_FOUND" | "VALIDATION" | ...,
    public status: number,
    message: string,
    public details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "AppError";
  }
}
```

**Usage:**
```tsx
if (!session) {
  throw new AppError("UNAUTHORIZED", 401, "Unauthorized");
}
```

**Example:** [`patterns/error-handling/app-error.example.ts`](patterns/error-handling/app-error.example.ts)

### 11.2 Error Handler Middleware

```tsx
export function handleError(err: Error, c: Context): Response {
  if (err instanceof AppError) {
    return c.json({ code: err.code, message: err.message, details: err.details }, err.status);
  }
  return c.json({ code: "INTERNAL", message: "Internal server error" }, 500);
}
```

**Example:** [`patterns/error-handling/error-middleware.example.ts`](patterns/error-handling/error-middleware.example.ts)

---

## 12. Utilities & Helpers

### 12.1 cn() - Tailwind Class Merger

```tsx
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

**Usage:**
```tsx
<div className={cn("base-class", isActive && "active-class", className)} />
```

**Example:** [`patterns/utilities/cn.example.ts`](patterns/utilities/cn.example.ts)

### 12.2 Pagination Helper

```tsx
export function withPagination<T extends PgSelectQueryBuilder>(
  query: T,
  page: number,
  pageSize: number
) {
  return query.limit(pageSize).offset((page - 1) * pageSize);
}
```

**Example:** [`patterns/utilities/pagination.example.ts`](patterns/utilities/pagination.example.ts)

---

## Summary

This pattern taxonomy covers:
- ✅ **Routing** - TanStack Router file-based routing, protected routes, nested layouts
- ✅ **Components** - shadcn/ui composition, forms, error boundaries
- ✅ **API** - Hono + OpenAPI, middleware, error handling
- ✅ **Database** - Drizzle schemas, RLS policies, role-based queries
- ✅ **Auth** - better-auth setup, protected routes/APIs, multi-tenancy
- ✅ **State** - TanStack Query, form state, global context
- ✅ **Testing** - Component, API, database tests
- ✅ **Type Safety** - OpenAPI types, Drizzle inference, Zod validation
- ✅ **DevOps** - Cloudflare Workers, environment variables

**Next Steps:**
1. Review individual pattern examples in `patterns/`
2. Read [ADR.md](ADR.md) for architecture decisions
3. Read [TECH_STACK.md](TECH_STACK.md) for technology rationale

---

**Last Updated:** 2026-04-10
