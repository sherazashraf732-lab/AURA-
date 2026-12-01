import { useState, type ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Check, Copy, Play } from 'lucide-react'
import { isPython, runPython, type RunResult } from '@/lib/python'
import { RunOutput } from './RunOutput'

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

function CodeBlock({ code, lang, children }: { code: string; lang?: string; children: ReactNode }) {
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<RunResult | null>(null)
  return (
    <div className="my-2 overflow-hidden rounded-lg border border-border bg-bg">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-1 text-[11px] text-muted">
        <span>{lang ?? 'code'}</span>
        <span className="flex items-center gap-1">
          {isPython(lang) ? (
            <button
              type="button"
              disabled={running}
              onClick={() => {
                setRunning(true)
                void runPython(code).then((r) => { setResult(r); setRunning(false) })
              }}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-surface-2 hover:text-fg disabled:opacity-60"
              aria-label="Run Python code"
            >
              <Play className="h-3.5 w-3.5" /> {running ? 'Running…' : 'Run'}
            </button>
          ) : null}
          <CopyButton text={code} label="Copy code" />
        </span>
      </div>
      <pre className="overflow-x-auto p-3 text-xs leading-relaxed">{children}</pre>
      {result ? <RunOutput result={result} /> : null}
    </div>
  )
}

/** Chat answer renderer: GitHub-style markdown (tables, lists, code). Raw HTML is never rendered. */
export default function Markdown({ text }: { text: string }) {
  return (
    <div className="aura-md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ children, href }) =>
            href?.startsWith('#') ? <a href={href}>{children}</a> : <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
          pre: ({ children }) => {
            const code = textOf(children).replace(/\n$/, '')
            const lang = /language-(\w+)/.exec(
              ((children as { props?: { className?: string } } | undefined)?.props?.className) ?? '',
            )?.[1]
            return <CodeBlock code={code} lang={lang}>{children}</CodeBlock>
          },
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  )
}
