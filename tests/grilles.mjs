/**
 * The switches of the distribution grids, of the box plots (every `[data-grid]`) and of the
 * bars of the tiers (`[data-tier-bars]`), flipped one by one with real clicks, on a phone and
 * on a PC: the game in progress in Enchères and Jeu, all games in Joueurs, Enchères and Jeu.
 *
 * The table opens on a phone, and one round of bidding is played (an 80, then three passes)
 * so that the game in progress has bids and thinking times to show. The same page is then
 * resized to a PC.
 *
 * For each click it checks that nothing moves: what comes before the clicked switch in the
 * page (its bar included), the grid (place and size: it keeps its height whatever the switch),
 * the headings that follow it, and the scroll position. Each grid is captured once all its
 * switches are back to their first option... and once in each state of its last switch.
 *
 * Needs the emulator with played games (npm run emu, npm run seed:stats) and the dev server
 * (npm run dev:emu). OUT_DIR sets the capture folder (captures/grilles by default).
 * Exit code 1 when something moved.
 */
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { SIZES, closeTable, openTable } from './table.mjs'

const OUT = process.env.OUT_DIR ?? 'captures/grilles'
mkdirSync(OUT, { recursive: true })
// The tabs with switches. Over all games, the bars of the players are in Joueurs; those of
// the duos have no switch, and Parties has none either.
const GAME_VIEWS = [
  ['bidding', 'Enchères'],
  ['playing', 'Jeu'],
]
const GLOBAL_VIEWS = [['players', 'Joueurs'], ...GAME_VIEWS]
/** A visual with switches: a grid, box plots, or the bars that can hide the announcements. */
const GRID = '[data-grid], [data-tier-bars]'
const TOLERANCE_PX = 2
const HIDE_TURN_BANNER = '[role="alert"] { visibility: hidden !important; }'

/**
 * What must not move when this switch is clicked: everything before it in the page, the
 * grid it drives, and the headings after the grid.
 */
function watched(button, selector) {
  const grid = button.closest(selector)
  const all = [...document.querySelectorAll('h2, h3, p, button, table, section, [role=group]')]
  const before = all.filter(
    (el) => el === button || button.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING,
  )
  const after = [...document.querySelectorAll('h2, h3')].filter(
    (el) => grid.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING,
  )
  let scroll = document.scrollingElement.scrollTop
  for (let e = grid.parentElement; e; e = e.parentElement)
    if (e.scrollHeight > e.clientHeight && getComputedStyle(e).overflowY !== 'visible') {
      scroll = e.scrollTop
      break
    }
  const box = (el) => {
    const r = el.getBoundingClientRect()
    return { top: r.top, left: r.left, width: r.width, height: r.height }
  }
  return { boxes: [...before, grid, ...after].map(box), scroll }
}

const movedCount = (a, b) =>
  a.boxes.filter((x, i) =>
    ['top', 'left', 'width', 'height'].some((k) => Math.abs(x[k] - b.boxes[i][k]) > TOLERANCE_PX),
  ).length + (Math.abs(a.scroll - b.scroll) > TOLERANCE_PX ? 1 : 0)

const browser = await chromium.launch()
const errors = []
const failures = []
let clicks = 0

/** One round of bidding at the phone table: the first to speak says 80 hearts, the others pass. */
async function bidOnce({ benel, others }) {
  const pages = [benel, ...others]
  let announced = false
  for (let turn = 0; turn < 4; turn++) {
    let speaker = null
    for (let i = 0; i < 40 && !speaker; i++) {
      for (const p of pages) if (await p.locator('[data-testid=ton-enchere]').count()) speaker = p
      if (!speaker) await benel.waitForTimeout(250)
    }
    if (!speaker) throw new Error('nobody to speak')
    // A short thought, so that the game has thinking times.
    await speaker.waitForTimeout(600 + 400 * turn)
    if (!announced) {
      await speaker.getByRole('button', { name: 'Atout cœur' }).click()
      await speaker.getByRole('button', { name: /^Annoncer/ }).click()
      announced = true
    } else await speaker.getByRole('button', { name: 'Passe' }).click()
    await speaker.waitForTimeout(500)
  }
}

