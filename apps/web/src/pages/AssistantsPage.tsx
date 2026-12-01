import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MessageSquarePlus, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Alert, Field, Input, Textarea } from '@/components/ui/form'
import { Card, Spinner } from '@/components/ui/card'
import { api, ApiError } from '@/lib/api'
import type { Conversation } from '@/lib/chat'
import { ASSISTANT_TEMPLATES, type Assistant } from '@/lib/assistants'
import { PageHeader } from '@/pages/AppPages'

type Draft = Omit<Assistant, 'id' | 'updated_at'> & { id?: string }
const EMPTY: Draft = { name: '', emoji: '✨', description: '', instructions: '', starters: [] }

function Editor({ draft, onDone }: { draft: Draft; onDone: () => void }) {
  const qc = useQueryClient()
  const [d, setD] = useState<Draft>(draft)
  const [starters, setStarters] = useState(draft.starters.join('\n'))
  const save = useMutation({
    mutationFn: () => {
      const body = { ...d, starters: starters.split('\n').map((s) => s.trim()).filter(Boolean) }
      delete body.id
      return d.id ? api<Assistant>(`/assistants/${d.id}`, { method: 'PATCH', json: body }) : api<Assistant>('/assistants', { json: body })
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['assistants'] })
      onDone()
    },
  })
  return (
    <Card className="space-y-4">
      <h2 className="font-medium">{d.id ? 'Edit assistant' : 'New assistant'}</h2>
      {save.error ? <Alert tone="error">{save.error instanceof ApiError ? save.error.message : 'Could not save.'}</Alert> : null}
      <div className="flex gap-3">
        <Field label="Icon" htmlFor="a-emoji">
          <Input id="a-emoji" className="w-16 text-center" maxLength={8} value={d.emoji} onChange={(e) => setD({ ...d, emoji: e.target.value })} />
        </Field>
        <div className="flex-1">
          <Field label="Name" htmlFor="a-name">
            <Input id="a-name" maxLength={80} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
          </Field>
        </div>
      </div>
      <Field label="Short description" htmlFor="a-desc">
        <Input id="a-desc" maxLength={300} value={d.description} onChange={(e) => setD({ ...d, description: e.target.value })} />
      </Field>
      <Field label="Instructions" htmlFor="a-ins" hint="How this assistant should behave in every chat.">
        <Textarea id="a-ins" rows={6} maxLength={8000} value={d.instructions} onChange={(e) => setD({ ...d, instructions: e.target.value })} />
      </Field>
      <Field label="Conversation starters" htmlFor="a-start" hint="One per line, up to 6.">
        <Textarea id="a-start" rows={3} value={starters} onChange={(e) => setStarters(e.target.value)} />
      </Field>
      <div className="flex gap-2">
        <Button disabled={!d.name.trim() || save.isPending} onClick={() => save.mutate()}>Save</Button>
        <Button variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
    </Card>
  )
}

export function AssistantsPage() {
  const nav = useNavigate()
  const qc = useQueryClient()
  const [editing, setEditing] = useState<Draft | null>(null)
  const list = useQuery({ queryKey: ['assistants'], queryFn: () => api<Assistant[]>('/assistants') })
  const startChat = useMutation({
    mutationFn: (a: Assistant) => api<Conversation>('/conversations', { json: { provider: 'mock', model: 'aura-mock-1', assistant_id: a.id, title: a.name } }),
    onSuccess: (c) => nav(`/app/chat/${c.id}`),
  })
  const remove = useMutation({
    mutationFn: (id: string) => api(`/assistants/${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['assistants'] }),
  })
  const existing = new Set(list.data?.map((a) => a.name))
  return (
    <div className="pb-10">
      <PageHeader
        title="Assistants"
        subtitle="Your own AI helpers with saved instructions. Start a chat with one any time."
        actions={<Button onClick={() => setEditing(EMPTY)}><Plus className="h-4 w-4" /> New assistant</Button>}
      />
      <div className="grid max-w-4xl gap-4 px-4 md:px-8">
        {editing ? <Editor key={editing.id ?? 'new'} draft={editing} onDone={() => setEditing(null)} /> : null}
        {startChat.error ? <Alert tone="error">{startChat.error instanceof ApiError ? startChat.error.message : 'Could not start the chat.'}</Alert> : null}
        {list.isPending ? <Spinner /> : null}
        <div className="grid gap-3 sm:grid-cols-2">
          {list.data?.map((a) => (
            <Card key={a.id} className="flex flex-col gap-2">
              <p className="flex items-center gap-2 font-medium"><span className="text-xl" aria-hidden>{a.emoji}</span>{a.name}</p>
              <p className="line-clamp-2 flex-1 text-sm text-muted">{a.description || a.instructions || 'No instructions yet'}</p>
              <div className="flex gap-1">
                <Button size="sm" onClick={() => startChat.mutate(a)} disabled={startChat.isPending}><MessageSquarePlus className="h-4 w-4" /> Chat</Button>
                <Button size="sm" variant="ghost" aria-label={`Edit ${a.name}`} onClick={() => setEditing(a)}><Pencil className="h-4 w-4" /></Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Delete ${a.name}`}
                  onClick={() => window.confirm(`Delete ${a.name}? Chats with it are kept.`) && remove.mutate(a.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
        {list.data && ASSISTANT_TEMPLATES.some((t) => !existing.has(t.name)) ? (
          <div className="space-y-2">
            <h2 className="text-sm font-medium text-muted">Start from an example</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {ASSISTANT_TEMPLATES.filter((t) => !existing.has(t.name)).map((t) => (
                <button key={t.name} type="button" onClick={() => setEditing({ ...t })} className="rounded-xl border border-dashed border-border p-4 text-left text-sm hover:border-primary/60">
                  <span className="flex items-center gap-2 font-medium"><span aria-hidden>{t.emoji}</span>{t.name}</span>
                  <span className="mt-1 block text-xs text-muted">{t.description}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}
