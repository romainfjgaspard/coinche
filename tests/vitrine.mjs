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
 * separated (classic by default); FELTS and BACKS felts and backs, comma separated, each
 * captured in turn (FELT and BACK: a single one); MOMENTS keeps only these moments;
 * TABLES keeps only `coinche` or `enculette`; SIZES only `tel` or `pc`; CATALOGUE=1 adds
 * the catalogue page (catalogue-<tel|pc>.png, the whole page) and CATALOGUE=only takes
 * it alone. STRIKES=coinche,surcoinche adds, at the coinche table, the strike stopped at
 * its impact (the second one for a surcoinche), <decor>-<strike>-impact-<tel|pc>.png:
 * every animation of the page is stopped, the strike's at that time, the others at their
 * start, so that the capture is the same file every time. Files are named <ambiance>-<moment>-<tel|pc>.png, <ambiance>-enculette-<moment>-…
 * for the table of three; a felt or a back given goes after the ambiance
 * (classic-leopard-play-tel.png, classic-tartan-bidding-tel.png).
 */
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const OUT = process.env.OUT_DIR ?? 'captures'
mkdirSync(OUT, { recursive: true })
const URL = 'http://localhost:5173/coinche/'
const list = (value, fallback) => (value ?? fallback).split(',').filter(Boolean)
const AMBIANCES = list(process.env.AMBIANCES, 'classic')
/** '' stands for "the decor's own": no felt, no back in the address. */
const orOwn = (values) => (values.length ? values : [''])
const FELTS = orOwn(list(process.env.FELTS ?? process.env.FELT, ''))
const BACKS = orOwn(list(process.env.BACKS ?? process.env.BACK, ''))
const keep = (all, value) => (value ? all.filter((x) => value.split(',').includes(x.name ?? x)) : all)
const SIZES = keep(
  [
    { name: 'tel', width: 390, height: 844 },
    { name: 'pc', width: 1920, height: 1080 },
  ],
  process.env.SIZES,
)
const TABLES = list(process.env.TABLES, 'coinche,enculette')
const COINCHE = TABLES.includes('coinche')
  ? keep(['lobby', 'bidding', 'play', 'coinche', 'deal-end', 'game-end'], process.env.MOMENTS)
  : []
const ENCULETTE = TABLES.includes('enculette')
  ? keep(['lobby', 'play', 'deal-end', 'game-end'], process.env.MOMENTS)
  : []
const CATALOGUE = process.env.CATALOGUE
const STRIKES = list(process.env.STRIKES, '')
/** Just after the impact, the second one for a surcoinche: the fist down, the stamp printed. */
const IMPACT_MS = { coinche: 330, surcoinche: 640 }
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

async function open(params, size, where) {
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height } })
  const page = await ctx.newPage()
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
  return { ctx, page }
}

async function capture(ambiance, felt, back, moment, players, size) {
  const params = new URLSearchParams({ vitrine: ambiance, moment })
  if (players === 3) params.set('players', '3')
  if (felt) params.set('felt', felt)
  if (back) params.set('back', back)
  const where = `${ambiance} ${felt} ${back} ${players === 3 ? 'enculette ' : ''}${moment} ${size.name}`
  const { ctx, page } = await open(params, size, where)
  // The end of the game shows the last deal first: the result is one click away.
  if (moment === 'game-end' && players === 4) {
    await page.getByRole('button', { name: 'Voir le résultat de la partie' }).click()
    await page.waitForTimeout(400)
  }
  const decor = [ambiance, felt, back].filter(Boolean).join('-')
  const prefix = players === 3 ? `${decor}-enculette` : decor
  await page.screenshot({ path: `${OUT}/${prefix}-${moment}-${size.name}.png` })
  await ctx.close()
}

async function captureStrike(ambiance, felt, back, kind, size) {
  const params = new URLSearchParams({ vitrine: ambiance, moment: 'coinche', strike: kind })
  if (felt) params.set('felt', felt)
  if (back) params.set('back', back)
  const where = `${ambiance} ${felt} ${back} ${kind} impact ${size.name}`
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height } })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(`${where}: ${e}`))
  await page.goto(`${URL}?${params}`, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(() => [...document.images].every((i) => i.complete))
  await page.waitForFunction(() => document.getAnimations().some((a) => a.id === 'strike-stamp'))
  await page.evaluate((ms) => {
    for (const a of document.getAnimations()) {
      a.pause()
      a.currentTime = String(a.id).startsWith('strike') ? ms : 0
    }
  }, IMPACT_MS[kind])
  // A paused animation may be left unpainted by the compositor: its value is written into
  // the element's own style, then the animation is dropped, so the page paints it.
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      a.commitStyles?.()
      a.cancel()
    }
  })
  await page.waitForTimeout(200)
  const decor = [ambiance, felt, back].filter(Boolean).join('-')
  await page.screenshot({ path: `${OUT}/${decor}-${kind}-impact-${size.name}.png` })
  await ctx.close()
}

let n = 0
if (CATALOGUE) {
  for (const size of SIZES) {
    const { ctx, page } = await open(
      new URLSearchParams({ vitrine: 'catalogue' }),
      size,
      `catalogue ${size.name}`,
    )
    await page.screenshot({ path: `${OUT}/catalogue-${size.name}.png`, fullPage: true })
    await ctx.close()
    n++
  }
}
if (CATALOGUE !== 'only') {
  for (const ambiance of AMBIANCES) {
    for (const felt of FELTS) {
      for (const back of BACKS) {
        for (const size of SIZES) {
          for (const moment of COINCHE) {
            await capture(ambiance, felt, back, moment, 4, size)
            n++
          }
          for (const moment of ENCULETTE) {
            await capture(ambiance, felt, back, moment, 3, size)
            n++
          }
          for (const kind of STRIKES) {
            await captureStrike(ambiance, felt, back, kind, size)
            n++
          }
        }
      }
    }
  }
}

console.log(`${n} captures in ${OUT}`)
console.log('errors:', errors.length ? errors : 'none')
await browser.close()
await server?.close()
process.exit(errors.length ? 1 : 0)
