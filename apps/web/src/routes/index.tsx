import {
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  Link,
} from '@tanstack/react-router';
import { HomePage } from '@/features/home/HomePage';
import { MapPage } from '@/features/map/MapPage';
import { AboutPage } from '@/features/about/AboutPage';
import { RoomPage } from '@/features/rooms/RoomPage';
import { ModerationPage } from '@/features/moderation/ModerationPage';
import { TopBar } from '@/components/layout/TopBar';
import { StatusBar } from '@/components/layout/StatusBar';
import { ToastViewport } from '@/components/ui/Toast';

/**
 * Route tree. File-based routing is on the roadmap; we start with explicit declarations
 * for clarity while the surface is small.
 */
const rootRoute = createRootRoute({
  component: () => (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        background: 'var(--surface-page)',
      }}
    >
      <TopBar />
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <Outlet />
      </main>
      <StatusBar />
      <ToastViewport />
    </div>
  ),
  notFoundComponent: () => (
    <div style={{ padding: 'var(--space-12)', textAlign: 'center' }}>
      <h1>Off the map</h1>
      <p style={{ color: 'var(--text-secondary)' }}>
        That route doesn’t exist.{' '}
        <Link to="/" style={{ color: 'var(--accent)' }}>
          Return home
        </Link>
        .
      </p>
    </div>
  ),
});

const homeRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: HomePage });
const mapRoute = createRoute({ getParentRoute: () => rootRoute, path: '/map', component: MapPage });
const aboutRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/about',
  component: AboutPage,
});
const roomRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/r/$slug',
  component: RoomPage,
});
const moderationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/moderation',
  component: ModerationPage,
});

export const routeTree = rootRoute.addChildren([
  homeRoute,
  mapRoute,
  aboutRoute,
  roomRoute,
  moderationRoute,
]);

// Re-export for tooling that needs a router instance directly.
export const router = createRouter({ routeTree });
