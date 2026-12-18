import { useNavigate, useSearch } from '@tanstack/react-router'
import { FolderOpen } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { DetectResult } from '../../shared/ipc.ts'
import { Button, PageHeader, ProgressBar } from '../components/ui.tsx'
import { useT } from '../i18n/i18n.tsx'
import { NewProject } from './new-project.tsx'

/**
 * `lore init` for a folder that exists: the folder comes in the address, from "Add folder", or is chosen here. The
 * CLI reads what it holds, and the new-project form opens on that.
 */
export function Adopt() {
  const { path } = useSearch({ from: '/adopt' })
  const navigate = useNavigate()
  const t = useT()
  const [result, setResult] = useState<{ path: string; answer: DetectResult }>()

  const choose = async () => {
    const chosen = await window.lore.projects.chooseExisting()
    if (chosen !== undefined) navigate({ to: '/adopt', search: { path: chosen } })
  }

  useEffect(() => {
    if (path === '') return
    let current = true
    window.lore.projects.detect(path).then((answer) => current && setResult({ path, answer }))
    return () => {
      current = false
    }
  }, [path])

  const answer = result !== undefined && result.path === path ? result.answer : undefined

  // The form keeps its own state, so another folder is another form.
  if (answer?.ok === true)
    return <NewProject key={path} adopt={{ path, detected: answer.detected }} />

  return (
    <main className="mx-auto max-w-3xl px-10 pb-16">
      <PageHeader eyebrow="lore init" title={t.adopt.title} description={t.adopt.description} />
      {path !== '' && answer === undefined && <ProgressBar label={t.adopt.reading} />}
      {answer?.ok === false && (
        <p className="mb-4 text-sm text-destructive">
          <span className="font-mono text-xs">{path}</span>
          <br />
          {answer.message}
        </p>
      )}
      {(path === '' || answer?.ok === false) && (
        <Button variant="primary" onClick={choose} className="h-9 px-5">
          <FolderOpen />
          {path === '' ? t.adopt.folder : t.adopt.chooseAnother}
        </Button>
      )}
    </main>
  )
}
