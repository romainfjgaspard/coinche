/**
 * A finished game read back from the statistics, by a device that did not play it.
 *
 * On a phone and on a PC, from a new browser context (a new anonymous account, never seated
 * at any game): open the Parties sub-tab, unfold the first evening, scroll a little, open its
 * first game, go through Score, Enchères, Jeu and Donnes, come back, then open the address
 * of the game from another new context, cold, and come back again. Checks on the way:
 *
 * - the journal and the analyses of a finished game can be read by a device that did not
 *   play it (firestore.rules, mayReadBack), and the view does not say « Lecture refusée » ;
 * - while the game is read (the network is slowed down for that step), the way back, the
 *   sub-tabs and the scoreboard keep their place: nothing jumps when the journal arrives ;
 * - the way back and the sub-tabs keep their place from one sub-tab to the next ;
 * - back from the game, the evening is still unfolded and the list is scrolled where it was ;
 *   back from a cold link, the evening of the game is unfolded and the game is on screen ;
 * - the cost of opening a game, with the read meter of the app (`?mesure`), and that a game
 *   opened a second time in the same session costs nothing.
 *
 * Captures of every sub-tab, top to bottom, in OUT_DIR (captures by default): look at them.
 * Needs the emulator with played games (npm run emu, npm run seed:stats) and the dev server
 * (npm run dev:emu). Exits 1 on a failed check.
 */
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { SIZES, URL } from './table.mjs'

const SP = process.env.OUT_DIR ?? 'captures'
mkdirSync(SP, { recursive: true })
const VIEWS = [
  ['score', 'Score'],
  ['bidding', 'Enchères'],
  ['playing', 'Jeu'],
  ['deals', 'Donnes'],
]
/** How long the slowed-down network holds each request while the game is read. */
const SLOW_MS = 1200

