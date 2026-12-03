export interface Attachment {
  name: string
  kind: string
  text: string
  truncated: boolean
}

const OPEN = '\n\n<<<AURA_FILE name="'
const END = '<<<END_FILE>>>'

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
