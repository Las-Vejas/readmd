import type { Font } from 'opentype.js'
import { drawPattern, type Rect } from './patterns'
import type { Project } from './project'
import { CORNERS, HEIGHTS, mix, type Mode, type Theme } from './theme'

export interface FontPair { display: Font; text: Font }

export const WIDTH = 1280
const PAD = 72

export const escapeXml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

// Fitting measures the same strings at many sizes. Widths scale linearly, so measure each once.
const measured = new WeakMap<Font, Map<string, number>>()
function widthOf(font: Font, text: string, size: number) {
  let widths = measured.get(font)
  if (!widths || widths.size > 5000) measured.set(font, (widths = new Map()))
  let unit = widths.get(text)
  if (unit === undefined) widths.set(text, (unit = font.getAdvanceWidth(text, 1000) / 1000))
  return unit * size
}

/** Characters the typeface can't draw; they would come out as empty boxes. */
export function missingGlyphs(font: Font, text: string) {
  return [...new Set(text)].filter((c) => c.trim() && font.charToGlyphIndex(c) === 0)
}

/** Every way of cutting the name in two at a space or after a hyphen, dot or slash. */
function splits(name: string) {
  const out: string[][] = [[name]]
  for (let i = 1; i < name.length; i++)
    if (/[\s\-_./]/.test(name[i - 1])) out.push([name.slice(0, i).trim(), name.slice(i).trim()])
  return out.filter((lines) => lines.every(Boolean))
}

/** Pick the line break that lets the name be set largest. */
export function fitName(font: Font, name: string, maxWidth: number, maxSize: number, maxHeight: number) {
  let best = { lines: [name], size: 0 }
  for (const lines of splits(name)) {
    const widest = Math.max(...lines.map((l) => widthOf(font, l, 100)), 1)
    const size = Math.min(maxSize, (maxWidth / widest) * 100, maxHeight / (lines.length * 0.98))
    // A second line has to earn its place.
    if (size > best.size * 1.15) best = { lines, size }
  }
  return best
}

export function wrap(font: Font, text: string, size: number, maxWidth: number) {
  const lines: string[] = []
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = lines.at(-1)
    if (last !== undefined && widthOf(font, `${last} ${word}`, size) <= maxWidth) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines
}

function fitTagline(font: Font, text: string, maxWidth: number, maxLines: number) {
  // Prefer one slightly smaller line over a second line with a word or two on it.
  const oneLine = Math.floor((maxWidth / Math.max(widthOf(font, text, 100), 1)) * 100)
  let size = oneLine >= 28 ? Math.min(36, oneLine) : 36
  let lines = wrap(font, text, size, maxWidth)
  const tooBig = () => lines.length > maxLines || lines.some((l) => widthOf(font, l, size) > maxWidth)
  while (size > 14 && tooBig()) lines = wrap(font, text, --size, maxWidth)
  // Narrow the measure until just before it needs another line, to even the lines out.
  for (let w = maxWidth; lines.length > 1 && w > maxWidth / 2; w -= 12) {
    const next = wrap(font, text, size, w)
    if (next.length > lines.length || next.some((l) => widthOf(font, l, size) > w)) break
    lines = next
  }
  return { size, lines }
}

function regions(theme: Theme, height: number): { text: Rect; patterns: Rect[] } {
  const full = { x: PAD, y: 0, w: WIDTH - PAD * 2, h: height }
  if (theme.pattern === 'none') return { text: full, patterns: [] }
  if (theme.layout === 'side') {
    const w = 460
    return { text: { ...full, w: WIDTH - w - PAD - 48 }, patterns: [{ x: WIDTH - w, y: 0, w, h: height }] }
  }
  if (theme.layout === 'center') {
    const w = 230
    return {
      text: { x: w + 44, y: 0, w: WIDTH - (w + 44) * 2, h: height },
      patterns: [{ x: 0, y: 0, w, h: height }, { x: WIDTH - w, y: 0, w, h: height }],
    }
  }
  const h = Math.round(height * 0.36)
  return { text: { ...full, h: height - h }, patterns: [{ x: 0, y: height - h, w: WIDTH, h }] }
}

