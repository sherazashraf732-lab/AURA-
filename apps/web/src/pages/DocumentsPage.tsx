import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { ArrowUp, Check, Copy, Download, FileText, Pencil, Plus, RotateCcw, Trash2, Eye } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Alert, Input, Textarea } from '@/components/ui/form'
import { Spinner } from '@/components/ui/card'
import { api, ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'

interface Section {
  heading: string
  paragraphs: string[]
  bullets: string[]
  table: { columns: string[]; rows: string[][] } | null
}
interface Doc {
  title: string
  sections: Section[]
}

const KINDS = ['Report', 'Business plan', 'Proposal', 'Letter', 'CV', 'Essay', 'Application'] as const
const EXPORTS = [
  { f: 'docx', label: 'Word' },
  { f: 'pdf', label: 'PDF' },
  { f: 'pptx', label: 'Slides' },
  { f: 'xlsx', label: 'Excel' },
] as const

function csrf(): string {
  const raw = document.cookie.split('; ').find((c) => c.startsWith('aura_csrf='))?.split('=')[1]
  return raw ? decodeURIComponent(raw) : ''
}

async function download(format: string, content: Doc) {
  const res = await fetch('/api/v1/documents/render', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrf() },
    body: JSON.stringify({ format, content }),
  })
  if (!res.ok) {
    const e = (await res.json().catch(() => null)) as { error?: { code: string; message: string } } | null
    throw new ApiError(res.status, e?.error?.code ?? 'render_failed', e?.error?.message ?? 'Export failed')
  }
  const url = URL.createObjectURL(await res.blob())
  const a = Object.assign(document.createElement('a'), { href: url, download: `${content.title || 'document'}.${format}` })
  a.click()
  URL.revokeObjectURL(url)
}

const toLines = (v: string, sep: RegExp) => v.split(sep).map((s) => s.trim()).filter(Boolean)

function asText(d: Doc): string {
  const out = [d.title, '']
  for (const s of d.sections) {
    if (s.heading) out.push(s.heading, '')
    s.paragraphs.forEach((p) => out.push(p, ''))
    s.bullets.forEach((b) => out.push(`• ${b}`))
    if (s.bullets.length) out.push('')
    if (s.table) {
      out.push(s.table.columns.join('\t'), ...s.table.rows.map((r) => r.join('\t')), '')
    }
  }
  return out.join('\n').trim()
}

