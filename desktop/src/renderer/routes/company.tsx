import { Link } from '@tanstack/react-router'
import { AlertTriangle, FileText, FolderGit2, GitPullRequestArrow, Scale } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import type {
  CheckResult,
  CompanyOverview,
  Preset,
  Proposal,
  ProposeResult,
} from '../../shared/ipc.ts'
import { CheckTags } from '../components/check.tsx'
import { PromptCard } from '../components/prompt-card.tsx'
import { Button, INPUT, Label, Notice, PageHeader, Section, Tag } from '../components/ui.tsx'
import { useT } from '../i18n/i18n.tsx'

type Ready = Extract<CompanyOverview, { state: 'ready' }>

/** A row that opens one of the company's documents on the documents screen. */
function DocumentRow({
  root,
  doc,
  title,
  aside,
}: {
  root: string
  doc: string
  title: string
  aside?: ReactNode
}) {
  return (
    <li>
      <Link
        to="/docs"
        search={{ path: root, doc, from: 'company' }}
        className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-night/60"
      >
        <FileText className="size-4 shrink-0 text-arcane" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-parchment">{title}</span>
          <span className="block truncate font-mono text-[0.7rem] text-muted-foreground">
            .lore/{doc}
          </span>
        </span>
        {aside}
      </Link>
    </li>
  )
}

function List({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-rule rounded-md border border-rule bg-panel">{children}</ul>
}

/** A preset's answers in a line, as the fields of `.lore/config.json` it holds. */
function PresetValues({ values }: { values: Preset['values'] }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {Object.entries(values).map(([field, value]) => (
        <Tag key={field}>
          {field}:{' '}
          {Array.isArray(value)
            ? value
                .map((one) => (typeof one === 'object' && one !== null ? one.name : String(one)))
                .join(', ')
            : String(value)}
        </Tag>
      ))}
    </span>
  )
}

