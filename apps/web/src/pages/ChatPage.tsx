import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import * as Dialog from '@radix-ui/react-dialog'
import { Archive, ArrowUp, Download, Info, Link2, PanelRight, Pencil, RefreshCw, Share2, Square, Star, Trash2, X } from 'lucide-react'
import { Hero } from '@/components/chat/Hero'
import { AttachButton } from '@/components/AttachButton'
import { MicButton, SpeakButton } from '@/components/Voice'
import { timeAgo } from '@/lib/utils'
import { Markdown } from '@/components/Markdown'
import { Button } from '@/components/ui/button'
import { Alert, Input } from '@/components/ui/form'
import { api, ApiError } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { streamMessage, type ChatMessage, type Conversation, type ProviderInfo } from '@/lib/chat'
import { cn } from '@/lib/utils'
import { CopyButton } from '@/components/CopyButton'
import { CanvasPanel } from '@/components/chat/Canvas'
import { canvasFrom, canvasRequest, revisedText, type CanvasDoc } from '@/lib/canvas'
import { composeMessage, splitMessage } from '@/lib/attachments'
import { download, printAsPdf, toMarkdown, toText } from '@/lib/exportChat'
import { loadSavedPrompts, storeSavedPrompts, titleFrom, type QuickPrompt } from '@/lib/prompts'
import type { Assistant } from '@/lib/assistants'


function ConsentDialog({ provider, onAccept, onCancel }: { provider: ProviderInfo; onAccept: () => void; onCancel: () => void }) {
  return (
    <Dialog.Root open onOpenChange={(o) => !o && onCancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(520px,92vw)] -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-xl border border-border bg-bg-elevated p-6">
          <Dialog.Title className="text-lg font-semibold">Before you use {provider.name}</Dialog.Title>
          <Dialog.Description asChild>
            <div className="space-y-3 text-sm text-muted">
              <p>Your messages in this chat will be sent to an external AI provider to generate replies.</p>
              <p className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-fg">{provider.data_policy}</p>
              <p>{provider.free_tier_note}</p>
              <p>You can withdraw this consent at any time in Settings.</p>
            </div>
          </Dialog.Description>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onCancel}>Cancel</Button>
            <Button onClick={onAccept}>I understand and agree</Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}


function ModelPicker({ providers, value, onChange }: { providers: ProviderInfo[]; value: string; onChange: (provider: string, model: string) => void }) {
  return (
    <select
      aria-label="Model"
      value={value}
      onChange={(e) => {
        const [p, ...m] = e.target.value.split('|')
        onChange(p, m.join('|'))
      }}
      className="aura-pill h-9 cursor-pointer rounded-xl px-3 text-sm text-fg outline-none"
    >
      {providers.filter((p) => p.available && p.id === 'auto').map((p) =>
        p.models.map((m) => (
          <option key={`${p.id}|${m.id}`} value={`${p.id}|${m.id}`}>
            {m.label}
          </option>
        )),
      )}
    </select>
  )
}

interface LiveMessage extends Partial<ChatMessage> {
  key: string
  role: 'user' | 'assistant'
  content: string
  streaming?: boolean
}

