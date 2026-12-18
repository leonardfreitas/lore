import { Link, useRouterState } from '@tanstack/react-router'
import { ChevronDown, FolderOpen, Gauge, LayoutGrid, Plus, Scale } from 'lucide-react'
import type { ReactNode } from 'react'
import { LOCALES } from '../../shared/locales.ts'
import { choiceOf, FOLLOW_SYSTEM, localeOf } from '../i18n/choice.ts'
import { useLocale, useT } from '../i18n/i18n.tsx'
import { useProjects } from '../use-projects.ts'
import { Wordmark } from './brand.tsx'
import { cx } from './ui.tsx'

function NavItem({
  to,
  icon,
  active,
  children,
}: {
  to: string
  icon: ReactNode
  active: boolean
  children: ReactNode
}) {
  return (
    <Link
      to={to}
      className={cx(
        'flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm [&_svg]:size-4',
        active
          ? 'bg-panel text-arcane shadow-[inset_2px_0_0_var(--gold)]'
          : 'text-parchment/75 hover:bg-panel/60 hover:text-parchment',
      )}
    >
      {icon}
      {children}
    </Link>
  )
}

/**
 * The language, as a native select: the keyboard, focus and screen readers come with it. Following the system comes
 * first, in the language in use; then each language by its own name, marked with its own `lang` so a screen reader
 * says it in that language. The choice is kept by the main process, and the window and the menu change at once.
 */
function LanguageSelect() {
  const t = useT()
  const { locale, chosen, setLocale } = useLocale()

  return (
    <div className="flex items-center justify-between gap-3 border-t border-rule px-5 py-3">
      <label
        htmlFor="language"
        className="font-mono text-[0.65rem] uppercase tracking-[0.14em] text-muted-foreground"
      >
        {t.nav.language}
      </label>
      <div className="relative">
        <select
          id="language"
          value={choiceOf({ locale, chosen })}
          onChange={(event) => setLocale(localeOf(event.target.value))}
          className="h-7 appearance-none rounded-sm border border-rule bg-panel pr-7 pl-2 text-xs text-parchment hover:border-gold focus:border-gold"
        >
          <option value={FOLLOW_SYSTEM}>{t.nav.followSystem}</option>
          {LOCALES.map((one) => (
            <option key={one.code} value={one.code} lang={one.tag}>
              {one.name}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-muted-foreground"
        />
      </div>
    </div>
  )
}

/**
 * The window's left edge: where the traffic lights sit on macOS (its top is what moves the window), the wordmark, the
 * screens, and every project with a dot when one of its apps runs.
 */
export function Sidebar() {
  const t = useT()
  const location = useRouterState({ select: (state) => state.location })
  const projects = useProjects()
  const openPath =
    location.pathname === '/project' || location.pathname === '/docs'
      ? (location.search as { path?: string }).path
      : undefined

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-rule bg-muted/50">
      {/* Room for the traffic lights on macOS, and the part of the window a user grabs to move it. Elsewhere the
          window's controls sit at the top right, over the strip above the content, which this lines up with. */}
      <div
        className={cx('drag-region shrink-0', window.lore.platform === 'darwin' ? 'h-12' : 'h-10')}
      />

      <div className="px-5 pb-6">
        <Wordmark />
      </div>

      <nav className="space-y-0.5 px-3">
        <NavItem to="/" icon={<LayoutGrid />} active={location.pathname === '/'}>
          {t.nav.projects}
        </NavItem>
        <NavItem to="/new" icon={<Plus />} active={location.pathname === '/new'}>
          {t.nav.newProject}
        </NavItem>
        <NavItem to="/company" icon={<Scale />} active={location.pathname === '/company'}>
          {t.nav.company}
        </NavItem>
        <NavItem to="/environment" icon={<Gauge />} active={location.pathname === '/environment'}>
          {t.nav.thisMachine}
        </NavItem>
      </nav>

      <div className="mt-7 flex min-h-0 flex-1 flex-col">
        <p className="px-5 pb-2 font-mono text-[0.65rem] uppercase tracking-[0.14em] text-muted-foreground">
          {t.nav.openAProject}
        </p>
        <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
          {projects
            ?.filter((project) => project.found)
            .map((project) => {
              const active = openPath === project.path

              return (
                <li key={project.path}>
                  <Link
                    to="/project"
                    search={{ path: project.path }}
                    className={cx(
                      'flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm',
                      active
                        ? 'bg-panel text-arcane shadow-[inset_2px_0_0_var(--gold)]'
                        : 'text-parchment/75 hover:bg-panel/60 hover:text-parchment',
                    )}
                  >
                    <FolderOpen className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">{project.name}</span>
                  </Link>
                </li>
              )
            })}
          {projects?.every((project) => !project.found) && (
            <li className="px-2.5 text-xs text-muted-foreground">{t.nav.noneYet}</li>
          )}
        </ul>
      </div>

      <LanguageSelect />
    </aside>
  )
}
