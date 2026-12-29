/**
 * The help bubbles of the statistics, opened one by one, on a phone and on a PC: the game
 * in progress (Score, Enchères, Jeu, Donnes) and all games (Duos, Joueurs, Enchères, Jeu,
 * Parties).
 *
 * For each ⓘ it checks the rule of the bubbles (docs/STATISTIQUES.md): the bubble is as wide
 * as the visual it comments, and opening or closing it moves nothing that comes before the
 * button in the page. On a phone, a table that runs to the edges of the screen is wider than
 * the bubble by the page margins: that is accepted. Each open bubble is captured.
 *
 * Closing a bubble at the very end of the page shortens it: the browser then pulls the scroll
 * back, and what is above moves down by as much. That case is reported apart ("end of page"),
 * as a known limit rather than a failure: opening never moves anything above.
 *
 * Needs the emulator with played games (npm run emu, npm run seed:stats) and the dev server
 * (npm run dev:emu). OUT_DIR sets the capture folder (captures/bulles by default).
 * Exit code 1 when a bubble breaks the rule.
 *
 * The same journeys with real clicks, measured by the frontend-interaction-stability skill
 * (sub-tabs, bubbles, sorting the ★ column, unfolding an evening), are in stabilite-stats.json:
 *   node <skill>/scripts/interaction-stability.mjs tests/stabilite-stats.json --out captures/stabilite
 * Its sort steps allow the rows to move (maxShift 1): reordering them is what a sort does; so
 * do the steps of the settings, which bring other players in.
 */
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { SIZES, closeTable, openTable } from './table.mjs'

const OUT = process.env.OUT_DIR ?? 'captures/bulles'
mkdirSync(OUT, { recursive: true })
const GAME_VIEWS = [
  ['score', 'Score'],
  ['bidding', 'Enchères'],
  ['playing', 'Jeu'],
  ['deals', 'Donnes'],
]
const GLOBAL_VIEWS = [
  ['duos', 'Duos'],
  ['players', 'Joueurs'],
  ['bidding', 'Enchères'],
  ['playing', 'Jeu'],
  ['games', 'Parties'],
]
/** Sub-pixel layout moves boxes by less than a pixel: two is the smallest visible move. */
const TOLERANCE_PX = 2
/** The phone page margins (px-5, px-4 under 380 px), which edge-to-edge tables run past. */
const PHONE_BLEEDS = [40, 32]
const HIDE_TURN_BANNER = '[role="alert"] { visibility: hidden !important; }'

/** Boxes of what precedes the button in the page, the button and its title included. */
function boxesBefore(button) {
  const title = button.parentElement.parentElement
  const all = [...document.querySelectorAll('h2, h3, p, button, table, svg, section')]
  const before = all.filter(
    (el) => el === button || button.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING,
  )
  return [title, ...before].map((el) => {
    const r = el.getBoundingClientRect()
    return { top: r.top, left: r.left, width: r.width }
  })
}

/** The scroll position of the nearest scrolling ancestor. */
function scrollOf(el) {
  for (let e = el.parentElement; e; e = e.parentElement)
    if (e.scrollHeight > e.clientHeight && getComputedStyle(e).overflowY !== 'visible') return e.scrollTop
  return document.scrollingElement.scrollTop
}

/** The bubble, the container its title shares, and the widest visual beside the title. */
function widths(button) {
  const bubble = document.getElementById(button.getAttribute('aria-controls'))
  const title = button.parentElement.parentElement
  const container = title.parentElement
  const visuals = [...container.children]
    .filter((c) => c !== title)
    .map((c) => c.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0)
  return {
    bubble: bubble ? bubble.getBoundingClientRect().width : 0,
    container: container.getBoundingClientRect().width,
    visual: Math.max(0, ...visuals.map((r) => r.width)),
  }
}