/** The document as a finished page. */
function Paper({ doc }: { doc: Doc }) {
  return (
    <article dir="auto" className="mx-auto w-full max-w-3xl rounded-xl border border-border bg-surface px-6 py-10 shadow-sm md:px-14 md:py-14">
      <h1 className="font-serif text-3xl leading-tight md:text-4xl">{doc.title}</h1>
      <div className="mt-4 h-px w-16 bg-primary" aria-hidden />
      {doc.sections.map((s, i) => (
        <section key={i} className="mt-8">
          {s.heading ? <h2 className="mb-3 font-serif text-xl font-medium">{s.heading}</h2> : null}
          {s.paragraphs.map((p, j) => (
            <p key={j} className="mb-3 leading-7 text-fg/90">{p}</p>
          ))}
          {s.bullets.length ? (
            <ul className="mb-3 list-disc space-y-1.5 pl-6 leading-7 marker:text-primary">
              {s.bullets.map((b, j) => <li key={j}>{b}</li>)}
            </ul>
          ) : null}
          {s.table ? (
            <div className="my-4 overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-2">
                  <tr>{s.table.columns.map((c, j) => <th key={j} className="px-3 py-2 font-medium">{c}</th>)}</tr>
                </thead>
                <tbody>
                  {s.table.rows.map((r, j) => (
                    <tr key={j} className="border-t border-border">{r.map((c, k) => <td key={k} className="px-3 py-2 align-top">{c}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      ))}
    </article>
  )
}

/** Section-by-section editor for the same document. */
function Editor({ doc, setDoc }: { doc: Doc; setDoc: (d: Doc) => void }) {
  const setSection = (i: number, patch: Partial<Section>) => setDoc({ ...doc, sections: doc.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)) })
  return (
    <div className="mx-auto w-full max-w-3xl space-y-3 rounded-xl border border-border bg-surface p-5 md:p-8">
      <Input aria-label="Title" value={doc.title} maxLength={300} onChange={(e) => setDoc({ ...doc, title: e.target.value })} className="font-serif text-xl" />
      {doc.sections.map((s, i) => (
        <div key={i} className="space-y-2 rounded-lg border border-border p-3">
          <div className="flex gap-2">
            <Input value={s.heading} maxLength={300} placeholder="Heading" aria-label={`Section ${i + 1} heading`} onChange={(e) => setSection(i, { heading: e.target.value })} />
            <Button variant="ghost" size="icon" aria-label={`Remove section ${i + 1}`} onClick={() => setDoc({ ...doc, sections: doc.sections.filter((_, j) => j !== i) })}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
          <Textarea rows={4} aria-label={`Section ${i + 1} text`} placeholder="Paragraphs (blank line between them)" defaultValue={s.paragraphs.join('\n\n')} onBlur={(e) => setSection(i, { paragraphs: toLines(e.target.value, /\n\s*\n/) })} />
          <Textarea rows={2} aria-label={`Section ${i + 1} bullets`} placeholder="Bullet points (one per line)" defaultValue={s.bullets.join('\n')} onBlur={(e) => setSection(i, { bullets: toLines(e.target.value, /\n/) })} />
        </div>
      ))}
      <Button variant="secondary" onClick={() => setDoc({ ...doc, sections: [...doc.sections, { heading: '', paragraphs: [], bullets: [], table: null }] })}>
        <Plus className="h-4 w-4" /> Add section
      </Button>
    </div>
  )
}

export function DocumentsPage() {
  const [doc, setDoc] = useState<Doc | null>(null)
  const [prompt, setPrompt] = useState('')
  const [kind, setKind] = useState('')
  const [editing, setEditing] = useState(false)
  const [copied, setCopied] = useState(false)
  const draft = useMutation({
    mutationFn: () => api<Doc>('/documents/draft', { json: { prompt, kind } }),
    onSuccess: (d) => {
      setDoc(d)
      setEditing(false)
    },
  })
  const exp = useMutation({ mutationFn: (f: string) => download(f, doc!) })
  const err = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong.')
  const ready = prompt.trim().length >= 3 && !draft.isPending
  const submit = () => ready && draft.mutate()

  const composer = (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      className="rounded-2xl border border-border bg-surface p-3 shadow-sm focus-within:border-muted/60"
    >
      <textarea
        aria-label="What should AURA write?"
        dir="auto"
        rows={2}
        maxLength={4000}
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            submit()
          }
        }}
        placeholder="Business plan for a bakery in Lahore"
        className="max-h-48 w-full resize-none bg-transparent px-1 text-base outline-none placeholder:text-muted focus:outline-none focus-visible:outline-none focus-visible:ring-0"
      />
      <div className="mt-1 flex items-center gap-2">
        <span className="flex-1" />
        <Button type="submit" size="icon" aria-label="Write document" disabled={!ready}>
          {draft.isPending ? <Spinner label="Writing" /> : <ArrowUp className="h-4 w-4" />}
        </Button>
      </div>
    </form>
  )

  const chips = (
    <div className="mt-4 flex flex-wrap justify-center gap-2" role="radiogroup" aria-label="Document type">
      {KINDS.map((k) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={kind === k}
          onClick={() => setKind(kind === k ? '' : k)}
          className={cn('rounded-full border px-4 py-1.5 text-sm transition-colors', kind === k ? 'border-primary bg-primary/10 text-fg' : 'border-border bg-surface text-muted hover:text-fg')}
        >
          {k}
        </button>
      ))}
    </div>
  )

  if (!doc)
    return (
      <div className="flex min-h-full flex-col items-center justify-center px-4 py-16">
        <div className="w-full max-w-2xl">
          <h1 className="mb-7 flex items-center justify-center gap-3 text-center font-serif text-3xl md:text-4xl">
            <FileText className="h-8 w-8 text-primary" aria-hidden /> What should we write?
          </h1>
          {composer}
          {chips}
          {draft.isPending ? <p className="mt-6 text-center text-sm text-muted">Writing your document…</p> : null}
          {draft.error ? <div className="mt-4"><Alert tone="error">{err(draft.error)}</Alert></div> : null}
        </div>
      </div>
    )

  return (
    <div className="pb-16">
      <div className="sticky top-0 z-10 border-b border-border bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-1.5 px-4 py-2">
          <Button variant="ghost" size="sm" onClick={() => { setDoc(null); setPrompt('') }}>
            <Plus className="h-4 w-4" /> New
          </Button>
          <Button variant="ghost" size="sm" onClick={() => draft.mutate()} disabled={draft.isPending}>
            {draft.isPending ? <Spinner label="Rewriting" /> : <RotateCcw className="h-4 w-4" />} Rewrite
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setEditing(!editing)}>
            {editing ? <><Eye className="h-4 w-4" /> Preview</> : <><Pencil className="h-4 w-4" /> Edit</>}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void navigator.clipboard.writeText(asText(doc)).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) })}
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} Copy
          </Button>
          <span className="flex-1" />
          {EXPORTS.map(({ f, label }) => (
            <Button key={f} variant={f === 'docx' ? 'primary' : 'secondary'} size="sm" disabled={exp.isPending || !doc.title.trim()} onClick={() => exp.mutate(f)}>
              <Download className="h-4 w-4" /> {label}
            </Button>
          ))}
        </div>
      </div>
      <div className="px-4 pt-8">
        {exp.error ? <div className="mx-auto mb-4 max-w-3xl"><Alert tone="error">{err(exp.error)}</Alert></div> : null}
        {draft.error ? <div className="mx-auto mb-4 max-w-3xl"><Alert tone="error">{err(draft.error)}</Alert></div> : null}
        {editing ? <Editor doc={doc} setDoc={setDoc} /> : <Paper doc={doc} />}
      </div>
    </div>
  )
}
