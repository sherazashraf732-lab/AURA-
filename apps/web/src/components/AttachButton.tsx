import { Plus } from 'lucide-react'

const TEXT = '.txt,.md,.csv,.json,.py,.js,.ts,.tsx,.html,.css,.sql,.xml,.yaml,.yml,.log'
const MAX = 15000

/** Attach a text or code file: its content is added to the message (no upload; stays in the browser until sent). */
export function AttachButton({ onText, round }: { onText: (text: string) => void; round?: boolean }) {
  return (
    <label
      title="Attach a file"
      className={round
        ? 'grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full border border-border bg-white text-fg shadow-sm hover:text-primary dark:bg-surface'
        : 'flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-sm text-muted hover:text-fg'}
    >
      <Plus className={round ? 'h-4 w-4' : 'h-3.5 w-3.5'} aria-hidden />{round ? <span className="sr-only">Attach</span> : ' Attach'}
      <input
        type="file"
        accept={TEXT}
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          void f.text().then((t) => onText(`File: ${f.name}\n\`\`\`\n${t.slice(0, MAX)}${t.length > MAX ? '\n…(cut)' : ''}\n\`\`\`\n\n`))
        }}
      />
    </label>
  )
}
