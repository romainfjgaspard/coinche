/**
 * Quick preview of the statistics screens, on a phone and on a PC.
 *
 * Creates a game, seats the four players, deals, then opens both statistics tabs and
 * captures every sub-tab from top to bottom: Score, Enchères, Jeu and Donnes for the game
 * in progress; Duos, Joueurs, Enchères, Temps and Parties for all games. The archives of
 * the previous games are already in the database (npm run seed:stats).
 *
 * Needs the emulator (npm run emu) and the dev server (npm run dev:emu).
 * OUT_DIR sets the capture folder (captures by default).
 *
 * Captures of all games are the same from one run to the next on the same data, except
 * Parties, whose unfinished games grow by the game each run creates: compare two runs
 * file by file to prove a change leaves the rendering untouched.
 */
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const SP = process.env.OUT_DIR ?? 'captures'
mkdirSync(SP, { recursive: true })
const URL = 'http://localhost:5173/coinche/'
const SIZES = [
  { name: 'tel', width: 390, height: 844 },
  { name: 'pc', width: 1920, height: 1080 },
]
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
  ['times', 'Temps'],
  ['games', 'Parties'],
]

// The "your turn" banner shows over the statistics when the random dealer makes it Benel's
// turn: hidden, so that two runs on the same data give the same captures.
const HIDE_TURN_BANNER = '[role="alert"] { visibility: hidden !important; }'

const browser = await chromium.launch()
const errors = []

async function open(name, size) {
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height } })
  const p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(`${name}: ${e}`))
  p.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`))
  await p.goto(URL, { waitUntil: 'domcontentloaded' })
  return p
}

for (const size of SIZES) {
  const benel = await open('Benel', size)
  await benel.getByRole('button', { name: 'Benel' }).first().click()
  await benel.getByRole('button', { name: 'Créer une nouvelle partie' }).click()
  await benel.waitForSelector('text=Code de la partie', { timeout: 20000 })
  const code = (
    await benel.locator('text=Code de la partie :').locator('xpath=following-sibling::span[1]').innerText()
  ).trim()

  const others = []
  for (const name of ['Roux', 'Viv', 'Romain']) {
    const p = await open(name, size)
    await p.getByRole('button', { name: name, exact: false }).first().click()
    await p.locator('#code').fill(code)
    await p.getByRole('button', { name: 'Rejoindre' }).click()
    await p.waitForSelector('text=Code de la partie', { timeout: 20000 })
    others.push(p)
  }

  // The dealer deals: the button only shows on their screen once the table is full.
  for (const p of [benel, ...others]) {
    const b = p.getByRole('button', { name: /^Distribuer$/ })
    const ready = await b
      .waitFor({ timeout: 5000 })
      .then(() => true)
      .catch(() => false)
    if (ready) {
      await b.click()
      break
    }
  }
  // The table is reached once its Stats button shows (the deal label varies with the width).
  await benel.getByRole('button', { name: 'Stats' }).waitFor({ timeout: 30000 })
  await benel.waitForTimeout(1500)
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
      await capture(`${prefix}-${id}`)
    }
  }

  await captureViews('game', GAME_VIEWS)
  await benel.getByRole('button', { name: 'Toutes les parties' }).click()
  await benel.waitForTimeout(1200)
  await captureViews('global', GLOBAL_VIEWS)

  for (const p of [benel, ...others]) await p.context().close()
}

console.log('errors:', errors.length ? errors.slice(0, 5) : 'none')
await browser.close()
