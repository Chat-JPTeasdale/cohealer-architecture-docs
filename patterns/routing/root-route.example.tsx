/**
 * ROOT ROUTE PATTERN
 * 
 * The root route (`__root.tsx`) is the foundation of your app.
 * It wraps ALL routes with global providers and layout.
 * 
 * WHEN TO USE:
 * - Global providers (QueryClient, TooltipProvider, ErrorBoundary)
 * - Global layout that persists across route changes
 * - Session loading BEFORE any route renders
 * - Meta tags, stylesheets, and scripts
 * 
 * WHEN NOT TO USE:
 * - Route-specific layouts (use nested layouts instead)
 * - Heavy data fetching (do it in specific routes)
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	createRootRoute,
	HeadContent,
	Outlet,
	Scripts,
} from "@tanstack/react-router";
import { useEffect } from "react";
import { Toaster } from "sonner";
import { ErrorBoundary } from "~/components/blocks/error-boundary";
import { TooltipProvider } from "~/components/ui/tooltip";
import { initPostHog } from "~/lib/analytics";
import { getSession } from "~/lib/auth/auth.functions";

// Import global styles
import "@fontsource-variable/newsreader";
import "@fontsource/libre-franklin/400.css";
import appStyles from "~/styles.css?url";

// Create a single QueryClient instance (persists across route changes)
const queryClient = new QueryClient();

/**
 * ROUTE DEFINITION
 * 
 * - head() - Meta tags, links (CSS), title
 * - beforeLoad() - Runs BEFORE any route renders (good for session loading)
 * - component - Root component that wraps all routes
 */
export const Route = createRootRoute({
	// HEAD CONFIGURATION
	// Returns meta tags and links for <head>
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1" },
			{ title: "Cohealer" },
		],
		links: [
			{ rel: "stylesheet", href: appStyles },
		],
	}),

	// BEFORE LOAD
	// Runs BEFORE any route renders
	// Use for: Auth checks, global data loading
	beforeLoad: async () => {
		// Fetch session from better-auth
		const session = await getSession();

		// Return data to be available in ALL routes via context
		return {
			session: session?.session,
			user: session?.user,
		};
	},

	// ROOT COMPONENT
	component: RootComponent,
});

/**
 * POSTHOG INITIALIZATION
 * 
 * Initialize analytics on the client side ONLY (not SSR).
 * Uses window globals injected by the server.
 */
function PostHogInit() {
	useEffect(() => {
		// Only run in the browser
		if (typeof window === "undefined") {
			return;
		}

		const key = window.__POSTHOG_KEY__;
		const host = window.__POSTHOG_HOST__;

		if (key && host) {
			initPostHog(key, host);
		}
	}, []);

	return null;
}

/**
 * ROOT COMPONENT
 * 
 * Wraps ALL routes with global providers.
 * 
 * PROVIDER ORDER MATTERS:
 * 1. QueryClientProvider (outermost)
 * 2. TooltipProvider
 * 3. ErrorBoundary (catches React errors)
 * 4. <Outlet /> (renders the current route)
 * 
 * ADDITIONAL ELEMENTS:
 * - <Toaster /> - Global toast notifications (sonner)
 * - <Scripts /> - TanStack Router scripts
 */
function RootComponent() {
	return (
		<html lang="en">
			<head>
				<HeadContent />
			</head>
			<body>
				{/* React Query Provider (for server state management) */}
				<QueryClientProvider client={queryClient}>
					{/* Tooltip Provider (shadcn/ui) */}
					<TooltipProvider>
						{/* PostHog Analytics */}
						<PostHogInit />

						{/* Error Boundary (catches React errors) */}
						<ErrorBoundary>
							{/* Outlet renders the current route */}
							<Outlet />
						</ErrorBoundary>

						{/* Global toast notifications */}
						<Toaster position="bottom-right" richColors />
					</TooltipProvider>
				</QueryClientProvider>

				{/* TanStack Router scripts */}
				<Scripts />
			</body>
		</html>
	);
}

/**
 * GLOBAL TYPE DEFINITIONS
 * 
 * Extend window with custom properties (injected by server).
 */
declare global {
	interface Window {
		__POSTHOG_KEY__?: string;
		__POSTHOG_HOST__?: string;
	}
}

/**
 * USAGE IN CHILD ROUTES:
 * 
 * Access session/user via context:
 * 
 * ```tsx
 * export const Route = createFileRoute("/dashboard")({
 *   component: Dashboard,
 * });
 * 
 * function Dashboard() {
 *   const { session, user } = Route.useRouteContext();
 *   
 *   if (!user) {
 *     return <div>Not logged in</div>;
 *   }
 *   
 *   return <div>Welcome {user.name}</div>;
 * }
 * ```
 * 
 * REFERENCES:
 * - src/routes/__root.tsx
 * 
 * RELATED PATTERNS:
 * - protected-route.example.tsx (auth checks in child routes)
 * - nested-layout.example.tsx (route-specific layouts)
 */
