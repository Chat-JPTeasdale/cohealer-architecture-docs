/**
 * NESTED LAYOUT PATTERN
 * 
 * Parent routes render a layout (shell) with <Outlet /> to nest child routes.
 * This pattern is perfect for sections of your app that share navigation/sidebar.
 * 
 * WHEN TO USE:
 * - Shared navigation/sidebar for a section (/practice/*, /settings/*, etc.)
 * - Persistent UI across related pages
 * - Section-level auth checks
 * 
 * WHEN NOT TO USE:
 * - Global layouts (use __root.tsx)
 * - Pages with completely different layouts
 */

import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { getSession } from "~/lib/auth/auth.functions";
import { PracticeNav } from "~/components/blocks/practice-nav";

/**
 * PARENT ROUTE (Layout)
 * 
 * File: src/routes/practice/route.tsx
 * URL: /practice/*
 * 
 * This route renders a shell (layout) with <Outlet /> for child routes.
 */
export const Route = createFileRoute("/practice")({
	// BEFORE LOAD (Auth Check)
	beforeLoad: async ({ location, context }) => {
		// Check if user is authenticated
		if (!context.session) {
			throw redirect({
				to: "/auth/sign-in",
				search: { redirect: location.pathname },
			});
		}

		// Optional: Fetch practice data
		// const practice = await fetchPractice(context.session.activeOrganizationId);
		// return { practice };
	},

	// LAYOUT COMPONENT
	component: PracticeShell,
});

/**
 * LAYOUT COMPONENT
 * 
 * Renders the shell (navigation, sidebar) with <Outlet /> for child routes.
 */
function PracticeShell() {
	return (
		<div className="flex h-screen">
			{/* Sidebar Navigation (persists across child routes) */}
			<aside className="w-64 border-r bg-muted/10">
				<PracticeNav />
			</aside>

			{/* Main Content Area */}
			<main className="flex-1 overflow-y-auto p-8">
				{/* Child routes render here */}
				<Outlet />
			</main>
		</div>
	);
}

/**
 * CHILD ROUTE EXAMPLE
 * 
 * File: src/routes/practice/index.tsx
 * URL: /practice
 * 
 * This route renders INSIDE the PracticeShell layout.
 */
export const PracticeIndexRoute = createFileRoute("/practice/")({
	component: PracticeHome,
});

function PracticeHome() {
	return (
		<div>
			<h1>Practice Dashboard</h1>
			<p>Welcome to your practice</p>
		</div>
	);
}

/**
 * CHILD ROUTE WITH PARAMS
 * 
 * File: src/routes/practice/settings.tsx
 * URL: /practice/settings
 * 
 * Another child route that renders inside the same layout.
 */
export const PracticeSettingsRoute = createFileRoute("/practice/settings")({
	component: PracticeSettings,
});

function PracticeSettings() {
	return (
		<div>
			<h1>Practice Settings</h1>
			<p>Configure your practice</p>
		</div>
	);
}

/**
 * NESTED LAYOUTS (MULTIPLE LEVELS)
 * 
 * You can nest layouts multiple levels deep:
 * 
 * ```
 * /practice (PracticeShell)
 *   /practice/clients (ClientsShell with client-specific nav)
 *     /practice/clients/$clientId (ClientDetail)
 *     /practice/clients/$clientId/results (ClientResults)
 * ```
 * 
 * File structure:
 * ```
 * src/routes/
 *   practice/
 *     route.tsx (PracticeShell)
 *     index.tsx (PracticeHome)
 *     settings.tsx
 *     clients/
 *       route.tsx (ClientsShell)
 *       $clientId/
 *         index.tsx (ClientDetail)
 *         results.tsx (ClientResults)
 * ```
 */

/**
 * ADVANCED: LAYOUT WITH DATA LOADING
 * 
 * Load data in the parent route and pass it to children:
 * 
 * ```tsx
 * export const Route = createFileRoute("/practice")({
 *   beforeLoad: async ({ context }) => {
 *     if (!context.session) {
 *       throw redirect({ to: "/auth/sign-in" });
 *     }
 *     
 *     // Fetch practice data
 *     const practice = await fetchPractice(context.session.activeOrganizationId);
 *     
 *     return { practice };
 *   },
 *   component: PracticeShell,
 * });
 * 
 * function PracticeShell() {
 *   const { practice } = Route.useRouteContext();
 *   
 *   return (
 *     <div>
 *       <h1>{practice.name}</h1>
 *       <Outlet />
 *     </div>
 *   );
 * }
 * ```
 * 
 * REFERENCES:
 * - src/routes/practice/route.tsx
 * - src/components/blocks/practice-shell.tsx
 * 
 * RELATED PATTERNS:
 * - protected-route.example.tsx (auth checks)
 * - root-route.example.tsx (global layout)
 * - route-params.example.tsx (dynamic routes)
 */
