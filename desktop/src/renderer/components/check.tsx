// What `lore check` finds in a project, shown in the list as tags and on the project's screen in full.
import { AlertTriangle, RefreshCw, ShieldCheck, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { CheckResult, Project } from '../../shared/ipc.ts'
import { useT } from '../i18n/i18n.tsx'
import { Button, Notice, Section, Tag } from './ui.tsx'

/**
 * A project's check in a few words: a file of Lore's edited by hand, how far behind its company, its exceptions, and
 * a company that does not list it. Nothing to say says nothing.
 */
export function CheckTags({ result }: { result: CheckResult | undefined }) {
  const t = useT()

  if (result === undefined) return null
  if (!result.ok) return <Tag tone="warning">{t.check.failed}</Tag>

  const { checked } = result
  const behind = checked.company?.behind ?? 0
  const notListed = checked.findings.some((finding) => finding.code === 'not_listed')

  return (
    <>
      {!checked.passed && <Tag tone="warning">{t.check.edited}</Tag>}
      {behind > 0 && <Tag tone="warning">{t.check.behind(behind)}</Tag>}
      {checked.exceptions.length > 0 && <Tag>{t.check.exceptions(checked.exceptions.length)}</Tag>}
      {notListed && <Tag tone="warning">{t.check.notListed}</Tag>}
    </>
  )
}

/**
 * `lore check` on the project's screen: its findings in the CLI's words, an error first, then the exceptions its
 * `.context/` declares, each with its reason. Run on opening, and again on asking.
 */
export function CheckSection({ project, className }: { project: Project; className?: string }) {
  const t = useT()
  const [result, setResult] = useState<CheckResult>()
  const [checking, setChecking] = useState(false)

  const check = async () => {
    setChecking(true)
    try {
      setResult(await window.lore.projects.check(project.path))
    } finally {
      setChecking(false)
    }
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: a project opened is what is checked.
  useEffect(() => {
    setResult(undefined)
    void check()
  }, [project.path])

  return (
    <Section
      title={t.check.title}
      className={className}
      aside={
        <Button size="sm" onClick={check} disabled={checking}>
          <RefreshCw />
          {checking ? t.check.checking : t.check.again}
        </Button>
      }
    >
      <p className="-mt-2 mb-4 text-sm text-muted-foreground">{t.check.hint}</p>
      {result === undefined ? (
        <p className="text-sm text-muted-foreground">{t.check.checking}</p>
      ) : !result.ok ? (
        <Notice tone="error" icon={<XCircle />}>
          {result.message}
        </Notice>
      ) : (
        <div className="space-y-4">
          {result.checked.company !== undefined && (
            <p className="truncate font-mono text-xs text-muted-foreground">
              {t.check.company(result.checked.company.name)} ·{' '}
              {result.checked.company.revision.slice(0, 7)}
            </p>
          )}

          {result.checked.findings.length === 0 ? (
            <Notice icon={<ShieldCheck className="text-arcane" />}>{t.check.clean}</Notice>
          ) : (
            <div className="space-y-2">
              {[...result.checked.findings]
                .sort((one, other) =>
                  one.level === other.level ? 0 : one.level === 'error' ? -1 : 1,
                )
                .map((finding) => (
                  <Notice
                    key={`${finding.code}:${finding.path ?? finding.message}`}
                    tone={finding.level === 'error' ? 'error' : 'warning'}
                    icon={
                      finding.level === 'error' ? (
                        <XCircle />
                      ) : (
                        <AlertTriangle className="text-warning" />
                      )
                    }
                  >
                    {finding.message}
                  </Notice>
                ))}
            </div>
          )}

          {result.checked.exceptions.length > 0 && (
            <div>
              <h3 className="mb-2 font-display text-sm font-semibold text-gold">
                {t.check.exceptionsTitle}
              </h3>
              <ul className="divide-y divide-rule rounded-md border border-rule bg-panel">
                {result.checked.exceptions.map((exception) => (
                  <li key={`${exception.file}:${exception.replaces}`} className="px-4 py-2.5">
                    <p className="font-mono text-xs text-parchment">
                      {exception.file} → {exception.replaces}
                    </p>
                    <p className="text-sm text-muted-foreground">{exception.reason}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Section>
  )
}
