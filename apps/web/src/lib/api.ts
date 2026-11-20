export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

function readCookie(name: string): string | undefined {
  return document.cookie
    .split('; ')
    .find((c) => c.startsWith(`${name}=`))
    ?.split('=')[1]
}

const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/** Make sure the CSRF cookie exists before a state-changing request (first visit, slow network). */
export async function ensureCsrf(force = false): Promise<void> {
  if (!force && readCookie('aura_csrf')) return
  await fetch('/api/v1/auth/csrf', { credentials: 'same-origin' })
}

/** JSON fetch against the same-origin API. Session cookie is HTTP-only; CSRF token is double-submit. */
export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}, retried = false): Promise<T> {
  const method = (init.method ?? (init.json !== undefined ? 'POST' : 'GET')).toUpperCase()
  const headers = new Headers(init.headers)
  if (init.json !== undefined) headers.set('content-type', 'application/json')
  if (UNSAFE.has(method)) {
    await ensureCsrf()
    const csrf = readCookie('aura_csrf')
    if (csrf) headers.set('x-csrf-token', decodeURIComponent(csrf))
  }
  const res = await fetch(`/api/v1${path}`, {
    ...init,
    method,
    headers,
    credentials: 'same-origin',
    body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
  })
  if (res.status === 204) return undefined as T
  const data: unknown = await res.json().catch(() => null)
  if (res.status === 403 && UNSAFE.has(method) && !retried && (data as { error?: { code?: string } } | null)?.error?.code === 'csrf_failed') {
    await ensureCsrf(true) // token rotated or cookie missing: fetch a fresh one and retry once
    return api<T>(path, init, true)
  }
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string; details?: unknown } } | null)
      ?.error
    throw new ApiError(res.status, err?.code ?? `http_${res.status}`, err?.message ?? res.statusText, err?.details)
  }
  return data as T
}
