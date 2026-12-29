/**
 * Quick preview of the statistics screens, on a phone and on a PC.
 *
 * Creates a game, seats the four players, deals, then opens both statistics tabs and
 * captures every sub-tab from top to bottom: Score, Enchères, Jeu and Donnes for the game
 * in progress; Duos, Joueurs, Enchères, Jeu and Parties for all games. The archives of
 * the previous games are already in the database (npm run seed:stats).
 *
 * Needs the emulator (npm run emu) and the dev server (npm run dev:emu).
 * OUT_DIR sets the capture folder (captures by default).
 *
 * Captures of all games are the same from one run to the next on the same data, except
 * Parties, whose unfinished games grow by the game each run creates: compare two runs
 * file by file to prove a change leaves the rendering untouched.
 *
 * On each sub-tab, no button may run past the sides of the screen or be cut by the bar that
 * holds it. Exit code 1 when one does, or on an error of the page.
 */
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { SIZES, buttonsOutside, closeTable, openTable } from './table.mjs'

const SP = process.env.OUT_DIR ?? 'captures'
mkdirSync(SP, { recursive: true })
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

// The "your turn" banner shows over the statistics when the random dealer makes it Benel's
// turn: hidden, so that two runs on the same data give the same captures.
const HIDE_TURN_BANNER = '[role="alert"] { visibility: hidden !important; }'

const browser = await chromium.launch()
const errors = []
const outside = []

for (const size of SIZES) {
  const table = await openTable(browser, size, errors)
  const { benel } = table
  await benel.screenshot({ path: `${SP}/table-${size.name}.png` })
  await benel.getByRole('button', { name: 'Stats' }).click()
  await benel.waitForTimeout(800)

  const scrollBox = benel.locator('.overflow-y-auto').first()
  async function capture(prefix) {
    const h = await scrollBox.evaluate((el) => el.scrollHeight)
    const view = await scrollBox.evaluate((el) => el.clientHeight)
    let n = 0
    for (let y = 0; y < h; y += view - 40, n++) {
      await scrollBox.evaluate((el, v) => {
        el.scrollTop = v
      }, y)
      await benel.waitForTimeout(350)
      await benel.screenshot({ path: `${SP}/${prefix}-${size.name}-${n}.png`, style: HIDE_TURN_BANNER })
    }
    console.log(`${prefix} ${size.name}: ${n} slice(s), ${h}px`)
  }
  async function captureViews(prefix, views) {
    for (const [id, label] of views) {
      await benel.getByRole('button', { name: label, exact: true }).first().click()
      await scrollBox.evaluate((el) => {
        el.scrollTop = 0
      })
      await benel.waitForTimeout(600)
      const cut = await buttonsOutside(benel)
      if (cut.length) outside.push(`${prefix}-${id} ${size.name}: ${cut.join(', ')}`)
      await capture(`${prefix}-${id}`)
    }
  }

  await captureViews('game', GAME_VIEWS)
  await benel.getByRole('button', { name: 'Toutes les parties' }).click()
  await benel.waitForTimeout(1200)
  await captureViews('global', GLOBAL_VIEWS)

  await closeTable(table)
}

console.log('errors:', errors.length ? errors.slice(0, 5) : 'none')
console.log('buttons off the screen:', outside.length ? outside : 'none')
await browser.close()
process.exit(outside.length || errors.length ? 1 : 0)
