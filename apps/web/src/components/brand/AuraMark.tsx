import { useId } from 'react'
import { cn } from '@/lib/utils'

/** AURA mark: a warm halo with a hand-drawn "A" and a spark. Pure SVG. */
export function AuraMark({ size = 40, className }: { size?: number; animated?: boolean; className?: string }) {
  const id = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="AURA" className={cn('shrink-0', className)}>
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e08a5f" />
          <stop offset="100%" stopColor="#b8577a" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${id}g)`} />
      <circle cx="32" cy="32" r="25" fill="none" stroke="#fff" strokeOpacity="0.25" strokeWidth="1.5" />
      <path d="M20 46 L32 17 L44 46 M25.5 36 Q32 31.5 38.5 36" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M47 13 l1.6 3.6 3.6 1.6 -3.6 1.6 -1.6 3.6 -1.6 -3.6 -3.6 -1.6 3.6 -1.6z" fill="#fff" />
    </svg>
  )
}
