import { afterEach, expect, it, vi } from 'vitest'
import { fakeGitHub } from './fakeGitHub'
import { ConflictError, listAppRepos, pullReadme, sendReadme } from './github'

afterEach(() => vi.unstubAllGlobals())

const files = { readme: 'new ✓', images: { 'readme-header-light.svg': '<svg>l</svg>', 'readme-header-dark.svg': '<svg>d</svg>' } }

async function setup(initial: Record<string, string>, options = {}) {
  const hub = fakeGitHub(initial, options)
  vi.stubGlobal('fetch', hub.fetch)
  const pulled = await pullReadme('t', 'me/app')
  return { hub, pulled, source: { repo: 'me/app', path: pulled.path, sha: pulled.sha, sentSha: null as string | null, private: false } }
}

it('pushes one commit and keeps other files', async () => {
  const { hub, pulled, source } = await setup({ 'README.md': 'héllo 日本', 'src/a.js': 'x' })
  expect(pulled.text).toBe('héllo 日本')
  expect((await sendReadme('t', source, files, 'push')).kind).toBe('pushed')
  expect(hub.read('main')).toEqual({ 'README.md': 'new ✓', 'src/a.js': 'x', 'assets/readme-header-light.svg': '<svg>l</svg>', 'assets/readme-header-dark.svg': '<svg>d</svg>' })
  expect((await sendReadme('t', source, files, 'push')).kind).toBe('unchanged')
})

it('opens a pull request without touching main, then adds to it', async () => {
  const { hub, source } = await setup({ 'README.md': 'old' })
  const first = await sendReadme('t', source, files, 'pr')
  expect(hub.read('main')).toEqual({ 'README.md': 'old' })
  const again = await sendReadme('t', { ...source, sentSha: first.sha }, { ...files, readme: 'newer' }, 'pr')
  expect(again.url).toBe(first.url)
  expect(hub.pulls).toHaveLength(1)
  expect(hub.read(hub.pulls[0].head)['README.md']).toBe('newer')
})

it.each(['push', 'pr'] as const)('refuses to overwrite a README that changed: %s', async (mode) => {
  const { hub, source } = await setup({ 'README.md': 'old' })
  hub.edit('main', 'README.md', 'someone else')
  await expect(sendReadme('t', source, files, mode)).rejects.toBeInstanceOf(ConflictError)
  expect(hub.read('main')).toEqual({ 'README.md': 'someone else' })
  expect(hub.pulls).toHaveLength(0)
})

it('refuses when someone edited the README in the open pull request', async () => {
  const { hub, source } = await setup({ 'README.md': 'old' })
  const { sha } = await sendReadme('t', source, files, 'pr')
  hub.edit(hub.pulls[0].head, 'README.md', 'reviewer edit')
  await expect(sendReadme('t', { ...source, sentSha: sha }, { ...files, readme: 'mine' }, 'pr')).rejects.toBeInstanceOf(ConflictError)
})

it('creates a missing README, but not over one added since', async () => {
  const { hub, source, pulled } = await setup({ a: 'x' })
  expect(pulled.sha).toBeNull()
  await sendReadme('t', source, files, 'push')
  expect(hub.read('main')['README.md']).toBe('new ✓')
  await expect(sendReadme('t', source, { ...files, readme: 'other' }, 'push')).rejects.toBeInstanceOf(ConflictError)
})

it('puts images beside a README in a subfolder', async () => {
  const { hub, source } = await setup({ '.github/README.md': 'old' })
  await sendReadme('t', source, files, 'push')
  expect(Object.keys(hub.read('main'))).toContain('.github/assets/readme-header-dark.svg')
})

it('removes its own unused badges and nothing else', async () => {
  const { hub, source } = await setup({ 'README.md': 'old', 'assets/readme-badge-rust.svg': 'x', 'assets/photo.svg': 'y', 'docs/readme-badge-rust.svg': 'z' })
  await sendReadme('t', source, { ...files, images: { 'readme-badge-kicad.svg': 'k' } }, 'push')
  expect(Object.keys(hub.read('main')).sort()).toEqual(['README.md', 'assets/photo.svg', 'assets/readme-badge-kicad.svg', 'docs/readme-badge-rust.svg'])
})

it('lists writable repos from every active installation, newest first', async () => {
  const repo = (full_name: string, pushed_at: string, extra = {}) => ({ full_name, name: full_name.split('/')[1], pushed_at, private: false, permissions: { push: true }, ...extra })
  const pages: Record<string, unknown> = {
    '/user/installations?per_page=100': { installations: [{ id: 1 }, { id: 2 }, { id: 3, suspended_at: 'x' }] },
    '/user/installations/1/repositories?per_page=100&page=1': { repositories: Array.from({ length: 100 }, (_, i) => repo(`me/r${i}`, '2025', { archived: i > 0 })) },
    '/user/installations/1/repositories?per_page=100&page=2': { repositories: [repo('me/last', '2024'), repo('me/readonly', '2026', { permissions: { push: false } })] },
    '/user/installations/2/repositories?per_page=100&page=1': { repositories: [repo('org/new', '2026')] },
  }
  vi.stubGlobal('fetch', async (url: string) => new Response(JSON.stringify(pages[url.replace('https://api.github.com', '')])))
  expect((await listAppRepos('t')).map((r) => r.fullName)).toEqual(['org/new', 'me/r0', 'me/last'])
})

it('explains protected branches, other formats and bad tokens', async () => {
  const { source } = await setup({ 'README.md': 'old' }, { protect: true })
  await expect(sendReadme('t', source, files, 'push')).rejects.toThrow('try a pull request')
  await expect(setup({ 'README.rst': 'x' })).rejects.toThrow('only edits markdown')
  vi.stubGlobal('fetch', async () => new Response('{}', { status: 401 }))
  await expect(pullReadme('t', 'me/app')).rejects.toThrow('rejected the sign-in')
})
