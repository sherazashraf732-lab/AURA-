// Free, in-browser voice: speech-to-text (Web Speech API) and text-to-speech (speechSynthesis).
// Nothing is sent to AURA's servers for this; browsers may use their own speech service.

interface Recognition {
  lang: string
  interimResults: boolean
  continuous: boolean
  start(): void
  stop(): void
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
}

type RecognitionCtor = new () => Recognition

function ctor(): RecognitionCtor | undefined {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

export const canListen = () => typeof window !== 'undefined' && !!ctor()
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window

/** Start dictation. Returns a stop function. */
export function listen(lang: string, onText: (finalText: string) => void, onEnd: (error?: string) => void): () => void {
  const C = ctor()
  if (!C) {
    onEnd('Voice input is not supported in this browser. Try Chrome or Edge.')
    return () => {}
  }
  const r = new C()
  r.lang = lang
  r.interimResults = false
  r.continuous = true
  r.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) onText(e.results[i][0].transcript)
  }
  r.onerror = (e) => onEnd(e.error === 'not-allowed' ? 'Microphone permission was denied.' : undefined)
  r.onend = () => onEnd()
  r.start()
  return () => r.stop()
}

/** Pick a speech language from the text itself: Urdu script reads in Urdu, the rest in English. */
export function speechLang(text: string): string {
  return /[؀-ۿ]/.test(text) ? 'ur-PK' : 'en-US'
}

function plain(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' (code) ')
    .replace(/[*_#>`~|]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
}

export function speak(text: string, onEnd: () => void): void {
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(plain(text))
  u.lang = speechLang(text)
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith(u.lang.slice(0, 2)))
  if (voice) u.voice = voice
  u.onend = onEnd
  u.onerror = onEnd
  window.speechSynthesis.speak(u)
}

export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel()
}
