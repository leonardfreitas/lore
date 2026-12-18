import { AlertTriangle, ArrowUpCircle, Check } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { LoreUpdate } from '../../shared/ipc.ts'
import { useT } from '../i18n/i18n.tsx'
import { Button, LogBlock, Notice, ProgressBar, TerminalToggle, useOutputPanel } from './ui.tsx'

/**
 * Lore's own update: asked of GitHub when the page opens, built while the app keeps running, and swapped in only when
 * the person restarts into it. A failure changes nothing, and opens the installer's log.
 */
export function LoreUpdatePanel() {
  const t = useT()
  const [update, setUpdate] = useState<LoreUpdate>()
  const [running, setRunning] = useState(false)
  const [built, setBuilt] = useState<boolean>()
  const [log, setLog] = useState('')
  const logEnd = useRef<HTMLDivElement>(null)
  const failed = built === false
  const [logOpen, toggleLog] = useOutputPanel(failed)

  useEffect(() => {
    window.lore.cli.checkUpdate().then(setUpdate)
  }, [])
  useEffect(() => window.lore.cli.onUpdateLog((chunk) => setLog((all) => all + chunk)), [])
  // biome-ignore lint/correctness/useExhaustiveDependencies: the log growing, or being opened, is what scrolls it.
  useEffect(() => logEnd.current?.scrollIntoView({ block: 'end' }), [log, logOpen])

  if (update === undefined) {
    return <p className="text-sm text-muted-foreground">{t.loreUpdate.checking}</p>
  }

  const run = async () => {
    setRunning(true)
    setLog('')
    setBuilt(undefined)
    setBuilt(await window.lore.cli.update())
    setRunning(false)
  }

  return (
    <div className="space-y-3">
      {update.state === 'current' && (
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Check className="size-3.5 text-success" />
          {t.loreUpdate.current}
        </p>
      )}
      {update.state === 'development' && (
        <p className="text-sm text-muted-foreground">{t.loreUpdate.development(update.clone)}</p>
      )}
      {update.state === 'unreachable' && (
        <p className="text-sm text-muted-foreground">{t.loreUpdate.unreachable}</p>
      )}
      {update.state === 'available' && built !== true && (
        <Notice
          tone="gold"
          icon={<ArrowUpCircle className="text-gold" />}
          action={
            <Button size="sm" variant="primary" disabled={running} onClick={run}>
              {running ? t.loreUpdate.running : t.loreUpdate.action}
            </Button>
          }
        >
          {t.loreUpdate.available(update.latest)}
        </Notice>
      )}
      {running && <ProgressBar label={t.loreUpdate.runningLabel} />}
      {built === true && update.state === 'available' && (
        <Notice
          tone="gold"
          icon={<Check className="text-gold" />}
          action={
            <Button size="sm" variant="primary" onClick={() => window.lore.cli.restartIntoUpdate()}>
              {t.loreUpdate.restart}
            </Button>
          }
        >
          {t.loreUpdate.built(update.latest)}
        </Notice>
      )}
      {failed && (
        <Notice tone="error" icon={<AlertTriangle />}>
          {t.loreUpdate.failed}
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
