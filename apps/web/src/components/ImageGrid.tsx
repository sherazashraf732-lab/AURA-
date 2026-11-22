import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

type Img = { src: string; page: string; alt: string }

/** Photos AURA adds to an answer (```aura-images block). Hidden when nothing is found. */
export function ImageGrid({ query }: { query: string }) {
  const q = query.trim()
  const imgs = useQuery({ queryKey: ['images', q], queryFn: () => api<Img[]>(`/media/images?q=${encodeURIComponent(q)}`), enabled: !!q, staleTime: Infinity })
  if (!imgs.data?.length) return null
  return (
    <figure className="my-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {imgs.data.map((im) => (
          <a key={im.src} href={im.page} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-border">
            <img src={im.src} alt={im.alt} loading="lazy" className="aspect-[4/3] w-full object-cover" />
          </a>
        ))}
      </div>
      <figcaption className="mt-1 text-xs text-muted">Photos from Pixabay</figcaption>
    </figure>
  )
}
