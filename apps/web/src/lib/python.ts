export interface RunResult {
  output: string
  images: string[] // base64 PNG charts from matplotlib
  error: string | null
}

let worker: Worker | null = null
let seq = 0
const pending = new Map<number, (r: RunResult) => void>()

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker('/python-worker.js')
    worker.onmessage = (e: MessageEvent<{ id: number; status: string } & RunResult>) => {
      if (e.data.status !== 'done') return
      pending.get(e.data.id)?.(e.data)
      pending.delete(e.data.id)
    }
  }
  return worker
}

/** Run Python in the browser. The first run downloads Python (about 10 MB) and takes a few seconds. */
export function runPython(code: string, timeoutMs = 60_000): Promise<RunResult> {
  const id = ++seq
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      // A runaway loop cannot be interrupted, so the worker is replaced.
      worker?.terminate()
      worker = null
      pending.clear()
      resolve({ output: '', images: [], error: `Stopped after ${timeoutMs / 1000} seconds.` })
    }, timeoutMs)
    pending.set(id, (r) => {
      clearTimeout(timer)
      resolve(r)
    })
    getWorker().postMessage({ id, code })
  })
}

export const isPython = (lang?: string) => !!lang && /^(py|python|python3)$/i.test(lang)