function TextArea({
  label,
  hint,
  value,
  onChange,
  rows = 3,
  mono = false,
}: {
  label: string
  hint?: string
  value: string
  onChange: (value: string) => void
  rows?: number
  mono?: boolean
}) {
  return (
    <div>
      <Label>{label}</Label>
      <textarea
        aria-label={label}
        rows={rows}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`${INPUT} h-auto py-2 ${mono ? 'font-mono text-xs' : ''}`}
      />
      {hint !== undefined && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

/**
 * Proposing a decision: written in the person's working copy, on a branch of its own, with the prompt that has their
 * assistant change the rules on it. Pushing and the pull request are theirs.
 */
const EMPTY = { title: '', decided: '', options: '', why: '', rules: '' }

function Propose({ company, onCopy }: { company: Ready; onCopy: (copy: string) => void }) {
  const t = useT()
  const [refused, setRefused] = useState<string>()
  const [proposal, setProposal] = useState(EMPTY)
  const [proposing, setProposing] = useState(false)
  const [result, setResult] = useState<ProposeResult>()

  const choose = async () => {
    setRefused(undefined)
    const chosen = await window.lore.company.chooseCopy()
    if (chosen.ok) onCopy(chosen.copy)
    else setRefused(chosen.message)
  }

  const set = (field: keyof typeof proposal) => (value: string) =>
    setProposal((current) => ({ ...current, [field]: value }))

  const submit = async () => {
    setProposing(true)
    const sent: Proposal = { ...proposal, rules: proposal.rules.split('\n') }
    try {
      setResult(await window.lore.company.propose(sent))
    } finally {
      setProposing(false)
    }
  }

  const missing = [proposal.title, proposal.decided, proposal.why].some((one) => one.trim() === '')

  return (
    <Section title={t.company.propose} className="mt-10">
      <p className="-mt-2 mb-4 text-sm text-muted-foreground">{t.company.proposeHint}</p>

      <div className="mb-5 flex items-center gap-3">
        <FolderGit2 className="size-4 shrink-0 text-arcane" />
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground">
          {company.copy ?? t.company.noCopy}
        </span>
        <Button size="sm" onClick={choose}>
          {company.copy === undefined ? t.company.chooseCopy : t.company.changeCopy}
        </Button>
      </div>
      {refused !== undefined && (
        <Notice tone="error" icon={<AlertTriangle />} className="mb-5">
          {refused}
        </Notice>
      )}

      {company.copy !== undefined && result?.ok !== true && (
        <fieldset disabled={proposing} className="space-y-4">
          <div>
            <Label>{t.company.title}</Label>
            <input
              aria-label={t.company.title}
              value={proposal.title}
              onChange={(event) => set('title')(event.target.value)}
              placeholder={t.company.titlePlaceholder}
              className={INPUT}
            />
          </div>
          <TextArea label={t.company.decided} value={proposal.decided} onChange={set('decided')} />
          <TextArea label={t.company.options} value={proposal.options} onChange={set('options')} />
          <TextArea label={t.company.why} value={proposal.why} onChange={set('why')} />
          <TextArea
            label={t.company.rulesChanged}
            hint={t.company.rulesChangedHint}
            value={proposal.rules}
            onChange={set('rules')}
            mono
          />
          <div className="flex items-center gap-4">
            <Button variant="primary" onClick={submit} disabled={missing || proposing}>
              <GitPullRequestArrow />
              {proposing ? t.company.proposing : t.company.proposeButton}
            </Button>
          </div>
          {result?.ok === false && (
            <Notice tone="error" icon={<AlertTriangle />}>
              {result.message}
            </Notice>
          )}
        </fieldset>
      )}

      {result?.ok === true && (
        <div className="space-y-4">
          <Notice>{t.company.proposed(result.file, result.branch)}</Notice>
          <PromptCard
            prompt={result.prompt}
            title={t.company.promptTitle}
            hint={t.company.promptHint(company.copy ?? '')}
          />
          <Button
            size="sm"
            onClick={() => {
              setResult(undefined)
              setProposal(EMPTY)
            }}
          >
            {t.company.another}
          </Button>
        </div>
      )}
    </Section>
  )
}

/**
 * The default company: its rules over Lore's, its decisions, the projects it lists and its presets, read from the
 * clone Lore keeps, fetched on opening. A decision is proposed in the person's own working copy.
 */
export function Company() {
  const t = useT()
  const [company, setCompany] = useState<CompanyOverview>()
  const [checks, setChecks] = useState<Record<string, CheckResult>>({})

  useEffect(() => {
    let current = true
    void window.lore.company.overview().then((overview) => {
      if (!current) return
      setCompany(overview)
      // Each project of the company this machine holds is checked, as the list checks it.
      if (overview.state === 'ready' && overview.projects.some((one) => one.path !== undefined)) {
        void window.lore.projects.checkAll().then((results) => current && setChecks(results))
      }
    })
    return () => {
      current = false
    }
  }, [])

  if (company === undefined) {
    return (
      <main className="mx-auto max-w-4xl px-10 pb-16">
        <PageHeader eyebrow="lore company" title={t.company.screen} />
        <p className="text-sm text-muted-foreground">{t.company.fetching}</p>
      </main>
    )
  }

  if (company.state !== 'ready') {
    return (
      <main className="mx-auto max-w-4xl px-10 pb-16">
        <PageHeader eyebrow="lore company" title={t.company.screen} />
        {company.state === 'none' ? (
          <Notice icon={<Scale className="text-arcane" />}>
            {t.company.none}{' '}
            <code className="font-mono text-[0.8rem]">lore company use &lt;address&gt;</code>
          </Notice>
        ) : (
          <Notice tone="error" icon={<AlertTriangle />}>
            {company.message}
          </Notice>
        )}
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-4xl px-10 pb-16">
      <PageHeader
        eyebrow="lore company"
        title={company.name}
        description={
          <p className="truncate font-mono text-[0.72rem]">
            {company.address} · {company.revision.slice(0, 7)}
          </p>
        }
      />

      {company.warnings.length > 0 && (
        <div className="mb-8 space-y-2">
          {company.warnings.map((warning) => (
            <Notice key={warning} tone="warning" icon={<AlertTriangle className="text-warning" />}>
              {warning}
            </Notice>
          ))}
        </div>
      )}

      <Section title={t.company.rules}>
        {company.rules.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.company.noRules}</p>
        ) : (
          <List>
            {company.rules.map((rule) => (
              <DocumentRow
                key={rule.path}
                root={company.root}
                doc={`company/${rule.path}`}
                title={rule.title}
                aside={
                  <Tag tone={rule.replaces ? 'gold' : 'plain'}>
                    {rule.replaces ? t.company.replaces : t.company.added}
                  </Tag>
                }
              />
            ))}
          </List>
        )}
      </Section>

      <Section title={t.company.decisions} className="mt-10">
        {company.decisions.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.company.noDecisions}</p>
        ) : (
          <List>
            {company.decisions.map((decision) => (
              <DocumentRow
                key={decision.file}
                root={company.root}
                doc={`decisions/${decision.file}`}
                title={decision.title}
                aside={decision.date === '' ? undefined : <Tag>{decision.date}</Tag>}
              />
            ))}
          </List>
        )}
      </Section>

      <Propose company={company} onCopy={(copy) => setCompany({ ...company, copy })} />

      <Section title={t.company.projects} className="mt-10">
        {company.projects.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.company.noProjects}</p>
        ) : (
          <List>
            {company.projects.map((project) => (
              <li key={project.name} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className="min-w-0 flex-1">
                  {project.path === undefined ? (
                    <span className="block text-parchment">{project.name}</span>
                  ) : (
                    <Link
                      to="/project"
                      search={{ path: project.path }}
                      className="block text-gold hover:underline"
                    >
                      {project.name}
                    </Link>
                  )}
                  <span className="block truncate font-mono text-[0.7rem] text-muted-foreground">
                    {project.repository}
                  </span>
                </span>
                <span className="flex flex-wrap justify-end gap-1.5">
                  {project.path === undefined ? (
                    <Tag>{t.company.notHere}</Tag>
                  ) : (
                    <CheckTags result={checks[project.path]} />
                  )}
                </span>
              </li>
            ))}
          </List>
        )}
      </Section>

      <Section title={t.company.presets} className="mt-10">
        {company.presets.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.company.noPresets}</p>
        ) : (
          <List>
            {company.presets.map((preset) => (
              <li key={preset.name} className="flex items-center gap-4 px-4 py-2.5 text-sm">
                <span className="w-32 shrink-0 font-mono text-parchment">{preset.name}</span>
                <PresetValues values={preset.values} />
              </li>
            ))}
          </List>
        )}
      </Section>
    </main>
  )
}
