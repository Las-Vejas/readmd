import { CORNERS, FONTS, HEIGHTS, LAYOUTS, PATTERNS, PRESETS, TOOL_BADGES, type Palette, type Theme } from './theme'
import { getTool } from './tools'

export const BADGES = {
  license: 'license',
  stars: 'stars',
  release: 'latest release',
  lastCommit: 'last commit',
  issues: 'open issues',
} as const
export type BadgeId = keyof typeof BADGES

export interface Link { label: string; url: string }

/** Where a pulled README came from, and the versions of it we know about. */
export interface GitHubSource {
  repo: string
  path: string
  /** Blob id when pulled; null if there was no README. */
  sha: string | null
  /** Blob id we last sent, which reaches the default branch when a pull request merges. */
  sentSha: string | null
  private: boolean
}

export interface Project {
  id: string
  name: string
  tagline: string
  /** Data URL, or empty. */
  icon: string
  /** owner/name on GitHub, used by the badges. */
  repo: string
  badges: BadgeId[]
  /** Slugs of tool badges, in display order. */
  tools: string[]
  links: Link[]
  /** Everything in the README below the header. */
  body: string
  /** Bumped to redraw the pattern. */
  shuffle: number
  github?: GitHubSource
}

export interface State {
  theme: Theme
  projects: Project[]
  activeId: string
}

export function newProject(fields: Partial<Project> = {}): Project {
  return {
    id: crypto.randomUUID(), name: 'my-project', tagline: 'What it does, in one sentence',
    icon: '', repo: '', badges: [], tools: [], links: [], body: '', shuffle: 0, ...fields,
  }
}

export function initialState(): State {
  const project = newProject()
  return { theme: { ...PRESETS[0].theme, toolBadges: 'drawn' }, projects: [project], activeId: project.id }
}

/** Accepts owner/name or any GitHub URL; returns owner/name or ''. */
export function parseRepo(input: string) {
  const m = input.trim().match(/^(?:(?:git\+)?(?:https?|ssh|git):\/\/(?:[^@/]+@)?github\.com\/|git@github\.com:)?([\w-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#].*)?$/)
  return m ? `${m[1]}/${m[2]}` : ''
}

/** Whether a project stands for this GitHub repo. Names are case-insensitive there. */
export const linkedTo = (p: Project, fullName: string) => p.github?.repo.toLowerCase() === fullName.toLowerCase()

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})
const str = (v: unknown, fallback = '') => (typeof v === 'string' ? v : fallback)
const key = <T extends object>(v: unknown, options: T, fallback: keyof T) =>
  typeof v === 'string' && Object.hasOwn(options, v) ? (v as keyof T) : fallback

function readSource(raw: unknown): { github?: GitHubSource } {
  const g = obj(raw)
  const repo = str(g.repo)
  const path = str(g.path)
  if (!/^[\w-]+\/[\w.-]+$/.test(repo) || !/\.(md|markdown)$/i.test(path)) return {}
  const sha = (v: unknown) => (typeof v === 'string' ? v : null)
  return { github: { repo, path, sha: sha(g.sha), sentSha: sha(g.sentSha), private: g.private === true } }
}

/** Rebuild state from storage or a backup file, dropping anything malformed. */
export function readState(raw: unknown): State | null {
  const source = obj(raw)
  if (!Array.isArray(source.projects) || !source.projects.length) return null
  const base = PRESETS[0].theme
  const t = obj(source.theme)
  const palette = (v: unknown, fallback: Palette): Palette => {
    const p = obj(v)
    const color = (k: keyof Palette) => (/^#[0-9a-f]{6}$/i.test(str(p[k])) ? str(p[k]) : fallback[k])
    return { bg: color('bg'), text: color('text'), accent: color('accent'), accent2: color('accent2') }
  }
  const seen = new Set<string>()
  const projects = source.projects.map((item) => {
    const p = obj(item)
    const defaults = newProject()
    const id = str(p.id) && !seen.has(str(p.id)) ? str(p.id) : defaults.id
    seen.add(id)
    return {
      id,
      name: str(p.name, defaults.name),
      tagline: str(p.tagline),
      icon: /^data:image\//.test(str(p.icon)) ? str(p.icon) : '',
      repo: str(p.repo),
      badges: (Object.keys(BADGES) as BadgeId[]).filter((b) => Array.isArray(p.badges) && p.badges.includes(b)),
      tools: [...new Set((Array.isArray(p.tools) ? p.tools : []).filter((t) => typeof t === 'string' && getTool(t)))],
      links: (Array.isArray(p.links) ? p.links : []).map((l) => ({ label: str(obj(l).label), url: str(obj(l).url) })),
      body: str(p.body),
      shuffle: Number.isInteger(p.shuffle) ? (p.shuffle as number) : 0,
      ...readSource(p.github),
    }
  })
  return {
    theme: {
      layout: key(t.layout, LAYOUTS, base.layout),
      pattern: key(t.pattern, PATTERNS, base.pattern),
      font: key(t.font, FONTS, base.font),
      height: key(t.height, HEIGHTS, base.height),
      corners: key(t.corners, CORNERS, base.corners),
      light: palette(t.light, base.light),
      dark: palette(t.dark, base.dark),
      toolBadges: key(t.toolBadges, TOOL_BADGES, 'drawn'),
    },
    projects,
    activeId: projects.some((p) => p.id === source.activeId) ? str(source.activeId) : projects[0].id,
  }
}
