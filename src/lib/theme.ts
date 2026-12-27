export type Mode = 'light' | 'dark'

export interface Palette {
  bg: string
  text: string
  accent: string
  accent2: string
}

export const LAYOUTS = { side: 'Side', center: 'Centered', band: 'Band' } as const
export const PATTERNS = {
  shapes: 'Shapes',
  ridges: 'Ridges',
  commits: 'Commits',
  rings: 'Rings',
  loops: 'Loops',
  dots: 'Dots',
  ticks: 'Ticks',
  trace: 'Trace',
  stamp: 'Stamp',
  none: 'None',
} as const
export const FONTS = {
  bricolage: 'Bricolage Grotesque',
  unbounded: 'Unbounded',
  young: 'Young Serif',
  jetbrains: 'JetBrains Mono',
  shoulders: 'Big Shoulders',
  gabarito: 'Gabarito',
} as const
export const HEIGHTS = { short: 260, regular: 340, tall: 440 } as const
export const CORNERS = { square: 0, soft: 20, round: 48 } as const

/** Who makes the language, framework and app badges. */
export const TOOL_BADGES = { drawn: 'made by readmd', shields: 'shields.io' } as const

export type ToolBadgeId = keyof typeof TOOL_BADGES
export type LayoutId = keyof typeof LAYOUTS
export type PatternId = keyof typeof PATTERNS
export type FontId = keyof typeof FONTS
export type HeightId = keyof typeof HEIGHTS
export type CornerId = keyof typeof CORNERS

/** The look shared by every project. */
export interface Theme {
  layout: LayoutId
  pattern: PatternId
  font: FontId
  height: HeightId
  corners: CornerId
  light: Palette
  dark: Palette
  toolBadges: ToolBadgeId
}

/** The look a preset sets; where badges come from is left as you chose it. */
export type Look = Omit<Theme, 'toolBadges'>

export const PRESETS: { name: string; quiet?: boolean; theme: Look }[] = [
  {
    name: 'Playground',
    theme: {
      layout: 'side', pattern: 'shapes', font: 'bricolage', height: 'regular', corners: 'soft',
      light: { bg: '#E4ECF7', text: '#14233F', accent: '#2456E6', accent2: '#F0643C' },
      dark: { bg: '#14203A', text: '#EDF2FC', accent: '#6C93FF', accent2: '#FF8159' },
    },
  },
  {
    name: 'Ridgeline',
    theme: {
      layout: 'band', pattern: 'ridges', font: 'shoulders', height: 'tall', corners: 'square',
      light: { bg: '#F2D9DF', text: '#451329', accent: '#A81E52', accent2: '#E2703A' },
      dark: { bg: '#35101F', text: '#FBE6EC', accent: '#F0719B', accent2: '#F5A063' },
    },
  },
  {
    name: 'Contribution',
    theme: {
      layout: 'side', pattern: 'commits', font: 'jetbrains', height: 'short', corners: 'soft',
      light: { bg: '#E3F1E7', text: '#0F3323', accent: '#177A48', accent2: '#8BBF3D' },
      dark: { bg: '#0E2A1E', text: '#E2F5E9', accent: '#3FC47C', accent2: '#C3E265' },
    },
  },
  {
    name: 'Broadcast',
    theme: {
      layout: 'center', pattern: 'rings', font: 'unbounded', height: 'regular', corners: 'round',
      light: { bg: '#E9E3F8', text: '#291654', accent: '#6638C9', accent2: '#D1489B' },
      dark: { bg: '#22143F', text: '#F1EBFF', accent: '#A588F5', accent2: '#F27CC0' },
    },
  },
  {
    name: 'Spaghetti',
    theme: {
      layout: 'side', pattern: 'loops', font: 'gabarito', height: 'regular', corners: 'round',
      light: { bg: '#FFD95C', text: '#33240A', accent: '#C23A1C', accent2: '#1D6B62' },
      dark: { bg: '#3A2A0C', text: '#FFF0C2', accent: '#FF8562', accent2: '#5CC4B4' },
    },
  },
  {
    name: 'Letterhead',
    quiet: true,
    theme: {
      layout: 'center', pattern: 'none', font: 'young', height: 'short', corners: 'square',
      light: { bg: '#D8E5E5', text: '#0D3B45', accent: '#0F7282', accent2: '#B4552D' },
      dark: { bg: '#0D2F37', text: '#DFF0F0', accent: '#5DBCCB', accent2: '#E9966F' },
    },
  },
  {
    name: 'Wack',
    quiet: true,
    theme: {
      layout: 'side', pattern: 'none', font: 'jetbrains', height: 'short', corners: 'square',
      light: { bg: '#F5F5F5', text: '#171717', accent: '#007595', accent2: '#525252' },
      dark: { bg: '#171717', text: '#FFFFFF', accent: '#53EAFD', accent2: '#A1A1A1' },
    },
  },
  // The next four sit on GitHub's own page colours, so the banner has no visible edge.
  {
    name: 'Dotted',
    quiet: true,
    theme: {
      layout: 'side', pattern: 'dots', font: 'bricolage', height: 'short', corners: 'square',
      light: { bg: '#FFFFFF', text: '#1F2328', accent: '#007595', accent2: '#59636E' },
      dark: { bg: '#0D1117', text: '#F0F6FC', accent: '#53EAFD', accent2: '#9198A1' },
    },
  },
  {
    name: 'Ticker',
    quiet: true,
    theme: {
      layout: 'band', pattern: 'ticks', font: 'jetbrains', height: 'short', corners: 'square',
      light: { bg: '#FFFFFF', text: '#1F2328', accent: '#59636E', accent2: '#007595' },
      dark: { bg: '#0D1117', text: '#F0F6FC', accent: '#9198A1', accent2: '#53EAFD' },
    },
  },
  {
    name: 'Trace',
    quiet: true,
    theme: {
      layout: 'side', pattern: 'trace', font: 'gabarito', height: 'short', corners: 'square',
      light: { bg: '#FFFFFF', text: '#1F2328', accent: '#1A7F5A', accent2: '#59636E' },
      dark: { bg: '#0D1117', text: '#F0F6FC', accent: '#6FD6AE', accent2: '#9198A1' },
    },
  },
  {
    name: 'Stamp',
    quiet: true,
    theme: {
      layout: 'side', pattern: 'stamp', font: 'young', height: 'short', corners: 'square',
      light: { bg: '#FFFFFF', text: '#1F2328', accent: '#7A4B8F', accent2: '#59636E' },
      dark: { bg: '#0D1117', text: '#F0F6FC', accent: '#CBA3DD', accent2: '#9198A1' },
    },
  },
]

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** Mix `b` into `a`; amount 0 returns `a`, 1 returns `b`. */
export function mix(a: string, b: string, amount: number) {
  const cb = channels(b)
  return (
    '#' +
    channels(a)
      .map((v, i) => Math.round(v + (cb[i] - v) * amount).toString(16).padStart(2, '0'))
      .join('')
  )
}

/** WCAG contrast ratio between two hex colours. */
export function contrast(a: string, b: string) {
  const lum = (hex: string) => {
    const [r, g, bl] = channels(hex).map((v) => {
      const s = v / 255
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
