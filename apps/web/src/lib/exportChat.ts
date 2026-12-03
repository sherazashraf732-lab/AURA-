import { splitMessage } from '@/lib/attachments'

export interface ExportMessage {
  role: 'user' | 'assistant'
  content: string
}

function clean(m: ExportMessage): string {
  const { text, files } = splitMessage(m.content)
  return text + (files.length ? `\n\n[Attached: ${files.map((f) => f.name).join(', ')}]` : '')
}

export function toMarkdown(title: string, messages: ExportMessage[]): string {
  return `# ${title}\n\n` + messages.map((m) => `## ${m.role === 'user' ? 'You' : 'AURA'}\n\n${clean(m)}\n`).join('\n')
}

export function toText(title: string, messages: ExportMessage[]): string {
  return `${title}\n\n` + messages.map((m) => `${m.role === 'user' ? 'You' : 'AURA'}:\n${clean(m)}\n`).join('\n')
}

export function download(name: string, body: string, type: string): void {
  const url = URL.createObjectURL(new Blob([body], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  URL.revokeObjectURL(url)
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** Opens a print view; the browser's "Save as PDF" turns it into a PDF (works for Urdu too). */
export function printAsPdf(title: string, messages: ExportMessage[]): void {
  const w = window.open('', '_blank')
  if (!w) return
  const body = messages
    .map((m) => `<section class="${m.role}"><h2>${m.role === 'user' ? 'You' : 'AURA'}</h2><p dir="auto">${esc(clean(m))}</p></section>`)
    .join('')
  w.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>` +
      `body{font:14px/1.6 system-ui,'Noto Nastaliq Urdu',sans-serif;max-width:720px;margin:32px auto;color:#111}` +
      `h1{font-size:20px}h2{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:#666;margin:0 0 4px}` +
      `section{border-top:1px solid #ddd;padding:12px 0}p{white-space:pre-wrap;margin:0}</style></head>` +
      `<body><h1>${esc(title)}</h1>${body}</body></html>`,
  )
  w.document.close()
  w.focus()
  w.print()
}
