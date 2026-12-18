import { useNavigate } from '@tanstack/react-router'
import { FolderOpen, Gauge, LayoutGrid, Plus, Scale, Search } from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { useT } from '../i18n/i18n.tsx'
import { useProjects } from '../use-projects.ts'
import { cx } from './ui.tsx'

type Command = { id: string; label: string; hint?: string; icon: ReactNode; run: () => void }

/**
 * ⌘K, from anywhere: the screens and every project. Arrows move, Enter opens, Escape closes.
 */
export function CommandPalette() {
  const navigate = useNavigate()
  const t = useT()
  const projects = useProjects()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((current) => !current)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!open) return
    setQuery('')
    setSelected(0)
    input.current?.focus()
  }, [open])

  const commands = useMemo<Command[]>(() => {
    const screens: Command[] = [
      {
        id: 'projects',
        label: t.nav.projects,
        icon: <LayoutGrid />,
        run: () => navigate({ to: '/' }),
      },
      { id: 'new', label: t.nav.newProject, icon: <Plus />, run: () => navigate({ to: '/new' }) },
      {
        id: 'company',
        label: t.nav.company,
        icon: <Scale />,
        run: () => navigate({ to: '/company' }),
      },
      {
        id: 'machine',
        label: t.nav.thisMachine,
        icon: <Gauge />,
        run: () => navigate({ to: '/environment' }),
      },
    ]
    const perProject = (projects ?? [])
      .filter((project) => project.found)
      .map(
        (project): Command => ({
          id: `open:${project.path}`,
          label: project.name,
          hint: t.palette.openProject,
          icon: <FolderOpen />,
          run: () => navigate({ to: '/project', search: { path: project.path } }),
        }),
      )
    return [...screens, ...perProject]
  }, [projects, navigate, t])

  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = commands.filter((command) =>
    words.every((word) => `${command.label} ${command.hint ?? ''}`.toLowerCase().includes(word)),
  )
  const active = Math.min(selected, Math.max(shown.length - 1, 0))

  if (!open) return null

  const run = (command: Command | undefined) => {
    if (command === undefined) return
    setOpen(false)
    command.run()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[18vh]">
      {/* The dimmed backdrop is the close button: a click outside the list closes it. */}
      <button
        type="button"
        aria-label={t.palette.close}
        onClick={() => setOpen(false)}
        className="absolute inset-0 cursor-default bg-abyss/70 backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-label={t.palette.label}
        className="relative w-full max-w-lg overflow-hidden rounded-md border border-rule bg-panel shadow-2xl shadow-black/50"
      >
        <div className="flex items-center gap-2.5 border-b border-rule px-4">
          <Search className="size-4 text-muted-foreground" />
          <input
            ref={input}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setSelected(0)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setOpen(false)
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setSelected((active + 1) % Math.max(shown.length, 1))
              }
              if (event.key === 'ArrowUp') {
                event.preventDefault()
                setSelected((active - 1 + shown.length) % Math.max(shown.length, 1))
              }
              if (event.key === 'Enter') run(shown[active])
            }}
            placeholder={t.palette.placeholder}
            className="h-12 flex-1 bg-transparent text-sm text-parchment placeholder:text-muted-foreground/70 focus:outline-none"
          />
          <kbd className="rounded-sm border border-rule px-1.5 font-mono text-[0.65rem] text-muted-foreground">
            esc
          </kbd>
        </div>
        <ul className="max-h-80 overflow-y-auto p-1.5">
          {shown.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">
              {t.palette.nothing}
            </li>
          )}
          {shown.map((command, index) => (
            <li key={command.id}>
              <button
                type="button"
                onMouseMove={() => setSelected(index)}
                onClick={() => run(command)}
                className={cx(
                  'flex w-full items-center gap-3 rounded-sm px-3 py-2 text-left text-sm [&_svg]:size-4 [&_svg]:shrink-0',
                  index === active ? 'bg-arcane text-night' : 'text-parchment',
                )}
              >
                <span className={index === active ? 'text-night/80' : 'text-muted-foreground'}>
                  {command.icon}
                </span>
                <span className="min-w-0 flex-1 truncate">{command.label}</span>
                {command.hint !== undefined && (
                  <span
                    className={cx(
                      'shrink-0 text-xs',
                      index === active ? 'text-night/70' : 'text-muted-foreground',
                    )}
                  >
                    {command.hint}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
