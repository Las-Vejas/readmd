import { useMemo, useState } from 'react'
import { toDataUrl, type FontPair } from './lib/header'
import type { Theme } from './lib/theme'
import { TOOLS, findTools, getTool, renderTool } from './lib/tools'

interface Props {
  selected: string[]
  theme: Theme
  fonts: FontPair
  onChange: (tools: string[]) => void
}

export function ToolPicker({ selected, theme, fonts, onChange }: Props) {
  const [query, setQuery] = useState('')
  const { corners } = theme
  const images = useMemo(() => new Map(TOOLS.map((t) => [t.slug, toDataUrl(renderTool(t, { corners }, fonts))])), [corners, fonts])
  const found = findTools(query)
  const groups = [...new Set(found.map((t) => t.group))]
  const toggle = (slug: string) => onChange(selected.includes(slug) ? selected.filter((s) => s !== slug) : [...selected, slug])

  return (
    <fieldset className="tools">
      <legend>built with</legend>
      {selected.length > 0 && (
        <div className="badge-list" role="group" aria-label="chosen badges">
          {selected.map((slug) => (
            <button key={slug} title={`remove ${getTool(slug)!.title}`} aria-label={`remove ${getTool(slug)!.title}`} onClick={() => toggle(slug)}>
              <img src={images.get(slug)} alt="" />
            </button>
          ))}
        </div>
      )}
      <input aria-label="search languages, frameworks and apps" placeholder="search: python, react, kicad…" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="tool-results">
        {groups.map((group) => (
          <div key={group}>
            <small>{group}</small>
            <div className="badge-list" role="group" aria-label={group}>
              {found.filter((t) => t.group === group).map((t) => (
                <button key={t.slug} aria-pressed={selected.includes(t.slug)} aria-label={t.title} onClick={() => toggle(t.slug)}>
                  <img src={images.get(t.slug)} alt="" />
                </button>
              ))}
            </div>
          </div>
        ))}
        {!found.length && <small>nothing matches “{query}”.</small>}
      </div>
    </fieldset>
  )
}
