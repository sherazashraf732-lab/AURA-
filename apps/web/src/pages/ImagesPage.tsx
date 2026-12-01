import { useState, type FormEvent } from 'react'
import { Download, ImagePlus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Alert, Textarea } from '@/components/ui/form'
import { Spinner } from '@/components/ui/card'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { cn } from '@/lib/utils'

// Free image generation through Pollinations.ai (open source, no API key). The prompt goes
// from the browser straight to Pollinations; AURA's servers never see it.
const SIZES = {
  square: { label: 'Square', w: 1024, h: 1024 },
  portrait: { label: 'Portrait', w: 768, h: 1152 },
  landscape: { label: 'Landscape', w: 1152, h: 768 },
} as const
type SizeKey = keyof typeof SIZES

interface GenImage {
  id: string
  prompt: string
  url: string
  size: SizeKey
}

const KEY = 'aura.images'
const load = (): GenImage[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as GenImage[]
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}
const store = (list: GenImage[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 24)))
  } catch {
    /* storage blocked */
  }
}

export function imageUrl(prompt: string, size: SizeKey, seed: number): string {
  const { w, h } = SIZES[size]
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${w}&height=${h}&seed=${seed}&nologo=true&safe=true`
}

export function ImagesPage() {
  const { me, refresh } = useAuth()
  const [prompt, setPrompt] = useState('')
  const [size, setSize] = useState<SizeKey>('square')
  const [images, setImages] = useState<GenImage[]>(load)
  const [loading, setLoading] = useState<Record<string, boolean>>({})
  const [failed, setFailed] = useState<Record<string, boolean>>({})
  const consented = !!me?.provider_consent_at

  const generate = (e: FormEvent) => {
    e.preventDefault()
    const p = prompt.trim()
    if (!p) return
    const img: GenImage = { id: crypto.randomUUID(), prompt: p, size, url: imageUrl(p, size, Math.floor(Math.random() * 1e9)) }
    const next = [img, ...images]
    setImages(next)
    store(next)
    setLoading((l) => ({ ...l, [img.id]: true }))
  }

  const save = async (img: GenImage) => {
    const blob = await fetch(img.url).then((r) => r.blob())
    const url = URL.createObjectURL(blob)
    const a = Object.assign(document.createElement('a'), { href: url, download: `aura-${img.prompt.slice(0, 40).replace(/[^\p{L}\p{N}]+/gu, '-')}.jpg` })
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-8">
      <h1 className="text-2xl font-semibold">Image Studio</h1>
      {!consented ? (
        <Alert tone="info">
          Your description is sent to Pollinations.ai, a free external image service, to make the picture.{' '}
          <button
            type="button"
            className="font-medium text-primary-strong underline"
            onClick={() => void api('/auth/me', { method: 'PATCH', json: { provider_consent: true } }).then(refresh)}
          >
            I understand and agree
          </button>
        </Alert>
      ) : null}
      <form onSubmit={generate} className="space-y-3">
        <Textarea
          aria-label="Describe the image"
          placeholder="Describe the image, e.g. a lantern-lit street in Lahore at night, watercolour"
          rows={3}
          maxLength={1000}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) generate(e)
          }}
        />
        <div className="flex flex-wrap items-center gap-2">
          {(Object.keys(SIZES) as SizeKey[]).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={size === k}
              onClick={() => setSize(k)}
              className={cn('rounded-lg border px-3 py-1.5 text-sm', size === k ? 'border-primary bg-primary/15 text-fg' : 'border-border text-muted hover:text-fg')}
            >
              {SIZES[k].label}
            </button>
          ))}
          <Button type="submit" className="ml-auto" disabled={!prompt.trim() || !consented}>
            <ImagePlus className="h-4 w-4" /> Generate
          </Button>
        </div>
      </form>
      {images.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Generated images">
          {images.map((img) => (
            <li key={img.id} className="overflow-hidden rounded-xl border border-border bg-surface">
              <div className="relative flex aspect-square items-center justify-center bg-bg">
                {loading[img.id] ? <div className="absolute"><Spinner label="Generating image" /></div> : null}
                {failed[img.id] ? (
                  <p className="p-4 text-center text-sm text-muted">The image service is busy. Try again in a minute.</p>
                ) : (
                  <img
                    src={img.url}
                    alt={img.prompt}
                    loading="lazy"
                    className={cn('h-full w-full object-contain transition-opacity', loading[img.id] ? 'opacity-0' : 'opacity-100')}
                    onLoad={() => setLoading((l) => ({ ...l, [img.id]: false }))}
                    onError={() => {
                      setLoading((l) => ({ ...l, [img.id]: false }))
                      setFailed((f) => ({ ...f, [img.id]: true }))
                    }}
                  />
                )}
              </div>
              <div className="flex items-start gap-2 p-3">
                <p className="line-clamp-2 flex-1 text-xs text-muted">{img.prompt}</p>
                <Button variant="ghost" size="icon" aria-label="Download image" onClick={() => void save(img)}><Download className="h-4 w-4" /></Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Remove image"
                  onClick={() => {
                    const next = images.filter((x) => x.id !== img.id)
                    setImages(next)
                    store(next)
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
