import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowUpRight, FolderInput, FolderPlus, GraduationCap, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { CheckResult, LearnResult, Project } from '../../shared/ipc.ts'
import { BookMark } from '../components/brand.tsx'
import { CheckTags } from '../components/check.tsx'
import { EnvironmentBanner } from '../components/environment-banner.tsx'
import { GitBadge } from '../components/git-badge.tsx'
import { PromptCard } from '../components/prompt-card.tsx'
import { Button, buttonClass, Notice, PageHeader, Tag } from '../components/ui.tsx'
import { useT } from '../i18n/i18n.tsx'
import { refreshProjects, useProjects } from '../use-projects.ts'

/** What a project is, in one line: its shape, from its own `.lore/config.json`, then what `lore check` found. */
function Shape({ project, checked }: { project: Project; checked?: CheckResult }) {
  if (project.config === undefined) return null

  const { types, architecture, multiTenant, mcp, email, social } = project.config

  return (
    <div className="flex flex-wrap gap-1.5">
      {types.map((type) => (
        <Tag key={type}>{type}</Tag>
      ))}
      <Tag>{architecture}</Tag>
      {multiTenant && <Tag>multi-tenant</Tag>}
      {mcp && <Tag tone="gold">MCP</Tag>}
      {email && <Tag>email</Tag>}
      {social.map((provider) => (
        <Tag key={provider}>{provider}</Tag>
      ))}
      <CheckTags result={checked} />
    </div>
  )
}

/** What `lore learn` came to: its prompt for Lore's clone, that nothing was new, or why it failed. */
function Learning({ result }: { result: LearnResult }) {
  const t = useT()

  if (!result.ok) {
    return <Notice tone="error">{result.message}</Notice>
  }

  const { learned } = result

  return (
    <>
      {learned.warnings.map((warning) => (
        <Notice key={warning} tone="warning">
          {warning}
        </Notice>
      ))}
      {learned.prompt === undefined ? (
        <Notice>{t.projects.learnNothing}</Notice>
      ) : (
        <PromptCard
          // A new prompt replaces the card, which keeps the text it was first given.
          key={learned.prompt}
          prompt={learned.prompt}
          title={t.projects.learnTitle}
          hint={t.projects.learnHint(
            learned.lessons.map((lesson) => lesson.name).join(', '),
            learned.clone,
          )}
        />
      )}
    </>
  )
}

function Empty() {
  const t = useT()

  return (
    <div className="flex flex-col items-center rounded-md border border-dashed border-rule bg-panel/60 px-8 py-16 text-center">
      <BookMark className="h-20 w-auto" />
      <h2 className="mt-5 font-display text-xl font-semibold text-gold">{t.projects.emptyTitle}</h2>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        {t.projects.emptyBefore}{' '}
        <code className="font-mono text-[0.8rem] text-parchment">.lore/config.json</code>.
      </p>
      <Link to="/new" className={`${buttonClass('primary')} mt-6`}>
        <Plus />
        {t.nav.newProject}
      </Link>
    </div>
  )
}

