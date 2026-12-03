/* AURA Python runner: Pyodide (CPython compiled to WebAssembly) inside a Web Worker.
   Code runs only in the visitor's browser sandbox: no server, no file system, no secrets. */
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/'
let ready = null

function boot() {
  if (!ready) {
    importScripts(PYODIDE + 'pyodide.js')
    ready = self.loadPyodide({ indexURL: PYODIDE })
  }
  return ready
}

const SETUP = `
import sys, io, base64
_aura_out = io.StringIO()
sys.stdout = _aura_out
sys.stderr = _aura_out
_aura_figs = []
try:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as _aura_plt
    def _aura_show(*a, **k):
        for n in _aura_plt.get_fignums():
            buf = io.BytesIO()
            _aura_plt.figure(n).savefig(buf, format="png", bbox_inches="tight", dpi=110)
            _aura_figs.append(base64.b64encode(buf.getvalue()).decode())
        _aura_plt.close("all")
    _aura_plt.show = _aura_show
except ImportError:
    pass
`

self.onmessage = async (e) => {
  const { id, code } = e.data
  try {
    const py = await boot()
    self.postMessage({ id, status: 'loading' })
    await py.loadPackagesFromImports(code)
    if (/matplotlib|pyplot/.test(code)) await py.loadPackage('matplotlib')
    py.runPython(SETUP)
    let error = null
    try {
      await py.runPythonAsync(code)
      py.runPython("if '_aura_plt' in globals() and _aura_plt.get_fignums(): _aura_show()")
    } catch (err) {
      error = String(err.message || err).split('\n').slice(-6).join('\n')
    }
    const output = py.runPython('_aura_out.getvalue()')
    const images = py.runPython('_aura_figs').toJs()
    self.postMessage({ id, status: 'done', output, images, error })
  } catch (err) {
    self.postMessage({ id, status: 'done', output: '', images: [], error: 'Python could not start: ' + (err.message || err) })
  }
}