const moved = (a, b) =>
  a.filter(
    (x, i) =>
      !b[i] ||
      Math.abs(x.top - b[i].top) > TOLERANCE_PX ||
      Math.abs(x.left - b[i].left) > TOLERANCE_PX ||
      Math.abs(x.width - b[i].width) > TOLERANCE_PX,
  ).length

const browser = await chromium.launch()
const errors = []
const failures = []
let checked = 0
let endsOfPage = 0

for (const size of SIZES) {
  const table = await openTable(browser, size, errors)
  const page = table.benel
  await page.getByRole('button', { name: 'Stats' }).click()
  await page.waitForTimeout(800)

  async function checkView(prefix, label) {
    await page.getByRole('button', { name: label, exact: true }).first().click()
    await page.waitForTimeout(700)
    const buttons = page.locator('button[aria-controls][aria-expanded]')
    const count = await buttons.count()
    for (let i = 0; i < count; i++) {
      const button = buttons.nth(i)
      // The button goes to the middle of the screen: left at the bottom, it may sit under
      // the « C'est à toi » banner fixed there when it is this player's turn, and the click
      // would then scroll the page to reach it, which counts as a move.
      await button.evaluate((b) => b.scrollIntoView({ block: 'center' }))
      // The pointer left where the previous button was: after the scroll it may rest on a
      // visual whose hover tooltip would open, then close at the click and count as a move.
      await page.mouse.move(1, 1)
      await page.waitForTimeout(200)
      const name = (await button.getAttribute('aria-label')).replace(' : principe et calcul', '')
      const closed = await button.evaluate(boxesBefore)
      await button.click()
      await page.waitForTimeout(300)
      const open = await button.evaluate(boxesBefore)
      const w = await button.evaluate(widths)
      // The capture: the title at the top of the screen, its bubble open below it.
      await button.evaluate((b) => b.parentElement.parentElement.scrollIntoView({ block: 'start' }))
      await page.waitForTimeout(250)
      const file = `${prefix}-${size.name}-${i}.png`
      await page.screenshot({ path: `${OUT}/${file}`, style: HIDE_TURN_BANNER })
      await button.evaluate((b) => b.scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(200)
      const reopened = await button.evaluate(boxesBefore)
      const scrollOpen = await button.evaluate(scrollOf)
      await button.click()
      await page.waitForTimeout(300)
      const shut = await button.evaluate(boxesBefore)
      const pulledBack = scrollOpen - (await button.evaluate(scrollOf)) > TOLERANCE_PX

      const gap = w.visual - w.bubble
      const wide =
        Math.abs(gap) <= TOLERANCE_PX ||
        (size.name === 'tel' && PHONE_BLEEDS.some((b) => Math.abs(gap - b) <= TOLERANCE_PX))
      const movedOpen = moved(closed, open)
      const movedShut = moved(reopened, shut)
      const endOfPage = movedShut > 0 && pulledBack
      const ok = w.bubble > 0 && wide && movedOpen === 0 && (movedShut === 0 || endOfPage)
      checked++
      if (endOfPage) endsOfPage++
      const status = !ok ? 'FAIL' : endOfPage ? 'end ' : 'ok  '
      const line = `${status} ${prefix} ${size.name} « ${name} »: bubble ${Math.round(w.bubble)} px, visual ${Math.round(w.visual)} px, moved above ${movedOpen}/${movedShut} (${file})`
      console.log(line)
      if (!ok) failures.push(line)
    }
  }

  for (const [id, label] of GAME_VIEWS) await checkView(`game-${id}`, label)
  await page.getByRole('button', { name: 'Toutes les parties' }).click()
  await page.waitForTimeout(1200)
  for (const [id, label] of GLOBAL_VIEWS) await checkView(`global-${id}`, label)
  await closeTable(table)
}

console.log(
  `${checked} bubble(s) checked, ${failures.length} failing, ${endsOfPage} closed at the end of the page`,
)
console.log('errors:', errors.length ? errors.slice(0, 5) : 'none')
await browser.close()
process.exit(failures.length || errors.length ? 1 : 0)
