import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

/** Renders AI replies as formatted text (headings, lists, tables, code). Raw HTML is never rendered. */
export function Markdown({ text }: { text: string }) {
  return (
    <div className="aura-md" dir="auto">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
    </div>
  )
}
