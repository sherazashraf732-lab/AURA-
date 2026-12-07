import { useEffect, useRef, useState } from 'react'
import { ArrowUp, MessageCircle, Plus, Square, X } from 'lucide-react'
import { AuraMark } from '@/components/brand/AuraMark'
import { MicButton } from '@/components/Voice'
import { Markdown } from '@/components/Markdown'
import { streamGuest } from '@/lib/chat'

type Turn = { role: 'user' | 'assistant'; content: string }
const KEY = 'aura_widget_chat' // kept in this browser only
const SEEN = 'aura_widget_seen'

/** Floating quick-chat at the bottom right (from the design). Free models; nothing stored on the server. */
export function ChatWidget() {
  const [open, setOpen] = useState(() => {
    try {
      return !localStorage.getItem(SEEN) && window.innerWidth >= 1024
    } catch {
      return false
    }
  })
  const [turns, setTurns] = useState<Turn[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Turn[]
    } catch {
      return []
    }
  })
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(turns.slice(-30)))
    } catch {
      /* private mode */
    }
    end.current?.scrollIntoView?.({ block: 'end' })
  }, [turns])

  function close() {
    setOpen(false)
    try {
      localStorage.setItem(SEEN, '1')
    } catch {
      /* ignore */
    }
  }

  async function send() {
    const content = text.trim()
    if (!content || busy) return
    const history: Turn[] = [...turns, { role: 'user', content }]
    setTurns([...history, { role: 'assistant', content: '' }])
    setText('')
    setBusy(true)
    abort.current = new AbortController()
    let reply = ''
    try {
      await streamGuest(history.slice(-20), (e) => {
        if (e.event === 'delta') {
          reply += e.data.text
          setTurns([...history, { role: 'assistant', content: reply }])
        } else if (e.event === 'error') {
          reply = e.data.message
          setTurns([...history, { role: 'assistant', content: reply }])
        }
      }, abort.current.signal)
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setTurns([...history, { role: 'assistant', content: 'Something went wrong. Please try again.' }])
    } finally {
      if (!reply && abort.current?.signal.aborted) setTurns(history)
      setBusy(false)
    }
  }

  if (!open)
    return (
      <button type="button" aria-label="Open quick chat" onClick={() => setOpen(true)} className="fixed bottom-5 right-5 z-30 grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-fg shadow-[0_10px_30px_rgb(88_71_230/0.35)] hover:bg-primary-strong">
        <MessageCircle className="h-6 w-6" />
      </button>
    )

  return (
    <section aria-label="Quick chat" className="aura-glass fixed bottom-5 right-5 z-30 flex h-[min(440px,70vh)] w-[min(360px,calc(100vw-2.5rem))] flex-col rounded-3xl">
      <header className="flex items-center gap-3 px-4 pb-2 pt-4">
        <AuraMark size={30} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-fg">AURA Assistant</p>
          <p className="truncate text-xs text-muted">Ask anything, answers in seconds</p>
        </div>
        <button type="button" aria-label="Close quick chat" onClick={close} className="grid h-8 w-8 place-items-center rounded-full bg-[#1f1f2e] text-white hover:opacity-90">
          <X className="h-4 w-4" />
        </button>
      </header>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-2" aria-live="polite">
        <div className="aura-pill max-w-[80%] rounded-2xl rounded-tl-md px-3 py-2 text-sm text-fg">Hello, how can I help you?</div>
        {turns.map((t, i) =>
          t.role === 'user' ? (
            <div key={i} className="ml-auto w-fit max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-tr-md bg-primary px-3 py-2 text-sm text-primary-fg">{t.content}</div>
          ) : (
            <div key={i} className="aura-pill max-w-[85%] rounded-2xl rounded-tl-md px-3 py-2 text-sm text-fg">
              {t.content ? <Markdown text={t.content} /> : <span className="inline-block h-3 w-2 animate-pulse bg-primary align-middle" aria-label="AURA is typing" />}
            </div>
          ),
        )}
        <div ref={end} />
      </div>
      <form
        className="m-3 flex items-center gap-1 rounded-full bg-white p-1.5 shadow-sm ring-1 ring-border dark:bg-surface"
        onSubmit={(e) => {
          e.preventDefault()
          void send()
        }}
      >
        <button type="button" aria-label="New quick chat" title="New chat" onClick={() => !busy && setTurns([])} className="grid h-8 w-8 place-items-center rounded-full border border-border text-fg">
          <Plus className="h-4 w-4" />
        </button>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Chat here..." aria-label="Quick chat message" className="min-w-0 flex-1 bg-transparent px-2 text-sm outline-none placeholder:text-muted" />
        <MicButton bare onText={(t) => setText((d) => (d ? `${d} ` : '') + t)} />
        {busy ? (
          <button type="button" aria-label="Stop" onClick={() => abort.current?.abort()} className="grid h-8 w-8 place-items-center rounded-full bg-[#1f1f2e] text-white"><Square className="h-3.5 w-3.5" /></button>
        ) : (
          <button type="submit" aria-label="Send quick chat" disabled={!text.trim()} className="grid h-8 w-8 place-items-center rounded-full bg-[#1f1f2e] text-white disabled:opacity-50"><ArrowUp className="h-4 w-4" /></button>
        )}
      </form>
    </section>
  )
}
