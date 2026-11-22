import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ArrowUp, Plus, Square } from 'lucide-react'
import { AuraMark } from '@/components/brand/AuraMark'
import { AttachButton } from '@/components/AttachButton'
import { MicButton, SpeakButton } from '@/components/Voice'
import { timeAgo } from '@/lib/utils'
import { Markdown } from '@/components/Markdown'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { streamGuest, type ProviderInfo } from '@/lib/chat'

type Turn = { role: 'user' | 'assistant'; content: string; at?: string }
type SavedChat = { id: string; title: string; turns: Turn[] }
const KEY = 'aura_guest_chats' // saved only in this browser; never stored on the server

const CHIPS: [string, string][] = [
  ['✎ Write', 'Help me write '],
  ['⌕ Research', 'Research and explain '],
  ['{ } Code', 'Write code that '],
  ['▤ Analyze data', 'Analyze this data: '],
]

function load(): SavedChat[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as SavedChat[]
  } catch {
    return []
  }
}

function greeting(): string {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

export function GuestChatPage() {
  const [chats, setChats] = useState<SavedChat[]>(load)
  const [activeId, setActiveId] = useState<string>(() => crypto.randomUUID())
  const turns = chats.find((c) => c.id === activeId)?.turns ?? []
  const setTurns = (next: Turn[]) =>
    setChats((all) => {
      const rest = all.filter((c) => c.id !== activeId)
      if (!next.length) return rest
      const title = (next[0].content.split('\n')[0] || 'New chat').slice(0, 60)
      return [{ id: activeId, title, turns: next }, ...rest].slice(0, 50)
    })
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const abort = useRef<AbortController | null>(null)
  const end = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const [choice, setChoice] = useState('auto|auto')
  const providers = useQuery({ queryKey: ['models'], queryFn: () => api<ProviderInfo[]>('/models') })

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(chats))
    } catch {
      /* private mode: chat still works, it just is not remembered */
    }
    end.current?.scrollIntoView?.({ block: 'end' })
  }, [chats])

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
            setTurns([...history, { role: 'assistant', content: reply, at: new Date().toISOString() }])
          } else if (e.event === 'error') setError(e.data.message)
        },
        abort.current.signal,
        { provider: choice.split('|')[0], model: choice.slice(choice.indexOf('|') + 1) },
        // Guest chats are stored only in this browser: send a short digest so AURA can recall them.
        chats
          .filter((c) => c.id !== activeId)
          .slice(0, 6)
          .map((c) => `- Chat "${c.title}":\n` + c.turns.slice(-4).map((t) => `  ${t.role}: ${t.content.slice(0, 300)}`).join('\n'))
          .join('\n')
          .slice(0, 7500),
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
      className="w-full rounded-2xl border border-border bg-surface p-4 shadow-sm focus-within:border-muted/60"
      onSubmit={(e) => {
        e.preventDefault()
        void send()
      }}
    >
      <textarea
        ref={input}
        aria-label="Message"
        dir="auto"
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
        className="w-full resize-none bg-transparent text-base outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0 placeholder:text-muted"
      />
      <div className="mt-2 flex items-center gap-2">
        <AttachButton onText={(t) => setText((d) => t + d)} />
        <MicButton onText={(t) => setText((d) => (d ? `${d} ` : '') + t)} />
        <select
          aria-label="Model"
          value={choice}
          onChange={(e) => setChoice(e.target.value)}
          className="ml-auto h-9 rounded-lg border border-border bg-surface px-2 text-sm text-muted"
        >
          {(providers.data?.find((p) => p.id === 'auto')?.models ?? [{ id: 'auto', label: 'Auto' }]).map((m) => (
            <option key={m.id} value={`auto|${m.id}`}>{m.label}</option>
          ))}
        </select>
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
        <button type="button" onClick={() => setActiveId(crypto.randomUUID())} disabled={busy} className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-sm">
          <Plus className="h-4 w-4" /> New chat
        </button>
        {['Chats', 'Projects', 'Research', 'Documents'].map((l) => (
          <Link key={l} to="/login" className="rounded-lg px-3 py-2 text-sm hover:bg-surface-2">{l}</Link>
        ))}
        {chats.length > 0 && (
          <div className="mt-3 min-h-0 overflow-y-auto">
            <p className="px-3 pb-1 text-xs text-muted">Recents</p>
            {chats.map((c) => (
              <button key={c.id} type="button" disabled={busy} onClick={() => setActiveId(c.id)} className={`block w-full truncate rounded-lg px-3 py-2 text-left text-sm ${c.id === activeId ? 'bg-surface-2' : 'hover:bg-surface-2'}`}>
                {c.title}
              </button>
            ))}
          </div>
        )}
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
            <div className="flex flex-wrap justify-center gap-2">
              {CHIPS.map(([label, prompt]) => (
                <button key={label} type="button" onClick={() => { setText(prompt); input.current?.focus() }} className="rounded-full border border-border bg-surface px-3 py-1.5 text-sm text-muted hover:text-fg">
                  {label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <section className="w-full flex-1 overflow-y-auto" aria-live="polite">
              <div className="mx-auto w-full max-w-3xl px-4 pt-6">
              {turns.map((t, i) => (
                <div key={i} className={`my-4 flex ${t.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div dir="auto" className={`max-w-[85%] rounded-2xl px-4 py-2.5 leading-relaxed ${t.role === 'user' ? 'whitespace-pre-wrap bg-surface-2' : 'w-full'}`}>
                    {t.role === 'assistant' && t.content ? <><Markdown text={t.content} />{!(busy && i === turns.length - 1) ? <span className="mt-1 flex items-center gap-2 text-[11px] text-muted"><SpeakButton text={t.content} />{timeAgo(t.at)}</span> : null}</> : t.content || (busy ? '…' : '')}
                  </div>
                </div>
              ))}
              <div ref={end} />
              </div>
            </section>
          </>
        )}
        {/* One fixed place for the message box, on phone and desktop alike. */}
        <div className="mx-auto w-full max-w-3xl px-4 pb-2">{composer}</div>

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
