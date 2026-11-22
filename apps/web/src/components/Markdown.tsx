import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { FileCard } from '@/components/FileCard'
import { ImageGrid } from '@/components/ImageGrid'

/** Renders AI replies as formatted text (headings, lists, tables, code). Raw HTML is never rendered.
 *  A ```aura-file block becomes a downloadable, editable file card. */
export function Markdown({ text }: { text: string }) {
  return (
    <div className="aura-md" dir="auto">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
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
            return <pre>{children}</pre>
          },
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  )
}