async function checkView(page, prefix, label, sizeName) {
  await page.getByRole('button', { name: label, exact: true }).first().click()
  await page.waitForTimeout(800)
  const grids = page.locator(GRID).filter({ has: page.locator('[role=group]') })
  const count = await grids.count()
  if (!count) failures.push(`${prefix} ${sizeName}: no grid`)
  for (let g = 0; g < count; g++) {
    const grid = grids.nth(g)
    const switches = grid.locator('[role=group] button')
    const n = await switches.count()
    await grid.scrollIntoViewIfNeeded()
    // Each switch in turn, then back to the first option of its group.
    const order = []
    const groups = grid.locator('[role=group]')
    for (let k = 0; k < (await groups.count()); k++) {
      const buttons = groups.nth(k).locator('button')
      const m = await buttons.count()
      for (let b = 1; b < m; b++) order.push(buttons.nth(b))
      order.push(buttons.nth(0))
    }
    for (const button of order) {
      const name = `${await button.evaluate((b) => b.closest('[role=group]').getAttribute('aria-label'))} : ${(await button.innerText()).trim()}`
      // The switch goes to the middle of the screen: left at the bottom, it may sit under
      // the « C'est à toi » banner fixed there when it is this player's turn, and the click
      // would then scroll the page to reach it.
      await button.evaluate((b) => b.scrollIntoView({ block: 'center' }))
      // The pointer left where the previous switch was: after a scroll it may rest on a
      // visual whose hover tooltip opens, then closes at the click and counts as a move.
      await page.mouse.move(1, 1)
      await page.waitForTimeout(200)
      const before = await button.evaluate(watched, GRID)
      await button.click()
      await page.waitForTimeout(250)
      const after = await button.evaluate(watched, GRID)
      const pressed = (await button.getAttribute('aria-pressed')) === 'true'
      const moved = movedCount(before, after)
      clicks++
      const line = `${moved || !pressed ? 'FAIL' : 'ok  '} ${prefix} ${sizeName} grid ${g} « ${name} »: moved ${moved}${pressed ? '' : ', not pressed'}`
      console.log(line)
      if (moved || !pressed) failures.push(line)
      if (['Contrats', 'Voir', 'Part de', 'Couleur : par'].some((k) => name.startsWith(k))) {
        await grid.evaluate((el) => el.scrollIntoView({ block: 'center' }))
        await page.waitForTimeout(150)
        const file = `${prefix}-${sizeName}-${g}-${(await button.innerText()).trim().replace(/\W+/g, '_')}.png`
        await page.screenshot({ path: `${OUT}/${file}`, style: HIDE_TURN_BANNER })
        await button.scrollIntoViewIfNeeded()
      }
    }
    if (n === 0) failures.push(`${prefix} ${sizeName} grid ${g}: no switch`)
  }
}

const table = await openTable(browser, SIZES[0], errors)
await bidOnce(table)
const page = table.benel
for (const size of SIZES) {
  await page.setViewportSize({ width: size.width, height: size.height })
  await page.waitForTimeout(800)
  await page.getByRole('button', { name: 'Stats' }).click()
  await page.waitForTimeout(800)
  // The tab of the game in progress is named shorter on a phone.
  await page
    .getByRole('button', { name: /^(partie )?en cours$/i })
    .first()
    .click()
  await page.waitForTimeout(800)
  for (const [id, label] of GAME_VIEWS) await checkView(page, `game-${id}`, label, size.name)
  await page.getByRole('button', { name: 'Toutes les parties' }).click()
  await page.waitForTimeout(1200)
  for (const [id, label] of GLOBAL_VIEWS) await checkView(page, `global-${id}`, label, size.name)
  // Back to the table, for the next size.
  await page.getByRole('button', { name: 'Table', exact: true }).first().click()
  await page.waitForTimeout(800)
}
await closeTable(table)

console.log(`${clicks} switch click(s), ${failures.length} failing`)
console.log('errors:', errors.length ? errors.slice(0, 5) : 'none')
await browser.close()
process.exit(failures.length || errors.length ? 1 : 0)
