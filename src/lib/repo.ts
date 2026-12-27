import { stripHeader } from './readme'
import { parseRepo, type Project } from './project'
import { TOOL_FILE } from './tools'

// The File System Access API is missing from TypeScript's DOM types.
type Dir = FileSystemDirectoryHandle
const picker = (window as unknown as { showDirectoryPicker?: (o: object) => Promise<Dir> }).showDirectoryPicker

export const canOpenFolders = Boolean(picker)

export interface OpenRepo {
  dir: Dir
  readmeName: string
  /** README contents as last read or written; null if there was no README. */
  onDisk: string | null
}

async function readText(dir: Dir, name: string) {
  try {
    return await (await (await dir.getFileHandle(name)).getFile()).text()
  } catch (e) {
    if (e instanceof DOMException && ['NotFoundError', 'TypeMismatchError'].includes(e.name)) return null
    throw e
  }
}

async function writeText(dir: Dir, name: string, text: string) {
  const stream = await (await dir.getFileHandle(name, { create: true })).createWritable()
  await stream.write(text)
  await stream.close()
}

/** Ask for a folder and read what it says about the project. Null if cancelled. */
export async function openRepo(): Promise<{ repo: OpenRepo; found: Partial<Project> } | null> {
  let dir: Dir
  try {
    dir = await picker!.call(window, { mode: 'readwrite' })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return null
    throw e
  }
  let readmeName = 'README.md'
  for await (const name of (dir as unknown as { keys(): AsyncIterable<string> }).keys())
    if (/^readme\.md$/i.test(name)) readmeName = name
  const onDisk = await readText(dir, readmeName)

  const found: Partial<Project> = { name: dir.name, body: stripHeader(onDisk ?? '') }
  try {
    const pkg = JSON.parse((await readText(dir, 'package.json')) ?? '{}')
    if (typeof pkg.description === 'string' && pkg.description) found.tagline = pkg.description
  } catch {
    // An unreadable package.json only costs us the suggested tagline.
  }
  try {
    const config = await readText(await dir.getDirectoryHandle('.git'), 'config')
    const url = config?.match(/\[remote "origin"\][^[]*?url\s*=\s*(\S+)/)?.[1]
    if (url && parseRepo(url)) found.repo = parseRepo(url)
  } catch {
    // Not a git checkout, or the browser won't expose .git.
  }
  return { repo: { dir, readmeName, onDisk }, found }
}

/** True if the README was edited elsewhere since we last read or wrote it. */
export async function changedOnDisk(repo: OpenRepo) {
  return (await readText(repo.dir, repo.readmeName)) !== repo.onDisk
}

export async function saveRepo(repo: OpenRepo, readme: string, images: Record<string, string>): Promise<OpenRepo> {
  const assets = await repo.dir.getDirectoryHandle('assets', { create: true })
  for (const [name, svg] of Object.entries(images)) await writeText(assets, name, svg)
  // Clear out badges this project no longer uses.
  const present: string[] = []
  for await (const name of (assets as unknown as { keys(): AsyncIterable<string> }).keys()) present.push(name)
  for (const name of present) if (TOOL_FILE.test(name) && !(name in images)) await assets.removeEntry(name)
  await writeText(repo.dir, repo.readmeName, readme)
  return { ...repo, onDisk: readme }
}
