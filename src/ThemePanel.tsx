import { useMemo } from 'react'
import { renderHeader, toDataUrl, type FontPair } from './lib/header'
import type { Project } from './lib/project'
import {
  CORNERS, FONTS, HEIGHTS, LAYOUTS, PATTERNS, PRESETS, TOOL_BADGES, contrast,
  type CornerId, type FontId, type HeightId, type LayoutId, type Look, type Mode, type Palette, type PatternId, type Theme,
} from './lib/theme'

interface Props {
  theme: Theme
  project: Project
  fonts: Record<FontId, FontPair>
  mode: Mode
  onMode: (mode: Mode) => void
  onChange: (patch: Partial<Theme>) => void
}

const COLORS: Record<keyof Palette, string> = { bg: 'background', text: 'text', accent: 'accent', accent2: 'second accent' }
const SAMPLE_HEIGHTS: Record<HeightId, string> = { short: 'short', regular: 'regular', tall: 'tall' }
const SAMPLE_CORNERS: Record<CornerId, string> = { square: 'square', soft: 'soft', round: 'round' }

const sameLook = (look: Look, theme: Theme) =>
  (Object.keys(look) as (keyof Look)[]).every((k) => JSON.stringify(look[k]) === JSON.stringify(theme[k]))

export function ThemePanel({ theme, project, fonts, mode, onMode, onChange }: Props) {
  // Every choice is shown as the current project's own header.
  const draw = (t: Theme) => toDataUrl(renderHeader(project, t, mode, fonts[t.font]))
  const samples = useMemo(
    () => ({
      presets: PRESETS.map((p) => draw({ ...theme, ...p.theme })),
      layouts: (Object.keys(LAYOUTS) as LayoutId[]).map((layout) => draw({ ...theme, layout })),
      patterns: (Object.keys(PATTERNS) as PatternId[]).map((pattern) => draw({ ...theme, pattern })),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [theme, project, fonts, mode],
  )
  const palette = theme[mode]
  const ratio = contrast(palette.text, palette.bg)

  return (
    <div className="panel">
      <p className="lede">changes here restyle every project.</p>

      {[true, false].map((quiet) => (
        <Samples
          key={String(quiet)}
          legend={quiet ? 'start from something low key' : 'or something bolder'}
          options={PRESETS.map((p, i) => ({ id: p.name, label: p.name.toLowerCase(), src: samples.presets[i], quiet: Boolean(p.quiet) })).filter((o) => o.quiet === quiet)}
          isActive={(name) => sameLook(PRESETS.find((p) => p.name === name)!.theme, theme)}
          onPick={(name) => onChange(PRESETS.find((p) => p.name === name)!.theme)}
        />
      ))}

      <fieldset>
        <legend>colors</legend>
        <Segments options={{ light: 'light mode', dark: 'dark mode' }} value={mode} onPick={onMode} label="Color mode" />
        <div className="colors">
          {(Object.keys(COLORS) as (keyof Palette)[]).map((k) => (
            <label key={k}>
              <input type="color" value={palette[k]} onChange={(e) => onChange({ [mode]: { ...palette, [k]: e.target.value } })} />
              {COLORS[k]}
            </label>
          ))}
        </div>
        {ratio < 4.5 && (
          <p className="warning">text is hard to read on this background ({ratio.toFixed(1)}:1). aim for at least 4.5:1.</p>
        )}
      </fieldset>

      <fieldset>
        <legend>typeface</legend>
        <div className="fonts">
          {(Object.keys(FONTS) as FontId[]).map((id) => (
            <button key={id} aria-pressed={theme.font === id} style={{ fontFamily: `header-${id}` }} onClick={() => onChange({ font: id })}>
              {FONTS[id]}
            </button>
          ))}
        </div>
      </fieldset>

      <Samples
        legend="pattern"
        options={(Object.keys(PATTERNS) as PatternId[]).map((id, i) => ({ id, label: PATTERNS[id].toLowerCase(), src: samples.patterns[i] }))}
        isActive={(id) => id === theme.pattern}
        onPick={(pattern) => onChange({ pattern })}
      />
      <Samples
        legend="layout"
        options={(Object.keys(LAYOUTS) as LayoutId[]).map((id, i) => ({ id, label: LAYOUTS[id].toLowerCase(), src: samples.layouts[i] }))}
        isActive={(id) => id === theme.layout}
        onPick={(layout) => onChange({ layout })}
      />

      <fieldset>
        <legend>height</legend>
        <Segments options={SAMPLE_HEIGHTS satisfies Record<keyof typeof HEIGHTS, string>} value={theme.height} onPick={(height) => onChange({ height })} label="Height" />
      </fieldset>
      <fieldset>
        <legend>corners</legend>
        <Segments options={SAMPLE_CORNERS satisfies Record<keyof typeof CORNERS, string>} value={theme.corners} onPick={(corners) => onChange({ corners })} label="Corners" />
      </fieldset>
      <fieldset>
        <legend>built with badges</legend>
        <Segments options={TOOL_BADGES} value={theme.toolBadges} onPick={(toolBadges) => onChange({ toolBadges })} label="built with badges" />
        <small>
          {theme.toolBadges === 'shields'
            ? 'loaded from shields.io each time someone opens your readme. if they’re missing in the preview, shields.io is down. logos it doesn’t have, like fusion 360, are still made by readmd.'
            : 'saved as images in your repo, so they don’t depend on another site.'}
        </small>
      </fieldset>
    </div>
  )
}

function Samples<T extends string>(props: {
  legend: string
  options: { id: T; label: string; src: string }[]
  isActive: (id: T) => boolean
  onPick: (id: T) => void
}) {
  return (
    <fieldset>
      <legend>{props.legend}</legend>
      <div className="samples">
        {props.options.map((o) => (
          <button key={o.id} aria-pressed={props.isActive(o.id)} onClick={() => props.onPick(o.id)}>
            <span className="sample-frame"><img src={o.src} alt="" /></span>
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function Segments<T extends string>(props: { options: Record<T, string>; value: T; onPick: (v: T) => void; label: string }) {
  return (
    <div className="segments" role="group" aria-label={props.label}>
      {(Object.keys(props.options) as T[]).map((id) => (
        <button key={id} aria-pressed={props.value === id} onClick={() => props.onPick(id)}>
          {props.options[id]}
        </button>
      ))}
    </div>
  )
}
