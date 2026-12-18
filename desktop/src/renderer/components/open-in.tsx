import { Code, FolderOpen, SquareTerminal } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Openers } from '../../shared/ipc.ts'
import { useT } from '../i18n/i18n.tsx'
import { Button } from './ui.tsx'

const SHORT: Record<string, string> = { 'Visual Studio Code': 'VS Code' }

/** The file manager, the first editor this machine has, and its terminal, each opening the project's folder. */
export function OpenIn({ path }: { path: string }) {
  const t = useT()
  const [openers, setOpeners] = useState<Openers>({ editors: [], terminals: [] })

  useEffect(() => {
    window.lore.projects.openers().then(setOpeners)
  }, [])

  const [editor] = openers.editors
  const [terminal] = openers.terminals

  return (
    <>
      <Button variant="ghost" onClick={() => window.lore.projects.reveal(path)}>
        <FolderOpen />
        {t.project.fileManager(window.lore.platform)}
      </Button>
      {editor !== undefined && (
        <Button variant="ghost" onClick={() => window.lore.projects.openIn(editor, path)}>
          <Code />
          {SHORT[editor] ?? editor}
        </Button>
      )}
      {terminal !== undefined && (
        <Button variant="ghost" onClick={() => window.lore.projects.openIn(terminal, path)}>
          <SquareTerminal />
          {SHORT[terminal] ?? terminal}
        </Button>
      )}
    </>
  )
}
