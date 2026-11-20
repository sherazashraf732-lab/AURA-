import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import { AuraMark } from '@/components/brand/AuraMark'

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <main className="flex min-h-full bg-bg items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="w-full max-w-sm"
      >
        <Link to="/" className="mb-8 flex justify-center" aria-label="AURA home">
          <AuraMark size={48} />
        </Link>
        <h1 className="text-center font-serif text-3xl font-normal">{title}</h1>
        {subtitle ? <p className="mt-2 text-center text-sm text-muted">{subtitle}</p> : null}
        <div className="mt-6">{children}</div>
      </motion.div>
    </main>
  )
}
