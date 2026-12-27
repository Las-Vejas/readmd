import { escapeXml } from './header'
import { BADGES, parseRepo, type BadgeId, type Project } from './project'
import type { Theme } from './theme'
import { BADGE_HEIGHT, getTool, shieldsUrl, toolFile } from './tools'

export const START = '<!-- readmd:start -->'
export const END = '<!-- readmd:end -->'
export const LIGHT_FILE = 'readme-header-light.svg'
export const DARK_FILE = 'readme-header-dark.svg'

const ENDPOINTS: Record<BadgeId, (repo: string) => { image: string; href: string }> = {
  license: (r) => ({ image: `github/license/${r}`, href: `https://github.com/${r}/blob/HEAD/LICENSE` }),
  stars: (r) => ({ image: `github/stars/${r}`, href: `https://github.com/${r}/stargazers` }),
  release: (r) => ({ image: `github/release/${r}`, href: `https://github.com/${r}/releases` }),
  lastCommit: (r) => ({ image: `github/last-commit/${r}`, href: `https://github.com/${r}/commits` }),
  issues: (r) => ({ image: `github/open-issues/${r}`, href: `https://github.com/${r}/issues` }),
}

/** Badges and links: the part of the header that has to stay HTML to be clickable. */
export function extrasHtml(project: Project, theme: Theme, toolSrc = (slug: string) => `assets/${toolFile(slug)}`) {
  const align = theme.layout === 'center' ? ' align="center"' : ''
  const repo = parseRepo(project.repo)
  const blocks: string[] = []
  if (project.tools.length) {
    // Shields' badges are 20px tall; drawn ones beside them match that.
    const height = theme.toolBadges === 'shields' ? 20 : BADGE_HEIGHT
    const tools = project.tools.map((slug) => {
      const tool = getTool(slug)!
      const url = shieldsUrl(tool, theme)
      return `  <img src="${url ? escapeXml(url) : toolSrc(slug)}" alt="${escapeXml(tool.title)}" height="${height}">`
    })
    blocks.push(`<p${align}>\n${tools.join('\n')}\n</p>`)
  }
  if (repo && project.badges.length) {
    const query = `labelColor=${theme.dark.bg.slice(1)}&color=${theme.light.accent.slice(1)}`
    const badges = project.badges.map((id) => {
      const { image, href } = ENDPOINTS[id](repo)
      return `  <a href="${href}"><img src="https://flat.badgen.net/${image}?${escapeXml(query)}" alt="${BADGES[id]}"></a>`
    })
    blocks.push(`<p${align}>\n${badges.join('\n')}\n</p>`)
  }
  const links = project.links.filter((l) => l.label.trim() && l.url.trim())
  if (links.length) {
    const items = links.map((l) => `  <a href="${escapeXml(l.url.trim())}"><b>${escapeXml(l.label.trim())}</b></a>`)
    blocks.push(`<p${align}>\n${items.join(' &nbsp;&nbsp;\n')}\n</p>`)
  }
  return blocks.join('\n')
}

export function headerMarkdown(project: Project, theme: Theme) {
  const alt = escapeXml([project.name, project.tagline].filter(Boolean).join(': ')).replace(/\s+/g, ' ')
  const picture = [
    '<picture>',
    `  <source media="(prefers-color-scheme: dark)" srcset="assets/${DARK_FILE}">`,
    `  <img src="assets/${LIGHT_FILE}" alt="${alt}" width="100%">`,
    '</picture>',
  ].join('\n')
  const extras = extrasHtml(project, theme)
  return [START, picture, ...(extras ? ['', extras] : []), END].join('\n')
}

/** Header plus body. */
export function fullReadme(project: Project, theme: Theme) {
  const body = project.body.trim()
  return `${headerMarkdown(project, theme)}\n${body ? `\n${body}\n` : ''}`
}

export const OLD_TITLE = /^(?:<img\b[^>]*>\s*)?# [^\n]*(?:\n+|$)/

/** Drop a leading `# Title` that only repeats the project's name, since the header shows it. */
export function dropRepeatedTitle(body: string, name: string) {
  const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  const title = body.match(OLD_TITLE)?.[0].replace(/^<img\b[^>]*>\s*/, '')
  return title && plain(title) === plain(name) ? body.replace(OLD_TITLE, '') : body
}

/** Remove a header written earlier by readmd, leaving the rest of the README. */
export function stripHeader(readme: string) {
  const start = readme.indexOf(START)
  const end = readme.indexOf(END, start)
  if (start < 0 || end < 0) return readme.trim()
  return `${readme.slice(0, start).trimEnd()}\n\n${readme.slice(end + END.length).trimStart()}`.trim()
}
