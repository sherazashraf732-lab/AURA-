import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { AuraMark } from '@/components/brand/AuraMark'
import { Button } from '@/components/ui/button'
import { Alert, Textarea } from '@/components/ui/form'
import { streamGuest } from '@/lib/chat'

type Turn = { role: 'user' | 'assistant'; content: string }
const KEY = 'aura_guest_chat' // kept only in this browser; never sent to the server for storage

function load(): Turn[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Turn[]
  } catch {
    return []
  }
}

export function GuestChatPage() {
  const [turns, setTurns] = useState<Turn[]>(load)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const abort = useRef<AbortController | null>(null)
  const end = useRef<HTMLDivElement>(null)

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

  return (
    <main className="aura-backdrop flex h-full flex-col">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-4 py-3">
        <Link to="/" className="flex items-center gap-2 font-semibold"><AuraMark size={28} /> AURA</Link>
        <nav className="flex gap-2">
          {turns.length > 0 && (
            <Button variant="ghost" onClick={() => setTurns([])} disabled={busy}>New chat</Button>
          )}
          <Button asChild variant="ghost"><Link to="/login">Sign in</Link></Button>
          <Button asChild><Link to="/signup">Sign up to save chats</Link></Button>
        </nav>
      </header>
      <section className="mx-auto w-full max-w-3xl flex-1 overflow-y-auto px-4" aria-live="polite">
        {turns.length === 0 && (
          <div className="py-24 text-center">
            <h1 className="font-serif text-4xl font-normal">Chat with AURA, no account needed</h1>
            <p className="mt-2 text-sm text-muted">
              Guest chats stay only in this browser. Sign up to save history, use projects, documents and agents.
            </p>
          </div>
        )}
        {turns.map((t, i) => (
          <div key={i} className={`my-3 flex ${t.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2 ${t.role === 'user' ? 'bg-primary text-primary-fg' : 'border border-border bg-surface'}`}>
              {t.content || (busy ? '…' : '')}
            </div>
          </div>
        ))}
        <div ref={end} />
      </section>
      <footer className="mx-auto w-full max-w-3xl px-4 pb-4">
        {error && <Alert tone="error">{error}</Alert>}
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void send()
          }}
        >
          <Textarea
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
            placeholder="Type a message (English or Roman Urdu)…"
          />
          {busy ? (
            <Button type="button" variant="ghost" onClick={() => abort.current?.abort()}>Stop</Button>
          ) : (
            <Button type="submit" disabled={!text.trim()}>Send</Button>
          )}
        </form>
        <p className="mt-2 text-xs text-muted">
          Messages are sent to third-party AI providers (Groq, Google Gemini and others) to get a reply. AI can be wrong.{' '}
          <Link className="hover:underline" to="/privacy">Privacy</Link> · <Link className="hover:underline" to="/terms">Terms</Link> ·{' '}
          <Link className="hover:underline" to="/cookies">Cookies</Link> · Created by Sheraz Ashraf
        </p>
      </footer>
    </main>
  )
}
