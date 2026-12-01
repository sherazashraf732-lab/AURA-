import { describe, expect, it } from 'vitest'
import { composeMessage, splitMessage } from '@/lib/attachments'

describe('chat attachments', () => {
  it('round-trips typed text and attached files', () => {
    const msg = composeMessage('Summarise this', [
      { name: 'a.txt', kind: 'txt', text: 'hello\nworld', truncated: false },
      { name: 'b "x".pdf', kind: 'pdf', text: 'page', truncated: true },
    ])
    const { text, files } = splitMessage(msg)
    expect(text).toBe('Summarise this')
    expect(files.map((f) => f.name)).toEqual(['a.txt', "b 'x'.pdf"])
    expect(files[0].text).toBe('hello\nworld')
    expect(files[1].text).toContain('[file cut short]')
  })
})
