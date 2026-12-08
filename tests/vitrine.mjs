/**
 * Captures of the decor showcase (docs/DECOR.md): every frozen moment of the coinche
 * (lobby, bidding, play, coinche, end of deal, end of game) and of the enculette (lobby,
 * play, end of deal, end of game), on a phone (390 × 844) and on a PC (1920 × 1080).
 *
 * No emulator needed: the showcase fills its stores itself. Every picture of the decor is
 * loaded before a capture. Starts the dev server in
 * emulator mode (the only one the showcase opens in) when none answers on port 5173. Deterministic: two runs on the same code give the same files,
 * so `sha256sum` of two folders proves a change leaves the rendering untouched.
 *
 * OUT_DIR sets the capture folder (captures by default); AMBIANCES the ambiances, comma
 * separated (classic by default); FELTS, EDGES and BACKS felts, edges and backs, comma
 * separated, each captured in turn (FELT, EDGE and BACK: a single one); DECK the deck the
 * cards are drawn in (named after the ambiance's look, classic-arcade-play-pc.png); PHONE_RIM draws the
 * phone's rail that many pixels thick instead of its own (a choice to weigh, named
 * -rim<N> in the file); PANEL=1 opens the decor panel over each table and captures it
 * (…-panel-<size>.png); MOMENTS keeps only these moments;
 * TABLES keeps only `coinche` or `enculette`; SIZES only `tel`, `pc` or `tel360` (the phone
 * at 360 × 740, taken only when named); CATALOGUE=1 adds
 * the catalogue page (catalogue-<tel|pc>.png, the whole page) and CATALOGUE=only takes
 * it alone. STRIKES=coinche,surcoinche adds, at the coinche table, the strike stopped at
 * its impact (the second one for a surcoinche), <decor>-<strike>-impact-<tel|pc>.png:
 * every animation of the page is stopped, the strike's at that time, the others at their
 * start, so that the capture is the same file every time; on every other capture, the
 * endless animations (the foyer's smoke) are stopped at their start. Files are named <ambiance>-<moment>-<tel|pc>.png, <ambiance>-enculette-<moment>-…
 * for the table of three; a felt, an edge or a back given goes after the ambiance
 * (classic-burgundy-play-tel.png, classic-green-oak-play-pc.png). TRICKS=1,4,7 takes the
 * play of the card again at the start of each of these tricks, that many gathered (the
 * piles of tricks: <decor>-play-t4-<size>.png); AS=viv sees the coinche table from that
 * player's seat (<decor>-as-viv-…).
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
const EDGES = orOwn(list(process.env.EDGES ?? process.env.EDGE, ''))
const BACKS = orOwn(list(process.env.BACKS ?? process.env.BACK, ''))
const DECK = process.env.DECK
const PHONE_RIM = process.env.PHONE_RIM
const keep = (all, value) => (value ? all.filter((x) => value.split(',').includes(x.name ?? x)) : all)
/** The phone at 360 px, the narrowest it must hold, is taken only when SIZES names it. */
const SIZES = (process.env.SIZES ? keep : (all) => all.filter((x) => x.name !== 'tel360'))(
  [
    { name: 'tel', width: 390, height: 844 },
    { name: 'tel360', width: 360, height: 740 },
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
const PANEL = process.env.PANEL
const STRIKES = list(process.env.STRIKES, '')
/** '' stands for the frozen play's own count: half of the third trick laid. */
const TRICKS = orOwn(list(process.env.TRICKS, ''))
const AS = process.env.AS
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

/** Waits for two frames of the page to be drawn. */
const twoFrames = (page) =>
  page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))

/**
 * Waits for every picture of the page: the <img> elements, and the pictures of the decor
 * drawn as CSS backgrounds or SVG <image> (felts, edges, backs, chips, the foyer's objects),
 * each decoded once more from the cache, so that no capture catches one still blank. Then
 * repaints the whole page: Blink knows a picture to be opaque only once it is decoded, and
 * paints the colour under it or not accordingly, which shows on the antialiased pixels of a
 * rounded edge (the rail, the felt's corners); painted again with every picture known, two
 * runs give the same files.
 */
