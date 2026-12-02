import { useState, type ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import { Play } from 'lucide-react'
import remarkGfm from 'remark-gfm'
import { FileCard } from '@/components/FileCard'
import { ImageGrid } from '@/components/ImageGrid'
import { CopyButton } from '@/components/CopyButton'
import { RunOutput } from '@/components/chat/RunOutput'
import { isPython, runPython, type RunResult } from '@/lib/python'

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (node && typeof node === 'object' && 'props' in node) return textOf((node as { props: { children?: ReactNode } }).props.children)
  return ''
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

/** Renders AI replies as formatted text (headings, lists, tables, code). Raw HTML is never rendered.
 *  A ```aura-file block becomes a downloadable, editable file card. */
export function Markdown({ text }: { text: string }) {
  return (
    <div className="aura-md" dir="auto">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ children, href }) =>
            href?.startsWith('#') ? <a href={href}>{children}</a> : <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
          pre: ({ children, node }) => {
            const code = node?.children[0]
            const cls = code && 'properties' in code ? String((code.properties as { className?: string[] }).className ?? '') : ''
            if (cls.includes('language-aura-images') && code && 'children' in code) {
              return <ImageGrid query={code.children.map((c) => ('value' in c ? c.value : '')).join('')} />
            }
            if (cls.includes('language-aura-file') && code && 'children' in code) {
              const raw = code.children.map((c) => ('value' in c ? c.value : '')).join('')
              return <FileCard raw={raw} />
            }
            const lang = /language-([\w-]+)/.exec(cls)?.[1]
            return <CodeBlock code={textOf(children).replace(/\n$/, '')} lang={lang}>{children}</CodeBlock>
          },
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  )
}
