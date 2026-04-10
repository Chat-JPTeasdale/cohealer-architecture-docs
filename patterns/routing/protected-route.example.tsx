/**
 * PROTECTED ROUTE PATTERN
 * 
 * Routes that require authentication use `beforeLoad` to check session
 * and redirect to sign-in if the user is not logged in.
 * 
 * WHEN TO USE:
 * - Any route requiring a logged-in user
 * - Dashboard, settings, user-specific pages
 * - Role-based access control (check user role)
 * 
 * WHEN NOT TO USE:
 * - Public pages (landing, auth pages)
 * - Pages that conditionally show auth-specific content
 */

import { createFileRoute, redirect } from "@tanstack/react-router";
import { getSession } from "~/lib/auth/auth.functions";

/**
 * ROUTE DEFINITION
 * 
 * - beforeLoad - Runs BEFORE the component renders
 * - Checks if user is authenticated
 * - Redirects to sign-in if not authenticated
 * - Preserves original URL in redirect param
 */
export const Route = createFileRoute("/me")({
	// BEFORE LOAD (Auth Check)
	beforeLoad: async ({ location }) => {
		// Fetch session from better-auth
		const session = await getSession();

		// If no session, redirect to sign-in
		if (!session) {
			throw redirect({
				to: "/auth/sign-in",
				search: {
					// Preserve original URL for post-login redirect
					redirect: location.pathname,
				},
			});
		}

		// Optional: Check user role
		// if (session.user.role !== "practitioner") {
		//   throw redirect({ to: "/unauthorized" });
		// }

		// Optional: Return data to be available in this route
		// return { userData: session.user };
	},

	// COMPONENT
	component: RouteComponent,
});

/**
 * ROUTE COMPONENT
 * 
 * This component only renders if the user is authenticated.
 * You can safely access session/user from context (loaded in __root.tsx).
 */
function RouteComponent() {
	// Access session from root route context
	const { session, user } = Route.useRouteContext();

	return (
		<div>
			<h1>Welcome, {user?.name}!</h1>
			<p>Email: {user?.email}</p>
		</div>
	);
}

/**
 * ADVANCED: ROLE-BASED PROTECTION
 * 
 * Check if user has a specific role:
 * 
 * ```tsx
 * export const Route = createFileRoute("/practice/settings")({
 *   beforeLoad: async ({ location, context }) => {
 *     const session = await getSession();
 *     
 *     if (!session) {
 *       throw redirect({ to: "/auth/sign-in", search: { redirect: location.pathname } });
 *     }
 *     
 *     // Check if user is an admin
 *     const isAdmin = session.session.activeOrganizationId && 
 *       await checkUserRole(session.user.id, session.session.activeOrganizationId, "admin");
 *     
 *     if (!isAdmin) {
 *       throw redirect({ to: "/practice", search: { error: "Unauthorized" } });
 *     }
 *   },
 *   component: PracticeSettings,
 * });
 * ```
 * 
 * ADVANCED: DATA PRELOADING
 * 
 * Fetch data in beforeLoad and make it available to the component:
 * 
 * ```tsx
 * export const Route = createFileRoute("/practice/$practiceId")({
 *   beforeLoad: async ({ params, context }) => {
 *     const session = await getSession();
 *     
 *     if (!session) {
 *       throw redirect({ to: "/auth/sign-in" });
 *     }
 *     
 *     // Fetch practice data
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
 * 
 * REFERENCES:
 * - src/routes/me/route.tsx
 * - src/routes/practice/route.tsx
 * 
 * RELATED PATTERNS:
 * - root-route.example.tsx (global session loading)
 * - auth-client.example.ts (authentication functions)
 * - protected-api.example.ts (API-level auth)
 */
