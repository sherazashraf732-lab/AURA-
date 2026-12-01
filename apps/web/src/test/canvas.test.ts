import { describe, expect, it } from 'vitest'
import { canvasFrom, canvasRequest, revisedText } from '@/lib/canvas'
import { isPython } from '@/lib/python'

describe('canvas', () => {
  it('opens a lone code block as code and prose as a document', () => {
    expect(canvasFrom('Here:\n```python\nprint(1)\nprint(2)\n```')).toEqual({ text: 'print(1)\nprint(2)', kind: 'code', lang: 'python' })
    expect(canvasFrom('# Title\n\nA long paragraph of text.').kind).toBe('doc')
  })

  it('keeps only the code from an edit reply when editing code', () => {
    const doc = { text: 'x = 1', kind: 'code' as const, lang: 'python' }
    expect(revisedText('Sure!\n```python\nx = 2\n```\nDone', doc)).toBe('x = 2')
    expect(revisedText('  New text  ', { text: 'old', kind: 'doc' })).toBe('New text')
    expect(canvasRequest('rename x', doc)).toContain('python code')
  })

  it('recognises python code blocks', () => {
    expect(isPython('py') && isPython('Python') && !isPython('js') && !isPython(undefined)).toBe(true)
  })
})
