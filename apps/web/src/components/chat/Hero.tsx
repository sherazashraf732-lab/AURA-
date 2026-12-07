import type { ReactNode } from 'react'
import { Mascot } from '@/components/brand/Mascot'

/** Empty-chat hero from the design: floating mascot and the big question. */
export function Hero({ title = 'How can I help you today?', children }: { title?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center text-center">
      <Mascot size={150} className="aura-float mb-4" />
      <h1 className="mb-6 text-3xl font-medium tracking-tight text-fg md:text-[2.6rem]">{title}</h1>
      {children}
    </div>
  )
}

/** Quick-action chip row under the input (design style). */
export function Chips({ items, onPick }: { items: [string, string][]; onPick: (prompt: string) => void }) {
  return (
    <div className="mt-4 flex flex-wrap justify-center gap-2">
      {items.map(([label, prompt]) => (
        <button key={label} type="button" onClick={() => onPick(prompt)} className="aura-pill rounded-xl px-3 py-1.5 text-sm text-fg hover:bg-white">
          {label}
        </button>
      ))}
    </div>
  )
}
