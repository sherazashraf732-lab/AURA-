import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ArrowUp, Plus, Square } from 'lucide-react'
import { AuraMark } from '@/components/brand/AuraMark'
import { AttachButton } from '@/components/AttachButton'
import { streamGuest } from '@/lib/chat'

type Turn = { role: 'user' | 'assistant'; content: string }
const KEY = 'aura_guest_chat' // kept only in this browser; never stored on the server

const CHIPS: [string, string][] = [
  ['✎ Write', 'Help me write '],
  ['⌕ Research', 'Research and explain '],
  ['{ } Code', 'Write code that '],
  ['▤ Analyze data', 'Analyze this data: '],
]

function load(): Turn[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Turn[]
  } catch {
    return []
  }
}

function greeting(): string {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

export function GuestChatPage() {
  const [turns, setTurns] = useState<Turn[]>(load)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const abort = useRef<AbortController | null>(null)
  const end = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(turns.slice(-60)))
    } catch {
      /* private mode: chat still works, it just is not remembered */
    }
    end.current?.scrollIntoView?.({ block: 'end' })
  }, [turns])

  async function send() {
    const content = text.trim()
    if (!content || busy) return
    const history: Turn[] = [...turns, { role: 'user', content }]
    setTurns([...history, { role: 'assistant', content: '' }])
    setText('')
    setError('')
    setBusy(true)
    abort.current = new AbortController()
    let reply = ''
    try {
      await streamGuest(
        history.filter((t) => t.content).slice(-40),
        (e) => {
          if (e.event === 'delta') {
            reply += e.data.text
            setTurns([...history, { role: 'assistant', content: reply }])
          } else if (e.event === 'error') setError(e.data.message)
        },
        abort.current.signal,
      )
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message || 'Something went wrong.')
    } finally {
      if (!reply) setTurns(history)
      setBusy(false)
    }
  }

  const composer = (
    <form
      className="w-full rounded-2xl border border-border bg-surface p-4 shadow-sm"
      onSubmit={(e) => {
        e.preventDefault()
        void send()
      }}
    >
      <textarea
        ref={input}
        aria-label="Message"
        rows={2}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            void send()
          }
        }}
        placeholder="How can I help you today?"
        className="w-full resize-none bg-transparent text-base outline-none placeholder:text-muted"
      />
      <div className="mt-2 flex items-center gap-2">
        <AttachButton onText={(t) => setText((d) => t + d)} />
        <span className="ml-auto rounded-lg border border-border px-2.5 py-1.5 text-sm text-muted">Auto (best available) ▾</span>
        {busy ? (
          <button type="button" aria-label="Stop" onClick={() => abort.current?.abort()} className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-primary-fg">
            <Square className="h-4 w-4" />
          </button>
        ) : (
          <button type="submit" aria-label="Send" disabled={!text.trim()} className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-primary-fg disabled:opacity-40">
            <ArrowUp className="h-4 w-4" />
          </button>
        )}
      </div>
    </form>
  )

  return (
    <div className="flex h-full bg-bg">
      <aside className="hidden w-64 shrink-0 flex-col gap-1 border-r border-border bg-bg-elevated p-3 md:flex">
        <Link to="/" className="mb-4 flex items-center gap-2 px-2 pt-1 text-lg font-semibold"><AuraMark size={26} /> AURA</Link>
        <button type="button" onClick={() => setTurns([])} disabled={busy} className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-sm">
          <Plus className="h-4 w-4" /> New chat
        </button>
        {['Chats', 'Projects', 'Research', 'Documents'].map((l) => (
          <Link key={l} to="/login" className="rounded-lg px-3 py-2 text-sm hover:bg-surface-2">{l}</Link>
        ))}
        <div className="mt-auto flex flex-col gap-2 p-1">
          <Link to="/signup" className="rounded-lg bg-fg px-3 py-2 text-center text-sm font-medium text-bg">Sign up</Link>
          <Link to="/login" className="rounded-lg border border-border px-3 py-2 text-center text-sm">Log in</Link>
          <p className="mt-1 px-1 text-[11px] text-muted">Created by Sheraz Ashraf</p>
        </div>
      </aside>

      <main className="relative flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between px-4 py-3 md:hidden">
          <Link to="/" className="flex items-center gap-2 font-semibold"><AuraMark size={24} /> AURA</Link>
          <Link to="/login" className="rounded-lg border border-border px-3 py-1.5 text-sm">Log in</Link>
        </header>

        {turns.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-4">
            <h1 className="mb-7 flex items-center gap-3 font-serif text-3xl font-normal md:text-4xl"><AuraMark size={36} /> {greeting()}</h1>
            <div className="w-full max-w-2xl">{composer}</div>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {CHIPS.map(([label, prompt]) => (
                <button key={label} type="button" onClick={() => { setText(prompt); input.current?.focus() }} className="rounded-full border border-border bg-surface px-3 py-1.5 text-sm text-muted hover:text-fg">
                  {label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <section className="mx-auto w-full max-w-3xl flex-1 overflow-y-auto px-4 pt-6" aria-live="polite">
              {turns.map((t, i) => (
                <div key={i} className={`my-4 flex ${t.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 leading-relaxed ${t.role === 'user' ? 'bg-surface-2' : ''}`}>
                    {t.content || (busy ? '…' : '')}
                  </div>
                </div>
              ))}
              <div ref={end} />
            </section>
            <div className="mx-auto w-full max-w-3xl px-4 pb-2">{composer}</div>
          </>
        )}

        <div className="mx-auto w-full max-w-3xl px-4">
          {error && <p role="alert" className="mb-1 text-center text-sm text-danger">{error}</p>}
        </div>
        <footer className="pb-3 text-center text-xs text-muted">
          Created by Sheraz Ashraf · <Link className="hover:underline" to="/privacy">Privacy Policy</Link> ·{' '}
          <Link className="hover:underline" to="/terms">Terms of Service</Link> · <Link className="hover:underline" to="/cookies">Cookie Policy</Link> · AURA can make mistakes. Check important info.
        </footer>
      </main>
    </div>
  )
}
