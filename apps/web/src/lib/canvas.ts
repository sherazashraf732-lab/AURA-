export interface CanvasDoc {
  text: string
  kind: 'doc' | 'code'
  lang?: string
}

/** Picks what to open: a lone code block opens as code, anything else as a document. */
export function canvasFrom(markdown: string): CanvasDoc {
  const blocks = [...markdown.matchAll(/```(\w*)\n([\s\S]*?)```/g)]
  if (blocks.length === 1 && blocks[0][2].trim().length > markdown.replace(blocks[0][0], '').trim().length) {
    return { text: blocks[0][2].replace(/\n$/, ''), kind: 'code', lang: blocks[0][1] || undefined }
  }
  return { text: markdown, kind: 'doc' }
}

/** The model's reply to an edit request: keep only the code when the canvas holds code. */
export function revisedText(reply: string, doc: CanvasDoc): string {
  if (doc.kind === 'code') {
    const m = /```\w*\n([\s\S]*?)```/.exec(reply)
    if (m) return m[1].replace(/\n$/, '')
  }
  // Never let the request's own markers leak into the canvas.
  return reply.replace(/<<<AURA_FILE name="[^"]*">>>\n?|\n?<<<END_FILE>>>/g, '').trim()
}

export function canvasRequest(instruction: string, doc: CanvasDoc): string {
  const what = doc.kind === 'code' ? `${doc.lang ?? ''} code`.trim() : 'document'
  return `Revise the ${what} in the attached canvas. Change: ${instruction}\nReply with ONLY the full revised ${what}${doc.kind === 'code' ? ' in one code block' : ''}, with no explanation before or after.`
}

