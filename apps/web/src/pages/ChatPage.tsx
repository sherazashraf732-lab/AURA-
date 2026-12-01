import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import * as Dialog from '@radix-ui/react-dialog'
import { Archive, Download, FileText, Info, Link2, Mic, MicOff, PanelRight, Paperclip, Pencil, Plus, RefreshCw, Send, Share2, Square, Star, Trash2, Volume2, VolumeX, X } from 'lucide-react'
import Markdown, { CopyButton } from '@/components/chat/Markdown'
import { Button } from '@/components/ui/button'
import { Alert, Input, Textarea } from '@/components/ui/form'
import { Badge, EmptyState, Spinner } from '@/components/ui/card'
import { api, ApiError } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { streamMessage, type ChatMessage, type Conversation, type ProviderInfo } from '@/lib/chat'
import { cn } from '@/lib/utils'
import { download, printAsPdf, toMarkdown, toText } from '@/lib/exportChat'
import { BUILT_IN_PROMPTS, loadSavedPrompts, storeSavedPrompts, titleFrom, type QuickPrompt } from '@/lib/prompts'
import { CanvasPanel } from '@/components/chat/Canvas'
import { canvasFrom, canvasRequest, revisedText, type CanvasDoc } from '@/lib/canvas'
import type { Assistant } from '@/lib/assistants'
import { canListen, canSpeak, listen, speak, stopSpeaking } from '@/lib/voice'
import { ATTACH_ACCEPT, composeMessage, splitMessage, uploadAttachment, type Attachment } from '@/lib/attachments'

const LANG_LABEL: Record<string, string> = { en: 'English', ur: 'اردو', 'ur-Latn': 'Roman Urdu', mixed: 'Mixed', unknown: '' }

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
              <p>You can withdraw this consent at any time in Settings. The offline demo model never sends data anywhere.</p>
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

