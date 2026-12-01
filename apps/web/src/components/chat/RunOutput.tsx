import type { RunResult } from '@/lib/python'

export function RunOutput({ result }: { result: RunResult }) {
  return (
    <div className="space-y-2 border-t border-border bg-surface-2/50 p-3 text-xs">
      {result.output ? <pre className="max-h-64 overflow-auto whitespace-pre-wrap">{result.output}</pre> : null}
      {result.images.map((b64, i) => (
        <img key={i} src={`data:image/png;base64,${b64}`} alt={`Chart ${i + 1}`} className="max-w-full rounded bg-white" />
      ))}
      {result.error ? <pre className="whitespace-pre-wrap text-danger">{result.error}</pre> : null}
      {!result.output && !result.images.length && !result.error ? <p className="text-muted">Ran with no output.</p> : null}
    </div>
  )
}
