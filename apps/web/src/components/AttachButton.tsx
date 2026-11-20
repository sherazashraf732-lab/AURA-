import { Plus } from 'lucide-react'

const TEXT = '.txt,.md,.csv,.json,.py,.js,.ts,.tsx,.html,.css,.sql,.xml,.yaml,.yml,.log'
const MAX = 15000

/** Attach a text or code file: its content is added to the message (no upload; stays in the browser until sent). */
export function AttachButton({ onText }: { onText: (text: string) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-sm text-muted hover:text-fg">
      <Plus className="h-3.5 w-3.5" aria-hidden /> Attach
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