function ConversationList({ activeId }: { activeId?: string }) {
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const list = useQuery({
    queryKey: ['conversations', q],
    queryFn: () => api<Conversation[]>(`/conversations${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  })
  return (
    <div className="flex h-full flex-col gap-3">
      <Button onClick={() => nav('/app/chat')} className="w-full"><Plus className="h-4 w-4" /> New chat</Button>
      <Input placeholder="Search chats" aria-label="Search chats" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="min-h-0 flex-1 space-y-1 overflow-auto" aria-label="Chats">
        {list.isPending ? <li><Spinner /></li> : null}
        {list.data?.length === 0 ? <li className="px-2 text-sm text-muted">{q ? 'No matches.' : 'No chats yet.'}</li> : null}
        {list.data?.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => nav(`/app/chat/${c.id}`)}
              className={cn('w-full truncate rounded-lg px-3 py-2 text-left text-sm', c.id === activeId ? 'bg-primary/15 text-fg' : 'text-muted hover:bg-surface-2 hover:text-fg')}
            >
              {c.title}
            </button>
          </li>
        ))}
      </ul>
    </div>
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
      className="h-9 rounded-lg border border-border bg-surface px-2 text-sm"
    >
      {providers.map((p) =>
        p.models.map((m) => (
          <option key={`${p.id}|${m.id}`} value={`${p.id}|${m.id}`} disabled={!p.available}>
            {p.name} · {m.label}
            {!p.available ? ' (not configured)' : ''}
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
            <span key={i} className="inline-flex items-center gap-1 rounded-md bg-black/15 px-2 py-0.5 text-xs" title={f.text.slice(0, 300)}>
              <FileText className="h-3.5 w-3.5" /> {f.name}
            </span>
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
  const textarea = useRef<HTMLTextAreaElement>(null)
  const [files, setFiles] = useState<Attachment[]>([])
  const [uploading, setUploading] = useState(0)
  const fileInput = useRef<HTMLInputElement>(null)
  const stopListening = useRef<(() => void) | null>(null)
  const [listening, setListening] = useState(false)
  const [speakingKey, setSpeakingKey] = useState<string | null>(null)
  const [dictLang, setDictLang] = useState<'en-US' | 'ur-PK'>(me?.language_override === 'ur' ? 'ur-PK' : 'en-US')
  useEffect(() => () => { stopListening.current?.(); stopSpeaking() }, [])

  function toggleMic() {
    if (listening) return stopListening.current?.()
    setError(null)
    setListening(true)
    stopListening.current = listen(
      dictLang,
      (t) => setDraft((d) => (d ? `${d.trimEnd()} ${t.trim()}` : t.trim())),
      (err) => {
        setListening(false)
        stopListening.current = null
        if (err) setError(err)
      },
    )
  }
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

  const selected = picked ?? (conv.data ? { provider: conv.data.provider, model: conv.data.model } : { provider: 'mock', model: 'aura-mock-1' })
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

  async function addFiles(list: FileList | File[]) {
    if (!me?.email_verified) return setError('Verify your email to attach files.')
    setError(null)
    for (const f of Array.from(list).slice(0, 5)) {
      setUploading((n) => n + 1)
      try {
        const a = await uploadAttachment(f)
        setFiles((cur) => [...cur, a])
      } catch (e) {
        setError(`${f.name}: ${e instanceof ApiError ? e.message : 'could not be read.'}`)
      } finally {
        setUploading((n) => n - 1)
      }
    }
  }

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    const text = draft.trim() || (files.length ? 'Please look at the attached file.' : '')
    if (text && !streaming && !uploading) {
      void send(composeMessage(text, files), editFrom ?? undefined)
      setEditFrom(null)
      setFiles([])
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

  return (
    <div className="flex h-full">
      <aside className="hidden w-72 shrink-0 border-r border-border p-4 lg:block">
        <ConversationList activeId={conversationId} />
      </aside>
      <section className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2">
          {renaming && conv.data ? (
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
            <Badge className="gap-1"><span aria-hidden>{assistant.data.emoji}</span>{assistant.data.name}</Badge>
          ) : null}
          <div className="ml-auto flex items-center gap-1">
            {conversationId && projects.data?.length ? (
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
            {providers.data ? (
              <ModelPicker providers={providers.data} value={`${selected.provider}|${selected.model}`} onChange={(provider, model) => setSelected({ provider, model })} />
            ) : null}
            {conversationId ? (
              <>
                <Button variant="ghost" size="icon" aria-label="Rename chat" onClick={() => setRenaming(true)}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" aria-label="Share or download chat" title="Share or download" onClick={() => setShareOpen(true)}>
                  <Share2 className="h-4 w-4" />
                </Button>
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

        <div className="min-h-0 flex-1 overflow-auto px-4 py-6" aria-live="polite">
          <div className="mx-auto flex max-w-3xl flex-col gap-4">
            {conv.isError ? <Alert tone="error">This chat could not be loaded.</Alert> : null}
            {messages.length === 0 && !(conversationId && conv.isPending) ? (
              <>
                <EmptyState title={assistant.data ? `${assistant.data.emoji} ${assistant.data.name}` : 'Start a conversation'}>
                  {assistant.data?.description ? <p className="mb-2">{assistant.data.description}</p> : null}
                  Write in English, اردو or Roman Urdu. AURA replies in the same language.
                  {selected.provider === 'mock' ? <p className="mt-2">You are using the offline demo model: replies are canned, not real AI.</p> : null}
                </EmptyState>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" aria-label="Quick-start prompts">
                  {(assistant.data
                    ? assistant.data.starters.map((t, i) => ({ id: `starter-${i}`, title: t, text: t, custom: false }))
                    : [...saved, ...BUILT_IN_PROMPTS]
                  ).map((p) => (
                    <div key={p.id} className="group relative">
                      <button
                        type="button"
                        onClick={() => { setDraft(p.text); textarea.current?.focus() }}
                        className="h-full w-full rounded-xl border border-border bg-surface px-4 py-3 text-left text-sm transition hover:border-primary/60"
                      >
                        <span className="flex items-center gap-1.5 font-medium">{p.custom ? <Star className="h-3.5 w-3.5 fill-current text-primary-strong" /> : null}{p.title}</span>
                        <span className="mt-1 line-clamp-2 block text-xs text-muted">{p.text}</span>
                      </button>
                      {p.custom ? (
                        <button
                          type="button"
                          aria-label={`Remove saved prompt ${p.title}`}
                          className="absolute right-2 top-2 rounded p-1 text-muted opacity-0 hover:text-fg group-hover:opacity-100 focus:opacity-100"
                          onClick={() => { const next = saved.filter((x) => x.id !== p.id); setSaved(next); storeSavedPrompts(next) }}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </>
            ) : null}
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
                      'max-w-[85%] break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
                      m.role === 'user' ? 'whitespace-pre-wrap bg-primary text-primary-fg' : 'border border-border bg-surface',
                      m.status === 'error' && 'border-danger/50',
                    )}
                  >
                    {m.role === 'assistant' && m.content ? <Markdown text={m.content} /> : m.role === 'user' ? <UserContent content={m.content} /> : m.content || (m.streaming ? <span className="inline-block h-4 w-2 animate-pulse bg-primary-strong align-middle" aria-label="AURA is typing" /> : <em className="text-muted">No reply</em>)}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-muted">
                    {m.id && !m.streaming && m.content ? <CopyButton text={m.content} label="Copy message" /> : null}
                    {m.role === 'assistant' && m.content && !m.streaming ? (
                      <button type="button" aria-label="Open in canvas" title="Open in canvas" className="rounded px-1.5 py-0.5 hover:bg-surface-2 hover:text-fg" onClick={() => setCanvas(canvasFrom(m.content))}>
                        <PanelRight className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                    {m.role === 'assistant' && m.content && !m.streaming && canSpeak() ? (
                      <button
                        type="button"
                        aria-label={speakingKey === m.key ? 'Stop reading' : 'Read aloud'}
                        title={speakingKey === m.key ? 'Stop' : 'Read aloud'}
                        className="rounded px-1.5 py-0.5 hover:bg-surface-2 hover:text-fg"
                        onClick={() => {
                          if (speakingKey === m.key) { stopSpeaking(); setSpeakingKey(null) }
                          else { setSpeakingKey(m.key); speak(m.content, () => setSpeakingKey((k) => (k === m.key ? null : k))) }
                        }}
                      >
                        {speakingKey === m.key ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                      </button>
                    ) : null}
                    {m.id && m.role === 'user' && !streaming ? (
                      <button type="button" aria-label="Edit message" title="Edit" className="rounded px-1.5 py-0.5 hover:bg-surface-2 hover:text-fg" onClick={() => { const p = splitMessage(m.content); setEditFrom(m.id!); setDraft(p.text); setFiles(p.files.map((f) => ({ ...f, kind: 'file', truncated: false }))) }}>
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                    {m.key === lastAssistant?.key && m.id && !streaming ? (
                      <button type="button" aria-label="Regenerate answer" title="Regenerate" className="rounded px-1.5 py-0.5 hover:bg-surface-2 hover:text-fg" onClick={regenerate}>
                        <RefreshCw className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                    {m.language && LANG_LABEL[m.language] ? <span>{LANG_LABEL[m.language]}</span> : null}
                    {m.role === 'assistant' && m.model ? <span>{m.model}</span> : null}
                    {m.status === 'stopped' ? <span>Stopped</span> : null}
                    {m.status === 'error' ? <span className="text-danger">Failed</span> : null}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            <div ref={bottom} />
          </div>
        </div>

        <div className="border-t border-border p-4">
          <div className="mx-auto max-w-3xl space-y-2">
            {notice ? <Alert tone="info">{notice}</Alert> : null}
            {error ? <Alert tone="error">{error}</Alert> : null}
            {editFrom ? (
              <div className="flex items-center gap-2 text-xs text-muted">
                Editing a message. Sending replaces it and every reply after it.
                <button type="button" className="inline-flex items-center gap-1 hover:text-fg" onClick={() => { setEditFrom(null); setDraft('') }}><X className="h-3.5 w-3.5" /> Cancel</button>
              </div>
            ) : null}
            {files.length || uploading ? (
              <div className="flex flex-wrap gap-2">
                {files.map((f, i) => (
                  <span key={`${f.name}-${i}`} className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2 py-1 text-xs">
                    <FileText className="h-3.5 w-3.5 text-primary-strong" /> <span className="max-w-48 truncate">{f.name}</span>
                    <button type="button" aria-label={`Remove ${f.name}`} className="text-muted hover:text-fg" onClick={() => setFiles((cur) => cur.filter((_, j) => j !== i))}><X className="h-3.5 w-3.5" /></button>
                  </span>
                ))}
                {uploading ? <span className="inline-flex items-center gap-1 text-xs text-muted"><Spinner /> Reading file…</span> : null}
              </div>
            ) : null}
            <form
              onSubmit={submit}
              className="flex items-end gap-2"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                if (e.dataTransfer.files.length) void addFiles(e.dataTransfer.files)
              }}
            >
              <input
                ref={fileInput}
                type="file"
                multiple
                accept={ATTACH_ACCEPT}
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) void addFiles(e.target.files)
                  e.target.value = ''
                }}
              />
              <Button type="button" variant="ghost" size="icon" aria-label="Attach file" title="Attach PDF, Word, text or image" onClick={() => fileInput.current?.click()}>
                <Paperclip className="h-4 w-4" />
              </Button>
              {canListen() ? (
                <div className="flex flex-col items-center">
                  <Button
                    type="button"
                    variant={listening ? 'secondary' : 'ghost'}
                    size="icon"
                    aria-label={listening ? 'Stop voice input' : 'Speak your message'}
                    aria-pressed={listening}
                    title={listening ? 'Stop' : 'Speak'}
                    onClick={toggleMic}
                    className={cn(listening && 'animate-pulse text-primary-strong')}
                  >
                    {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  </Button>
                  <button
                    type="button"
                    className="text-[10px] text-muted hover:text-fg"
                    aria-label="Voice input language"
                    disabled={listening}
                    onClick={() => setDictLang((l) => (l === 'en-US' ? 'ur-PK' : 'en-US'))}
                  >
                    {dictLang === 'en-US' ? 'EN' : 'اردو'}
                  </button>
                </div>
              ) : null}
              <Textarea
                ref={textarea}
                aria-label="Message"
                placeholder="Message AURA… (Enter to send, Shift+Enter for a new line)"
                rows={2}
                maxLength={20000}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={onKey}
                className="max-h-48 min-h-12 resize-y"
              />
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
                <Button type="button" variant="secondary" size="icon" aria-label="Stop generating" onClick={() => abort.current?.abort()}>
                  <Square className="h-4 w-4" />
                </Button>
              ) : (
                <Button type="submit" size="icon" aria-label="Send" disabled={(!draft.trim() && !files.length) || uploading > 0}>
                  <Send className="h-4 w-4" />
                </Button>
              )}
            </form>
            {providerInfo ? (
              <p className="text-[11px] text-muted">
                <Badge className="mr-1">{providerInfo.paid ? 'Paid' : 'Free tier'}</Badge>
                {providerInfo.free_tier_note}
              </p>
            ) : null}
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