const browser = await chromium.launch()
const failures = []
const errors = []
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`)
  if (!ok) failures.push(what)
}

async function open(size, path) {
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height } })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(`${size.name}: ${e}`))
  page.on('console', (m) => m.type() === 'error' && errors.push(`${size.name}: ${m.text()}`))
  await page.goto(URL + path, { waitUntil: 'domcontentloaded' })
  return page
}

const scroller = (page) => page.locator('.overflow-y-auto').first()
const scrollTop = (page) => scroller(page).evaluate((el) => Math.round(el.scrollTop))
const reads = (page) => page.evaluate(() => Object.values(window.__reads ?? {}).reduce((a, b) => a + b, 0))
const box = async (page, selector) => {
  const b = await page.locator(selector).first().boundingBox()
  return b ? `${Math.round(b.x)},${Math.round(b.y)},${Math.round(b.width)}x${Math.round(b.height)}` : null
}
/** The places that must not move: the way back, the sub-tabs, the scoreboard (phone). */
const PLACES = ['[data-testid="retour-parties"]', 'button:text-is("Score")', 'button:text-is("Donnes")']
const places = async (page) => Promise.all(PLACES.map((s) => box(page, s)))
const ready = (page) => page.locator('button:text-is("Donnes")').first().waitFor({ timeout: 20000 })
const readingDone = (page) =>
  page.waitForFunction(() => !document.body.innerText.includes('Lecture de la partie'), null, {
    timeout: 20000,
  })

async function capture(page, prefix) {
  const box = scroller(page)
  const h = await box.evaluate((el) => el.scrollHeight)
  const view = await box.evaluate((el) => el.clientHeight)
  let n = 0
  for (let y = 0; y < h; y += view - 40, n++) {
    await box.evaluate((el, v) => (el.scrollTop = v), y)
    await page.waitForTimeout(300)
    await page.screenshot({ path: `${SP}/${prefix}-${n}.png` })
  }
  return n
}

for (const size of SIZES) {
  console.log(`--- ${size.name}`)
  const page = await open(size, '?mesure&stats=toutes/parties')
  await page.locator('[data-evening]').first().waitFor({ timeout: 30000 })
  await page.waitForTimeout(800)

  // The first evening unfolded, scrolled so that its first game is in the middle of the screen.
  await page.locator('[data-evening]').first().click()
  const first = page.locator('[data-game]').first()
  await first.waitFor()
  const code = await first.getAttribute('data-game')
  await first.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await page.waitForTimeout(300)
  const listAt = await scrollTop(page)
  const before = await reads(page)

  // Open it, the network slowed down: the places measured while reading, then once read.
  await page.route('**/*', async (route) => {
    if (route.request().url().includes(':8080')) await new Promise((r) => setTimeout(r, SLOW_MS))
    await route.continue().catch(() => {})
  })
  await first.click()
  await page.locator('text=Lecture de la partie').waitFor({ timeout: 5000 })
  const whileReading = await places(page)
  await page.screenshot({ path: `${SP}/partie-terminee-lecture-${size.name}.png` })
  await readingDone(page)
  await page.unroute('**/*')
  await ready(page)
  await page.waitForTimeout(800)
  const once = await places(page)
  check(
    JSON.stringify(whileReading) === JSON.stringify(once),
    `${size.name}: nothing moves when the journal arrives`,
  )
  check(
    !(await page.locator('text=Lecture refusée').count()),
    `${size.name}: a device that did not play reads ${code}`,
  )
  check(page.url().includes(`stats=toutes/parties/${code}/score`), `${size.name}: the address names the game`)
  const cost = (await reads(page)) - before
  const events = await page.evaluate(() => document.querySelectorAll('[data-game]').length)
  console.log(`     opening ${code} cost ${cost} reads:`, await page.evaluate(() => window.__reads))
  void events
  check((await scrollTop(page)) === 0, `${size.name}: the game opens at the top`)

  // The four sub-tabs, the way back and the sub-tabs at the same place on each.
  for (const [id, label] of VIEWS) {
    await page.locator(`button:text-is("${label}")`).first().click()
    await scroller(page).evaluate((el) => (el.scrollTop = 0))
    await page.waitForTimeout(700)
    check(
      JSON.stringify(await places(page)) === JSON.stringify(once),
      `${size.name}: ${label} keeps the places`,
    )
    const n = await capture(page, `partie-terminee-${id}-${size.name}`)
    console.log(`     ${label}: ${n} slice(s)`)
  }
  check(
    page.url().includes(`stats=toutes/parties/${code}/donnes`),
    `${size.name}: the address follows the sub-tab`,
  )

  // Back: the same evening unfolded, the list where it was left.
  await page.locator('[data-testid="retour-parties"]').click()
  await page.waitForTimeout(600)
  check(
    await page.locator(`[data-game="${code}"]`).isVisible(),
    `${size.name}: back, the evening is still unfolded`,
  )
  check(
    Math.abs((await scrollTop(page)) - listAt) <= 2,
    `${size.name}: back, the list is where it was (${listAt})`,
  )
  check(page.url().endsWith('stats=toutes/parties'), `${size.name}: back, the address is the list again`)
  await page.screenshot({ path: `${SP}/partie-terminee-retour-${size.name}.png` })

  // A second opening in the same session reads nothing more.
  const again = await reads(page)
  await page.locator(`[data-game="${code}"]`).click()
  await ready(page)
  await readingDone(page)
  await page.waitForTimeout(500)
  check((await reads(page)) === again, `${size.name}: opened again, the game costs no read`)
  const link = page.url()
  await page.context().close()

  // The link, opened cold on another device that did not play either.
  const cold = await open(size, link.slice(URL.length))
  await ready(cold)
  await readingDone(cold)
  await cold.waitForTimeout(800)
  check(!(await cold.locator('text=Lecture refusée').count()), `${size.name}: the link opens ${code} cold`)
  await cold.screenshot({ path: `${SP}/partie-terminee-lien-${size.name}.png` })
  await cold.locator('[data-testid="retour-parties"]').click()
  await cold.waitForTimeout(800)
  const row = cold.locator(`[data-game="${code}"]`)
  check(await row.isVisible(), `${size.name}: back from the link, its evening is unfolded`)
  check(
    await row.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return r.top >= 0 && r.bottom <= window.innerHeight
    }),
    `${size.name}: back from the link, the game is on screen`,
  )
  await cold.screenshot({ path: `${SP}/partie-terminee-lien-retour-${size.name}.png` })
  await cold.context().close()
}

console.log('errors:', errors.length ? errors.slice(0, 5) : 'none')
await browser.close()
if (failures.length || errors.length) process.exit(1)
