import { createHash } from 'node:crypto'

/** Enough of GitHub's REST API, kept in memory, to test sending against. */
export function fakeGitHub(files: Record<string, string>, options: { protect?: boolean } = {}) {
  const sha = (s: string) => createHash('sha1').update(s).digest('hex')
  const blobs = new Map<string, string>()
  const trees = new Map<string, Record<string, string>>()
  const commits = new Map<string, { tree: string; parents: string[] }>()
  const refs: Record<string, string> = {}
  const pulls: { head: string; html_url: string }[] = []
  const blob = (text: string) => (blobs.set(sha(`blob ${Buffer.byteLength(text)}\0${text}`), text), sha(`blob ${Buffer.byteLength(text)}\0${text}`))
  const tree = (t: Record<string, string>) => {
    const id = sha(JSON.stringify(Object.entries(t).sort()))
    trees.set(id, t)
    return id
  }
  const commit = (treeId: string, parents: string[]) => {
    const id = sha(treeId + parents + commits.size)
    commits.set(id, { tree: treeId, parents })
    return id
  }
  const filesAt = (id: string) => trees.get(commits.get(id)!.tree)!
  const edit = (branch: string, path: string, text: string) => {
    refs[branch] = commit(tree({ ...filesAt(refs[branch]), [path]: blob(text) }), [refs[branch]])
  }
  refs.main = commit(tree(Object.fromEntries(Object.entries(files).map(([p, t]) => [p, blob(t)]))), [])

  const handle = (method: string, path: string, body: any): [number, unknown] => {
    const url = new URL(path, 'http://x')
    const p = decodeURIComponent(url.pathname).replace(/^\/repos\/me\/app/, '')
    const pr = (x: (typeof pulls)[number]) => ({ html_url: x.html_url, head: { ref: x.head, repo: { full_name: 'me/app' } }, base: { repo: { full_name: 'me/app' } } })
    if (method === 'GET') {
      if (p === '') return [200, { default_branch: 'main' }]
      if (p === '/pulls') return [200, pulls.map(pr)]
      if (p === '/readme') {
        const found = ['.github/README.md', 'README.md', 'README.rst'].find((f) => f in filesAt(refs.main))
        if (!found) return [404, {}]
        const id = filesAt(refs.main)[found]
        return [200, { path: found, sha: id, encoding: 'base64', content: Buffer.from(blobs.get(id)!).toString('base64') }]
      }
      if (p.startsWith('/git/ref/heads/')) return refs[p.slice(15)] ? [200, { object: { sha: refs[p.slice(15)] } }] : [404, {}]
      if (p.startsWith('/git/commits/')) return [200, { tree: { sha: commits.get(p.slice(13))!.tree } }]
      if (p.startsWith('/contents/')) {
        const at = filesAt(url.searchParams.get('ref')!)
        const inside = Object.keys(at).filter((f) => f.startsWith(`${p.slice(10)}/`))
        if (inside.length) return [200, inside.map((f) => ({ name: f.slice(p.length - 9) }))]
        const id = at[p.slice(10)]
        return id ? [200, { sha: id }] : [404, {}]
      }
    }
    if (p === '/git/blobs') return [201, { sha: blob(body.content) }]
    if (p === '/git/trees') {
      const next = { ...trees.get(body.base_tree)! }
      for (const f of body.tree) {
        if (f.sha === null) delete next[f.path]
        else next[f.path] = f.sha ?? blob(f.content)
      }
      return [201, { sha: tree(next) }]
    }
    if (p === '/git/commits') {
      const id = commit(body.tree, body.parents)
      return [201, { sha: id, html_url: `https://github.com/me/app/commit/${id}` }]
    }
    if (p === '/git/refs') return (refs[body.ref.slice(11)] = body.sha), [201, {}]
    if (method === 'PATCH') {
      const branch = p.slice(16)
      if (options.protect || body.force || commits.get(body.sha)!.parents[0] !== refs[branch]) return [422, { message: 'nope' }]
      refs[branch] = body.sha
      return [200, {}]
    }
    if (p === '/pulls') {
      pulls.push({ head: body.head, html_url: `https://github.com/me/app/pull/${pulls.length + 1}` })
      return [201, pr(pulls.at(-1)!)]
    }
    throw new Error(`unhandled ${method} ${path}`)
  }

  return {
    refs, pulls, edit,
    read: (branch: string) => Object.fromEntries(Object.entries(filesAt(refs[branch])).map(([p, id]) => [p, blobs.get(id)!])),
    fetch: async (input: string | URL | Request, init: RequestInit = {}) => {
      const [status, data] = handle(init.method ?? 'GET', String(input).replace('https://api.github.com', ''), init.body && JSON.parse(String(init.body)))
      return new Response(JSON.stringify(data), { status })
    },
  }
}
