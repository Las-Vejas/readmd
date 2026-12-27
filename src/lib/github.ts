import type { GitHubSource } from './project'
import { TOOL_FILE } from './tools'

const API = 'https://api.github.com'
export const BRANCH_PREFIX = 'readmd/'

export const TOKEN_URL =
  'https://github.com/settings/personal-access-tokens/new?name=readmd&description=Update+README+headers&expires_in=90&contents=write&pull_requests=write'

export interface Repo {
  fullName: string
  name: string
  description: string
  private: boolean
}

export class GitHubError extends Error {
  constructor(message: string, readonly status = 0) {
    super(message)
  }
}

/** The README on GitHub isn't the one we pulled, so writing would lose someone's edit. */
export class ConflictError extends GitHubError {}

function explain(status: number, message: string, headers: Headers) {
  if (status === 401) return 'github rejected the sign-in. it may have expired or been revoked.'
  if (status === 429 || (status === 403 && (headers.get('x-ratelimit-remaining') === '0' || /rate limit/i.test(message))))
    return 'github’s rate limit was reached. wait a while, then try again.'
  if (status === 403) return 'readmd isn’t allowed to do this. it needs write access to contents and pull requests on this repo.'
  if (status === 404) return 'not found. the repo may be gone, or readmd can’t see it.'
  return `github said: ${message || status}`
}

type Json = any

async function request(token: string, path: string, init: { method?: string; body?: unknown } = {}) {
  let res: Response
  try {
    res = await fetch(API + path, {
      method: init.method ?? 'GET',
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      // GitHub lets browsers cache reads for a minute, which would hide our own pushes.
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
    })
  } catch {
    throw new GitHubError('couldn’t reach github. check your connection.')
  }
  const data: Json = await res.json().catch(() => null)
  if (!res.ok) throw new GitHubError(explain(res.status, data?.message ?? '', res.headers), res.status)
  return data
}

/** Null instead of an error when the thing doesn't exist. */
const optional = (promise: Promise<Json>) =>
  promise.catch((e) => {
    if (e instanceof GitHubError && e.status === 404) return null
    throw e
  })

const escapePath = (path: string) => path.split('/').map(encodeURIComponent).join('/')

export async function getLogin(token: string): Promise<string> {
  return (await request(token, '/user')).login
}

/** Every repo the token can write to, most recently pushed first. */
export async function listRepos(token: string): Promise<Repo[]> {
  const repos: Repo[] = []
  for (let page = 1; ; page++) {
    const batch: Json[] = await request(token, `/user/repos?per_page=100&sort=pushed&page=${page}`)
    repos.push(...writable(batch))
    if (batch.length < 100) return repos
  }
}

const writable = (batch: Json[]): Repo[] =>
  batch
    .filter((r) => r.permissions?.push && !r.archived)
    .map((r) => ({ fullName: r.full_name, name: r.name, description: r.description ?? '', private: r.private }))

/** The same, when signed in through the GitHub App: only repos it has been installed on. */
export async function listAppRepos(token: string): Promise<Repo[]> {
  const found: { repo: Repo; pushed: string }[] = []
  const { installations } = await request(token, '/user/installations?per_page=100')
  for (const { id, suspended_at } of installations) {
    if (suspended_at) continue
    for (let page = 1; ; page++) {
      const { repositories } = await request(token, `/user/installations/${id}/repositories?per_page=100&page=${page}`)
      const pushed = new Map<string, string>(repositories.map((r: Json) => [r.full_name, r.pushed_at ?? '']))
      for (const repo of writable(repositories)) found.push({ repo, pushed: pushed.get(repo.fullName)! })
      if (repositories.length < 100) break
    }
  }
  return found.sort((a, b) => b.pushed.localeCompare(a.pushed)).map((f) => f.repo)
}

export interface PulledReadme {
  path: string
  /** Git blob id, or null if the repo has no README. */
  sha: string | null
  text: string
}

export async function pullReadme(token: string, fullName: string): Promise<PulledReadme> {
  const file = await optional(request(token, `/repos/${fullName}/readme`))
  if (!file) return { path: 'README.md', sha: null, text: '' }
  if (!/\.(md|markdown)$/i.test(file.path)) throw new GitHubError(`its readme is ${file.path}, and readmd only edits markdown.`)
  if (file.encoding !== 'base64') throw new GitHubError('its readme is too large to edit here.')
  const bytes = Uint8Array.from(atob(file.content.replace(/\s/g, '')), (c) => c.charCodeAt(0))
  return { path: file.path, sha: file.sha, text: new TextDecoder().decode(bytes) }
}

