import { useState } from 'react'
import { Link } from 'react-router'

const KEY = 'aura_cookie_ok'

/** Essential-cookies notice; there are no optional cookies, so one OK button is enough. */
export function CookieNotice() {
  const [open, setOpen] = useState(() => {
    try {
      return !localStorage.getItem(KEY)
    } catch {
      return true
    }
  })
  if (!open) return null
  return (
    <div role="region" aria-label="Cookies" className="fixed inset-x-0 bottom-0 z-50 flex items-center justify-center gap-3 border-t border-border bg-surface px-4 py-2 text-xs text-muted">
      <span>AURA uses essential cookies only. <Link className="underline" to="/cookies">Cookie Policy</Link></span>
      <button
        type="button"
        className="rounded-md bg-fg px-3 py-1 font-medium text-bg"
        onClick={() => {
          try {
            localStorage.setItem(KEY, '1')
          } catch {
            /* private mode */
          }
          setOpen(false)
        }}
      >
        OK
      </button>
    </div>
  )
}
