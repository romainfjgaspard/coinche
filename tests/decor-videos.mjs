/**
 * Short videos of what moves on an ambiance's table (docs/DECOR.md), recorded from the
 * decor showcase playing a change out (`&then=`): the pot sliding to the side that
 * scored, the chips laid again at the coinche and the surcoinche, the demis going down
 * between two deals. One WebM per clip and size, named <ambiance>-<change>-<tel|pc>.webm.
 *
 * No emulator needed: the showcase fills its stores itself. Starts the dev server in
 * emulator mode when none answers on port 5173.
 *
 * OUT_DIR sets the folder (captures by default); CLIPS narrows the clips (poker-deal-end,
 * poker-coinche, poker-surcoinche, foyer-next-deal, comma separated); SIZES `tel` or `pc`.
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
const CLIPS = keep(
  ['poker-deal-end', 'poker-coinche', 'poker-surcoinche', 'foyer-next-deal'],
  process.env.CLIPS,
)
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
  const then = rest.join('-')
  for (const size of SIZES) {
    const viewport = { width: size.width, height: size.height }
    const ctx = await browser.newContext({ viewport, recordVideo: { dir: OUT, size: viewport } })
    const page = await ctx.newPage()
    await page.goto(`${URL}?vitrine=${ambiance}&then=${then}`, { waitUntil: 'load' })
    await page.waitForTimeout(LENGTH_MS)
    const video = page.video()
    await ctx.close()
    const file = join(OUT, `${clip}-${size.name}.webm`)
    renameSync(await video.path(), file)
    console.log(file)
  }
}
await browser.close()
await server?.close()
