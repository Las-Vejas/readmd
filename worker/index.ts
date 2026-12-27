/**
 * Signs people in with the readmd GitHub App. Only /auth/* reaches this code; the site
 * itself is static files. Nothing is stored or logged here: the session is an HttpOnly
 * cookie in the person's own browser, and READMEs go straight from there to GitHub.
 */
export interface Env {
  GITHUB_CLIENT_ID?: string
  GITHUB_APP_SLUG?: string
  GITHUB_CLIENT_SECRET?: string
}

interface Session {
  access: string
  /** When the access token stops working, in ms; null if it never does. */
  expires: number | null
  refresh: string | null
}

const SESSION = '__Host-readmd-session'
const FLOW = '__Host-readmd-signin'
const HALF_YEAR = 15_552_000
/** Renew a little early, so a token can't run out in the middle of a job. */
const MARGIN = 10 * 60_000

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)))

const setCookie = (name: string, value: string, maxAge: number, sameSite: 'Lax' | 'Strict') =>
  `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=${sameSite}`

function getCookie(request: Request, name: string) {
  for (const part of (request.headers.get('Cookie') ?? '').split(/;\s*/))
    if (part.startsWith(`${name}=`)) return part.slice(name.length + 1)
  return ''
}

const writeSession = (s: Session) => setCookie(SESSION, encodeURIComponent(JSON.stringify(s)), HALF_YEAR, 'Strict')

function readSession(request: Request): Session | null {
  try {
    const s = JSON.parse(decodeURIComponent(getCookie(request, SESSION)))
    return typeof s?.access === 'string' ? s : null
  } catch {
    return null
  }
}

function reply(body: unknown, status = 200, cookies: string[] = []) {
  const headers = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
  for (const c of cookies) headers.append('Set-Cookie', c)
  return new Response(JSON.stringify(body), { status, headers })
}

function redirect(to: string, cookies: string[] = []) {
  const headers = new Headers({ Location: to, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' })
  for (const c of cookies) headers.append('Set-Cookie', c)
  return new Response(null, { status: 302, headers })
}

/** Trade a sign-in code or refresh token for a session. Null if GitHub turns it down. */
async function exchange(env: Env, params: Record<string, string>): Promise<Session | null> {
  const res = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'readmd' },
    body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, ...params }),
  })
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`)
  // GitHub reports a bad code or refresh token as a 200 with an error field.
  const data = (await res.json()) as { access_token?: string; expires_in?: number; refresh_token?: string }
  if (!data.access_token) return null
  return {
    access: data.access_token,
    expires: data.expires_in ? Date.now() + data.expires_in * 1000 : null,
    refresh: data.refresh_token ?? null,
  }
}

async function login(url: URL, env: Env) {
  const state = random()
  const verifier = random()
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  const to = new URL('https://github.com/login/oauth/authorize')
  to.search = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID!,
    redirect_uri: `${url.origin}/auth/callback`,
    state,
    code_challenge: base64url(new Uint8Array(digest)),
    code_challenge_method: 'S256',
  }).toString()
  // Lax, because the browser comes back here from github.com.
  return redirect(to.href, [setCookie(FLOW, `${state}.${verifier}`, 600, 'Lax')])
}

async function callback(request: Request, url: URL, env: Env) {
  const done = (result: string, cookies: string[] = []) =>
    redirect(`${url.origin}/?github=${result}`, [setCookie(FLOW, '', 0, 'Lax'), ...cookies])
  if (url.searchParams.has('error')) return done(url.searchParams.get('error') === 'access_denied' ? 'denied' : 'failed')
  const [state, verifier] = getCookie(request, FLOW).split('.')
  const code = url.searchParams.get('code')
  if (!code || !state || !verifier || state !== url.searchParams.get('state')) return done('expired')
  try {
    const session = await exchange(env, { code, code_verifier: verifier, redirect_uri: `${url.origin}/auth/callback` })
    return session ? done('connected', [writeSession(session)]) : done('expired')
  } catch {
    return done('failed')
  }
}

/** Whether sign-in is set up here and, if this browser is signed in, a working access token. */
async function current(request: Request, env: Env) {
  const app = { available: true, slug: env.GITHUB_APP_SLUG }
  const session = readSession(request)
  if (!session) return reply({ ...app, token: null })
  if (session.expires === null || session.expires - Date.now() > MARGIN)
    return reply({ ...app, token: session.access, expires: session.expires })
  if (!session.refresh) return reply({ ...app, token: null }, 200, [setCookie(SESSION, '', 0, 'Strict')])
  try {
    const next = await exchange(env, { grant_type: 'refresh_token', refresh_token: session.refresh })
    if (!next) return reply({ ...app, token: null }, 200, [setCookie(SESSION, '', 0, 'Strict')])
    return reply({ ...app, token: next.access, expires: next.expires }, 200, [writeSession(next)])
  } catch {
    // GitHub is unreachable. Keep the session, so a later try can still renew it.
    return reply({ ...app, token: null, error: true }, 502)
  }
}

async function logout(request: Request, env: Env) {
  const session = readSession(request)
  if (session)
    await fetch(`https://api.github.com/applications/${env.GITHUB_CLIENT_ID}/token`, {
      method: 'DELETE',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Basic ${btoa(`${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`)}`,
        'Content-Type': 'application/json',
        'User-Agent': 'readmd',
      },
      body: JSON.stringify({ access_token: session.access }),
    }).catch(() => null)
  return reply({}, 200, [setCookie(SESSION, '', 0, 'Strict')])
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    const route = `${request.method} ${url.pathname}`
    const ready = Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET && env.GITHUB_APP_SLUG)

    // These hand out or end a session, so only our own page may call them.
    if (request.method === 'POST' && request.headers.get('Origin') !== url.origin) return reply({}, 403)
    if (route === 'POST /auth/session') return ready ? current(request, env) : reply({ available: false })
    if (ready && route === 'POST /auth/logout') return logout(request, env)
    if (ready && route === 'GET /auth/login') return login(url, env)
    if (ready && route === 'GET /auth/callback') return callback(request, url, env)
    return new Response('Not found', { status: 404 })
  },
}
