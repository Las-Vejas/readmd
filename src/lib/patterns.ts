import { mix, type Palette, type PatternId } from './theme'

export interface Rect { x: number; y: number; w: number; h: number }

/** Small seeded generator, so a project name always draws the same pattern. */
export function seeded(seed: string) {
  let h = 1779033703 ^ seed.length
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  return () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Rng = () => number
const n = (v: number) => String(Math.round(v * 10) / 10)

/** Square cells that exactly fill the height, right-aligned in the rect. */
function grid(r: Rect, target: number) {
  const rows = Math.max(1, Math.round(r.h / target))
  const s = r.h / rows
  const cols = Math.ceil(r.w / s)
  const cells: { x: number; y: number; col: number }[] = []
  for (let col = 0; col < cols; col++)
    for (let row = 0; row < rows; row++)
      cells.push({ x: r.x + r.w - (cols - col) * s, y: r.y + row * s, col })
  return { s, cols, cells }
}

function shapes(r: Rect, p: Palette, rnd: Rng) {
  const faint = mix(p.bg, p.accent, 0.22)
  const { s, cells } = grid(r, 86)
  return cells
    .map(({ x, y }) => {
      const pick = rnd()
      const kind = Math.floor(rnd() * 6)
      const turn = Math.floor(rnd() * 4) * 90
      const fill = pick < 0.42 ? p.accent : pick < 0.62 ? p.accent2 : faint
      const under = rnd() < 0.3 ? `<path d="M0 0h${n(s)}v${n(s)}H0z" fill="${faint}"/>` : ''
      const S = n(s), H = n(s / 2)
      const d = [
        `M0 0h${S}A${S} ${S} 0 0 1 0 ${S}z`,
        `M0 0h${S}L0 ${S}z`,
        `M0 0h${S}A${H} ${H} 0 0 1 0 0z`,
        `M${H} 0A${H} ${H} 0 0 1 ${H} ${S}A${H} ${H} 0 0 1 ${H} 0z`,
        `M0 0h${H}v${S}H0z`,
        '',
      ][kind]
      if (!d && !under) return ''
      return `<g transform="translate(${n(x)} ${n(y)}) rotate(${turn} ${H} ${H})">${under}${d && `<path d="${d}" fill="${fill === faint && under ? p.accent : fill}"/>`}</g>`
    })
    .join('')
}

function ridges(r: Rect, p: Palette, rnd: Rng) {
  const lines = Math.max(6, Math.round(r.h / 17))
  const amp = Math.min(r.h * 0.42, 110)
  const top = r.y + amp
  const gap = (r.h - amp) / (lines - 1)
  // Peaks are sized in pixels, so a wide band gets more of them rather than flatter ones.
  const count = Math.max(3, Math.round(r.w / 110))
  const samples = Math.round(r.w / 6)
  const peaks = Array.from({ length: count }, () => ({ at: 0.04 + rnd() * 0.92, width: (22 + rnd() * 40) / r.w, h: 0.3 + rnd() * 0.9 }))
  let out = ''
  for (let i = 0; i < lines; i++) {
    const wobble = peaks.map(() => ({ shift: ((rnd() - 0.5) * 44) / r.w, scale: 0.35 + rnd() * 0.65 }))
    const phase = rnd() * 6.28
    const base = top + i * gap
    let d = ''
    for (let step = 0; step <= samples; step++) {
      const t = step / samples
      let v = 0.03 * (1 + Math.sin((t * r.w) / 11 + phase))
      peaks.forEach((k, j) => {
        v += k.h * wobble[j].scale * Math.exp(-(((t - k.at - wobble[j].shift) / k.width) ** 2))
      })
      d += `${step ? 'L' : 'M'}${n(r.x + t * r.w)} ${n(base - (1 - Math.exp(-v)) * amp)}`
    }
    out += `<path d="${d}V${n(r.y + r.h + 4)}H${n(r.x)}z" fill="${p.bg}"/><path d="${d}" fill="none" stroke="${mix(p.accent, p.accent2, i / (lines - 1))}" stroke-width="3" stroke-linejoin="round"/>`
  }
  return out
}

function commits(r: Rect, p: Palette, rnd: Rng) {
  const { s, cols, cells } = grid(r, 34)
  const activity = Array.from({ length: cols }, () => rnd() ** 1.4)
  const gap = s * 0.16
  return cells
    .map(({ x, y, col }) => {
      const level = Math.min(4, Math.floor(rnd() * 3.2 + activity[col] * 3))
      const fill = rnd() < 0.05 ? p.accent2 : mix(p.bg, p.accent, [0.1, 0.28, 0.5, 0.75, 1][level])
      return `<rect x="${n(x + gap / 2)}" y="${n(y + gap / 2)}" width="${n(s - gap)}" height="${n(s - gap)}" rx="${n(s * 0.16)}" fill="${fill}"/>`
    })
    .join('')
}

function rings(r: Rect, p: Palette, rnd: Rng) {
  const step = 26
  const cx = r.x + r.w * (0.35 + rnd() * 0.4)
  const cy = r.y + r.h * (rnd() < 0.5 ? 0.1 + rnd() * 0.25 : 0.65 + rnd() * 0.25)
  const count = Math.ceil(Math.hypot(r.w, r.h) / step)
  const hot = 1 + Math.floor(rnd() * 4)
  let out = ''
  for (let i = count; i >= 1; i--) {
    const color = i === hot ? p.accent2 : mix(p.accent, p.bg, Math.min(0.8, (i / count) * 1.05))
    out += `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(i * step - 8)}" fill="none" stroke="${color}" stroke-width="${i === hot ? 14 : 5 + Math.floor(rnd() * 3) * 4}"/>`
  }
  return out
}

function loops(r: Rect, p: Palette, rnd: Rng) {
  const { s, cells } = grid(r, 68)
  const h = s / 2
  let under = '', over = ''
  for (const { x, y } of cells) {
    const a = rnd() < 0.5
    // Two quarter arcs per cell; the ends always meet at the cell edges' midpoints.
    const d = a
      ? `M${n(x + h)} ${n(y)}A${n(h)} ${n(h)} 0 0 1 ${n(x)} ${n(y + h)}M${n(x + s)} ${n(y + h)}A${n(h)} ${n(h)} 0 0 0 ${n(x + h)} ${n(y + s)}`
      : `M${n(x + h)} ${n(y)}A${n(h)} ${n(h)} 0 0 0 ${n(x + s)} ${n(y + h)}M${n(x)} ${n(y + h)}A${n(h)} ${n(h)} 0 0 1 ${n(x + h)} ${n(y + s)}`
    under += d
    if (rnd() < 0.1) over += `<circle cx="${n(x + (a ? 0 : s))}" cy="${n(y)}" r="${n(s * 0.17)}" fill="${p.accent2}"/>`
  }
  return `<path d="${under}" fill="none" stroke="${p.accent}" stroke-width="${n(s * 0.24)}" stroke-linecap="round"/>${over}`
}

function dots(r: Rect, p: Palette, rnd: Rng) {
  const { s, cols, cells } = grid(r, 30)
  return cells
    .map(({ x, y, col }) => {
      const lit = rnd() < 0.05
      const fill = lit ? p.accent : mix(p.bg, p.accent2, 0.15 + (col / cols) * 0.4)
      return `<circle cx="${n(x + s / 2)}" cy="${n(y + s / 2)}" r="${lit ? 4 : 2.5}" fill="${fill}"/>`
    })
    .join('')
}

function ticks(r: Rect, p: Palette, rnd: Rng) {
  const step = 12
  const count = Math.floor(r.w / step)
  const marked = Math.floor(count * (0.55 + rnd() * 0.4))
  const phase = rnd() * 6.28
  const tallest = Math.min(r.h * 0.7, 90)
  let plain = '', hot = ''
  for (let i = 0; i < count; i++) {
    const swell = 0.5 + 0.5 * Math.sin(i / 7 + phase)
    const h = tallest * (i === marked ? 1 : 0.12 + 0.6 * swell * rnd())
    const d = `M${n(r.x + (i + 0.5) * step)} ${n(r.y + r.h)}v${n(-h)}`
    if (i === marked) hot = d
    else plain += d
  }
  return `<path d="${plain}" stroke="${mix(p.bg, p.accent, 0.45)}" stroke-width="2"/><path d="${hot}" stroke="${p.accent2}" stroke-width="3"/>`
}

function trace(r: Rect, p: Palette, rnd: Rng) {
  const waves = Array.from({ length: 3 }, (_, i) => ({ k: (i + 1) * (1.5 + rnd()), at: rnd() * 6.28, h: 0.5 / (i + 1) }))
  const amp = Math.min(r.h * 0.28, 80)
  const samples = Math.round(r.w / 6)
  const inset = 16
  let d = '', endX = 0, endY = 0
  for (let i = 0; i <= samples; i++) {
    const t = i / samples
    endX = r.x + inset + t * (r.w * 0.86 - inset)
    endY = r.y + r.h / 2 + amp * waves.reduce((v, w) => v + w.h * Math.sin(t * 6.28 * w.k * 0.6 + w.at), 0)
    d += `${i ? 'L' : 'M'}${n(endX)} ${n(endY)}`
  }
  return `<path d="${d}" fill="none" stroke="${mix(p.bg, p.accent, 0.7)}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${n(endX)}" cy="${n(endY)}" r="7" fill="${p.accent}"/>`
}

/** A small mirrored 5x5 mark, like a default avatar. */
function stamp(r: Rect, p: Palette, rnd: Rng) {
  const s = Math.min(r.h * 0.5, r.w * 0.6, 130) / 5
  const x = r.w > 300 ? r.x + r.w - 72 - s * 5 : r.x + (r.w - s * 5) / 2
  const y = r.y + (r.h - s * 5) / 2
  // Fill 8 of the 15 cells in the left half, so every mark has a similar weight.
  const filled = Array.from({ length: 15 }, (_, cell) => ({ cell, order: rnd() }))
    .sort((a, b) => a.order - b.order)
    .slice(0, 8)
  let d = ''
  for (const { cell } of filled) {
    const col = cell % 3
    const row = Math.floor(cell / 3)
    for (const c of col === 2 ? [2] : [col, 4 - col]) d += `M${n(x + c * s)} ${n(y + row * s)}h${n(s)}v${n(s)}h${n(-s)}z`
  }
  return `<path d="${d}" fill="${p.accent}" shape-rendering="crispEdges"/>`
}

export function drawPattern(id: PatternId, rect: Rect, palette: Palette, seed: string) {
  if (id === 'none') return ''
  return { shapes, ridges, commits, rings, loops, dots, ticks, trace, stamp }[id](rect, palette, seeded(seed))
}
