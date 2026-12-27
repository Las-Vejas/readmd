import { useState } from 'react'
import { missingGlyphs, type FontPair } from './lib/header'
import { BADGES, parseRepo, type BadgeId, type Link, type Project } from './lib/project'
import { OLD_TITLE } from './lib/readme'
import type { Theme } from './lib/theme'
import { ToolPicker } from './ToolPicker'

const MAX_ICON = 300_000

interface Props {
  project: Project
  theme: Theme
  fonts: FontPair
  onChange: (patch: Partial<Project>) => void
  onRemove: () => void
}

export function ProjectPanel({ project, theme, fonts, onChange, onRemove }: Props) {
  const [iconError, setIconError] = useState('')
  const missing = [...new Set([...missingGlyphs(fonts.display, project.name), ...missingGlyphs(fonts.text, project.tagline)])]
  const repoOk = Boolean(parseRepo(project.repo))
  const setLink = (i: number, patch: Partial<Link>) =>
    onChange({ links: project.links.map((l, j) => (j === i ? { ...l, ...patch } : l)) })

  function pickIcon(file: File | undefined) {
    if (!file) return
    if (!file.type.startsWith('image/')) return setIconError('choose an image file.')
    if (file.size > MAX_ICON) return setIconError('choose an image under 300 kb. it gets embedded in both headers.')
    const reader = new FileReader()
    reader.onload = () => {
      setIconError('')
      onChange({ icon: String(reader.result) })
    }
    reader.onerror = () => setIconError('that image couldn’t be read. try another file.')
    reader.readAsDataURL(file)
  }

  return (
    <div className="panel">
      <label className="field">
        name
        <input value={project.name} onChange={(e) => onChange({ name: e.target.value })} />
      </label>
      <label className="field">
        tagline
        <textarea rows={2} value={project.tagline} onChange={(e) => onChange({ tagline: e.target.value })} />
      </label>
      {missing.length > 0 && (
        <p className="warning">this typeface can’t draw {missing.join(' ')}. use other characters or pick another typeface.</p>
      )}

      <div className="field">
        <span>icon</span>
        <div className="row">
          {project.icon && <img className="icon-preview" src={project.icon} alt="" />}
          <label className="file-button">
            {project.icon ? 'replace icon' : 'add icon'}
            <input type="file" accept="image/*" onChange={(e) => { pickIcon(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          {project.icon && <button className="quiet" onClick={() => onChange({ icon: '' })}>remove icon</button>}
        </div>
        {iconError && <p className="warning" role="alert">{iconError}</p>}
      </div>

      {theme.pattern !== 'none' && (
        <div className="field">
          <span>pattern</span>
          <div className="row">
            <button onClick={() => onChange({ shuffle: project.shuffle + 1 })}>shuffle</button>
            <small>drawn from the name, so each project gets its own.</small>
          </div>
        </div>
      )}

      <ToolPicker selected={project.tools} theme={theme} fonts={fonts} onChange={(tools) => onChange({ tools })} />

      <label className="field">
        github repo
        <input
          value={project.repo}
          placeholder="owner/name"
          spellCheck={false}
          onChange={(e) => onChange({ repo: e.target.value })}
        />
      </label>
      {project.repo.trim() && !repoOk && <p className="warning">enter it as owner/name, or paste a github url.</p>}
      {project.github?.private && project.badges.length > 0 && (
        <p className="warning">this repo is private, so its badges will show an error. they only work for public repos.</p>
      )}
      <fieldset disabled={!repoOk}>
        <legend>live github badges</legend>
        {!repoOk && <small>add a github repo to turn these on.</small>}
        <div className="checks">
          {(Object.keys(BADGES) as BadgeId[]).map((id) => (
            <label key={id}>
              <input
                type="checkbox"
                checked={project.badges.includes(id)}
                onChange={(e) =>
                  onChange({ badges: e.target.checked ? [...project.badges, id] : project.badges.filter((b) => b !== id) })
                }
              />
              {BADGES[id]}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="field">
        <span>links</span>
        {project.links.map((link, i) => (
          <div className="link-row" key={i}>
            <input aria-label={`link ${i + 1} label`} placeholder="docs" value={link.label} onChange={(e) => setLink(i, { label: e.target.value })} />
            <input aria-label={`link ${i + 1} address`} placeholder="https://" spellCheck={false} value={link.url} onChange={(e) => setLink(i, { url: e.target.value })} />
            <button className="danger" aria-label={`remove link ${i + 1}`} onClick={() => onChange({ links: project.links.filter((_, j) => j !== i) })}>x</button>
          </div>
        ))}
        <div className="row">
          <button onClick={() => onChange({ links: [...project.links, { label: '', url: '' }] })}>add link</button>
        </div>
      </div>

      <label className="field">
        rest of the readme
        <textarea
          className="body-input"
          rows={12}
          value={project.body}
          placeholder={'## Install\n\nMarkdown goes here, or paste an existing README.'}
          onChange={(e) => onChange({ body: e.target.value })}
        />
      </label>
      {OLD_TITLE.test(project.body) && (
        <div className="warning">
          this readme still has its old title, so the name will show twice.{' '}
          <button onClick={() => onChange({ body: project.body.replace(OLD_TITLE, '') })}>remove old title</button>
        </div>
      )}

      <button className="danger" onClick={onRemove}>remove project</button>
    </div>
  )
}