function ShareDialog({ conversationId, title, shared, messages, onClose, onChanged }: {
  conversationId: string
  title: string
  shared: boolean
  messages: ChatMessage[]
  onClose: () => void
  onChanged: () => void
}) {
  const [link, setLink] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const slug = title.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 60) || 'aura-chat'
  const createLink = async () => {
    setBusy(true)
    try {
      const r = await api<{ token: string }>(`/conversations/${conversationId}/share`, { method: 'POST' })
      setLink(`${window.location.origin}/share/${r.token}`)
      onChanged()
    } finally {
      setBusy(false)
    }
  }
  const stop = async () => {
    await api(`/conversations/${conversationId}/share`, { method: 'DELETE' })
    setLink(null)
    onChanged()
  }
  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(480px,92vw)] -translate-x-1/2 -translate-y-1/2 space-y-5 rounded-xl border border-border bg-bg-elevated p-6">
          <Dialog.Title className="text-lg font-semibold">Share or download</Dialog.Title>
          <Dialog.Description className="sr-only">Create a read-only link or download this chat.</Dialog.Description>
          <div className="space-y-2">
            <h3 className="text-sm font-medium">Read-only link</h3>
            <p className="text-xs text-muted">Anyone with the link can read this chat. Attached file contents are not shown.</p>
            {link ? (
              <div className="flex items-center gap-2">
                <Input readOnly value={link} aria-label="Share link" onFocus={(e) => e.currentTarget.select()} />
                <CopyButton text={link} label="Copy link" />
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => void createLink()} disabled={busy}>
                <Link2 className="h-4 w-4" /> {shared || link ? 'Make a new link' : 'Create link'}
              </Button>
              {shared || link ? <Button size="sm" variant="secondary" onClick={() => void stop()}>Stop sharing</Button> : null}
            </div>
            {shared && !link ? <p className="text-xs text-muted">This chat is shared. Making a new link turns off the old one.</p> : null}
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-medium">Download</h3>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => printAsPdf(title, messages)}><Download className="h-4 w-4" /> PDF</Button>
              <Button size="sm" variant="secondary" onClick={() => download(`${slug}.md`, toMarkdown(title, messages), 'text/markdown')}><Download className="h-4 w-4" /> Markdown</Button>
              <Button size="sm" variant="secondary" onClick={() => download(`${slug}.txt`, toText(title, messages), 'text/plain')}><Download className="h-4 w-4" /> Text</Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void api<unknown>(`/conversations/${conversationId}/export`).then((d) => download(`${slug}.json`, JSON.stringify(d, null, 2), 'application/json'))}
              >
                JSON
              </Button>
            </div>
          </div>
          <div className="flex justify-end"><Button variant="ghost" onClick={onClose}>Close</Button></div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function UserContent({ content }: { content: string }) {
  const { text, files } = splitMessage(content)
  return (
    <>
      {text}
      {files.length ? (
        <span className="mt-2 flex flex-wrap gap-1.5">
          {files.map((f, i) => (
            <span key={i} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 text-xs">{f.name}</span>
          ))}
        </span>
      ) : null}
    </>
  )
}

export function ChatPage() {
  const { conversationId } = useParams()
  // Remount per conversation so local streaming state never leaks between chats.
  return <ChatView key={conversationId ?? 'new'} conversationId={conversationId} />
}

const CHIPS: [string, string][] = [
  ['✎ Write', 'Help me write '],
  ['⌕ Research', 'Research and explain '],
  ['{ } Code', 'Write code that '],
  ['▤ Analyze data', 'Analyze this data: '],
]

