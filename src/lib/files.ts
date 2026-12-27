import { renderHeader, type FontPair } from './header'
import type { Project } from './project'
import { DARK_FILE, LIGHT_FILE } from './readme'
import type { Theme } from './theme'
import { getTool, renderTool, shieldsUrl, toolFile } from './tools'

/** Every image the README header needs, by file name within `assets`. */
export function headerImages(project: Project, theme: Theme, fonts: FontPair): Record<string, string> {
  return {
    [LIGHT_FILE]: renderHeader(project, theme, 'light', fonts),
    [DARK_FILE]: renderHeader(project, theme, 'dark', fonts),
    ...Object.fromEntries(
      project.tools
        .map((slug) => getTool(slug)!)
        .filter((tool) => !shieldsUrl(tool, theme))
        .map((tool) => [toolFile(tool.slug), renderTool(tool, theme, fonts)]),
    ),
  }
}
