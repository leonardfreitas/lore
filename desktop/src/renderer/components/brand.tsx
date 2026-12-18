// The spellbook and the wordmark. The book is build/logo.png, the same art the app icon is rendered from.
import logo from '../../../build/logo.png'

export function BookMark({ className = '' }: { className?: string }) {
  return <img src={logo} alt="" aria-hidden="true" draggable={false} className={className} />
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2">
      <BookMark className="h-8 w-auto" />
      <span className="font-display text-xl font-semibold text-gold">Lore</span>
      <span className="mt-1 font-mono text-[0.65rem] uppercase tracking-[0.14em] text-gold">
        Desktop
      </span>
    </span>
  )
}
