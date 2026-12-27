import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import type { ReactNode } from "react";

import appCss from "../styles.css?url";
import { Toaster } from "sonner";
import { TopNav } from "../components/top-nav";
import { Footer } from "../components/footer";
import { ScrollToTop } from "../components/scroll-to-top";
import { AchievementToaster } from "../components/achievement-toaster";
import { FavoriteAlerts } from "../components/favorite-alerts";
import { AuthProvider } from "../hooks/use-auth";
import { FavoritesProvider } from "../hooks/use-favorites";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <p className="mono-label text-accent">404 / not_found</p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight">Signal lost</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          That page doesn't exist, or the event is no longer listed.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-sm bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground"
          >
            Back to Feed
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <p className="mono-label text-destructive">error / boundary</p>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">This page didn't load</h1>
        <p className="mt-2 text-sm text-muted-foreground">Something went wrong on our end.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-sm bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground"
          >
            Retry
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-sm border border-border bg-card px-4 py-2 text-sm font-medium"
          >
            Home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Ultimate Fan AI — Sports data, an AI analyst and an F1 model" },
      {
        name: "description",
        content:
          "Real Formula 1 and football data, a sports assistant grounded in that data, and a backtested F1 podium model.",
      },
      { name: "author", content: "Ultimate Fan AI" },
      { property: "og:title", content: "Ultimate Fan AI" },
      {
        property: "og:description",
        content: "Real Formula 1 and football data, an AI analyst and a backtested F1 model.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "/og-image.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Inter+Tight:wght@600;700;800&family=JetBrains+Mono:wght@400;500&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <FavoritesProvider>
          <a
            href="#content"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-foreground"
          >
            Skip to content
          </a>
          <div className="flex min-h-screen flex-col bg-background text-foreground">
            <TopNav />
            <div id="content" tabIndex={-1} className="flex-1 outline-none">
              <Outlet />
            </div>
            <Footer />
            <ScrollToTop />
            <AchievementToaster />
            <FavoriteAlerts />
            <Toaster theme="dark" position="top-right" richColors closeButton />
          </div>
        </FavoritesProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
