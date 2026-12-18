import { Check, Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useT } from '../i18n/i18n.tsx'
import { Section } from './ui.tsx'

/**
 * A prompt the CLI wrote for the project's assistant, in its words and its one language: the Desktop shows the text
 * and never writes a second copy of it. Given, it is shown as is; otherwise `load` asks the CLI, and nothing shows
 * while it has none.
 */
export function PromptCard({
  prompt,
  load,
  title,
  hint,
  className,
}: {
  prompt?: string
  load?: () => Promise<string | undefined>
  title: string
  hint: string
  className?: string
}) {
  const t = useT()
  const [text, setText] = useState(prompt)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (prompt !== undefined || load === undefined) return
    let current = true
    load().then(
      (answer) => current && setText(answer),
      () => undefined,
    )
    return () => {
      current = false
    }
  }, [prompt, load])

  if (text === undefined) return null

  return (
    <Section
      className={className}
      title={title}
      aside={
        <button
          type="button"
          onClick={async () => {
            await window.lore.copy(text)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
          }}
          className="flex shrink-0 items-center gap-1.5 rounded-sm border border-rule px-2 py-1 text-xs text-muted-foreground hover:border-gold hover:text-parchment"
        >
          {copied ? <Check className="size-3.5 text-gold" /> : <Copy className="size-3.5" />}
          {copied ? t.common.copied : t.common.copy}
        </button>
      }
    >
      <p className="mb-3 text-sm text-muted-foreground">{hint}</p>
      <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-md border border-rule bg-panel px-4 py-3 font-mono text-[0.78rem] leading-relaxed text-parchment">
        {text}
      </pre>
    </Section>
  )
}

const adoptionPrompt = () => window.lore.projects.adoptionPrompt()

/** The prompt that starts an assistant on a project `lore init` adopted. */
export function AdoptionPrompt({
  prompt,
  title,
  className,
}: {
  prompt?: string
  title?: string
  className?: string
}) {
  const t = useT()

  return (
    <PromptCard
      prompt={prompt}
      load={adoptionPrompt}
      title={title ?? t.adopt.promptTitle}
      hint={t.adopt.promptHint}
      className={className}
    />
  )
}
