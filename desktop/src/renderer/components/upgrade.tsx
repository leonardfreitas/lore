import { AlertTriangle, ArrowUpCircle } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Project, SyncResult } from '../../shared/ipc.ts'
import { compareVersions } from '../../shared/versions.ts'
import { useT } from '../i18n/i18n.tsx'
import { refreshProjects } from '../use-projects.ts'
import { PromptCard } from './prompt-card.tsx'
import { Button, LogBlock, Notice, ProgressBar, TerminalToggle, useOutputPanel } from './ui.tsx'

/** A config without a version was written by 0.1.0. */
const UNRECORDED = '0.1.0'

/**
 * A project older than the CLI the Desktop runs is offered `lore sync`. The engine renews `.lore/`, writes the report
 * and commits both on a branch of their own; this shows what it says, and the prompt that has the project's assistant
 * apply the rest. A work tree with uncommitted changes is refused, and the message says so.
 */
export function UpgradeNotice({ project, onDone }: { project: Project; onDone: () => void }) {
  const t = useT()
  const [current, setCurrent] = useState<string>()
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<SyncResult>()
  const [log, setLog] = useState('')
  const logEnd = useRef<HTMLDivElement>(null)
  const failed = result !== undefined && !result.ok
  const [logOpen, toggleLog] = useOutputPanel(failed && log !== '')

  useEffect(() => {
    window.lore.cli.status().then((status) => setCurrent(status.version))
  }, [])
  useEffect(() => window.lore.projects.onSyncLog((chunk) => setLog((all) => all + chunk)), [])
  // biome-ignore lint/correctness/useExhaustiveDependencies: the log growing, or being opened, is what scrolls it.
  useEffect(() => logEnd.current?.scrollIntoView({ block: 'end' }), [log, logOpen])

  const made = project.config?.lore ?? UNRECORDED
  const older = current !== undefined && compareVersions(made, current) < 0

  const sync = async () => {
    setRunning(true)
    setLog('')
    setResult(undefined)

    const answer = await window.lore.projects.sync(project.path)

    setRunning(false)
    setResult(answer)

    if (answer.ok) {
      onDone()
      await refreshProjects()
    }
  }

  if (result?.ok === true) {
    const { synced } = result

    return (
      <div className="mb-8 space-y-4">
        <Notice tone="gold" icon={<ArrowUpCircle className="text-gold" />}>
          {synced.upToDate
            ? t.upgrade.upToDate(synced.to)
            : t.upgrade.done(
                synced.from,
                synced.to,
                synced.branch ?? '',
                synced.context.length,
                synced.adopted ? undefined : synced.code.length,
              )}
          {synced.report !== undefined && (
            <span className="mt-1 block font-mono text-xs text-muted-foreground">
              {synced.report}
            </span>
          )}
        </Notice>
        {synced.warnings.map((warning) => (
          <Notice key={warning} tone="warning" icon={<AlertTriangle className="text-warning" />}>
            {warning}
          </Notice>
        ))}
        {synced.prompt !== undefined && (
          <PromptCard
            prompt={synced.prompt}
            title={t.upgrade.promptTitle}
            hint={t.upgrade.promptHint}
          />
        )}
      </div>
    )
  }

  if (!older && !running && result === undefined) return null

  return (
    <div className="mb-8 space-y-3">
      <Notice
        tone="gold"
        icon={<ArrowUpCircle className="text-gold" />}
        action={
          <Button size="sm" variant="primary" disabled={running} onClick={sync}>
            {running ? t.upgrade.running : t.upgrade.action(current ?? '')}
          </Button>
        }
      >
        {t.upgrade.available(made, current ?? '')}
      </Notice>
      {running && <ProgressBar label={t.upgrade.runningLabel} />}
      {result !== undefined && !result.ok && (
        <Notice tone="error" icon={<AlertTriangle />}>
          {result.message}
        </Notice>
      )}
      {log !== '' && !running && (
        <div className="flex justify-end">
          <TerminalToggle open={logOpen} onToggle={toggleLog} failed={failed} />
        </div>
      )}
      {log !== '' && logOpen && (
        <LogBlock className="max-h-72">
          {log}
          <div ref={logEnd} />
        </LogBlock>
      )}
    </div>
  )
}

/** The prompt of the project's last sync, kept on its page to copy again. */
export function UpgradePrompt({ project, className }: { project: Project; className?: string }) {
  const t = useT()
  const load = useMemo(() => () => window.lore.projects.syncPrompt(project.path), [project.path])

  if (project.synced !== true) return null

  return (
    <PromptCard
      key={`${project.path}#${project.config?.lore ?? ''}`}
      load={load}
      title={t.upgrade.promptAgain}
      hint={t.upgrade.promptHint}
      className={className}
    />
  )
}