export function Projects() {
  const projects = useProjects()
  const [error, setError] = useState<string>()
  // A folder "Add folder" picked that holds no Lore: offered `lore init`, never adopted unasked.
  const [adoptable, setAdoptable] = useState<string>()
  const [learning, setLearning] = useState(false)
  const [learned, setLearned] = useState<LearnResult>()
  // `lore check` in every project found, each company fetched once; run again when the list changes.
  const [checks, setChecks] = useState<Record<string, CheckResult>>({})
  const navigate = useNavigate()
  const t = useT()
  const found = (projects ?? [])
    .filter((project) => project.found)
    .map((project) => project.path)
    .join('\n')

  useEffect(() => {
    if (found === '') return
    let current = true
    void window.lore.projects.checkAll().then((results) => current && setChecks(results))
    return () => {
      current = false
    }
  }, [found])

  const add = async () => {
    setError(undefined)
    setAdoptable(undefined)
    try {
      const added = await window.lore.projects.add()
      if (added !== undefined && 'adoptable' in added) {
        setAdoptable(added.adoptable)
        return
      }
      await refreshProjects()
    } catch (problem) {
      // The message comes from the main process, which checked for .lore/config.json.
      setError(String(problem).replace(/^Error: .*?Error: /, ''))
    }
  }

  const learn = async () => {
    setLearning(true)
    try {
      setLearned(await window.lore.projects.learn())
    } finally {
      setLearning(false)
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-10 pb-16">
      <PageHeader
        eyebrow={t.projects.eyebrow}
        title={t.nav.projects}
        description={t.projects.description}
        actions={
          <>
            {projects !== undefined && projects.length > 0 && (
              <Button onClick={learn} disabled={learning}>
                <GraduationCap />
                {learning ? t.projects.learning : t.projects.learn}
              </Button>
            )}
            <Button onClick={add}>
              <FolderPlus />
              {t.projects.addFolder}
            </Button>
            <Link to="/adopt" search={{ path: '' }} className={buttonClass('secondary')}>
              <FolderInput />
              {t.nav.installExisting}
            </Link>
            <Link to="/new" className={buttonClass('primary')}>
              <Plus />
              {t.nav.newProject}
            </Link>
          </>
        }
      />

      <div className="space-y-3">
        <EnvironmentBanner />
        {error !== undefined && <p className="text-sm text-destructive">{error}</p>}
        {adoptable !== undefined && (
          <Notice
            tone="gold"
            icon={<FolderInput className="text-gold" />}
            action={
              <Button
                size="sm"
                variant="primary"
                onClick={() => navigate({ to: '/adopt', search: { path: adoptable } })}
              >
                {t.projects.adoptHere}
              </Button>
            }
          >
            {t.projects.adoptable(adoptable)}
          </Notice>
        )}
        {learned !== undefined && <Learning result={learned} />}
      </div>

      <div className="mt-6">
        {projects?.length === 0 && <Empty />}

        {projects !== undefined && projects.length > 0 && (
          <ul className="divide-y divide-rule overflow-hidden rounded-md border border-rule bg-panel">
            {projects.map((project) => (
              <li
                key={project.path}
                className="group relative flex items-center gap-5 px-5 py-4 transition-colors hover:bg-night/60"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5">
                    {project.found ? (
                      <Link
                        to="/project"
                        search={{ path: project.path }}
                        className="font-display text-[1.05rem] font-semibold text-gold after:absolute after:inset-0 hover:underline hover:decoration-gold hover:underline-offset-4"
                      >
                        {project.name}
                      </Link>
                    ) : (
                      <span className="font-display text-[1.05rem] font-semibold text-muted-foreground">
                        {project.name}
                      </span>
                    )}
                    {!project.found && <Tag tone="warning">{t.projects.notFound}</Tag>}
                  </div>
                  <div className="mt-0.5 flex min-w-0 items-center gap-3">
                    <p className="truncate font-mono text-[0.72rem] text-muted-foreground">
                      {project.path}
                    </p>
                    {project.found && <GitBadge path={project.path} />}
                  </div>
                  <div className="mt-2.5">
                    <Shape project={project} checked={checks[project.path]} />
                  </div>
                </div>

                {/* Above the row's link, so each button still gets its own click. */}
                <div className="relative z-10 flex shrink-0 items-center gap-1 opacity-60 transition-opacity group-hover:opacity-100">
                  {project.found && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => window.lore.projects.reveal(project.path)}
                    >
                      <ArrowUpRight />
                      {t.projects.open}
                    </Button>
                  )}
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={async () => {
                      await window.lore.projects.remove(project.path)
                      await refreshProjects()
                    }}
                  >
                    <Trash2 />
                    {t.projects.remove}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  )
}
