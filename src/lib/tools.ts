import { escapeXml, type FontPair } from './header'
import { contrast, type Theme } from './theme'
import data from './tools.json'

export interface Tool {
  slug: string
  title: string
  /** The brand's own color. */
  color: string
  group: string
  keywords?: string
  /** Missing for tools with no freely usable mark. */
  icon?: { size: number; paths: { d: string; evenodd?: boolean }[] }
}

export const TOOLS = data as Tool[]
const bySlug = new Map(TOOLS.map((t) => [t.slug, t]))
export const getTool = (slug: string) => bySlug.get(slug)

export const TOOL_FILE = /^readme-badge-[\w-]+\.svg$/
export const toolFile = (slug: string) => `readme-badge-${slug}.svg`
export const BADGE_HEIGHT = 28

const inkOn = (color: string) => (contrast(color, '#ffffff') >= 3 ? '#ffffff' : '#111111')

/**
 * The shields.io address for a badge, or '' if readmd should draw it. Shields only knows
 * Simple Icons' logos (24 units wide here), so the others, like Fusion 360, are always drawn.
 */
export function shieldsUrl(tool: Tool, theme: Pick<Theme, 'corners' | 'toolBadges'>) {
  if (theme.toolBadges !== 'shields' || (tool.icon && tool.icon.size !== 24)) return ''
  // In shields' paths, - separates fields and _ is a space; doubled, they mean themselves.
  const label = encodeURIComponent(tool.title.replace(/-/g, '--').replace(/_/g, '__').replace(/ /g, '_'))
  const query = new URLSearchParams({ style: theme.corners === 'square' ? 'flat-square' : 'flat' })
  if (tool.icon) {
    query.set('logo', tool.slug)
    query.set('logoColor', inkOn(tool.color).slice(1))
  }
  return `https://img.shields.io/badge/${label}-${tool.color.slice(1)}?${query}`
}

/** Search titles, keywords and groups; every word has to match something. */
export function findTools(query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  return TOOLS.filter((t) => {
    const text = `${t.title} ${t.slug} ${t.keywords ?? ''} ${t.group}`.toLowerCase()
    return words.every((w) => text.includes(w))
  })
}

/** A badge in the tool's color, with the theme's typeface and corners. */
export function renderTool(tool: Tool, theme: Pick<Theme, 'corners'>, fonts: FontPair) {
  const font = fonts.display
  const unit = font.unitsPerEm
  const cap = ((font.tables.os2?.sCapHeight as number) || unit * 0.7) / unit
  // Sized by capital height, so every typeface reads equally large.
  const size = 9.4 / cap
  const ink = inkOn(tool.color)
  const iconSize = 15
  const textX = tool.icon ? 9 + iconSize + 7 : 11
  const width = Math.ceil(textX + font.getAdvanceWidth(tool.title, size) + 11)
  const radius = { square: 0, soft: 5, round: BADGE_HEIGHT / 2 }[theme.corners]
  const icon = tool.icon
    ? `<g transform="translate(9 ${(BADGE_HEIGHT - iconSize) / 2}) scale(${+(iconSize / tool.icon.size).toFixed(5)})">${tool.icon.paths
        .map((p) => `<path d="${p.d}"${p.evenodd ? ' fill-rule="evenodd"' : ''}/>`)
        .join('')}</g>`
    : ''
  const text = font.getPath(tool.title, textX, BADGE_HEIGHT / 2 + 4.7, size).toPathData(2)
  // The hairline keeps black badges visible on GitHub's dark page.
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${BADGE_HEIGHT}" width="${width}" height="${BADGE_HEIGHT}" role="img" aria-label="${escapeXml(tool.title)}"><rect width="${width}" height="${BADGE_HEIGHT}" rx="${radius}" fill="${tool.color}"/><rect x=".5" y=".5" width="${width - 1}" height="${BADGE_HEIGHT - 1}" rx="${Math.max(0, radius - 0.5)}" fill="none" stroke="${ink}" stroke-opacity=".22"/><g fill="${ink}">${icon}<path d="${text}"/></g></svg>\n`
}
