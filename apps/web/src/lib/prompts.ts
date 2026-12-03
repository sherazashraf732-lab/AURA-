export interface QuickPrompt {
  id: string
  title: string
  text: string
  custom?: boolean
}

export const BUILT_IN_PROMPTS: QuickPrompt[] = [
  { id: 'cv', title: 'Write a CV', text: 'Write a one-page CV for me. Ask me for my experience, skills and education first, one question at a time.' },
  { id: 'code', title: 'Explain this code', text: 'Explain what this code does, step by step, and point out any bugs:\n\n' },
  { id: 'week', title: 'Plan my week', text: 'Help me plan my week. Ask what I need to get done, then give me a day-by-day plan.' },
  { id: 'email', title: 'Draft an email', text: 'Draft a short, polite email. To: \nAbout: \nTone: professional' },
  { id: 'summary', title: 'Summarise text', text: 'Summarise the following in 5 bullet points:\n\n' },
  { id: 'urdu', title: 'Translate to Urdu', text: 'Translate this into natural Urdu (اردو):\n\n' },
]

const KEY = 'aura.savedPrompts'

export function loadSavedPrompts(): QuickPrompt[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as QuickPrompt[]
    return Array.isArray(v) ? v.filter((p) => typeof p?.text === 'string').map((p) => ({ ...p, custom: true })) : []
  } catch {
    return []
  }
}

export function storeSavedPrompts(list: QuickPrompt[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 30)))
  } catch {
    /* storage blocked: favourites just won't persist */
  }
}

export function titleFrom(text: string): string {
  const first = text.trim().split('\n')[0]
  return first.length > 40 ? `${first.slice(0, 38)}…` : first
}
