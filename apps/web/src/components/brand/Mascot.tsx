import { useId } from 'react'
import { cn } from '@/lib/utils'

/** AURA's mascot: a small violet creature with a teal scarf. Pure SVG, scales cleanly. */
export function Mascot({ size = 150, className }: { size?: number; className?: string }) {
  const id = useId()
  const body = `${id}b`
  const ear = `${id}e`
  const scarf = `${id}s`
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" role="img" aria-label="AURA mascot" className={cn('shrink-0', className)}>
      <defs>
        <linearGradient id={body} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#8d7bff" />
          <stop offset="55%" stopColor="#5b49e6" />
          <stop offset="100%" stopColor="#3f2fb8" />
        </linearGradient>
        <linearGradient id={ear} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#a596ff" />
          <stop offset="100%" stopColor="#4a38cf" />
        </linearGradient>
        <linearGradient id={scarf} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#3fd6d0" />
          <stop offset="100%" stopColor="#1fa7b8" />
        </linearGradient>
      </defs>
      <ellipse cx="100" cy="188" rx="34" ry="5" fill="#4a38cf" opacity="0.12" />
      {/* tail */}
      <path d="M118 160 C150 168 160 150 150 136 C146 130 140 134 144 140 C150 150 136 158 118 152 Z" fill={`url(#${body})`} />
      {/* ears */}
      <path d="M70 70 C44 52 30 26 34 8 C52 18 74 36 86 58 Z" fill={`url(#${ear})`} />
      <path d="M130 70 C156 52 170 26 166 8 C148 18 126 36 114 58 Z" fill={`url(#${ear})`} />
      <path d="M68 62 C52 48 44 32 44 22 C56 30 70 44 78 56 Z" fill="#c4baff" opacity="0.45" />
      <path d="M132 62 C148 48 156 32 156 22 C144 30 130 44 122 56 Z" fill="#c4baff" opacity="0.45" />
      {/* arms */}
      <path d="M76 124 C60 128 46 124 38 114 C36 110 40 108 44 110 C52 116 62 116 74 112 Z" fill={`url(#${body})`} />
      <path d="M124 124 C140 128 154 124 162 114 C164 110 160 108 156 110 C148 116 138 116 126 112 Z" fill={`url(#${body})`} />
      {/* body */}
      <path d="M78 116 C74 140 76 166 86 176 L96 176 L98 164 L102 164 L104 176 L114 176 C124 166 126 140 122 116 Z" fill={`url(#${body})`} />
      {/* head */}
      <path d="M100 42 C132 42 148 64 146 88 C144 110 126 122 100 122 C74 122 56 110 54 88 C52 64 68 42 100 42 Z" fill={`url(#${body})`} />
      <path d="M100 30 L106 48 L94 48 Z" fill="#7a67ff" />
      {/* eyes */}
      <ellipse cx="84" cy="84" rx="9" ry="11" fill="#fff" />
      <ellipse cx="116" cy="84" rx="9" ry="11" fill="#fff" />
      <ellipse cx="85.5" cy="86" rx="5.5" ry="7" fill="#1b1640" />
      <ellipse cx="114.5" cy="86" rx="5.5" ry="7" fill="#1b1640" />
      <circle cx="87.5" cy="83" r="2" fill="#fff" />
      <circle cx="116.5" cy="83" r="2" fill="#fff" />
      <path d="M94 102 Q100 107 106 102" fill="none" stroke="#1b1640" strokeWidth="2.4" strokeLinecap="round" />
      {/* scarf */}
      <path d="M70 114 C88 124 112 124 130 114 L132 124 C112 134 88 134 68 124 Z" fill={`url(#${scarf})`} />
      <path d="M112 126 L122 150 L110 148 L104 128 Z" fill="#22b3be" />
    </svg>
  )
}
