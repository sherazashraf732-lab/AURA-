import { useState } from 'react'
import { Download, Play, Send, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/form'
import { CopyButton } from '@/components/chat/Markdown'
import { RunOutput } from '@/components/chat/RunOutput'
import { isPython, runPython, type RunResult } from '@/lib/python'
import type { CanvasDoc } from '@/lib/canvas'

export function CanvasPanel({ doc, onChange, onAsk, busy, onClose }: {
  doc: CanvasDoc
  onChange: (d: CanvasDoc) => void
  onAsk: (instruction: string) => void
  busy: boolean
  onClose: () => void
}) {
  const [instruction, setInstruction] = useState('')
  const [result, setResult] = useState<RunResult | null>(null)
  const [running, setRunning] = useState(false)
  const ext = doc.kind === 'code' ? (isPython(doc.lang) ? 'py' : doc.lang || 'txt') : 'md'
  return (
    <aside className="fixed inset-0 z-30 flex flex-col border-l border-border bg-bg-elevated lg:static lg:inset-auto lg:z-auto lg:w-[46%] lg:shrink-0" aria-label="Canvas">
      <div className="flex items-center gap-1 border-b border-border px-3 py-2">
        <h2 className="mr-auto text-sm font-medium">Canvas · {doc.kind === 'code' ? doc.lang || 'code' : 'document'}</h2>
        {doc.kind === 'code' && isPython(doc.lang) ? (
          <Button
            size="sm"
            variant="secondary"
            disabled={running}
            onClick={() => {
              setRunning(true)
              void runPython(doc.text).then((r) => { setResult(r); setRunning(false) })
            }}
          >
            <Play className="h-4 w-4" /> {running ? 'Running…' : 'Run'}
          </Button>
        ) : null}
        <CopyButton text={doc.text} label="Copy canvas" />
        <Button
          variant="ghost"
          size="icon"
          aria-label="Download canvas"
          onClick={() => {
            const url = URL.createObjectURL(new Blob([doc.text], { type: 'text/plain' }))
            Object.assign(document.createElement('a'), { href: url, download: `aura-canvas.${ext}` }).click()
            URL.revokeObjectURL(url)
          }}
        >
          <Download className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Close canvas" onClick={onClose}><X className="h-4 w-4" /></Button>
      </div>
      <Textarea
        aria-label="Canvas content"
        value={doc.text}
        onChange={(e) => onChange({ ...doc, text: e.target.value })}
        spellCheck={doc.kind === 'doc'}
        dir="auto"
        className={`min-h-0 flex-1 resize-none rounded-none border-0 p-4 leading-relaxed focus:ring-0 ${doc.kind === 'code' ? 'font-mono text-xs' : 'text-sm'} ${busy ? 'opacity-60' : ''}`}
      />
      {result ? <RunOutput result={result} /> : null}
      <form
        className="flex gap-2 border-t border-border p-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (instruction.trim() && !busy) {
            onAsk(instruction.trim())
            setInstruction('')
          }
        }}
      >
        <Input
          aria-label="Ask AURA to change the canvas"
          placeholder={busy ? 'AURA is editing…' : 'Ask AURA to change it, e.g. "make it shorter"'}
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          disabled={busy}
        />
        <Button type="submit" size="icon" aria-label="Send canvas edit" disabled={!instruction.trim() || busy}><Send className="h-4 w-4" /></Button>
      </form>
    </aside>
  )
}
