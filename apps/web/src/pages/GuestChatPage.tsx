import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ArrowUp, ChevronDown, PanelLeft, Square } from 'lucide-react'
import { AuraMark } from '@/components/brand/AuraMark'
import { DesignSidebar } from '@/components/layout/DesignSidebar'
import { ChatWidget } from '@/components/ChatWidget'
import { Chips, Hero } from '@/components/chat/Hero'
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
  ['☼ Today\'s news', 'What are the top news headlines today?'],
]

function load(): SavedChat[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as SavedChat[]
  } catch {
    return []
  }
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
  const [sideOpen, setSideOpen] = useState(true)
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

  const models = providers.data?.find((p) => p.id === 'auto')?.models ?? [{ id: 'auto', label: 'Auto' }]
  const composer = (
    <form
      className="flex w-full items-end gap-2 rounded-2xl bg-white/90 p-2 shadow-[0_8px_30px_rgb(76_60_180/0.10)] ring-1 ring-border backdrop-blur focus-within:ring-primary/40 dark:bg-surface"
      onSubmit={(e) => {
        e.preventDefault()
        void send()
      }}
    >
      <AttachButton round onText={(t) => setText((d) => t + d)} />
      <textarea
        ref={input}
        aria-label="Message"
        dir="auto"
        rows={1}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            void send()
          }
        }}
        placeholder="Chat here..."
        className="max-h-40 min-h-9 flex-1 resize-none bg-transparent py-2 text-base outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0 placeholder:text-muted"
      />
      <MicButton bare onText={(t) => setText((d) => (d ? `${d} ` : '') + t)} />
      {busy ? (
        <button type="button" aria-label="Stop" onClick={() => abort.current?.abort()} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#1f1f2e] text-white">
          <Square className="h-4 w-4" />
        </button>
      ) : (
        <button type="submit" aria-label="Send" disabled={!text.trim()} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#1f1f2e] text-white disabled:opacity-40">
          <ArrowUp className="h-4 w-4" />
        </button>
      )}
    </form>
  )

  const history = chats.map((c) => ({ id: c.id, title: c.title, active: c.id === activeId, onClick: () => setActiveId(c.id) }))

  return (
    <div className="aura-side flex h-full">
      {sideOpen ? (
        <aside className="hidden w-[260px] shrink-0 p-4 md:block">
          <DesignSidebar
            guest
            disabled={busy}
            onNewChat={() => setActiveId(crypto.randomUUID())}
            history={history}
            onCollapse={() => setSideOpen(false)}
            footer={
              <div className="flex flex-col gap-2 pt-2">
                <Link to="/signup" className="rounded-xl bg-primary px-3 py-2 text-center text-sm font-medium text-primary-fg hover:bg-primary-strong">Sign up</Link>
                <Link to="/login" className="aura-pill rounded-xl px-3 py-2 text-center text-sm">Log in</Link>
                <p className="mt-1 px-1 text-[11px] text-muted">Created by Sheraz Ashraf</p>
              </div>
            }
          />
        </aside>
      ) : null}

      <main className="aura-canvas relative flex min-w-0 flex-1 flex-col md:my-3 md:mr-3 md:rounded-[28px] md:border md:border-white/80 md:shadow-[0_10px_40px_rgb(76_60_180/0.08)]">
        <header className="flex items-center gap-2 px-4 py-3">
          {!sideOpen ? (
            <button type="button" aria-label="Show sidebar" onClick={() => setSideOpen(true)} className="hidden rounded-lg p-2 text-muted hover:bg-white/70 hover:text-fg md:block"><PanelLeft className="h-4 w-4" /></button>
          ) : null}
          <Link to="/" className="flex items-center gap-2 font-semibold md:hidden"><AuraMark size={24} /> AURA</Link>
          <label className="aura-pill relative hidden items-center gap-1 rounded-xl px-3 py-1.5 text-sm md:flex">
            <span className="sr-only">Model</span>
            <select aria-label="Model" value={choice} onChange={(e) => setChoice(e.target.value)} className="cursor-pointer appearance-none bg-transparent pr-5 outline-none">
              {models.map((m) => <option key={m.id} value={`auto|${m.id}`}>{m.label}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 h-4 w-4 text-muted" aria-hidden />
          </label>
          <span className="flex-1" />
          <button type="button" onClick={() => setActiveId(crypto.randomUUID())} disabled={busy} className="aura-pill rounded-xl px-3 py-1.5 text-sm md:hidden">New</button>
          <Link to="/login" className="aura-pill rounded-xl px-3 py-1.5 text-sm">Log in</Link>
        </header>

        {turns.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-4 pb-6">
            <Hero>
              <div className="w-full max-w-2xl">{composer}</div>
              <Chips items={CHIPS} onPick={(p) => { setText(p); input.current?.focus() }} />
            </Hero>
          </div>
        ) : (
          <>
            <section className="w-full flex-1 overflow-y-auto" aria-live="polite">
              <div className="mx-auto w-full max-w-3xl px-4 pt-4">
              {turns.map((t, i) => (
                <div key={i} className={`my-4 flex ${t.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div dir="auto" className={`max-w-[85%] rounded-2xl px-4 py-2.5 leading-relaxed ${t.role === 'user' ? 'whitespace-pre-wrap rounded-tr-md bg-primary text-primary-fg' : 'aura-pill w-full rounded-tl-md'}`}>
                    {t.role === 'assistant' && t.content ? <><Markdown text={t.content} />{!(busy && i === turns.length - 1) ? <span className="mt-1 flex items-center gap-2 text-[11px] text-muted"><SpeakButton text={t.content} />{timeAgo(t.at)}</span> : null}</> : t.content || (busy ? '…' : '')}
                  </div>
                </div>
              ))}
              <div ref={end} />
              </div>
            </section>
            <div className="mx-auto w-full max-w-3xl px-4 pb-2">{composer}</div>
          </>
        )}

        <div className="mx-auto w-full max-w-3xl px-4">
          {error && <p role="alert" className="mb-1 text-center text-sm text-danger">{error}</p>}
        </div>
        <footer className="pb-3 text-center text-[11px] text-muted">
          <Link className="hover:underline" to="/privacy">Privacy</Link> · <Link className="hover:underline" to="/terms">Terms</Link> · <Link className="hover:underline" to="/cookies">Cookies</Link> · AURA can make mistakes. Check important info.
        </footer>
      </main>
      <ChatWidget />
    </div>
  )
}
