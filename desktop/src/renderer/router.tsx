import {
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
} from '@tanstack/react-router'
import { CommandPalette } from './components/command-palette.tsx'
import { Sidebar } from './components/sidebar.tsx'
import { Adopt } from './routes/adopt.tsx'
import { Company } from './routes/company.tsx'
import { Docs } from './routes/docs.tsx'
import { Environment } from './routes/environment.tsx'
import { NewProject } from './routes/new-project.tsx'
import { ProjectScreen } from './routes/project.tsx'
import { Projects } from './routes/projects.tsx'

/**
 * The window has no title bar (`titleBarStyle: 'hiddenInset'` on macOS, `'hidden'` elsewhere): the top of the
 * sidebar and the strip above the content are what the user grabs to move it, and double-clicks to zoom it. Off
 * macOS the window's controls are drawn over the strip's right end, at its height (`titleBarOverlay` in
 * src/main/main.ts), so nothing clickable goes there. The strip is opaque, because content
 * scrolled beneath it would look clickable and not be.
 */
function Layout() {
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <CommandPalette />
      <div className="relative min-w-0 flex-1 overflow-y-auto">
        <div className="drag-region sticky top-0 z-10 h-10 bg-night/90 backdrop-blur-sm" />
        <Outlet />
      </div>
    </div>
  )
}

const root = createRootRoute({ component: Layout })

const routeTree = root.addChildren([
  createRoute({ getParentRoute: () => root, path: '/', component: Projects }),
  createRoute({ getParentRoute: () => root, path: '/environment', component: Environment }),
  createRoute({ getParentRoute: () => root, path: '/company', component: Company }),
  createRoute({ getParentRoute: () => root, path: '/new', component: () => <NewProject /> }),
  createRoute({
    getParentRoute: () => root,
    path: '/adopt',
    component: Adopt,
    // The folder to adopt, when "Add folder" picked one without Lore; empty, it is chosen on the screen.
    validateSearch: (search: Record<string, unknown>) => ({ path: String(search.path ?? '') }),
  }),
  createRoute({
    getParentRoute: () => root,
    path: '/docs',
    component: Docs,
    validateSearch: (search: Record<string, unknown>) => ({
      path: String(search.path ?? ''),
      doc: String(search.doc ?? 'INDEX.md'),
      // A document of the company's clone goes back to the company's screen, not to a project's.
      ...(search.from === 'company' ? { from: 'company' as const } : {}),
    }),
  }),
  createRoute({
    getParentRoute: () => root,
    path: '/project',
    component: ProjectScreen,
    // A project is addressed by its path, which is a path itself: it belongs in the search, not in the route.
    validateSearch: (search: Record<string, unknown>) => ({ path: String(search.path ?? '') }),
  }),
])

// A packaged renderer is loaded from file://, where a path-based history has no server to answer it.
export const router = createRouter({ routeTree, history: createHashHistory() })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
