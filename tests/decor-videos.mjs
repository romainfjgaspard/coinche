/**
 * Short videos of what moves on an ambiance's table (docs/DECOR.md), recorded from the
 * decor showcase playing a change out (`&then=`): the coinche and the surcoinche striking
 * the table in each ambiance (the table's own detector sees them arrive), the pot sliding
 * to the side that scored, the demis going down between two deals, the taker's demi
 * downed when the contract falls, the losers' round at the end of the game (at the
 * enculette too), the last card of a trick and the trick gathered onto its pile, the
 * Jungle's coconuts going down, emptied, brought fresh, and its shower. One WebM
 * per clip and size, named <clip>-<tel|pc>.webm.
 *
 * No emulator needed: the showcase fills its stores itself. Starts the dev server in
 * emulator mode when none answers on port 5173.
 *
 * OUT_DIR sets the folder (captures by default); CLIPS narrows the clips (comma
 * separated, names below); SIZES `tel` or `pc`; REDUCED=1 records them as a device asking
 * for less motion would see them, each file name ending in -reduit.
 */
import { mkdirSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'

const OUT = process.env.OUT_DIR ?? 'captures'
mkdirSync(OUT, { recursive: true })
const URL = 'http://localhost:5173/coinche/'
const keep = (all, value) => (value ? all.filter((x) => value.split(',').includes(x.name ?? x)) : all)
const SIZES = keep(
  [
    { name: 'tel', width: 390, height: 844 },
    { name: 'pc', width: 1920, height: 1080 },
  ],
  process.env.SIZES,
)
/**
 * <ambiance>-<change>, or <ambiance>-enculette-<change> at the table of three; the change
 * `rain` is the Jungle's shower starting (`&rain=soon`).
 */
const CLIPS = keep(
  [
    'classic-coinche',
    'classic-surcoinche',
    'poker-coinche',
    'poker-surcoinche',
    'foyer-coinche',
    'foyer-surcoinche',
    'poker-deal-end',
    'foyer-next-deal',
    'foyer-fall',
    'foyer-game-end',
    'foyer-enculette-game-end',
    'classic-gather',
    'foyer-gather',
    'neon-coinche',
    'neon-surcoinche',
    'neon-next-deal',
    'neon-fall',
    'neon-game-end',
    'neon-enculette-game-end',
    'jungle-coinche',
    'jungle-surcoinche',
    'jungle-next-deal',
    'jungle-fall',
    'jungle-game-end',
    'jungle-enculette-game-end',
    'jungle-rain',
  ],
  process.env.CLIPS,
)
const REDUCED = process.env.REDUCED === '1'
/** The showcase changes the scene after 1.5 s; the slowest move lasts 1.4 s. */
const LENGTH_MS = 4200

let server = null
if (
  !(await fetch(URL)
    .then((r) => r.ok)
    .catch(() => false))
) {
  const { createServer } = await import('vite')
  server = await createServer({ mode: 'emu', server: { port: 5173, strictPort: true } })
  await server.listen()
}

const browser = await chromium.launch()
for (const clip of CLIPS) {
  const [ambiance, ...rest] = clip.split('-')
  const three = rest[0] === 'enculette'
  const then = rest.slice(three ? 1 : 0).join('-')
  for (const size of SIZES) {
    const viewport = { width: size.width, height: size.height }
    const ctx = await browser.newContext({
      viewport,
      recordVideo: { dir: OUT, size: viewport },
      reducedMotion: REDUCED ? 'reduce' : 'no-preference',
    })
    const page = await ctx.newPage()
    const change = then === 'rain' ? 'rain=soon' : `then=${then}`
    await page.goto(`${URL}?vitrine=${ambiance}&${change}${three ? '&players=3' : ''}`, {
      waitUntil: 'load',
    })
    await page.waitForTimeout(LENGTH_MS)
    const video = page.video()
    await ctx.close()
    const file = join(OUT, `${clip}-${size.name}${REDUCED ? '-reduit' : ''}.webm`)
    renameSync(await video.path(), file)
    console.log(file)
  }
}
await browser.close()
await server?.close()
