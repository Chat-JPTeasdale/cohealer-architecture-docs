/**
 * ROUTE PARAMETERS PATTERN
 * 
 * TanStack Router supports dynamic route params ($param) and search params.
 * All params are fully type-safe.
 * 
 * WHEN TO USE:
 * - Dynamic routes (/$userId, /$inviteId, etc.)
 * - Search params (?redirect=/dashboard, ?page=2)
 * - Type-safe param validation
 * 
 * WHEN NOT TO USE:
 * - Static routes (use regular routes)
 */

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";

/**
 * DYNAMIC ROUTE PARAMS ($param)
 * 
 * File: src/routes/me/work-with-me/$inviteId.tsx
 * URL: /me/work-with-me/abc123
 * 
 * $ prefix creates a dynamic param.
 */
export const Route = createFileRoute("/me/work-with-me/$inviteId")({
	component: AcceptInvite,
});

function AcceptInvite() {
	// Access params with Route.useParams()
	const { inviteId } = Route.useParams();

	return (
		<div>
			<h1>Invitation</h1>
			<p>Invite ID: {inviteId}</p>
		</div>
	);
}

/**
 * SEARCH PARAMS (Query String)
 * 
 * File: src/routes/auth/sign-in.tsx
 * URL: /auth/sign-in?redirect=/dashboard
 * 
 * Use validateSearch to type and validate search params.
 */
export const SignInRoute = createFileRoute("/auth/sign-in")({
	// VALIDATE SEARCH PARAMS
	// Takes unknown object, returns typed object
	validateSearch: (search: Record<string, unknown>) => ({
		redirect: (search.redirect as string) ?? undefined,
	}),

	component: SignIn,
});

function SignIn() {
	const navigate = useNavigate();

	// Access search params with Route.useSearch()
	const { redirect } = SignInRoute.useSearch();

	async function handleSignIn() {
		// ... sign in logic ...

		// Navigate to redirect URL or default to /me
		navigate({ to: redirect ?? "/me" });
	}

	return (
		<div>
			<h1>Sign In</h1>
			{redirect && <p>You'll be redirected to: {redirect}</p>}
			<button onClick={handleSignIn}>Sign In</button>
		</div>
	);
}

/**
 * SEARCH PARAMS WITH ZOD VALIDATION
 * 
 * Use Zod for more robust validation:
 * 
 * ```tsx
 * const searchSchema = z.object({
 *   page: z.coerce.number().int().min(1).default(1),
 *   pageSize: z.coerce.number().int().min(1).max(100).default(20),
 *   sort: z.enum(["name", "date", "status"]).default("name"),
 * });
 * 
 * export const Route = createFileRoute("/clients")({
 *   validateSearch: (search: Record<string, unknown>) => searchSchema.parse(search),
 *   component: ClientList,
 * });
 * 
 * function ClientList() {
 *   const { page, pageSize, sort } = Route.useSearch();
 *   
 *   return (
 *     <div>
 *       <h1>Clients (Page {page}, sorted by {sort})</h1>
 *     </div>
 *   );
 * }
 * ```
 */

/**
 * MULTIPLE ROUTE PARAMS
 * 
 * File: src/routes/practice/$practiceId/clients/$clientId.tsx
 * URL: /practice/123/clients/456
 * 
 * ```tsx
 * export const Route = createFileRoute("/practice/$practiceId/clients/$clientId")({
 *   component: ClientDetail,
 * });
 * 
 * function ClientDetail() {
 *   const { practiceId, clientId } = Route.useParams();
 *   
 *   return (
 *     <div>
 *       <h1>Practice {practiceId} - Client {clientId}</h1>
 *     </div>
 *   );
 * }
 * ```
 */

/**
 * OPTIONAL PARAMS (SPLAT ROUTES)
 * 
 * File: src/routes/files/$.tsx
 * URL: /files/documents/2024/report.pdf
 * 
 * ```tsx
 * export const Route = createFileRoute("/files/$")({
 *   component: FileViewer,
 * });
 * 
 * function FileViewer() {
 *   const { _splat } = Route.useParams();
 *   // _splat = "documents/2024/report.pdf"
 *   
 *   return <div>File: {_splat}</div>;
 * }
 * ```
 */

/**
 * NAVIGATING WITH PARAMS
 * 
 * ```tsx
 * import { useNavigate } from "@tanstack/react-router";
 * 
 * function MyComponent() {
 *   const navigate = useNavigate();
 *   
 *   // Navigate with route params
 *   navigate({ to: "/practice/$practiceId", params: { practiceId: "123" } });
 *   
 *   // Navigate with search params
 *   navigate({ to: "/clients", search: { page: 2, sort: "name" } });
 *   
 *   // Navigate with both
 *   navigate({
 *     to: "/practice/$practiceId/clients",
 *     params: { practiceId: "123" },
 *     search: { page: 1 },
 *   });
 * }
 * ```
 */

/**
 * READING PARAMS IN BEFORE LOAD
 * 
 * ```tsx
 * export const Route = createFileRoute("/practice/$practiceId")({
 *   beforeLoad: async ({ params }) => {
 *     const practice = await fetchPractice(params.practiceId);
 *     
 *     if (!practice) {
 *       throw new Error("Practice not found");
 *     }
 *     
 *     return { practice };
 *   },
 *   component: PracticeDetail,
 * });
 * 
 * function PracticeDetail() {
 *   const { practice } = Route.useRouteContext();
 *   return <div>{practice.name}</div>;
 * }
 * ```
 */

/**
 * TYPE SAFETY EXAMPLE
 * 
 * TanStack Router infers types from your route definition:
 * 
 * ```tsx
 * // ✅ TypeScript knows inviteId is a string
 * const { inviteId } = Route.useParams();
 * 
 * // ✅ TypeScript knows redirect is string | undefined
 * const { redirect } = Route.useSearch();
 * 
 * // ❌ TypeScript error: "foo" is not a valid param
 * const { foo } = Route.useParams();
 * ```
 */

/**
 * REFERENCES:
 * - src/routes/me/work-with-me/$inviteId.tsx
 * - src/routes/auth/sign-in.tsx
 * 
 * RELATED PATTERNS:
 * - protected-route.example.tsx (auth checks with params)
 * - nested-layout.example.tsx (parent/child params)
 * - before-load.example.tsx (data loading with params)
 */