export function renderHeader(project: Project, theme: Theme, mode: Mode, fonts: FontPair) {
  const palette = theme[mode]
  const height = HEIGHTS[theme.height]
  const { text: area, patterns } = regions(theme, height)
  const centered = theme.layout === 'center'
  const vpad = area.h < 200 ? 22 : 36
  const room = area.h - vpad * 2

  const iconSize = project.icon ? Math.min(area.h * 0.42, 112) : 0
  const iconGap = iconSize ? 28 : 0
  // Beside the name when left-aligned, above it when centred.
  const iconAbove = centered && height >= 340
  const nameWidth = area.w - (iconAbove ? 0 : iconSize + iconGap)

  const tag = fitTagline(fonts.text, project.tagline, area.w, area.h < 200 ? 1 : 2)
  const tagHeight = tag.lines.length * tag.size * 1.3
  const tagGap = tag.lines.length ? 20 : 0

  const nameRoom = room - tagHeight - tagGap - (iconAbove ? iconSize + 16 : 0)
  const name = fitName(fonts.display, project.name.trim() || 'Untitled', nameWidth, 128, nameRoom)
  const lead = name.size * 0.98
  const nameHeight = name.lines.length * lead
  const rowHeight = iconAbove ? nameHeight : Math.max(nameHeight, iconSize)
  const total = (iconAbove ? iconSize + 16 : 0) + rowHeight + tagGap + tagHeight

  const unit = fonts.display.unitsPerEm
  const cap = ((fonts.display.tables.os2?.sCapHeight as number) || unit * 0.7) / unit
  const outline = (font: Font, line: string, x: number, y: number, size: number, fill: string) =>
    `<path d="${font.getPath(line, x, y, size).toPathData(1)}" fill="${fill}"/>`
  const image = (x: number, y: number) =>
    `<image href="${escapeXml(project.icon)}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${iconSize.toFixed(1)}" height="${iconSize.toFixed(1)}"/>`

  let y = area.y + (area.h - total) / 2
  let body = ''
  if (iconSize && iconAbove) {
    body += image(area.x + (area.w - iconSize) / 2, y)
    y += iconSize + 16
  }
  const widest = Math.max(...name.lines.map((l) => widthOf(fonts.display, l, name.size)))
  const rowInset = iconAbove ? 0 : iconSize + iconGap
  const rowX = centered ? area.x + (area.w - widest - rowInset) / 2 : area.x
  if (iconSize && !iconAbove) body += image(rowX, y + (rowHeight - iconSize) / 2)
  name.lines.forEach((line, i) => {
    const w = widthOf(fonts.display, line, name.size)
    const x = rowX + rowInset + (centered ? (widest - w) / 2 : 0)
    const middle = y + (rowHeight - nameHeight) / 2 + lead * (i + 0.5)
    body += outline(fonts.display, line, x, middle + (cap * name.size) / 2, name.size, palette.text)
  })
  y += rowHeight + tagGap
  tag.lines.forEach((line, i) => {
    const x = centered ? area.x + (area.w - widthOf(fonts.text, line, tag.size)) / 2 : area.x
    body += outline(fonts.text, line, x, y + tag.size * (0.95 + i * 1.3), tag.size, mix(palette.text, palette.bg, 0.2))
  })

  const seed = `${project.name}#${project.shuffle}`
  const clips = patterns
    .map((r, i) => `<clipPath id="readmd-p${i}"><path d="M${r.x} ${r.y}h${r.w}v${r.h}h${-r.w}z"/></clipPath>`)
    .join('')
  const art = patterns
    .map((r, i) => `<g clip-path="url(#readmd-p${i})">${drawPattern(theme.pattern, r, palette, `${seed}/${i}`)}</g>`)
    .join('')
  const label = escapeXml([project.name, project.tagline].filter(Boolean).join(': '))

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${height}" width="${WIDTH}" height="${height}" role="img" aria-label="${label}"><defs><clipPath id="readmd-card"><rect width="${WIDTH}" height="${height}" rx="${CORNERS[theme.corners]}"/></clipPath>${clips}</defs><g clip-path="url(#readmd-card)"><path d="M0 0h${WIDTH}v${height}H0z" fill="${palette.bg}"/>${art}${body}</g></svg>\n`
}

export const toDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
