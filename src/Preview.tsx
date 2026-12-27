import DOMPurify from 'dompurify'
import { marked } from 'marked'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Segments } from './ThemePanel'
import { toDataUrl } from './lib/header'
import type { Project } from './lib/project'
import { extrasHtml, fullReadme } from './lib/readme'
import type { Mode, Theme } from './lib/theme'

/** Point relative images at the repo, so a pulled README shows them. Private repos still can't. */
function resolveImages(html: string, project: Project) {
  if (!project.github) return html
  const { repo, path } = project.github
  const doc = new DOMParser().parseFromString(html, 'text/html')
  for (const img of doc.querySelectorAll('img[src]')) {
    const src = img.getAttribute('src')!
    if (/^([a-z][a-z\d+.-]*:|\/\/|#)/i.test(src)) continue
    const root = `https://raw.githubusercontent.com/${repo}/HEAD/`
    img.setAttribute('src', new URL(src.replace(/^\//, root), root + path).href)
  }
  return doc.body.innerHTML
}

interface Props {
  project: Project
  theme: Theme
  svgs: Record<Mode, string>
  mode: Mode
  onMode: (mode: Mode) => void
  children: ReactNode
}

export function Preview({ project, theme, svgs, mode, onMode, children }: Props) {
  const [view, setView] = useState<'preview' | 'markdown'>('preview')

  // Wait for a pause in typing, so half-typed repo names don't hit the badge service.
  const [repo, setRepo] = useState(project.repo)
  useEffect(() => {
    const timer = setTimeout(() => setRepo(project.repo), 500)
    return () => clearTimeout(timer)
  }, [project.repo])

  const extrasSafe = useMemo(() => DOMPurify.sanitize(extrasHtml({ ...project, repo }, theme)), [project, repo, theme])
  const body = useMemo(() => resolveImages(DOMPurify.sanitize(marked.parse(project.body, { async: false, gfm: true })), project), [project.body, project.github])

  return (
    <main className="stage">
      <div className="stage-bar">
        <Segments options={{ preview: 'preview', markdown: 'markdown' }} value={view} onPick={setView} label="View" />
        {view === 'preview' && <Segments options={{ light: 'light', dark: 'dark' }} value={mode} onPick={onMode} label="GitHub appearance" />}
        <div className="actions">{children}</div>
      </div>
      {view === 'preview' ? (
        <article className={`readme ${mode}`}>
          <div className="readme-file">{project.github?.path ?? 'README.md'}</div>
          <div className="readme-content" onClick={(e) => (e.target as Element).closest('a') && e.preventDefault()}>
            <img className="header-image" src={toDataUrl(svgs[mode])} alt={`Header for ${project.name || 'Untitled'}`} />
            <div dangerouslySetInnerHTML={{ __html: extrasSafe }} />
            <div dangerouslySetInnerHTML={{ __html: body }} />
          </div>
        </article>
      ) : (
        <pre className="source" tabIndex={0}>{fullReadme(project, theme)}</pre>
      )}
    </main>
  )
}
