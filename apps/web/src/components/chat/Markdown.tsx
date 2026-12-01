import { useState, type ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Check, Copy } from 'lucide-react'

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (node && typeof node === 'object' && 'props' in node) return textOf((node as { props: { children?: ReactNode } }).props.children)
  return ''
}

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => void navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500) })}
      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted hover:bg-surface-2 hover:text-fg"
    >
      {done ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {done ? 'Copied' : null}
    </button>
  )
}

/** Chat answer renderer: GitHub-style markdown (tables, lists, code). Raw HTML is never rendered. */
export default function Markdown({ text }: { text: string }) {
  return (
    <div className="aura-md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ children, href }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
          pre: ({ children }) => {
            const code = textOf(children).replace(/\n$/, '')
            const lang = /language-(\w+)/.exec(
              ((children as { props?: { className?: string } } | undefined)?.props?.className) ?? '',
            )?.[1]
            return (
              <div className="my-2 overflow-hidden rounded-lg border border-border bg-bg">
                <div className="flex items-center justify-between border-b border-border px-3 py-1 text-[11px] text-muted">
                  <span>{lang ?? 'code'}</span>
                  <CopyButton text={code} label="Copy code" />
                </div>
                <pre className="overflow-x-auto p-3 text-xs leading-relaxed">{children}</pre>
              </div>
            )
          },
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  )
}
