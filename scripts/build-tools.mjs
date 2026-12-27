// Writes src/lib/tools.json, the list of tool badges. Run with: npm run tools
// To add one, put its simple-icons slug in a group below. Marks that simple-icons
// doesn't carry come from ./devicon; tools without any free mark get just their color.
import { readFileSync, writeFileSync } from 'node:fs'
import * as simpleIcons from 'simple-icons'

const GROUPS = {
  languages:
    'javascript typescript python rust go c cplusplus +csharp dotnet +java kotlin swift dart php ruby lua luau zig elixir erlang haskell scala clojure ocaml r julia perl nim crystal fortran gnubash +powershell +matlab solidity webassembly html5 css sass markdown latex',
  frameworks:
    'react nextdotjs vuedotjs nuxt svelte angular astro solid preact qwik htmx alpinedotjs jquery tailwindcss bootstrap threedotjs p5dotjs nodedotjs deno bun express fastify nestjs hono django flask fastapi rubyonrails laravel spring flutter expo ionic electron tauri qt graphql trpc prisma drizzle vite webpack vitest jest +playwright cypress storybook',
  'hardware and cad':
    'kicad +fusion autodesk autocad freecad openscad tinkercad =solidworks =onshape =altium eagle easyeda blender arduino platformio espressif raspberrypi stmicroelectronics micropython esphome homeassistant bambulab =prusaslicer =cura =klipper octoprint',
  'apps and design':
    'figma +photoshop +illustrator +premierepro +aftereffects inkscape gimp krita aseprite godotengine unity unrealengine bevy +vscode +visualstudio vscodium neovim vim intellijidea obsidian notion +slack discord',
  'data and ai':
    'postgresql mysql sqlite mongodb redis mariadb elasticsearch supabase firebase tensorflow pytorch numpy pandas scikitlearn jupyter opencv huggingface ollama claude',
  'systems and hosting':
    'docker kubernetes git github gitlab githubactions linux ubuntu debian archlinux nixos cmake llvm nginx apache caddy grafana prometheus rabbitmq cloudflare cloudflareworkers vercel netlify +amazonwebservices googlecloud +azure digitalocean hetzner railway',
}

const DEVICON = {
  csharp: ['C#', '68217A'], java: ['Java', 'EA2D2E'], powershell: ['PowerShell', '2C5591'], matlab: ['MATLAB', '0076A8'],
  playwright: ['Playwright', '2EAD33'], fusion: ['Fusion 360', 'FF6A00'], photoshop: ['Photoshop', '001E36'],
  illustrator: ['Illustrator', '330000'], premierepro: ['Premiere Pro', '2A0634'], aftereffects: ['After Effects', '1F0740'],
  vscode: ['VS Code', '007ACC'], visualstudio: ['Visual Studio', '52218A'], slack: ['Slack', '4A154B'],
  amazonwebservices: ['AWS', 'FF9900'], azure: ['Azure', '0078D4'],
}
const COLOR_ONLY = {
  solidworks: ['SolidWorks', 'DA291C'], onshape: ['Onshape', '1B5FAA'], altium: ['Altium Designer', 'A5915F'],
  prusaslicer: ['PrusaSlicer', 'FA6831'], cura: ['Cura', '196EF0'], klipper: ['Klipper', 'B12F35'],
}
const TITLES = { gnubash: 'Bash', espressif: 'ESP32', stmicroelectronics: 'STM32', godotengine: 'Godot', latex: 'LaTeX' }
const KEYWORDS = {
  javascript: 'js', typescript: 'ts', python: 'py', go: 'golang', cplusplus: 'cpp', csharp: 'cs', gnubash: 'shell sh',
  fusion: 'autodesk fusion360', espressif: 'espressif esp8266', stmicroelectronics: 'stmicroelectronics', eagle: 'pcb',
  kicad: 'pcb eda', easyeda: 'pcb', altium: 'pcb', kubernetes: 'k8s', postgresql: 'postgres', vscode: 'visual studio code',
  amazonwebservices: 'amazon web services', googlecloud: 'gcp', photoshop: 'adobe', illustrator: 'adobe',
  premierepro: 'adobe', aftereffects: 'adobe', rubyonrails: 'ror', bambulab: 'slicer 3d printer', prusaslicer: '3d printer',
  cura: 'slicer 3d printer', klipper: '3d printer', octoprint: '3d printer', nodedotjs: 'nodejs',
}

const icons = Object.fromEntries(Object.values(simpleIcons).map((i) => [i.slug, i]))

function fromDevicon(slug) {
  const svg = readFileSync(new URL(`./devicon/${slug}.svg`, import.meta.url), 'utf8')
  if (/transform=|<(circle|rect|polygon|ellipse|g)\b/.test(svg)) throw new Error(`${slug}: only plain paths are supported`)
  const paths = [...svg.matchAll(/<path\b[^>]*>/g)].map(([tag]) => ({
    d: tag.match(/\sd="([^"]+)"/)[1].replace(/\s+/g, ' '),
    ...(tag.includes('fill-rule="evenodd"') ? { evenodd: true } : {}),
  }))
  return { size: Number(svg.match(/viewBox="0 0 (\d+) \1"/)[1]), paths }
}

const tools = Object.entries(GROUPS).flatMap(([group, list]) =>
  list.split(' ').map((entry) => {
    const slug = entry.replace(/^[+=]/, '')
    const extra = KEYWORDS[slug] ? { keywords: KEYWORDS[slug] } : {}
    if (entry[0] === '+') return { slug, title: DEVICON[slug][0], color: `#${DEVICON[slug][1]}`, group, ...extra, icon: fromDevicon(slug) }
    if (entry[0] === '=') return { slug, title: COLOR_ONLY[slug][0], color: `#${COLOR_ONLY[slug][1]}`, group, ...extra }
    const icon = icons[slug]
    if (!icon) throw new Error(`simple-icons has no "${slug}"`)
    return { slug, title: TITLES[slug] ?? icon.title, color: `#${icon.hex}`, group, ...extra, icon: { size: 24, paths: [{ d: icon.path }] } }
  }),
)
writeFileSync(new URL('../src/lib/tools.json', import.meta.url), `[\n${tools.map((t) => JSON.stringify(t)).join(',\n')}\n]\n`)
console.log(`${tools.length} tools`)
