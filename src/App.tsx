import { strToU8, zipSync } from 'fflate'
import { memo, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { GitHubPanel, type RepoStatus } from './GitHubPanel'
import { ProjectPanel } from './ProjectPanel'
import { Preview } from './Preview'
import { ThemePanel } from './ThemePanel'
import { headerImages } from './lib/files'
import { loadFonts } from './lib/fonts'
import { renderHeader, toDataUrl, type FontPair } from './lib/header'
import { pullReadme, sendReadme, type Repo, type SendMode } from './lib/github'
import { initialState, linkedTo, newProject, parseRepo, readState, type Project, type State } from './lib/project'
import { dropRepeatedTitle, fullReadme, headerMarkdown, stripHeader } from './lib/readme'
import { canOpenFolders, changedOnDisk, openRepo, saveRepo, type OpenRepo } from './lib/repo'
import type { FontId, Mode, Theme } from './lib/theme'
import { useGitHub } from './useGitHub'

const STORAGE_KEY = 'readmd:v1'

function restore(): State {
  try {
    return readState(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')) ?? initialState()
  } catch {
    return initialState()
  }
}

function download(name: string, text: string | Uint8Array<ArrayBuffer>, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Redraws only when its own project or the theme changes; the shelf can hold every repo you own. */
const Thumb = memo(function Thumb({ project, theme, mode, pair }: { project: Project; theme: Theme; mode: Mode; pair: FontPair }) {
  return <img src={toDataUrl(renderHeader(project, theme, mode, pair))} alt="" />
})

type Notice = { text: string; bad?: boolean }

export function App() {
  const [fonts, setFonts] = useState<Record<FontId, FontPair> | null>(null)
  const [fontError, setFontError] = useState(false)
  useEffect(() => {
    loadFonts().then(setFonts, () => setFontError(true))
  }, [])

  if (fontError)
    return (
      <p className="splash" role="alert">
        the header typefaces didn’t load. check your connection, then reload the page.
      </p>
    )
  if (!fonts) return <p className="splash">loading typefaces…</p>
  return <Editor fonts={fonts} />
}

function Editor({ fonts }: { fonts: Record<FontId, FontPair> }) {
  const [state, setState] = useState(restore)
  const [tab, setTab] = useState<'project' | 'theme'>('project')
  const [mode, setMode] = useState<Mode>('dark')
  const [repos, setRepos] = useState<Record<string, OpenRepo>>({})
  const [notice, setNotice] = useState<Notice | null>(null)
  const [busy, setBusy] = useState(false)
  const [view, setView] = useState<'editor' | 'github'>('editor')
  const [statuses, setStatuses] = useState<Record<string, RepoStatus>>({})
  const [progress, setProgress] = useState('')
  const github = useGitHub()

  const { theme, projects } = state
  const project = projects.find((p) => p.id === state.activeId) ?? projects[0]
  const pair = fonts[theme.font]
  const repo = repos[project.id]

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      setNotice({ text: 'this browser is out of storage, so recent changes aren’t saved. try a smaller icon.', bad: true })
    }
  }, [state])

  useEffect(() => {
    if (!notice || notice.bad) return
    const timer = setTimeout(() => setNotice(null), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  const setTheme = (patch: Partial<Theme>) => setState((s) => ({ ...s, theme: { ...s.theme, ...patch } }))
  const setProject = (patch: Partial<Project>) =>
    setState((s) => ({ ...s, projects: s.projects.map((p) => (p.id === project.id ? { ...p, ...patch } : p)) }))
  const addProject = (p: Project) =>
    setState((s) => ({ ...s, projects: [...s.projects, p], activeId: p.id }))

  const shelfTheme = useDeferredValue(theme)
  const images = useMemo(() => headerImages(project, theme, pair), [project, theme, pair])

  /** Run a task that may fail, and say so if it does. */
  async function attempt(failure: string, task: () => Promise<void>) {
    setBusy(true)
    try {
      await task()
    } catch (e) {
      console.error(e)
      setNotice({ text: failure, bad: true })
    } finally {
      setBusy(false)
    }
  }

  const open = () =>
    attempt('that folder couldn’t be read. check that the browser has permission to open it.', async () => {
      const result = await openRepo()
      if (!result) return
      setView('editor')
      const { found } = result
      const existing = projects.find((p) => p.name === found.name || (found.repo && p.repo === found.repo))
      const target = existing ?? newProject(found)
      if (existing)
        setState((s) => ({
          ...s,
          activeId: existing.id,
          projects: s.projects.map((p) => (p.id === existing.id ? { ...p, body: found.body ?? '', repo: p.repo || found.repo || '' } : p)),
        }))
      else addProject(target)
      setRepos((r) => ({ ...r, [target.id]: result.repo }))
      setNotice({ text: `opened ${result.repo.dir.name}` })
    })

  const save = () =>
    attempt('saving failed. open the folder again and allow changes when the browser asks.', async () => {
      if ((await changedOnDisk(repo)) && !confirm(`${repo.readmeName} was changed outside readmd since you opened it. Replace it with your version?`)) return
      const saved = await saveRepo(repo, fullReadme(project, theme), images)
      setRepos((r) => ({ ...r, [project.id]: saved }))
      setNotice({ text: `saved ${repo.readmeName} and its images to ${repo.dir.name}` })
    })

  const copy = () =>
    attempt('the browser blocked copying. use the markdown tab and copy it by hand.', async () => {
      await navigator.clipboard.writeText(headerMarkdown(project, theme))
      setNotice({ text: 'copied header markdown' })
    })

  const downloadImages = () => {
    const files = Object.entries(images).map(([name, svg]) => [`assets/${name}`, strToU8(svg)])
    download('readmd-images.zip', zipSync(Object.fromEntries(files)), 'application/zip')
    setNotice({ text: 'downloaded the images. unzip them into your repo.' })
  }

  const importBackup = (file: File) =>
    attempt('that file isn’t a readmd backup.', async () => {
      const next = readState(JSON.parse(await file.text()))
      if (!next) throw new Error('No projects in backup')
      if (!confirm(`Replace your theme and ${projects.length} project${projects.length > 1 ? 's' : ''} with this backup?`)) return
      setState(next)
      setRepos({})
      setNotice({ text: 'restored backup' })
    })

  const edit = (p: Project) => {
    setState((s) => ({ ...s, activeId: p.id }))
    setView('editor')
  }

  const setStatus = (repo: string, status: RepoStatus) => setStatuses((s) => ({ ...s, [repo]: status }))

  async function pull(list: Repo[]) {
    const again = list.filter((r) => projects.some((p) => linkedTo(p, r.fullName)))
    if (again.length && !confirm(`${again.length} of these ${again.length > 1 ? 'are' : 'is'} already pulled. Replace the README text in readmd with the version on GitHub?\n\n${again.map((r) => r.fullName).join('\n')}`)) return
    const token = github.connection!.token
    const queue = [...list]
    let done = 0
    let failed = 0
    setProgress(`pulling 0 of ${list.length}…`)
    const worker = async () => {
      for (let r = queue.shift(); r; r = queue.shift()) {
        const repo = r
        try {
          const file = await pullReadme(token, repo.fullName)
          const body = dropRepeatedTitle(stripHeader(file.text), repo.name)
          const source = { repo: repo.fullName, path: file.path, sha: file.sha, sentSha: null, private: repo.private }
          setState((s) => {
            const known = s.projects.find((p) => linkedTo(p, repo.fullName))
              ?? s.projects.find((p) => !p.github && parseRepo(p.repo).toLowerCase() === repo.fullName.toLowerCase() && !p.body)
            if (known) return { ...s, projects: s.projects.map((p) => (p.id === known.id ? { ...p, body, github: { ...source, sentSha: p.github?.sentSha ?? null } } : p)) }
            const added = newProject({ name: repo.name, tagline: repo.description, repo: repo.fullName, body, github: source })
            return { ...s, projects: [...s.projects, added] }
          })
          setStatus(repo.fullName, { text: file.sha ? 'pulled' : 'no readme yet, will create one' })
        } catch (e) {
          failed++
          setStatus(repo.fullName, { text: (e as Error).message, tone: 'bad' })
        }
        setProgress(`pulling ${++done} of ${list.length}…`)
      }
    }
    await Promise.all(Array.from({ length: 5 }, worker))
    setProgress('')
    setNotice(failed ? { text: `pulled ${list.length - failed}, ${failed} failed. see the list for why.`, bad: true } : { text: `pulled ${list.length} readme${list.length > 1 ? 's' : ''}` })
  }

  async function send(list: Project[], sendMode: SendMode) {
    const names = list.map((p) => p.github!.repo).join('\n')
    const what = sendMode === 'pr' ? 'Open or update a pull request in' : 'Commit straight to the default branch of'
    if (!confirm(`${what} ${list.length > 1 ? `these ${list.length} repos` : 'this repo'}?\n\n${names}`)) return
    const token = github.connection!.token
    let failed = 0
    let unchanged = 0
    // One at a time: GitHub throttles bursts of writes.
    for (const [i, p] of list.entries()) {
      const source = p.github!
      setProgress(`sending ${i + 1} of ${list.length}…`)
      try {
        const files = { readme: fullReadme(p, theme), images: headerImages(p, theme, pair) }
        const sent = await sendReadme(token, source, files, sendMode)
        if (sent.kind === 'unchanged') unchanged++
        setState((s) => ({
          ...s,
          projects: s.projects.map((q) => (q.id === p.id && q.github
            ? { ...q, github: sent.kind === 'pushed' ? { ...q.github, sha: sent.sha, sentSha: null } : { ...q.github, sentSha: sent.sha } }
            : q)),
        }))
        setStatus(source.repo, { text: { unchanged: 'already up to date', pushed: 'pushed', pr: 'pull request open' }[sent.kind], tone: 'good', url: sent.url || undefined })
      } catch (e) {
        failed++
        setStatus(source.repo, { text: (e as Error).message, tone: 'bad' })
        if (list.length === 1) setNotice({ text: `${source.repo}: ${(e as Error).message}`, bad: true })
      }
    }
    setProgress('')
    if (failed && list.length > 1) setNotice({ text: `${failed} of ${list.length} failed. see the list for why.`, bad: true })
    else if (!failed) {
      const count = list.length - unchanged
      setNotice({ text: !count ? 'already up to date' : `${sendMode === 'pr' ? 'opened or updated a pull request in' : 'pushed to'} ${count} repo${count > 1 ? 's' : ''}` })
    }
  }

  const remove = () => {
    if (!confirm(`Remove ${project.name || 'this project'} from readmd? Files in the repo stay as they are.`)) return
    setState((s) => {
      const rest = s.projects.filter((p) => p.id !== project.id)
      const left = rest.length ? rest : [newProject()]
      return { ...s, projects: left, activeId: left[0].id }
    })
  }

  return (
    <div className="app">
      <nav className="shelf" aria-label="Projects">
        <div>
          <h1><img src="./icon.svg" alt="" />readmd</h1>
          <p>readme headers, one theme.</p>
        </div>
        <ul>
          {projects.map((p) => (
            <li key={p.id}>
              <button
                className="shelf-item"
                aria-current={(view === 'editor' && p.id === project.id) || undefined}
                onClick={() => edit(p)}
              >
                <Thumb project={p} theme={shelfTheme} mode={mode} pair={fonts[shelfTheme.font]} />
                <span>{p.name || 'untitled'}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="shelf-actions">
          <button onClick={() => { addProject(newProject()); setTab('project'); setView('editor') }}>new project</button>
          <button onClick={() => setView('github')} aria-current={view === 'github' || undefined}>github</button>
          {canOpenFolders && <button onClick={open} disabled={busy}>open repo folder</button>}
        </div>
        <div className="shelf-foot">
          <button className="quiet" onClick={() => download('readmd-backup.json', JSON.stringify(state, null, 2), 'application/json')}>
            back up
          </button>
          <label className="file-button quiet">
            restore
            <input
              type="file"
              accept="application/json,.json"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) importBackup(file)
              }}
            />
          </label>
        </div>
      </nav>

      {view === 'github' ? (
        <GitHubPanel github={github} projects={projects} statuses={statuses} progress={progress} onPull={pull} onSend={send} onOpen={edit} />
      ) : (<>
      <section className="controls" aria-label="Settings">
        <div className="tabs">
          <button aria-pressed={tab === 'project'} onClick={() => setTab('project')}>this project</button>
          <button aria-pressed={tab === 'theme'} onClick={() => setTab('theme')}>theme for all</button>
        </div>
        {tab === 'project' ? (
          <ProjectPanel key={project.id} project={project} theme={theme} fonts={pair} onChange={setProject} onRemove={remove} />
        ) : (
          <ThemePanel theme={theme} project={project} fonts={fonts} mode={mode} onMode={setMode} onChange={setTheme} />
        )}
      </section>

      <Preview project={project} theme={theme} images={images} mode={mode} onMode={setMode}>
        {repo ? (
          <button onClick={save} disabled={busy}>save to {repo.dir.name}</button>
        ) : null}
        {project.github && (github.connection ? (
          <>
            {statuses[project.github.repo]?.url && (
              <a href={statuses[project.github.repo].url} target="_blank" rel="noreferrer">{statuses[project.github.repo].text}</a>
            )}
            <button onClick={() => send([project], 'pr')} disabled={Boolean(progress)}>{progress || 'open pull request'}</button>
            <button onClick={() => send([project], 'push')} disabled={Boolean(progress)}>push</button>
          </>
        ) : (
          <button onClick={() => setView('github')}>connect github</button>
        ))}
        <button onClick={copy}>copy markdown</button>
        <button className="quiet" onClick={downloadImages}>download images</button>
      </Preview>
      </>)}

      <div className="notice-area" role="status">
        {notice && (
          <p className={notice.bad ? 'notice bad' : 'notice'}>
            {notice.text}
            {notice.bad && <button onClick={() => setNotice(null)}>dismiss</button>}
          </p>
        )}
      </div>
    </div>
  )
}
