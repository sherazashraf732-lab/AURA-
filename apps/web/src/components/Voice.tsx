import { useRef, useState } from 'react'
import { Mic, Square, Volume2 } from 'lucide-react'

type Rec = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void }
const SR = (window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }).SpeechRecognition
  ?? (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition

/** Speak a prompt with the browser's free speech recognition (hidden where unsupported). */
export function MicButton({ onText }: { onText: (t: string) => void }) {
  const [on, setOn] = useState(false)
  const rec = useRef<Rec | null>(null)
  if (!SR) return null
  function toggle() {
    if (on) return rec.current?.stop()
    const r = new SR!()
    r.lang = navigator.language || 'en-US'
    r.interimResults = false
    r.continuous = false
    r.onresult = (e) => onText(Array.from(e.results).map((x) => x[0].transcript).join(' '))
    r.onend = r.onerror = () => setOn(false)
    rec.current = r
    setOn(true)
    r.start()
  }
  return (
    <button type="button" onClick={toggle} aria-label={on ? 'Stop listening' : 'Speak your message'} aria-pressed={on} className={`grid h-9 w-9 place-items-center rounded-lg border border-border ${on ? 'bg-primary text-primary-fg' : 'text-muted hover:text-fg'}`}>
      {on ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
    </button>
  )
}

/** "just now", "5 minutes ago", "2 hours ago", "3 days ago". */
export function timeAgo(iso?: string): string {
  if (!iso) return 'just now'
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  const [n, u] = s < 60 ? [0, ''] : s < 3600 ? [Math.floor(s / 60), 'minute'] : s < 86400 ? [Math.floor(s / 3600), 'hour'] : [Math.floor(s / 86400), 'day']
  return n === 0 ? 'just now' : `${n} ${u}${n > 1 ? 's' : ''} ago`
}

/** Read an answer aloud with the browser's free text-to-speech. */
export function SpeakButton({ text }: { text: string }) {
  const [on, setOn] = useState(false)
  if (!('speechSynthesis' in window)) return null
  function toggle() {
    speechSynthesis.cancel()
    if (on) return setOn(false)
    const plain = text.replace(/```[\s\S]*?```/g, ' ').replace(/[#*_`|>]/g, '').replace(/\[(.*?)\]\(.*?\)/g, '$1')
    const u = new SpeechSynthesisUtterance(plain)
    u.lang = /[؀-ۿ]/.test(plain) ? 'ur-PK' : navigator.language || 'en-US'
    u.onend = u.onerror = () => setOn(false)
    setOn(true)
    speechSynthesis.speak(u)
  }
  return (
    <button type="button" onClick={toggle} aria-label={on ? 'Stop reading' : 'Read aloud'} className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-muted hover:bg-surface-2 hover:text-fg">
      {on ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
    </button>
  )
}
