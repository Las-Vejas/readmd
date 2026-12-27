import { afterEach, expect, it, vi } from 'vitest'
import worker from './index'

const env = { GITHUB_CLIENT_ID: 'id', GITHUB_APP_SLUG: 'readmd-test', GITHUB_CLIENT_SECRET: 'shh' }
const site = 'https://readmd.test'
const call = (method: string, path: string, headers: Record<string, string> = {}, e: object = env) =>
  worker.fetch(new Request(site + path, { method, headers }), e)
const post = (path: string, cookie = '', e: object = env) => call('POST', path, { Origin: site, Cookie: cookie }, e)
const cookies = (res: Response) => res.headers.getSetCookie()
const pair = (c: string) => c.split(';')[0]
const session = (s: object) => `__Host-readmd-session=${encodeURIComponent(JSON.stringify(s))}`

function github(...answers: object[]) {
  const calls: { url: string; body: any }[] = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)) })
    const next = answers.shift()
    if (!next) throw new Error('offline')
    return new Response(JSON.stringify(next))
  })
  return calls
}
afterEach(() => vi.unstubAllGlobals())

async function begin() {
  const res = await call('GET', '/auth/login')
  return { to: new URL(res.headers.get('Location')!), cookie: pair(cookies(res)[0]) }
}

it('signs in and hands the page a token but never the refresh token', async () => {
  const { to, cookie } = await begin()
  expect(to.origin + to.pathname).toBe('https://github.com/login/oauth/authorize')
  expect(to.searchParams.get('code_challenge_method')).toBe('S256')
  const calls = github({ access_token: 'acc', expires_in: 28800, refresh_token: 'ref' })
  const back = await call('GET', `/auth/callback?code=c&state=${to.searchParams.get('state')}`, { Cookie: cookie })
  expect(back.headers.get('Location')).toBe(`${site}/?github=connected`)
  expect(calls[0].body).toMatchObject({ code: 'c', client_secret: 'shh', code_verifier: cookie.split('.')[1] })
  const kept = cookies(back).find((c) => c.includes('session'))!
  expect(kept).toMatch(/HttpOnly; Secure; SameSite=Strict/)
  const text = await (await post('/auth/session', pair(kept))).text()
  expect(JSON.parse(text)).toMatchObject({ available: true, slug: 'readmd-test', token: 'acc' })
  expect(text).not.toMatch(/ref"|shh/)
})

it('rejects a callback this browser did not start', async () => {
  const { cookie } = await begin()
  const calls = github({ access_token: 'acc' })
  for (const [query, c] of [['code=c&state=wrong', cookie], ['code=c&state=', ''], ['code=c&state=undefined', '']]) {
    const res = await call('GET', `/auth/callback?${query}`, { Cookie: c })
    expect(res.headers.get('Location')).toBe(`${site}/?github=expired`)
  }
  expect(calls).toHaveLength(0)
  expect((await call('GET', '/auth/callback?error=access_denied')).headers.get('Location')).toBe(`${site}/?github=denied`)
})

it('renews an expiring token and saves the new refresh token', async () => {
  const calls = github({ access_token: 'new', expires_in: 28800, refresh_token: 'r2' })
  const res = await post('/auth/session', session({ access: 'old', expires: Date.now() + 1000, refresh: 'r1' }))
  expect((await res.json()).token).toBe('new')
  expect(calls[0].body).toMatchObject({ grant_type: 'refresh_token', refresh_token: 'r1' })
  expect(decodeURIComponent(cookies(res)[0])).toContain('"refresh":"r2"')
})

it('signs out on a dead refresh token, but not when GitHub is unreachable', async () => {
  const old = session({ access: 'old', expires: 1, refresh: 'r1' })
  github({ error: 'bad_refresh_token' })
  expect(cookies(await post('/auth/session', old))[0]).toContain('Max-Age=0')
  github()
  const down = await post('/auth/session', old)
  expect(down.status).toBe(502)
  expect(cookies(down)).toEqual([])
})

it('ignores other sites, and is off until configured', async () => {
  const c = session({ access: 'a', expires: null, refresh: null })
  expect((await call('POST', '/auth/session', { Origin: 'https://evil.test', Cookie: c })).status).toBe(403)
  expect((await call('POST', '/auth/session', { Cookie: c })).status).toBe(403)
  expect((await call('GET', '/auth/session', { Cookie: c })).status).toBe(404)
  expect(await (await post('/auth/session', c, {})).json()).toEqual({ available: false })
  expect((await call('GET', '/auth/login', {}, {})).status).toBe(404)
})

it('revokes the token when signing out', async () => {
  const calls = github({})
  const res = await post('/auth/logout', session({ access: 'a', expires: null, refresh: null }))
  expect(calls[0]).toMatchObject({ url: 'https://api.github.com/applications/id/token', body: { access_token: 'a' } })
  expect(cookies(res)[0]).toContain('Max-Age=0')
})
