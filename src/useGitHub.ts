import { useCallback, useEffect, useRef, useState } from 'react'
import { GitHubError, getLogin, listAppRepos, listRepos, type Repo } from './lib/github'

const TOKEN_KEY = 'readmd:github-token'

/** How we're connected: signed in through the GitHub App, or with a pasted token. */
export interface Connection { kind: 'app' | 'token'; login: string }

interface Session {
  available: boolean
  slug?: string
  token?: string | null
  expires?: number | null
}

// A pasted token is kept apart from projects, so it never ends up in a backup file.
function storedToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY) ?? ''
  } catch {
    return ''
  }
}

function storeToken(token: string, remember: boolean) {
  try {
    localStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem(TOKEN_KEY)
    if (token) (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token)
  } catch {
    // Without storage the connection just lasts until the page closes.
  }
}

/**
 * Ask our server for the signed-in session. Renewing a token cancels the one before it,
 * so tabs take turns: the second then gets the token the first one fetched.
 */
async function fetchSession(): Promise<Session> {
  const ask = async (): Promise<Session> => {
    const res = await fetch('/auth/session', { method: 'POST' })
    // Hosted without the server part, or running under plain Vite.
    if (res.status === 404 || res.status === 405) return { available: false }
    if (!res.ok) throw new GitHubError('couldn’t reach github to sign you in. try again in a moment.')
    return res.json().catch(() => ({ available: false }))
  }
  return navigator.locks ? navigator.locks.request('readmd-session', ask) : ask()
}

const RESULTS: Record<string, string> = {
  denied: 'you cancelled signing in on github.',
  expired: 'that sign-in took too long or was already used. try again.',
  failed: 'github couldn’t finish signing you in. try again.',
}

/** What the sign-in or install page sent us back with, if we just came from there. */
export const returned = new URLSearchParams(location.search).get('github')
if (returned) history.replaceState(null, '', location.pathname)

export function useGitHub() {
  const [connection, setConnection] = useState<Connection | null>(null)
  const [repos, setRepos] = useState<Repo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(RESULTS[returned ?? ''] ?? '')
  const [app, setApp] = useState<{ slug: string } | null>(null)
  const auth = useRef<{ kind: Connection['kind']; token: string; expires: number | null } | null>(null)
  const renewing = useRef<Promise<string> | null>(null)

  /** A token that's good for a while yet. Call it before each job rather than keeping one. */
  const getToken = useCallback(async () => {
    const now = auth.current
    if (!now) throw new GitHubError('you’re not signed in to github.')
    if (now.expires === null || now.expires - Date.now() > 5 * 60_000) return now.token
    renewing.current ??= fetchSession()
      .then((s) => {
        if (!s.token) {
          auth.current = null
          setConnection(null)
          throw new GitHubError('your github sign-in ran out. sign in again.')
        }
        auth.current = { kind: 'app', token: s.token, expires: s.expires ?? null }
        return s.token
      })
      .finally(() => { renewing.current = null })
    return renewing.current
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const token = await getToken()
      const kind = auth.current!.kind
      const [login, list] = await Promise.all([getLogin(token), kind === 'app' ? listAppRepos(token) : listRepos(token)])
      setConnection({ kind, login })
      setRepos(list)
      return true
    } catch (e) {
      setError((e as Error).message)
      // A rejected sign-in has to be redone; other trouble may pass.
      if ((e as GitHubError).status === 401) {
        auth.current = null
        setConnection(null)
      }
      return false
    } finally {
      setLoading(false)
    }
  }, [getToken])

  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    const start = async () => {
      let session: Session = { available: false }
      try {
        session = await fetchSession()
      } catch (e) {
        setError((e as Error).message)
      }
      if (session.available && session.slug) setApp({ slug: session.slug })
      const pasted = storedToken()
      if (session.token) {
        storeToken('', false)
        auth.current = { kind: 'app', token: session.token, expires: session.expires ?? null }
      } else if (pasted) auth.current = { kind: 'token', token: pasted, expires: null }
      if (auth.current) await load()
      else setLoading(false)
    }
    start()
  }, [load])

  return {
    connection, repos, loading, error, getToken,
    /** The GitHub App people can sign in with, if this copy of readmd has one. */
    app,
    connect: async (token: string, remember: boolean) => {
      auth.current = { kind: 'token', token, expires: null }
      if (await load()) storeToken(token, remember)
      else auth.current = null
    },
    refresh: load,
    disconnect: async () => {
      if (auth.current?.kind === 'app') {
        const res = await fetch('/auth/logout', { method: 'POST' }).catch(() => null)
        if (!res?.ok) return setError('couldn’t sign out. check your connection and try again.')
      }
      auth.current = null
      storeToken('', false)
      setConnection(null)
      setRepos([])
      setError('')
    },
  }
}

export type GitHub = ReturnType<typeof useGitHub>