function ChatView({ conversationId }: { conversationId?: string }) {
  const nav = useNavigate()
  const qc = useQueryClient()
  const { me, refresh } = useAuth()
  const [draft, setDraft] = useState('')
  const [live, setLive] = useState<LiveMessage[]>([])
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [consentFor, setConsentFor] = useState<ProviderInfo | null>(null)
  const [picked, setSelected] = useState<{ provider: string; model: string } | null>(null)
  const [renaming, setRenaming] = useState(false)
  const [editFrom, setEditFrom] = useState<string | null>(null)
  const [shareOpen, setShareOpen] = useState(false)
  const [canvas, setCanvas] = useState<CanvasDoc | null>(null)
  const [canvasBusy, setCanvasBusy] = useState(false)
  const [saved, setSaved] = useState<QuickPrompt[]>(loadSavedPrompts)
  const abort = useRef<AbortController | null>(null)
  const bottom = useRef<HTMLDivElement>(null)

  const providers = useQuery({ queryKey: ['models'], queryFn: () => api<ProviderInfo[]>('/models') })
  const conv = useQuery({
    queryKey: ['conversation', conversationId],
    queryFn: () => api<Conversation>(`/conversations/${conversationId}`),
    enabled: !!conversationId,
  })
  const assistant = useQuery({
    queryKey: ['assistant', conv.data?.assistant_id],
    queryFn: () => api<Assistant>(`/assistants/${conv.data!.assistant_id}`),
    enabled: !!conv.data?.assistant_id,
  })
  const projects = useQuery({ queryKey: ['projects'], queryFn: () => api<{ id: string; name: string }[]>('/projects'), enabled: !!conversationId })
  const history = useQuery({
    queryKey: ['messages', conversationId],
    queryFn: () => api<ChatMessage[]>(`/conversations/${conversationId}/messages`),
    enabled: !!conversationId,
  })

  const selected = picked ?? (conv.data ? { provider: conv.data.provider, model: conv.data.model } : { provider: 'auto', model: 'auto' })
  useEffect(() => {
    // Newer browsers return a Promise from scrollIntoView; an effect must return nothing.
    bottom.current?.scrollIntoView({ block: 'end' })
  }, [live, history.data])

  const streaming = live.some((m) => m.streaming)
  const providerId = selected.provider
  const providerInfo = useMemo(() => providers.data?.find((p) => p.id === providerId), [providers.data, providerId])

  const patch = useMutation({
    mutationFn: (body: Record<string, unknown>) => api<Conversation>(`/conversations/${conversationId}`, { method: 'PATCH', json: body }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['conversation', conversationId] })
      void qc.invalidateQueries({ queryKey: ['conversations'] })
    },
  })

  async function ensureConversation(): Promise<string> {
    if (conversationId) {
      if (conv.data && (conv.data.provider !== selected.provider || conv.data.model !== selected.model)) {
        await patch.mutateAsync({ provider: selected.provider, model: selected.model })
      }
      return conversationId
    }
    const c = await api<Conversation>('/conversations', { json: selected })
    void qc.invalidateQueries({ queryKey: ['conversations'] })
    return c.id
  }

  async function send(text: string, truncateFrom?: string, onReply?: (reply: string) => void) {
    if (!me?.email_verified) return setError('Verify your email to start chatting.')
    if (providerInfo?.requires_consent && !me.provider_consent_at) return setConsentFor(providerInfo)
    setError(null)
    setNotice(null)
    if (truncateFrom && conversationId) {
      try {
        await api(`/conversations/${conversationId}/messages/${truncateFrom}/onward`, { method: 'DELETE' })
        await qc.refetchQueries({ queryKey: ['messages', conversationId] })
      } catch (e) {
        return setError(e instanceof ApiError ? e.message : 'Could not update the chat.')
      }
    }
    let cid: string
    try {
      cid = await ensureConversation()
    } catch (e) {
      return setError(e instanceof ApiError ? e.message : 'Could not start the chat.')
    }
    const userKey = crypto.randomUUID()
    const botKey = crypto.randomUUID()
    setLive((l) => [...l, { key: userKey, role: 'user', content: text }, { key: botKey, role: 'assistant', content: '', streaming: true }])
    setDraft('')
    const ctrl = new AbortController()
    abort.current = ctrl
    let target = cid
    let reply = ''
    try {
      await streamMessage(
        cid,
        text,
        (e) => {
          if (e.event === 'delta') reply += e.data.text
          if (e.event === 'delta') setLive((l) => l.map((m) => (m.key === botKey ? { ...m, content: m.content + e.data.text } : m)))
          else if (e.event === 'meta') setLive((l) => l.map((m) => (m.key === userKey ? { ...m, language: e.data.language } : m)))
          else if (e.event === 'continued') {
            target = e.data.conversation_id
            setNotice('This chat was getting long, so AURA continued it in a new chat from a summary. The original chat is kept.')
          } else if (e.event === 'notice') setNotice(e.data.message)
          else if (e.event === 'error') setError(e.data.message)
        },
        ctrl.signal,
      )
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setError(e instanceof ApiError ? e.message : 'The reply failed. Please try again.')
      if (e instanceof ApiError && e.code === 'consent_required' && providerInfo) setConsentFor(providerInfo)
    } finally {
      setLive((l) => l.map((m) => (m.key === botKey ? { ...m, streaming: false } : m)))
      abort.current = null
      void qc.invalidateQueries({ queryKey: ['conversations'] })
      void qc.invalidateQueries({ queryKey: ['messages', target] })
      void qc.invalidateQueries({ queryKey: ['conversation', target] })
      if (reply && onReply) onReply(reply)
      if (target !== conversationId) nav(`/app/chat/${target}`)
      else {
        await qc.refetchQueries({ queryKey: ['messages', target] })
        setLive([])
      }
    }
  }

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    const text = draft.trim()
    if (text && !streaming) {
      void send(text, editFrom ?? undefined)
      setEditFrom(null)
    }
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  const messages: LiveMessage[] = [
    ...(history.data ?? []).map((m) => ({ ...m, key: m.id })),
    ...live,
  ]

  const lastAssistant = live.length === 0 ? [...messages].reverse().find((m) => m.role === 'assistant') : undefined
  const regenerate = () => {
    const i = messages.findIndex((m) => m.key === lastAssistant?.key)
    const prompt = [...messages.slice(0, i)].reverse().find((m) => m.role === 'user')
    if (prompt?.id && !streaming) void send(prompt.content, prompt.id)
  }
  const empty = (!conversationId && messages.length === 0) || (!!assistant.data && messages.length === 0)
  const composer = (
    <form onSubmit={submit} className="rounded-2xl bg-white/90 p-2 shadow-[0_8px_30px_rgb(76_60_180/0.10)] ring-1 ring-border backdrop-blur focus-within:ring-primary/40 dark:bg-surface">
      {editFrom ? (
        <div className="mb-1 flex items-center gap-2 px-1 text-xs text-muted">
          Editing a message. Sending replaces it and every reply after it.
          <button type="button" className="inline-flex items-center gap-1 hover:text-fg" onClick={() => { setEditFrom(null); setDraft('') }}><X className="h-3.5 w-3.5" /> Cancel</button>
        </div>
      ) : null}
      <div className="flex items-end gap-2">
      <AttachButton round onText={(t) => setDraft((d) => t + d)} />
      <textarea
        aria-label="Message"
        dir="auto"
        placeholder="Chat here..."
        rows={1}
        maxLength={20000}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKey}
        className="max-h-48 min-h-9 flex-1 resize-none bg-transparent px-1 py-2 text-base outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0 placeholder:text-muted"
      />
        <MicButton bare onText={(t) => setDraft((d) => (d ? `${d} ` : '') + t)} />
        {draft.trim() && !streaming ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Save as quick prompt"
            title="Save as quick prompt"
            onClick={() => {
              if (saved.some((p) => p.text === draft.trim())) return
              const next = [{ id: crypto.randomUUID(), title: titleFrom(draft), text: draft.trim(), custom: true }, ...saved]
              setSaved(next)
              storeSavedPrompts(next)
            }}
          >
            <Star className={cn('h-4 w-4', saved.some((p) => p.text === draft.trim()) && 'fill-current text-primary-strong')} />
          </Button>
        ) : null}
        {streaming ? (
          <Button type="button" size="icon" className="shrink-0 rounded-full bg-[#1f1f2e] text-white hover:bg-[#1f1f2e]" aria-label="Stop generating" onClick={() => abort.current?.abort()}>
            <Square className="h-4 w-4" />
          </Button>
        ) : (
          <Button type="submit" size="icon" className="shrink-0 rounded-full bg-[#1f1f2e] text-white hover:bg-[#1f1f2e]" aria-label="Send" disabled={!draft.trim()}>
            <ArrowUp className="h-4 w-4" />
          </Button>
        )}
      </div>
    </form>
  )

  return (
    <div className="flex h-full">
      <section className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 md:pl-14">
          {providers.data ? (
            <ModelPicker providers={providers.data} value={`${selected.provider}|${selected.model}`} onChange={(provider, model) => setSelected({ provider, model })} />
          ) : null}
          {!conversationId ? null : renaming && conv.data ? (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                const t = new FormData(e.currentTarget).get('title') as string
                if (t.trim()) patch.mutate({ title: t.trim() })
                setRenaming(false)
              }}
            >
              <Input name="title" defaultValue={conv.data.title} aria-label="Chat title" className="h-9 w-64" autoFocus />
              <Button size="sm" type="submit">Save</Button>
            </form>
          ) : (
            <h1 className="truncate text-sm font-medium">{conv.data?.title ?? 'New chat'}</h1>
          )}
          {conv.data?.continued_from_id ? (
            <Button variant="ghost" size="sm" onClick={() => nav(`/app/chat/${conv.data!.continued_from_id}`)}>
              <Info className="h-3.5 w-3.5" /> Continued from earlier chat
            </Button>
          ) : null}
          {assistant.data ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs text-muted"><span aria-hidden>{assistant.data.emoji}</span>{assistant.data.name}</span>
          ) : null}
          <div className="ml-auto flex items-center gap-1">
            {projects.data?.length ? (
              <select
                aria-label="Project"
                value={conv.data?.project_id ?? ''}
                onChange={(e) => patch.mutate({ project_id: e.target.value || null })}
                className="h-9 max-w-40 rounded-lg border border-border bg-surface px-2 text-sm"
              >
                <option value="">No project</option>
                {projects.data.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            ) : null}
            {conversationId ? (
              <>
                <Button variant="ghost" size="icon" aria-label="Rename chat" onClick={() => setRenaming(true)}><Pencil className="h-4 w-4" /></Button>
                <button type="button" aria-label="Share or download chat" title="Share or download" onClick={() => setShareOpen(true)} className="aura-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm">
                  <Share2 className="h-4 w-4" /> Share
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Archive chat"
                  onClick={() => void patch.mutateAsync({ archived: true }).then(() => nav('/app/chat'))}
                >
                  <Archive className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Delete chat"
                  onClick={() => {
                    if (window.confirm('Delete this chat permanently? This cannot be undone.'))
                      void api(`/conversations/${conversationId}`, { method: 'DELETE' }).then(() => {
                        void qc.invalidateQueries({ queryKey: ['conversations'] })
                        nav('/app/chat')
                      })
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </>
            ) : null}
          </div>
        </div>

        {empty ? (
          <div className="flex flex-1 flex-col items-center justify-center px-4 pb-6">
            <Hero title={assistant.data ? <><span aria-hidden>{assistant.data.emoji}</span> {assistant.data.name}</> : 'How can I help you today?'} />
            {assistant.data?.description ? <p className="-mt-3 mb-4 text-center text-sm text-muted">{assistant.data.description}</p> : null}
            <div className="w-full max-w-2xl space-y-2">
              {notice ? <Alert tone="info">{notice}</Alert> : null}
              {error ? <Alert tone="error">{error}</Alert> : null}
              {composer}
            </div>
            <div className="mt-4 flex max-w-2xl flex-wrap justify-center gap-2">
              {(assistant.data
                ? assistant.data.starters.map((t) => [t, t] as [string, string])
                : [...CHIPS, ...saved.map((p) => [`★ ${p.title}`, p.text] as [string, string])]
              ).map(([label, prompt]) => (
                <span key={label} className="group relative">
                  <button type="button" onClick={() => setDraft(prompt)} className="aura-pill rounded-xl px-3 py-1.5 text-sm text-fg hover:bg-white">
                    {label}
                  </button>
                  {label.startsWith('★ ') && !assistant.data ? (
                    <button
                      type="button"
                      aria-label={`Remove saved prompt ${label.slice(2)}`}
                      className="absolute -right-1 -top-1 hidden rounded-full border border-border bg-bg-elevated p-0.5 text-muted hover:text-fg group-hover:block"
                      onClick={() => { const next = saved.filter((x) => x.text !== prompt); setSaved(next); storeSavedPrompts(next) }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  ) : null}
                </span>
              ))}
            </div>
          </div>
        ) : (
        <>
        <div className="min-h-0 flex-1 overflow-auto px-4 py-6" aria-live="polite">
          <div className="mx-auto flex max-w-3xl flex-col gap-4">
            {conv.isError ? <Alert tone="error">This chat could not be loaded.</Alert> : null}
            <AnimatePresence initial={false}>
              {messages.map((m) => (
                <motion.div
                  key={m.key}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={cn('flex flex-col gap-1', m.role === 'user' ? 'items-end' : 'items-start')}
                >
                  <div
                    lang={m.language === 'ur' ? 'ur' : undefined}
                    className={cn(
                      'max-w-[85%] break-words rounded-2xl px-4 py-2.5 leading-relaxed',
                      m.role === 'user' ? 'whitespace-pre-wrap rounded-tr-md bg-primary text-primary-fg' : 'aura-pill w-full rounded-tl-md',
                      m.status === 'error' && 'border-danger/50',
                    )}
                  >
                    {m.role === 'assistant' && m.content ? <Markdown text={m.content} /> : m.role === 'user' ? <UserContent content={m.content} /> : m.content || (m.streaming ? <span className="inline-block h-4 w-2 animate-pulse bg-primary-strong align-middle" aria-label="AURA is typing" /> : <em className="text-muted">No reply</em>)}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-muted">
                    {m.id && !m.streaming && m.content ? <CopyButton text={m.content} label="Copy message" /> : null}
                    {m.id && m.role === 'user' && !streaming ? (
                      <button type="button" aria-label="Edit message" title="Edit" className="rounded px-1.5 py-0.5 hover:bg-surface-2 hover:text-fg" onClick={() => { setEditFrom(m.id!); setDraft(splitMessage(m.content).text) }}>
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                    {m.key === lastAssistant?.key && m.id && !streaming ? (
                      <button type="button" aria-label="Regenerate answer" title="Regenerate" className="rounded px-1.5 py-0.5 hover:bg-surface-2 hover:text-fg" onClick={regenerate}>
                        <RefreshCw className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                    {m.role === 'assistant' && m.content && !m.streaming ? (
                      <button type="button" aria-label="Open in canvas" title="Open in canvas" className="rounded px-1.5 py-0.5 hover:bg-surface-2 hover:text-fg" onClick={() => setCanvas(canvasFrom(m.content))}>
                        <PanelRight className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                    {m.role === 'assistant' && m.content && !m.streaming ? <><SpeakButton text={m.content} /><span>{timeAgo(m.created_at)}</span></> : null}
                    {m.status === 'stopped' ? <span>Stopped</span> : null}
                    {m.status === 'error' ? <span className="text-danger">Failed</span> : null}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            <div ref={bottom} />
          </div>
        </div>
        </>
        )}

        {/* Message box: centred under the mascot on a new chat, at the bottom once a chat has messages. */}
        <div className={cn('px-4 pb-4', empty && 'hidden')}>
          <div className="mx-auto max-w-3xl space-y-2">
            {notice ? <Alert tone="info">{notice}</Alert> : null}
            {error ? <Alert tone="error">{error}</Alert> : null}
            {composer}
            <p className="text-center text-[11px] text-muted">AURA can make mistakes. Check important information.</p>
          </div>
        </div>
      </section>
      {canvas ? (
        <CanvasPanel
          doc={canvas}
          busy={canvasBusy}
          onChange={setCanvas}
          onClose={() => setCanvas(null)}
          onAsk={(instruction) => {
            const doc = canvas
            setCanvasBusy(true)
            void send(composeMessage(canvasRequest(instruction, doc), [{ name: 'canvas', kind: 'canvas', text: doc.text, truncated: false }]), undefined, (reply) =>
              setCanvas((cur) => (cur ? { ...cur, text: revisedText(reply, cur) } : cur)),
            ).finally(() => setCanvasBusy(false))
          }}
        />
      ) : null}
      {shareOpen && conversationId ? (
        <ShareDialog
          conversationId={conversationId}
          title={conv.data?.title ?? 'AURA chat'}
          shared={!!conv.data?.shared}
          messages={history.data ?? []}
          onClose={() => setShareOpen(false)}
          onChanged={() => void qc.invalidateQueries({ queryKey: ['conversation', conversationId] })}
        />
      ) : null}
      {consentFor ? (
        <ConsentDialog
          provider={consentFor}
          onCancel={() => setConsentFor(null)}
          onAccept={() =>
            void api('/auth/me', { method: 'PATCH', json: { provider_consent: true } }).then(async () => {
              setConsentFor(null)
              await refresh()
            })
          }
        />
      ) : null}
    </div>
  )
}
