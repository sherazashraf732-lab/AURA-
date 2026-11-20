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
    <div role="region" aria-label="Cookies" className="fixed bottom-4 right-4 z-50 w-[min(22rem,calc(100%-2rem))] rounded-xl border border-border bg-surface p-4 text-sm shadow-lg">
      <p className="mb-1 font-semibold">Cookies</p>
      <p className="text-muted">We use only essential cookies to keep you signed in and secure. No tracking or ads.</p>
      <div className="mt-3 flex gap-2">
      <button
        type="button"
        className="rounded-lg bg-fg px-3 py-1.5 font-medium text-bg"
        onClick={() => {
          try {
            localStorage.setItem(KEY, '1')
          } catch {
            /* private mode */
          }
          setOpen(false)
        }}
      >
        Accept
      </button>
      <Link to="/cookies" className="rounded-lg border border-border px-3 py-1.5">Learn more</Link>
      </div>
    </div>
  )
}
