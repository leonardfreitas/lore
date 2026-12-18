import { Link, useSearch } from '@tanstack/react-router'
import { BookOpen, Globe, Server, Smartphone, Timer } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import type { App, Project, WebFramework } from '../../shared/ipc.ts'
import { appsOf } from '../../shared/parts.ts'
import { AddApp } from '../components/add-app.tsx'
import { CheckSection } from '../components/check.tsx'
import { GitBadge } from '../components/git-badge.tsx'
import { OpenIn } from '../components/open-in.tsx'
import { ProjectVersion } from '../components/project-version.tsx'
import { AdoptionPrompt } from '../components/prompt-card.tsx'
import { buttonClass, PageHeader, Section, Tag } from '../components/ui.tsx'
import { UpgradeNotice, UpgradePrompt } from '../components/upgrade.tsx'
import { useT } from '../i18n/i18n.tsx'
import { useProjects } from '../use-projects.ts'

const ICON: Record<App['type'], ReactNode> = {
  api: <Server />,
  web: <Globe />,
  mobile: <Smartphone />,
  worker: <Timer />,
}

/** Where an app sits, from the project's root: where it was found when adopted, `apps/<name>` in a workspace. */
function folderOf(project: Project, app: App): string {
  return app.path ?? (project.config?.architecture === 'alone' ? '.' : `apps/${app.name}`)
}

/** An app of the project, as its config lists it: what it is and where it sits. The Desktop runs nothing. */
function AppRow({ project, app }: { project: Project; app: App }) {
  const t = useT()

  return (
    <li className="flex items-center gap-3.5 rounded-md border border-rule bg-panel px-5 py-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-rule bg-night text-arcane [&_svg]:size-4">
        {ICON[app.type]}
      </span>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-display text-base font-semibold text-gold">{app.name}</span>
          {/* An app named on purpose still says what it is; a web app says its framework, Vite's before 0.8.0. */}
          {app.type === 'web' ? (
            <Tag>{t.newProject.frameworks[(app.framework as WebFramework) ?? 'vite'].label}</Tag>
          ) : app.type === 'worker' ? (
            <Tag>{app.framework ?? 'lambda'}</Tag>
          ) : (
            app.name !== app.type && <Tag>{app.type}</Tag>
          )}
        </div>
        <p className="font-mono text-[0.72rem] text-muted-foreground">{folderOf(project, app)}</p>
      </div>
    </li>
  )
}

export function ProjectScreen() {
  const { path } = useSearch({ from: '/project' })
  const projects = useProjects()
  // An upgrade finished on this screen shows its own prompt; the last upgrade's is for a visit after it.
  const [justUpgraded, setJustUpgraded] = useState<string>()
  const t = useT()
  const project = projects?.find((one) => one.path === path)

  if (projects === undefined) return null

  if (project === undefined) {
    return (
      <main className="mx-auto max-w-4xl px-10 pb-16">
        <PageHeader eyebrow={t.project.eyebrowMissing} title={t.project.missingTitle} />
        <p className="text-sm text-muted-foreground">
          {t.project.missingBody}{' '}
          <Link to="/" className="text-arcane underline decoration-gold underline-offset-4">
            {t.project.back}
          </Link>
        </p>
      </main>
    )
  }

  const apps = project.config === undefined ? [] : appsOf(project.config)
  const adopted = project.config?.adopted === true

  return (
    <main className="mx-auto max-w-4xl px-10 pb-16">
      <PageHeader
        eyebrow={
          <Link to="/" className="hover:text-arcane">
            {t.project.eyebrow}
          </Link>
        }
        title={project.name}
        description={
          <div className="space-y-2.5">
            <div className="flex min-w-0 items-center gap-3">
              <p className="truncate font-mono text-[0.72rem]">{project.path}</p>
              <GitBadge path={project.path} />
            </div>
            {project.config !== undefined && (
              <div className="flex flex-wrap gap-1.5">
                {project.config.types.map((type) => (
                  <Tag key={type}>{type}</Tag>
                ))}
                <Tag>{project.config.architecture}</Tag>
                {project.config.multiTenant && <Tag>multi-tenant</Tag>}
                {/* Each language it speaks; of several, the base first and marked. */}
                {project.config.languages.map((language, index) => (
                  <Tag key={language}>
                    {project.config?.multiLanguage === true && index === 0
                      ? `${language} · ${t.project.base}`
                      : language}
                  </Tag>
                ))}
                {project.config.mcp && <Tag tone="gold">MCP</Tag>}
                {/* Without an API there is nothing to sign in to, whatever the config reads. */}
                {project.config.types.includes('api') &&
                  project.config.signIn.map((method) => <Tag key={method}>{method}</Tag>)}
                {project.config.email && <Tag>email</Tag>}
                {project.config.social.map((provider) => (
                  <Tag key={provider}>{provider}</Tag>
                ))}
                <ProjectVersion made={project.config.lore} />
                {adopted && (
                  <span title={t.project.adoptedTitle}>
                    <Tag tone="gold">{t.project.adopted}</Tag>
                  </span>
                )}
              </div>
            )}
          </div>
        }
        actions={
          <>
            <OpenIn path={project.path} />
            <Link
              to="/docs"
              search={{ path: project.path, doc: 'INDEX.md' }}
              className={buttonClass('secondary')}
            >
              <BookOpen />
              {t.project.conventions}
            </Link>
          </>
        }
      />

      <UpgradeNotice
        key={project.path}
        project={project}
        onDone={() => setJustUpgraded(project.path)}
      />

      <Section title={t.project.apps}>
        <ul className="space-y-3">
          {apps.map((app) => (
            <AppRow key={app.name} project={project} app={app} />
          ))}
        </ul>
        {/* `lore add` works on code `lore new` generates, which an adopted project lacks. */}
        {!adopted && project.config?.architecture === 'monorepo' && <AddApp project={project} />}
      </Section>

      <CheckSection className="mt-10" project={project} />

      {adopted && <AdoptionPrompt className="mt-10" title={t.project.promptAgain} />}

      {justUpgraded !== project.path && <UpgradePrompt className="mt-10" project={project} />}
    </main>
  )
}
