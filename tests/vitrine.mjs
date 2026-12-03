/**
 * Captures of the decor showcase (docs/DECOR.md): every frozen moment of the coinche
 * (lobby, bidding, play, coinche, end of deal, end of game) and of the enculette (lobby,
 * play, end of deal, end of game), on a phone (390 × 844) and on a PC (1920 × 1080).
 *
 * No emulator needed: the showcase fills its stores itself. Starts the dev server in
 * emulator mode (the only one the showcase opens in) when none answers on port 5173. Deterministic: two runs on the same code give the same files,
 * so `sha256sum` of two folders proves a change leaves the rendering untouched.
 *
 * OUT_DIR sets the capture folder (captures by default); AMBIANCES the ambiances, comma
 * separated (classic by default); FELT and BACK a felt and a back for every capture.
 * Files are named <ambiance>-<moment>-<tel|pc>.png, <ambiance>-enculette-<moment>-… for
 * the table of three.
 */
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const OUT = process.env.OUT_DIR ?? 'captures'
mkdirSync(OUT, { recursive: true })
const URL = 'http://localhost:5173/coinche/'
const AMBIANCES = (process.env.AMBIANCES ?? 'classic').split(',').filter(Boolean)
const SIZES = [
  { name: 'tel', width: 390, height: 844 },
  { name: 'pc', width: 1920, height: 1080 },
]
const COINCHE = ['lobby', 'bidding', 'play', 'coinche', 'deal-end', 'game-end']
const ENCULETTE = ['lobby', 'play', 'deal-end', 'game-end']
/** Long enough for a closed trick to leave the felt and the count to show (1.1 s + 0.5 s). */
const SETTLE_MS = 2500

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
const errors = []

async function capture(ambiance, moment, players, size) {
  const params = new URLSearchParams({ vitrine: ambiance, moment })
  if (players === 3) params.set('players', '3')
  if (process.env.FELT) params.set('felt', process.env.FELT)
  if (process.env.BACK) params.set('back', process.env.BACK)
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height } })
  const page = await ctx.newPage()
  const where = `${ambiance} ${players === 3 ? 'enculette ' : ''}${moment} ${size.name}`
  page.on('pageerror', (e) => errors.push(`${where}: ${e}`))
  page.on('console', (m) => {
    // Nothing listens to the database in the showcase; a read attempted by a screen
    // (the names of the players) finds no emulator, which is expected.
    if (m.type() === 'error' && !/firestore|firebase|ERR_CONNECTION_REFUSED/i.test(m.text()))
      errors.push(`${where}: ${m.text()}`)
  })
  // Not `networkidle`: the database client keeps a connection open.
  await page.goto(`${URL}?${params}`, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(() => [...document.images].every((i) => i.complete))
  await page.waitForTimeout(SETTLE_MS)
  // The end of the game shows the last deal first: the result is one click away.
  if (moment === 'game-end' && players === 4) {
    await page.getByRole('button', { name: 'Voir le résultat de la partie' }).click()
    await page.waitForTimeout(400)
  }
  const prefix = players === 3 ? `${ambiance}-enculette` : ambiance
  await page.screenshot({ path: `${OUT}/${prefix}-${moment}-${size.name}.png` })
  await ctx.close()
}

let n = 0
for (const ambiance of AMBIANCES) {
  for (const size of SIZES) {
    for (const moment of COINCHE) {
      await capture(ambiance, moment, 4, size)
      n++
    }
    for (const moment of ENCULETTE) {
      await capture(ambiance, moment, 3, size)
      n++
    }
  }
}

console.log(`${n} captures in ${OUT}`)
console.log('errors:', errors.length ? errors : 'none')
await browser.close()
await server?.close()
process.exit(errors.length ? 1 : 0)
