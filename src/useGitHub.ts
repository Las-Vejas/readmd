import { useCallback, useEffect, useState } from 'react'
import { getLogin, listRepos, type Repo } from './lib/github'

const TOKEN_KEY = 'readmd:github-token'

export interface Connection { token: string; login: string }

// The token is kept apart from projects, so it never ends up in a backup file.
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

export function useGitHub() {
  const [connection, setConnection] = useState<Connection | null>(null)
  const [repos, setRepos] = useState<Repo[]>([])
  const [loading, setLoading] = useState(() => Boolean(storedToken()))
  const [error, setError] = useState('')

  const load = useCallback(async (token: string) => {
    setLoading(true)
    setError('')
    try {
      const [login, list] = await Promise.all([getLogin(token), listRepos(token)])
      setConnection({ token, login })
      setRepos(list)
      return true
    } catch (e) {
      setError((e as Error).message)
      return false
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const token = storedToken()
    if (token) load(token)
  }, [load])

  return {
    connection, repos, loading, error,
    connect: async (token: string, remember: boolean) => {
      if (await load(token)) storeToken(token, remember)
    },
    refresh: () => connection && load(connection.token),
    disconnect: () => {
      storeToken('', false)
      setConnection(null)
      setRepos([])
      setError('')
    },
  }
}

export type GitHub = ReturnType<typeof useGitHub>
