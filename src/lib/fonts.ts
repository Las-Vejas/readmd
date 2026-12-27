import opentype from 'opentype.js'
import bigShouldersText from '@fontsource/big-shoulders-display/files/big-shoulders-display-latin-500-normal.woff?url'
import bigShoulders from '@fontsource/big-shoulders-display/files/big-shoulders-display-latin-800-normal.woff?url'
import bricolageText from '@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-400-normal.woff?url'
import bricolage from '@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-700-normal.woff?url'
import gabaritoText from '@fontsource/gabarito/files/gabarito-latin-400-normal.woff?url'
import gabarito from '@fontsource/gabarito/files/gabarito-latin-700-normal.woff?url'
import jetbrainsText from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff?url'
import jetbrains from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff?url'
import unboundedText from '@fontsource/unbounded/files/unbounded-latin-400-normal.woff?url'
import unbounded from '@fontsource/unbounded/files/unbounded-latin-600-normal.woff?url'
import young from '@fontsource/young-serif/files/young-serif-latin-400-normal.woff?url'
import type { FontPair } from './header'
import type { FontId } from './theme'

const FILES: Record<FontId, [display: string, text: string]> = {
  bricolage: [bricolage, bricolageText],
  unbounded: [unbounded, unboundedText],
  young: [young, young],
  jetbrains: [jetbrains, jetbrainsText],
  shoulders: [bigShoulders, bigShouldersText],
  gabarito: [gabarito, gabaritoText],
}

async function load(url: string) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${res.status} for ${url}`)
  return res.arrayBuffer()
}

/** Load every header typeface, and register each for the picker as `header-<id>`. */
export async function loadFonts() {
  const pairs = await Promise.all(
    (Object.keys(FILES) as FontId[]).map(async (id) => {
      const [display, text] = await Promise.all(FILES[id].map(load))
      const face = new FontFace(`header-${id}`, display.slice(0))
      document.fonts.add(await face.load())
      return [id, { display: opentype.parse(display), text: opentype.parse(text) }] as const
    }),
  )
  return Object.fromEntries(pairs) as Record<FontId, FontPair>
}
