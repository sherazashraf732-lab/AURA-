import { useParams, Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import Markdown from '@/components/chat/Markdown'
import { AuraMark } from '@/components/brand/AuraMark'
import { Alert } from '@/components/ui/form'
import { Spinner } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'

interface Shared {
  title: string
  messages: { role: 'user' | 'assistant'; content: string }[]
}

export function SharedChatPage() {
  const { token } = useParams()
  const q = useQuery({ queryKey: ['shared', token], queryFn: () => api<Shared>(`/shared/${token}`), retry: false })
  return (
    <main className="aura-backdrop min-h-full">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-4 py-5">
        <Link to="/" className="flex items-center gap-2 font-semibold tracking-wide"><AuraMark size={28} /> AURA</Link>
        <Button asChild size="sm"><Link to="/app/chat">Try AURA</Link></Button>
      </header>
      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pb-16">
        {q.isPending ? <Spinner label="Loading chat" /> : null}
        {q.isError ? <Alert tone="error">This link is invalid or no longer shared.</Alert> : null}
        {q.data ? <h1 className="text-xl font-semibold">{q.data.title}</h1> : null}
        {q.data?.messages.map((m, i) => (
          <div key={i} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
            <div className={cn('max-w-[85%] break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed', m.role === 'user' ? 'whitespace-pre-wrap bg-primary text-primary-fg' : 'border border-border bg-surface')}>
              {m.role === 'assistant' ? <Markdown text={m.content} /> : m.content}
            </div>
          </div>
        ))}
      </div>
    </main>
  )
}
