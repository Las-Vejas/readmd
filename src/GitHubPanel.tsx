import { useState } from 'react'
import { TOKEN_URL, type Repo, type SendMode } from './lib/github'
import { linkedTo, type Project } from './lib/project'
import type { GitHub } from './useGitHub'

export interface RepoStatus { text: string; tone?: 'good' | 'bad'; url?: string }

interface Props {
  github: GitHub
  projects: Project[]
  statuses: Record<string, RepoStatus>
  /** What is running now, or empty. */
  progress: string
  onPull: (repos: Repo[]) => void
  onSend: (projects: Project[], mode: SendMode) => void
  onOpen: (project: Project) => void
}

export function GitHubPanel(props: Props) {
  return (
    <main className="github" aria-label="GitHub">
      <h2>github</h2>
      {props.github.connection ? <Repos {...props} /> : <Connect github={props.github} />}
    </main>
  )
}

const installUrl = (slug: string) => `https://github.com/apps/${slug}/installations/new`

function Connect({ github }: { github: GitHub }) {
  const [byToken, setByToken] = useState(false)
  if (github.loading && !byToken) return <p className="dim" role="status">checking your sign-in…</p>
  if (!github.app || byToken) return <TokenForm github={github} onBack={github.app ? () => setByToken(false) : undefined} />
  return (
    <div className="connect">
      <p>pull the readmes from your repos, give them all the same header, and send them back as commits or pull requests.</p>
      {github.error && <p className="warning" role="alert">{github.error}</p>}
      <a className="link-button" href="/auth/login">sign in with github</a>
      <small>readmd can read and change files and pull requests, only in the repos you choose. nothing is sent until you confirm it.</small>
      <button className="quiet" onClick={() => setByToken(true)}>use an access token instead</button>
    </div>
  )
}

function TokenForm({ github, onBack }: { github: GitHub; onBack?: () => void }) {
  const [token, setToken] = useState('')
  const [remember, setRemember] = useState(false)
  return (
    <form
      className="connect"
      onSubmit={(e) => {
        e.preventDefault()
        if (token.trim()) github.connect(token.trim(), remember)
      }}
    >
      <p>pull the readmes from your repos, give them all the same header, and send them back as commits or pull requests.</p>
      <p>
        <a href={TOKEN_URL} target="_blank" rel="noreferrer">create an access token</a> on github. the permissions are already
        filled in: set repository access to “all repositories”, or pick some, then generate it and paste it here.
      </p>
      <label className="field">
        access token
        <input type="password" autoComplete="off" spellCheck={false} value={token} onChange={(e) => setToken(e.target.value)} />
      </label>
      <label className="check">
        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
        remember it in this browser
      </label>
      <small>the token is sent only to github. unless you tick the box, it’s forgotten when you close this tab.</small>
      {github.error && <p className="warning" role="alert">{github.error}</p>}
      <div className="row">
        <button disabled={github.loading || !token.trim()}>{github.loading ? 'connecting…' : 'connect'}</button>
        {onBack && <button type="button" className="quiet" onClick={onBack}>back</button>}
      </div>
    </form>
  )
}

function Repos({ github, projects, statuses, progress, onPull, onSend, onOpen }: Props) {
  const [filter, setFilter] = useState('')
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const { repos, connection, app } = github
  const install = connection!.kind === 'app' && app ? installUrl(app.slug) : ''
  const shown = repos.filter((r) => `${r.fullName} ${r.description}`.toLowerCase().includes(filter.trim().toLowerCase()))
  const chosen = repos.filter((r) => picked.has(r.fullName))
  const ready = chosen.map((r) => projects.find((p) => linkedTo(p, r.fullName))).filter((p) => p !== undefined)
  const allShown = shown.length > 0 && shown.every((r) => picked.has(r.fullName))
  const busy = Boolean(progress)

  const toggle = (names: string[], on: boolean) =>
    setPicked((old) => {
      const next = new Set(old)
      for (const name of names) on ? next.add(name) : next.delete(name)
      return next
    })

  return (
    <>
      <div className="row">
        <span className="dim">connected as {connection!.login}</span>
        {install && <a className="link-button" href={install}>choose repos</a>}
        <button className="quiet" onClick={github.refresh} disabled={busy || github.loading}>{github.loading ? 'refreshing…' : 'refresh'}</button>
        <button className="danger" onClick={github.disconnect} disabled={busy}>{connection!.kind === 'app' ? 'sign out' : 'disconnect'}</button>
      </div>
      {github.error && <p className="warning" role="alert">{github.error}</p>}

      <div className="repo-tools">
        <input aria-label="filter repos" placeholder="filter repos" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <div className="row">
          <button onClick={() => onPull(chosen)} disabled={busy || !chosen.length}>pull readmes</button>
          <button onClick={() => onSend(ready, 'pr')} disabled={busy || !ready.length}>open pull requests</button>
          <button onClick={() => onSend(ready, 'push')} disabled={busy || !ready.length}>push</button>
        </div>
        <p className="dim" role="status">
          {progress || (chosen.length ? `${chosen.length} selected, ${ready.length} pulled and ready to send` : 'select repos, then pull their readmes.')}
        </p>
      </div>

      {shown.length > 0 && (
        <label className="check select-all">
          <input type="checkbox" checked={allShown} onChange={(e) => toggle(shown.map((r) => r.fullName), e.target.checked)} />
          select all {shown.length}{filter.trim() && ' matching'}
        </label>
      )}
      <ul className="repos">
        {shown.map((r) => {
          const project = projects.find((p) => linkedTo(p, r.fullName))
          const status = statuses[r.fullName] ?? (project ? { text: 'pulled' } : null)
          return (
            <li key={r.fullName}>
              <label className="check">
                <input type="checkbox" checked={picked.has(r.fullName)} onChange={(e) => toggle([r.fullName], e.target.checked)} />
                <span>
                  {r.fullName}{r.private && <span className="dim"> (private)</span>}
                  {r.description && <small>{r.description}</small>}
                </span>
              </label>
              <span className={`repo-status ${status?.tone ?? ''}`}>
                {status?.url ? <a href={status.url} target="_blank" rel="noreferrer">{status.text}</a> : status?.text}
              </span>
              {project && <button aria-label={`edit ${r.fullName}`} onClick={() => onOpen(project)}>edit</button>}
            </li>
          )
        })}
      </ul>
      {!shown.length && !github.loading && (
        <p className="dim">{repos.length ? 'no repos match that filter.' : install ? 'readmd can’t see any repos yet. use “choose repos” to pick which ones, or all of them.' : 'this token can’t write to any repos. create one with access to the repos you want.'}</p>
      )}
    </>
  )
}