export interface Outgoing {
  readme: string
  /** Images by file name within `assets`. */
  images: Record<string, string>
}
export type SendMode = 'push' | 'pr'
export interface Sent {
  kind: 'unchanged' | 'pushed' | 'pr'
  /** The commit or pull request. */
  url: string
  /** Blob id of the README as it now is on that branch. */
  sha: string | null
}

/**
 * Commit the README and its images to the default branch, or to a pull request.
 * An open readmd pull request gets another commit rather than a second one being opened.
 */
export async function sendReadme(token: string, source: GitHubSource, files: Outgoing, mode: SendMode): Promise<Sent> {
  const repo = `/repos/${source.repo}`
  const target: string = (await request(token, repo)).default_branch

  let openPr: Json = null
  if (mode === 'pr') {
    const pulls: Json[] = await request(token, `${repo}/pulls?state=open&base=${encodeURIComponent(target)}&per_page=100`)
    openPr = pulls.find((p) => p.head.ref.startsWith(BRANCH_PREFIX) && p.head.repo?.full_name === p.base.repo.full_name) ?? null
  }
  const branch: string = openPr?.head.ref ?? target

  let parent: string
  try {
    parent = (await request(token, `${repo}/git/ref/heads/${escapePath(branch)}`)).object.sha
  } catch (e) {
    if (e instanceof GitHubError && (e.status === 409 || e.status === 404)) throw new GitHubError('this repo has no commits yet. push a first commit, then try again.')
    throw e
  }

  const readme = await request(token, `${repo}/git/blobs`, { method: 'POST', body: { content: files.readme, encoding: 'utf-8' } })
  const current = await optional(request(token, `${repo}/contents/${escapePath(source.path)}?ref=${parent}`))
  const currentSha: string | null = current?.sha ?? null
  if (![source.sha, source.sentSha, readme.sha].includes(currentSha))
    throw new ConflictError(
      openPr
        ? 'the readme in its open readmd pull request has other edits. merge or close that pull request first.'
        : 'its readme changed on github since you pulled it. pull it again, then redo your edits.',
    )

  // Images sit beside the README, which may be in .github or docs, so its relative links hold.
  const dir = source.path.includes('/') ? source.path.slice(0, source.path.lastIndexOf('/') + 1) : ''
  const file = { mode: '100644', type: 'blob' }
  const assets = `${dir}assets`
  const present: Json = await optional(request(token, `${repo}/contents/${escapePath(assets)}?ref=${parent}`))
  const unused = (Array.isArray(present) ? present : []).filter((f: Json) => TOOL_FILE.test(f.name) && !(f.name in files.images))
  const base = (await request(token, `${repo}/git/commits/${parent}`)).tree.sha
  const tree = await request(token, `${repo}/git/trees`, {
    method: 'POST',
    body: {
      base_tree: base,
      tree: [
        { ...file, path: source.path, sha: readme.sha },
        ...Object.entries(files.images).map(([name, svg]) => ({ ...file, path: `${assets}/${name}`, content: svg })),
        // A null id deletes the file: badges this project no longer uses.
        ...unused.map((f: Json) => ({ ...file, path: `${assets}/${f.name}`, sha: null })),
      ],
    },
  })
  if (tree.sha === base) return { kind: 'unchanged', url: openPr?.html_url ?? '', sha: readme.sha }

  const commit = await request(token, `${repo}/git/commits`, {
    method: 'POST',
    body: { message: 'Update README header', tree: tree.sha, parents: [parent] },
  })

  if (mode === 'push' || openPr) {
    try {
      await request(token, `${repo}/git/refs/heads/${escapePath(branch)}`, { method: 'PATCH', body: { sha: commit.sha, force: false } })
    } catch (e) {
      if (e instanceof GitHubError && e.status === 422)
        throw new GitHubError(
          mode === 'push'
            ? `github refused the push to ${branch}. the branch may be protected or have just changed. try a pull request.`
            : 'the pull request’s branch just changed. try again.',
          422,
        )
      throw e
    }
    return openPr
      ? { kind: 'pr', url: openPr.html_url, sha: readme.sha }
      : { kind: 'pushed', url: commit.html_url, sha: readme.sha }
  }

  const fresh = `${BRANCH_PREFIX}header-${Date.now().toString(36)}`
  await request(token, `${repo}/git/refs`, { method: 'POST', body: { ref: `refs/heads/${fresh}`, sha: commit.sha } })
  const pr = await request(token, `${repo}/pulls`, {
    method: 'POST',
    body: {
      title: 'Update README header', head: fresh, base: target,
      body: `Updates the header in \`${source.path}\` and its images.`,
    },
  })
  return { kind: 'pr', url: pr.html_url, sha: readme.sha }
}