async function picturesLoaded(page) {
  await page.waitForFunction(() => [...document.images].every((i) => i.complete))
  await page.evaluate(async () => {
    const urls = new Set()
    for (const el of document.querySelectorAll('*'))
      for (const m of getComputedStyle(el).backgroundImage.matchAll(/url\("([^"]+)"\)/g))
        if (!m[1].startsWith('data:')) urls.add(m[1])
    for (const img of document.querySelectorAll('image')) {
      const href = img.getAttribute('href')
      if (href && !href.startsWith('data:')) urls.add(href)
    }
    await Promise.all(
      [...urls].map((url) => {
        const img = new Image()
        img.src = url
        return img.decode().catch(() => {})
      }),
    )
  })
  await twoFrames(page)
  // Any change of outline invalidates the paint of every box; removed, the page is as before.
  await page.evaluate(() => {
    const style = document.createElement('style')
    style.id = 'repaint-all'
    style.textContent = '*{outline:0 solid transparent!important}'
    document.head.appendChild(style)
  })
  await twoFrames(page)
  await page.evaluate(() => document.getElementById('repaint-all').remove())
  await twoFrames(page)
}

/**
 * Stops every endless animation (the foyer's smoke, a blinking reminder) at its start: its
 * phase at the capture would otherwise depend on how long the page took to load. Its value
 * is written into the element's style, then the animation dropped, so that the page paints it.
 */
async function loopsStopped(page) {
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      if (a.effect?.getTiming().iterations !== Infinity) continue
      a.pause()
      a.currentTime = 0
      a.commitStyles?.()
      a.cancel()
    }
  })
  await twoFrames(page)
}

async function open(params, size, where) {
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height } })
  const page = await ctx.newPage()
  if (PHONE_RIM)
    await page.addInitScript((rim) => {
      const style = document.createElement('style')
      style.textContent = `[data-table-surface]:not([data-table-felt]){--rim:${rim}px !important}`
      document.addEventListener('DOMContentLoaded', () => document.head.appendChild(style))
    }, PHONE_RIM)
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
  await picturesLoaded(page)
  await page.waitForTimeout(SETTLE_MS)
  return { ctx, page }
}

/** A felt, an edge and a back of the address ('' for the decor's own), and how a file names them. */
function decorParams(params, look) {
  for (const key of ['felt', 'edge', 'back']) if (look[key]) params.set(key, look[key])
  if (DECK) params.set('deck', DECK)
}
const decorName = (ambiance, look) =>
  [ambiance, look.felt, look.edge, look.back, DECK, PHONE_RIM && `rim${PHONE_RIM}`].filter(Boolean).join('-')

async function capture(ambiance, look, moment, players, size, tricks = '') {
  const params = new URLSearchParams({ vitrine: ambiance, moment })
  if (players === 3) params.set('players', '3')
  if (tricks) params.set('tricks', tricks)
  if (AS && players === 4) params.set('as', AS)
  decorParams(params, look)
  const where = `${decorName(ambiance, look)} ${players === 3 ? 'enculette ' : ''}${moment} ${size.name}`
  const { ctx, page } = await open(params, size, where)
  // The end of the game shows the last deal first: the result is one click away.
  if (moment === 'game-end' && players === 4) {
    await page.getByRole('button', { name: 'Voir le résultat de la partie' }).click()
    await page.waitForTimeout(400)
  }
  const decor = decorName(ambiance, look)
  const prefix = players === 3 ? `${decor}-enculette` : AS ? `${decor}-as-${AS}` : decor
  const when = tricks ? `${moment}-t${tricks}` : moment
  if (PANEL) {
    await page.locator('[data-decor-open]').first().click()
    await page.locator('[role="dialog"]').waitFor()
    await picturesLoaded(page)
    await page.waitForTimeout(400)
    await loopsStopped(page)
    await page.screenshot({ path: `${OUT}/${prefix}-${when}-panel-${size.name}.png` })
    await ctx.close()
    return
  }
  await loopsStopped(page)
  await page.screenshot({ path: `${OUT}/${prefix}-${when}-${size.name}.png` })
  await ctx.close()
}

async function captureStrike(ambiance, look, kind, size) {
  const params = new URLSearchParams({ vitrine: ambiance, moment: 'coinche', strike: kind })
  decorParams(params, look)
  const where = `${decorName(ambiance, look)} ${kind} impact ${size.name}`
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height } })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(`${where}: ${e}`))
  await page.goto(`${URL}?${params}`, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  await picturesLoaded(page)
  // Any of the strike's animations: the stamp elsewhere, the banner at the Arcade.
  await page.waitForFunction(() => document.getAnimations().some((a) => String(a.id).startsWith('strike')))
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
  await page.screenshot({ path: `${OUT}/${decorName(ambiance, look)}-${kind}-impact-${size.name}.png` })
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
      for (const edge of EDGES) {
        for (const back of BACKS) {
          const look = { felt, edge, back }
          for (const size of SIZES) {
            for (const moment of COINCHE)
              for (const tricks of moment === 'play' ? TRICKS : ['']) {
                await capture(ambiance, look, moment, 4, size, tricks)
                n++
              }
            for (const moment of ENCULETTE)
              for (const tricks of moment === 'play' ? TRICKS : ['']) {
                await capture(ambiance, look, moment, 3, size, tricks)
                n++
              }
            for (const kind of STRIKES) {
              await captureStrike(ambiance, look, kind, size)
              n++
            }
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
