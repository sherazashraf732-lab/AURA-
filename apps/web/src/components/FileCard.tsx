import { useState } from 'react'
import { Download, FileSpreadsheet, FileText, Presentation } from 'lucide-react'
import { ensureCsrf } from '@/lib/api'

type Table = { columns: string[]; rows: string[][] }
type Section = { heading?: string; paragraphs?: string[]; bullets?: string[]; table?: Table | null }
type Spec = { format: 'xlsx' | 'docx' | 'pptx' | 'pdf'; content: { title: string; sections: Section[] } }

const LABEL = { xlsx: 'Excel spreadsheet', docx: 'Word document', pptx: 'PowerPoint', pdf: 'PDF' }
const ICON = { xlsx: FileSpreadsheet, docx: FileText, pptx: Presentation, pdf: FileText }

function parse(raw: string): Spec | null {
  try {
    const s = JSON.parse(raw) as Spec
    return s?.content?.title && LABEL[s.format] ? { ...s, content: { ...s.content, sections: s.content.sections ?? [] } } : null
  } catch {
    return null // still streaming, or not valid JSON
  }
}

/** A file AURA created in a chat reply: preview, edit tables in place, download. */
export function FileCard({ raw }: { raw: string }) {
  const initial = parse(raw)
  const [spec, setSpec] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!initial || !spec) return <div className="rounded-xl border border-border bg-surface p-4 text-sm text-muted">Preparing file…</div>
  const Icon = ICON[spec.format]

  function edit(si: number, r: number, c: number, v: string) {
    setSpec((s) => {
      if (!s) return s
      const sections = s.content.sections.map((sec, i) =>
        i !== si || !sec.table ? sec : { ...sec, table: { ...sec.table, rows: sec.table.rows.map((row, ri) => (ri !== r ? row : row.map((x, ci) => (ci === c ? v : x)))) } },
      )
      return { ...s, content: { ...s.content, sections } }
    })
  }

  async function download() {
    setBusy(true)
    setError('')
    try {
      await ensureCsrf()
      const csrf = decodeURIComponent(document.cookie.split('; ').find((c) => c.startsWith('aura_csrf='))?.split('=')[1] ?? '')
      const res = await fetch('/api/v1/documents/chat-file', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json', 'x-csrf-token': csrf },
        body: JSON.stringify(spec),
      })
      if (!res.ok) throw new Error('The file could not be created.')
      const url = URL.createObjectURL(await res.blob())
      const a = Object.assign(document.createElement('a'), { href: url, download: `${spec!.content.title}.${spec!.format}` })
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="not-prose my-3 overflow-hidden rounded-xl border border-border bg-surface">
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <Icon className="h-5 w-5 text-primary" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{spec.content.title}</p>
          <p className="text-xs text-muted">{LABEL[spec.format]}</p>
        </div>
        <button type="button" onClick={() => void download()} disabled={busy} className="flex items-center gap-1.5 rounded-lg bg-fg px-3 py-1.5 text-sm font-medium text-bg disabled:opacity-50">
          <Download className="h-4 w-4" aria-hidden /> {busy ? 'Creating…' : 'Download'}
        </button>
      </div>
      <div className="max-h-96 space-y-3 overflow-auto p-4 text-sm">
        {spec.content.sections.map((sec, si) => (
          <div key={si} className="space-y-2">
            {sec.heading ? <p className="font-semibold">{sec.heading}</p> : null}
            {sec.paragraphs?.map((p, i) => <p key={i}>{p}</p>)}
            {sec.bullets?.length ? <ul className="list-disc pl-5">{sec.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul> : null}
            {sec.table ? (
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr>{sec.table.columns.map((c, i) => <th key={i} className="border border-border bg-surface-2 px-2 py-1 text-left">{c}</th>)}</tr>
                </thead>
                <tbody>
                  {sec.table.rows.map((row, r) => (
                    <tr key={r}>
                      {row.map((v, c) => (
                        <td key={c} className="border border-border p-0">
                          <input aria-label={`Row ${r + 1}, ${sec.table!.columns[c] ?? 'column'}`} value={v} onChange={(e) => edit(si, r, c, e.target.value)} className="w-full min-w-16 bg-transparent px-2 py-1 outline-none focus:bg-surface-2" />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
          </div>
        ))}
        {error ? <p className="text-danger">{error}</p> : null}
      </div>
    </div>
  )
}
