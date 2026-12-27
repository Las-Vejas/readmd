import { readFileSync } from 'node:fs'
import opentype from 'opentype.js'
import { describe, expect, it } from 'vitest'
import { fitName, missingGlyphs, renderHeader } from './header'
import { newProject, parseRepo, readState, initialState } from './project'
import { END, START, dropRepeatedTitle, fullReadme, headerMarkdown, stripHeader } from './readme'
import { LAYOUTS, PATTERNS, PRESETS, HEIGHTS, contrast, type LayoutId, type PatternId, type HeightId } from './theme'

const font = (w: number) => {
  const b = readFileSync(`node_modules/@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-${w}-normal.woff`)
  return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer)
}
const fonts = { display: font(700), text: font(400) }
const theme = PRESETS[0].theme

describe('header', () => {
  it.each(Object.keys(LAYOUTS) as LayoutId[])('draws every pattern and height without bad numbers: %s', (layout) => {
      for (const pattern of Object.keys(PATTERNS) as PatternId[])
        for (const height of Object.keys(HEIGHTS) as HeightId[])
          for (const p of [newProject(), newProject({ name: '', tagline: '' }), newProject({ name: 'a-very-long-project-name-indeed', tagline: 'word '.repeat(60), icon: 'data:image/png;base64,AA' })]) {
            const svg = renderHeader(p, { ...theme, layout, pattern, height }, 'dark', fonts)
            expect(svg).not.toMatch(/NaN|undefined|Infinity|="-[\d.]+" height|width="-/)
          }
  })
  it('is stable for a name, and differs between names and shuffles', () => {
    const p = newProject({ name: 'one' })
    const draw = (x: typeof p) => renderHeader(x, theme, 'light', fonts)
    expect(draw(p)).toBe(draw({ ...p }))
    expect(draw(p)).not.toBe(draw({ ...p, shuffle: 1 }))
  })
  it('keeps names inside the text area', () => {
    const { lines, size } = fitName(fonts.display, 'some-extremely-long-name', 600, 128, 200)
    for (const l of lines) expect(fonts.display.getAdvanceWidth(l, size)).toBeLessThanOrEqual(600.01)
    expect(lines).toHaveLength(2)
  })
  it('escapes text and reports missing glyphs', () => {
    expect(renderHeader(newProject({ name: '<b>"&' }), theme, 'light', fonts)).not.toContain('<b>')
    expect(missingGlyphs(fonts.display, 'hi 日本')).toEqual(['日', '本'])
  })
})

describe('readme', () => {
  const p = newProject({ name: 'x', body: '## Install\n\nnpm i x', repo: 'https://github.com/a/b.git', badges: ['stars'], links: [{ label: 'Docs', url: 'https://d.dev/?a=1&b=2' }] })
  it('round-trips the body through repeated saves', () => {
    const once = fullReadme(p, theme)
    expect(stripHeader(once)).toBe(p.body)
    expect(fullReadme({ ...p, body: stripHeader(once) }, theme)).toBe(once)
  })
  it('leaves READMEs without a readmd header alone', () => {
    expect(stripHeader('# Hi\n\ntext\n')).toBe('# Hi\n\ntext')
    expect(stripHeader(`${START}\nunterminated`)).toBe(`${START}\nunterminated`)
    expect(stripHeader(`top\n${START}\nx\n${END}\nbottom`)).toBe('top\n\nbottom')
  })
  it('drops only a title that repeats the name', () => {
    expect(dropRepeatedTitle('# My Tool 🚀\n\ntext', 'my-tool')).toBe('text')
    expect(dropRepeatedTitle('<img src="a.svg">\n\n# my-tool\ntext', 'my-tool')).toBe('text')
    expect(dropRepeatedTitle('# Getting started\n\ntext', 'my-tool')).toBe('# Getting started\n\ntext')
  })
  it('links badges to the parsed repo', () => {
    expect(headerMarkdown(p, theme)).toContain('flat.badgen.net/github/stars/a/b?')
  })
})

describe('state', () => {
  it('parses GitHub remotes', () => {
    for (const s of ['a/b', 'git@github.com:a/b.git', 'https://github.com/a/b/tree/main', 'ssh://git@github.com/a/b.git']) expect(parseRepo(s)).toBe('a/b')
    for (const s of ['', 'nope', 'https://gitlab.com/a/b']) expect(parseRepo(s)).toBe('')
  })
  it('round-trips, and repairs damaged backups', () => {
    const s = initialState()
    expect(readState(JSON.parse(JSON.stringify(s)))).toEqual(s)
    expect(readState({})).toBeNull()
    const fixed = readState({ theme: { font: 'toString', light: { bg: '"/><script>' } }, projects: [{ name: 'k' }] })!
    expect(fixed.theme.font).toBe('bricolage')
    expect(fixed.theme.light.bg).toBe(theme.light.bg)
    expect(fixed.projects[0].name).toBe('k')
  })
})

it('ships presets with readable text', () => {
  for (const { theme: t } of PRESETS) for (const m of [t.light, t.dark]) expect(contrast(m.text, m.bg)).toBeGreaterThan(7)
})
