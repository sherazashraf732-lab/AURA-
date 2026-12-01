import { ApiError } from '@/lib/api'

export interface Attachment {
  name: string
  kind: string
  text: string
  truncated: boolean
}

export const ATTACH_ACCEPT = '.txt,.md,.csv,.pdf,.docx,.png,.jpg,.jpeg,.webp,.gif,.bmp'

const OPEN = '\n\n<<<AURA_FILE name="'
const END = '<<<END_FILE>>>'

/** Upload a file; the server returns its text (documents) or a description (images). */
export async function uploadAttachment(file: File): Promise<Attachment> {
  const form = new FormData()
  form.append('file', file)
  const csrf = document.cookie.split('; ').find((c) => c.startsWith('aura_csrf='))?.split('=')[1]
  const res = await fetch('/api/v1/media/attach', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'x-csrf-token': csrf ? decodeURIComponent(csrf) : '' },
    body: form,
  })
  const data = (await res.json().catch(() => null)) as (Attachment & { error?: { code: string; message: string } }) | null
  if (!res.ok || !data) throw new ApiError(res.status, data?.error?.code ?? 'upload_failed', data?.error?.message ?? 'Upload failed')
  return data
}

/** Message text sent to the model: the question, then each file in a clearly fenced block. */
export function composeMessage(text: string, files: Attachment[]): string {
  return (
    text +
    files.map((f) => `${OPEN}${f.name.replace(/"/g, "'")}">>>\n${f.text}${f.truncated ? '\n[file cut short]' : ''}\n${END}`).join('')
  )
}

/** Split a stored message back into the typed text and the attached file names. */
export function splitMessage(content: string): { text: string; files: { name: string; text: string }[] } {
  const files: { name: string; text: string }[] = []
  const re = /\n\n<<<AURA_FILE name="([^"]*)">>>\n([\s\S]*?)\n<<<END_FILE>>>/g
  const text = content.replace(re, (_m, name: string, body: string) => {
    files.push({ name, text: body })
    return ''
  })
  return { text, files }
}
