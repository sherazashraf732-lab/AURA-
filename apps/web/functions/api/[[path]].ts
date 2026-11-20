// Cloudflare Pages Function: forwards /api/* to the AURA backend so the site and API share one
// origin (session cookies and CSRF stay same-site). Set API_ORIGIN in the Pages project settings.
interface Env {
  API_ORIGIN: string
}

export const onRequest = async ({ request, env }: { request: Request; env: Env }) => {
  if (!env.API_ORIGIN) return new Response('API_ORIGIN is not configured', { status: 500 })
  const url = new URL(request.url)
  const target = new URL(url.pathname + url.search, env.API_ORIGIN)
  return fetch(new Request(target.toString(), request))
}
