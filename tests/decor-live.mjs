/**
 * The table's shared decor in a real game (docs/DECOR.md), on the emulator, with real
 * clicks on the decor's controls: two humans (Benel, who hosts two bots, and Roux, his
 * opponent) at a named table, then the enculette at three with Viv.
 *
 * Checks, each a line of the output (exit 1 when one fails):
 * - the home screen is Classic; the lobby's choice shows on both screens, the other one
 *   told who chose;
 * - the brush opens the panel in the middle of a deal: Roux changes the ambiance, then the
 *   edge, then chooses the Arcade (its score under the glass, no edge), the Jungle (a
 *   coconut before each player, its own bamboo rail whatever the edge chosen, no leaf on
 *   the phone) and goes back to Poker: each time Benel's screen follows, told, and
 *   nothing of his hand or his buttons moves;
 * - a bot coinches Benel's 160 in the middle of the bidding: the strike plays on Benel's
 *   screen, and nothing of his hand or his buttons moves while it plays;
 * - the first trick gathered lies face down on one pile, in front of its taker's seat, on
 *   both screens, told as ours or theirs;
 * - "Rejouer" keeps the decor, without Classic showing on the other screen in between;
 *   the named table keeps the last choice;
 * - the lobby switched to the enculette keeps it too; a choice there reaches the three;
 * - back home, Classic; a game created from the named table starts from its decor, a
 *   game created by its code alone from Classic;
 * - the read cost of the decor over the whole game (`?mesure`, `window.__reads`).
 *
 * Needs the emulator and the dev server (npm run emu, npm run dev:emu). Phone size: the
 * loop that plays the cards only works there. Captures in OUT_DIR (captures/ by default).
 */
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { URL } from './table.mjs'

const OUT = process.env.OUT_DIR ?? 'captures'
mkdirSync(OUT, { recursive: true })
const EMULATOR = 'http://127.0.0.1:8080/v1/projects/demo-coinche/databases/(default)/documents'
const TABLE = `decor-${Date.now().toString(36)}`
const PHONE = { width: 390, height: 844 }
/** Positions may differ by less than this (sub-pixel rounding). */
const TOLERANCE = 1.5

const failures = []
function check(ok, label, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? ` · ${detail}` : ''}`)
  if (!ok) failures.push(label)
}

const browser = await chromium.launch()
const errors = []
/** Every screen, captured if a step breaks. */
const screens = {}
async function open(name, path) {
  const ctx = await browser.newContext({ viewport: PHONE })
  const p = await ctx.newPage()
  screens[name] = p
  p.on('pageerror', (e) => errors.push(`${name}: ${e}`))
  p.on(
    'response',
    (r) =>
      r.status() === 403 &&
      errors.push(`${name}: 403 ${(r.request().postData() ?? r.url()).replace(/\s+/g, ' ').slice(0, 220)}`),
  )
  p.on('console', (m) => m.text().startsWith('[decor]') && errors.push(`${name}: ${m.text()}`))
  p.on('console', (m) => {
    if (
      m.type() === 'error' &&
      !m.text().includes('update time that is in the future') &&
      !m.text().startsWith('Failed to load resource') &&
      // A browser without a sound device (headless): the sounds are tried, not heard.
      !m.text().includes('AudioContext encountered an error')
    )
      errors.push(`${name}: ${m.text()}`)
  })
  await p.goto(URL + path, { waitUntil: 'domcontentloaded' })
  return p
}

const ambiance = (p) => p.evaluate(() => document.documentElement.dataset.ambiance)
const store = (p, name, expr) =>
  p.evaluate(
    ([n, e]) => {
      const s = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get(n)
      return new Function('s', `return (${e})`)(s)
    },
    [name, expr],
  )
const session = (p, expr) => store(p, 'session', expr)
async function rest(path) {
  const r = await fetch(`${EMULATOR}/${path}`, { headers: { Authorization: 'Bearer owner' } })
  return r.ok ? r.json() : null
}
const field = (doc, name) => doc?.fields?.[name]?.stringValue ?? null
const waitFor = async (p, fn, arg, timeout = 20000) => p.waitForFunction(fn, arg, { timeout })
const waitAmbiance = (p, id, timeout) =>
  waitFor(p, (a) => document.documentElement.dataset.ambiance === a, id, timeout)
    .then(() => true)
    .catch(() => false)
async function mentionOn(p) {
  const m = p.locator('[data-decor-mention]')
  return (await m
    .waitFor({ timeout: 6000 })
    .then(() => true)
    .catch(() => false))
    ? (await m.innerText()).trim()
    : ''
}

/** Boxes of the hand and of every button outside the table's surface, keyed by element. */
const RECTS = `(() => {
  const els = [...document.querySelectorAll('[data-testid="main"] > *, button')].filter(
    (e) => !e.closest('[data-table-surface]') && !e.closest('[role="dialog"]') && e.getClientRects().length,
  )
  return els.map((e) => { const r = e.getBoundingClientRect(); return [e, r.x, r.y, r.width, r.height] })
})()`
async function snapshot(p) {
  return p.evaluate((code) => {
    window.__boxes = eval(code)
    return window.__boxes.length
  }, RECTS)
}
/**
 * How far what was snapshotted moved since: the hand and the buttons, or only the hand.
 * The Arcade imposes its pixel font on the game screen: when it comes or goes, texts and
 * buttons may change size, the cards never (Romain's decision, 08/12/2026).
 */
async function moved(p, cardsOnly = false) {
  return p.evaluate(
    ([code, cardsOnly]) => {
      const now = new Map(eval(code).map(([e, ...r]) => [e, r]))
      let worst = 0
      for (const [e, ...r] of window.__boxes) {
        if (cardsOnly && !e.matches('[data-testid="main"] > *')) continue
        const n = now.get(e)
        if (n) worst = Math.max(worst, ...r.map((v, i) => Math.abs(v - n[i])))
      }
      return worst
    },
    [RECTS, cardsOnly],
  )
}
/** The buttons outside the table's surface and the windows, any of them out of the screen. */
async function offScreen(p) {
  return p.evaluate((code) => {
    const out = eval(code).filter(
      ([e, x, y, w, h]) =>
        e.tagName === 'BUTTON' && (x < 0 || y < 0 || x + w > innerWidth + 0.5 || y + h > innerHeight + 0.5),
    )
    return out.map(([e]) => (e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 30))
  }, RECTS)
}
/** Watches every frame while a strike plays: how far the hand and the buttons move. */
async function watchStrikes(p) {
  await p.evaluate((code) => {
    window.__strikes = []
    let current = null
    const frame = () => {
      const on = document.querySelector('[data-coinche-strike]')
      if (on && !current) {
        current = { boxes: eval(code), worst: 0, frames: 0 }
        window.__strikes.push(current)
      } else if (on && current) {
        const now = new Map(eval(code).map(([e, ...r]) => [e, r]))
        current.frames++
        for (const [e, ...r] of current.boxes) {
          const n = now.get(e)
          const d = n ? Math.max(...r.map((v, i) => Math.abs(v - n[i]))) : 0
          if (d > current.worst) {
            current.worst = d
            current.what = `${e.tagName} ${(e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 30)}`
          }
        }
      } else if (!on) current = null
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }, RECTS)
}
const strikes = (p) =>
  p.evaluate(() => window.__strikes.map((s) => ({ worst: s.worst, frames: s.frames, what: s.what })))
const striking = (p) => p.evaluate(() => Boolean(document.querySelector('[data-coinche-strike]')))

/** Samples an ambiance every 25 ms until `stop` resolves: the ids seen, in order, deduplicated. */
async function sampleAmbiance(p) {
  await p.evaluate(() => {
    window.__seen = []
    window.__sampler = setInterval(() => {
      const a = document.documentElement.dataset.ambiance
      if (window.__seen.at(-1) !== a) window.__seen.push(a)
    }, 25)
  })
  return async () => p.evaluate(() => (clearInterval(window.__sampler), window.__seen))
}

/**
 * The piles this screen shows, and the one it should: after a deal's first trick, a
 * single pile of one trick, at the seat of its taker as seen from this screen.
 */
async function firstPile(p) {
  await waitFor(p, () => document.querySelector('[data-trick-pile][role="img"]'), null, 8000).catch(() => {})
  return p.evaluate(() => {
    const s = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get('session')
    const seating = s.seating
    const winner = s.tricksTaken[0]?.winner
    const shown = [...document.querySelectorAll('[data-trick-pile][role="img"]')].map(
      (e) => `${e.dataset.trickPile}: ${e.getAttribute('aria-label')}`,
    )
    const ours = seating.indexOf(winner) % 2 === seating.indexOf(s.playerId) % 2
    // Ours in front of me, theirs in front of the opponent on my left, whoever took it.
    const want = ours ? 'me: Nos plis : 1 pli' : 'left: Leurs plis : 1 pli'
    return { gathered: s.tricksTaken.length, shown, want }
  })
}

/** Plays a step of the game for this screen: Benel bids 160, Roux passes, both play. */
async function drive(p, { bidder }) {
  return p.evaluate((bidder) => {
    const s = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get('session')
    const next = [...document.querySelectorAll('button')].find(
      (b) => b.textContent.trim() === 'Donne suivante',
    )
    if (next) return (next.click(), 'next')
    if (s.busy || s.pause) return 'wait'
    const me = s.playerId
    if (s.answersCoinche) return (s.bid({ kind: 'pass', player: me }), 'let-play')
    if (s.myBidTurn) {
      const best = [...(s.bidding?.entries ?? [])].reverse().find((e) => e.kind === 'contract')
      if (bidder && (!best || best.value < 160))
        return (s.bid({ kind: 'contract', player: me, value: 160, suit: 'h' }), 'bid')
      return (s.bid({ kind: 'pass', player: me }), 'pass')
    }
    const card = document.querySelector('button[aria-label^="Jouer le"]')
    if (s.myPlayTurn && card) return (card.click(), 'play')
    return 'wait'
  }, bidder)
}

try {
  // --- Home: Classic. Benel launches the named table's game.
  const benel = await open('Benel', `?table=${TABLE}&mesure&botDelay=100`)
  await benel.waitForSelector('text=Qui es-tu', { timeout: 30000 })
  check((await ambiance(benel)) === 'classic', 'home screen in Classic')
  await benel.getByRole('button', { name: 'Benel' }).first().click()
  // A freshly started emulator may take a while to answer the table's first read.
  await benel.getByRole('button', { name: 'Lancer la partie de la table' }).click({ timeout: 90000 })
  await benel.waitForSelector('text=Code de la partie :', { timeout: 20000 })
  const code1 = await session(benel, 's.code')
  console.log('table', TABLE, '· game', code1)

  const roux = await open('Roux', `?table=${TABLE}`)
  await roux.waitForSelector('text=Partie en cours : choisis ton nom', { timeout: 30000 })
  await roux.getByRole('button', { name: 'Roux' }).first().click()
  await roux.getByRole('button', { name: 'Rejoindre' }).click()
  await roux.waitForSelector('text=Code de la partie :', { timeout: 20000 })
  check((await ambiance(roux)) === 'classic', 'a game created at a table that never chose starts in Classic')

  // --- The lobby: Benel chooses the Foyer, with real clicks.
  await benel.locator('[data-decor-open]').click()
  await benel.locator('[data-decor-ambiance="foyer"]').click()
  check(await waitAmbiance(benel, 'foyer', 3000), 'the choice applies at once on the chooser screen')
  await benel.locator('[role="dialog"] button[aria-label="Fermer"]').click()
  check(await waitAmbiance(roux, 'foyer', 8000), "the lobby's choice reaches the other screen")
  check(
    (await mentionOn(roux)) === 'Benel a choisi le Foyer',
    'the other screen is told who chose',
    await mentionOn(roux),
  )
  check((await benel.locator('[data-decor-mention]').count()) === 0, 'the chooser is not told')
  await roux
    .locator('[data-decor-mention]')
    .waitFor({ state: 'detached', timeout: 7000 })
    .catch(() => {})
  check((await roux.locator('[data-decor-mention]').count()) === 0, 'the mention leaves after a few seconds')

  // The Présidentiel deck, chosen by Benel: Roux's cards become its pictures.
  await benel.locator('[data-decor-open]').click()
  await benel.locator('[data-decor-deck="presidentiel"]').click()
  await benel.locator('[role="dialog"] button[aria-label="Fermer"]').click()
  let rouxDeck = null
  for (let i = 0; i < 40 && rouxDeck !== 'presidentiel'; i++) {
    rouxDeck = await store(roux, 'decor', 's.shown.deck')
    if (rouxDeck !== 'presidentiel') await roux.waitForTimeout(200)
  }
  check(rouxDeck === 'presidentiel', "the deck's choice reaches the other screen")
  check(
    (await mentionOn(roux)) === 'Benel a choisi les cartes Présidentiel',
    'told which deck',
    await mentionOn(roux),
  )
  // The last deck chosen: the Présidentiel's Marianne, even at the Foyer.
  check(
    (await store(roux, 'decor', 's.shown.back')) === 'marianne',
    "the matching back follows the last deck chosen: the Présidentiel's Marianne",
  )
  await benel.screenshot({ path: `${OUT}/decor-live-01-salon-benel.png` })
  await roux.screenshot({ path: `${OUT}/decor-live-01-salon-roux.png` })

  // Blitz, in 500: only coinched deals are played, the game ends sooner.
  await benel.getByRole('button', { name: '500', exact: true }).click()
  await benel.locator('label', { hasText: 'Blitz' }).locator('input').check()
  for (const name of ['+ bot', '+ bot ★']) {
    await benel.getByRole('button', { name, exact: true }).first().click()
    await benel.waitForTimeout(1200)
  }
  // Benel and Roux on opposite teams: Benel plays with a bot.
  const duos = benel.locator('button', { hasText: 'contre' })
  await duos.first().waitFor({ timeout: 20000 })
  for (const duo of await duos.all()) {
    if (!(await duo.innerText()).includes('Benel & Roux')) {
      await duo.click()
      break
    }
  }
  await benel.waitForTimeout(1200)
  for (const p of [benel, roux]) {
    const go = p.getByRole('button', { name: /Lancer la partie|^Distribuer$/ })
    if (await go.isVisible().catch(() => false)) {
      await go.click()
      break
    }
  }
  await benel.getByRole('button', { name: 'Stats', exact: true }).waitFor({ timeout: 60000 })
  await watchStrikes(benel)

  // --- The game: Benel bids 160 each deal (a bot opponent coinches it, more often than not).
  let changedMidDeal = false
  let pileSeen = false
  const deadline = Date.now() + 8 * 60_000
  while (Date.now() < deadline) {
    const phase = await session(benel, 's.game?.phase')
    if (phase === 'finished') break
    if (!pileSeen && phase === 'playing' && (await session(benel, 's.tricksTaken.length')) === 1) {
      // The first trick gathered: Roux, a human, holds the second one back until he plays.
      pileSeen = true
      for (const [name, p] of [
        ['Benel', benel],
        ['Roux', roux],
      ]) {
        const { gathered, shown, want } = await firstPile(p)
        check(
          gathered === 1 && shown.length === 1 && shown[0] === want,
          `the first trick lies on its team's pile, at its fixed place, on ${name}'s screen`,
          `${shown.join(', ') || 'no pile'} (want ${want})`,
        )
      }
      await benel.screenshot({ path: `${OUT}/decor-live-02-premier-tas-benel.png` })
    }
    if (!changedMidDeal && phase === 'playing' && (await session(benel, 's.hand.length')) >= 5) {
      // Roux changes the ambiance in the middle of the deal.
      changedMidDeal = true
      await snapshot(benel)
      await roux.locator('[data-decor-open]').click()
      await roux.locator('[data-decor-ambiance="poker"]').click()
      await roux.locator('[role="dialog"] button[aria-label="Fermer"]').click()
      check(
        await waitAmbiance(benel, 'poker', 8000),
        'a change in the middle of a deal reaches the other screen',
      )
      const told = await mentionOn(benel)
      check(told === 'Roux a choisi le Poker', 'told on the other screen, in the middle of the deal', told)
      await benel.waitForTimeout(600)
      const worst = await moved(benel)
      check(
        worst <= TOLERANCE,
        "nothing of the other screen's hand or buttons moves",
        `${worst.toFixed(1)} px`,
      )
      check(
        (await store(benel, 'decor', 's.shown.edge')) === 'black-leather' &&
          (await benel.locator('[data-table-edge="black-leather"]').count()) > 0,
        "no edge chosen yet: Poker's own black leather",
      )
      // Roux chooses the oak edge, still in the middle of the deal.
      await benel
        .locator('[data-decor-mention]')
        .waitFor({ state: 'detached', timeout: 7000 })
        .catch(() => {})
      await snapshot(benel)
      await roux.locator('[data-decor-open]').click()
      await roux.locator('[data-decor-edge="oak"]').click()
      await roux.locator('[role="dialog"] button[aria-label="Fermer"]').click()
      let benelEdge = null
      for (let i = 0; i < 40 && benelEdge !== 'oak'; i++) {
        benelEdge = await store(benel, 'decor', 's.shown.edge')
        if (benelEdge !== 'oak') await benel.waitForTimeout(200)
      }
      check(
        benelEdge === 'oak' && (await benel.locator('[data-table-edge="oak"]').count()) > 0,
        "the edge's choice reaches the other screen",
      )
      const toldEdge = await mentionOn(benel)
      check(toldEdge === 'Roux a choisi le bord Bois clair', 'told which edge', toldEdge)
      await benel.waitForTimeout(600)
      const worstEdge = await moved(benel)
      check(
        worstEdge <= TOLERANCE,
        "a new edge moves nothing of the other screen's hand or buttons",
        `${worstEdge.toFixed(1)} px`,
      )
      await benel.screenshot({ path: `${OUT}/decor-live-02-pleine-donne-benel.png` })
      // Roux chooses the Arcade, then the Jungle, still in the middle of the deal, then goes
      // back to Poker.
      const choose = async (id) => {
        await benel
          .locator('[data-decor-mention]')
          .waitFor({ state: 'detached', timeout: 7000 })
          .catch(() => {})
        await snapshot(benel)
        await roux.locator('[data-decor-open]').click()
        await roux.locator(`[data-decor-ambiance="${id}"]`).click()
        await roux.locator('[role="dialog"] button[aria-label="Fermer"]').click()
      }
      await choose('neon')
      check(await waitAmbiance(benel, 'neon', 8000), "the Arcade's choice reaches the other screen")
      check(
        (await store(benel, 'decor', 's.shown.deck')) === 'arcade',
        'the Arcade brings back its own deck, the Présidentiel left',
      )
      const toldArcade = await mentionOn(benel)
      check(toldArcade === "Roux a choisi l'Arcade", 'told of the Arcade', toldArcade)
      await benel.waitForTimeout(600)
      const worstArcade = await moved(benel, true)
      check(
        worstArcade <= TOLERANCE,
        "the Arcade moves none of the other screen's cards in hand (its pixel font may resize texts and buttons)",
        `${worstArcade.toFixed(1)} px`,
      )
      const outArcade = await offScreen(benel)
      check(
        !outArcade.length,
        "the Arcade keeps the other screen's buttons on the screen",
        outArcade.join(', '),
      )
      check(
        (await benel.locator('[data-ambiance-object="score"]').count()) === 1,
        "the Arcade's table on the other screen: its score under the glass",
      )
      check(
        (await benel.locator('[data-table-edge]').count()) === 0,
        'the Arcade draws no edge, even with one chosen',
      )
      await benel.screenshot({ path: `${OUT}/decor-live-02-arcade-benel.png` })
      await choose('jungle')
      check(await waitAmbiance(benel, 'jungle', 8000), "the Jungle's choice reaches the other screen")
      check((await store(benel, 'decor', 's.shown.deck')) === 'canopee', 'the Jungle brings back Canopée')
      const toldJungle = await mentionOn(benel)
      check(toldJungle === 'Roux a choisi la Jungle', 'told of the Jungle', toldJungle)
      await benel.waitForTimeout(600)
      // Leaving the Arcade, its pixel font goes: the hand only.
      const worstJungle = await moved(benel, true)
      check(
        worstJungle <= TOLERANCE,
        "the Jungle, after the Arcade, moves none of the other screen's cards in hand",
        `${worstJungle.toFixed(1)} px`,
      )
      check(
        (await benel.locator('[data-ambiance-object^="coco "]').count()) === 4,
        "the Jungle's table on the other screen: a coconut before each player",
      )
      check(
        (await benel.locator('[data-table-edge="bamboo"]').count()) > 0,
        'the Jungle keeps its bamboo rail, even with an edge chosen',
      )
      check(
        (await benel.locator('[data-ambiance-overhang]').count()) === 6,
        'a tuft of three leaves at each side of the phone, while the cards are played',
      )
      await benel.screenshot({ path: `${OUT}/decor-live-02-jungle-benel.png` })
      await choose('poker')
      check(await waitAmbiance(benel, 'poker', 8000), 'back to Poker on the other screen')
    }
    // Benel answers once the strike is over: what moves then is the game going on.
    if (!(await striking(benel))) await drive(benel, { bidder: true })
    await drive(roux, { bidder: false })
    await benel.waitForTimeout(250)
  }
  check((await session(benel, 's.game?.phase')) === 'finished', 'the game reached its end')
  check(changedMidDeal, 'the decor was changed in the middle of a deal')
  check(pileSeen, "a deal's first trick was seen on its pile")
  const seenStrikes = await strikes(benel)
  const coinches = await session(benel, "s.events.filter((e) => e.type === 'coinche').map((e) => e.player)")
  console.log(
    '     coinches:',
    coinches.join(', ') || 'none',
    '· strikes seen on Benel:',
    JSON.stringify(seenStrikes),
  )
  check(
    seenStrikes.length > 0 && seenStrikes.length >= coinches.length,
    'each coinche strikes the table on Benel screen',
  )
  const worstStrike = Math.max(0, ...seenStrikes.map((s) => s.worst))
  check(
    worstStrike <= TOLERANCE,
    'the hand and the buttons stay still while the strike plays',
    `${worstStrike.toFixed(1)} px`,
  )
  check(
    coinches.some((p) => p.startsWith('bot')),
    'a bot coinched in the middle of the bidding',
    coinches.some((p) => p.startsWith('bot')) ? '' : 'no bot coinche this time: rerun',
  )
  await benel.screenshot({ path: `${OUT}/decor-live-03-fin-benel.png` })

  // --- "Rejouer": the next game keeps the decor, without Classic in between on Roux's screen.
  const stopRoux = await sampleAmbiance(roux)
  await benel.getByRole('button', { name: 'Voir le résultat de la partie' }).click({ timeout: 30000 })
  await benel.getByRole('button', { name: 'Rejouer' }).click()
  await waitFor(
    roux,
    (c) => {
      const s = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get('session')
      return s.code && s.code !== c && s.game?.phase === 'lobby'
    },
    code1,
    30000,
  )
  await roux.waitForTimeout(2500)
  const rouxSeen = await stopRoux()
  const code2 = await session(benel, 's.code')
  check(
    code2 !== code1 && (await session(roux, 's.code')) === code2,
    'both screens moved to the next game',
    code2,
  )
  check(
    (await ambiance(benel)) === 'poker' && (await ambiance(roux)) === 'poker',
    '"Rejouer" keeps the decor',
  )
  check(!rouxSeen.includes('classic'), 'no Classic flash on the other screen', rouxSeen.join(' → '))
  const next = await rest(`games/${code2}/decor/current`)
  check(
    field(next, 'ambiance') === 'poker',
    "the next game's decor document holds the decor",
    field(next, 'by'),
  )
  const table = await rest(`tables/${TABLE}/decor/current`)
  check(field(table, 'ambiance') === 'poker', 'the named table keeps the last choice')
  // The Poker, chosen last, brought back its own deck, the Classic one.
  check(
    field(next, 'deck') === 'classic' && field(table, 'deck') === 'classic',
    '"Rejouer" and the named table keep the deck',
  )
  check(
    field(next, 'edge') === 'oak' && field(table, 'edge') === 'oak',
    '"Rejouer" and the named table keep the edge',
  )

  // --- The read cost of the decor over the whole game, as Benel's screen measured it.
  const reads = await benel.evaluate(() => window.__reads ?? {})
  const decorReads = Object.entries(reads).filter(([k]) => /Decor/.test(k))
  const total = Object.values(reads).reduce((a, b) => a + b, 0)
  console.log(
    '     reads of the decor:',
    JSON.stringify(Object.fromEntries(decorReads)),
    '· all reads:',
    total,
  )

  // --- The enculette: the lobby switched keeps the decor; Viv joins; a choice reaches the three.
  const stopRoux2 = await sampleAmbiance(roux)
  await benel.getByRole('button', { name: 'Enculette', exact: true }).click()
  await benel.waitForSelector('text=À table', { timeout: 30000 })
  await roux.waitForSelector('text=À table', { timeout: 30000 })
  await roux.waitForTimeout(1500)
  const rouxSeen2 = await stopRoux2()
  const enc = await store(benel, 'enculette', 's.code')
  check(
    (await ambiance(benel)) === 'poker' && (await ambiance(roux)) === 'poker',
    'the lobby switched to the enculette keeps the decor',
  )
  check(!rouxSeen2.includes('classic'), 'no Classic flash on the switch', rouxSeen2.join(' → '))
  const viv = await open('Viv', `?code=${enc}`)
  await viv.getByRole('button', { name: 'Viv' }).first().click()
  // The home screen knows the code is an enculette's before it joins it.
  await viv.waitForSelector('text=est une enculette', { timeout: 20000 })
  await viv.getByRole('button', { name: 'Rejoindre' }).click()
  await viv.waitForSelector('text=À table', { timeout: 30000 })
  check(await waitAmbiance(viv, 'poker', 8000), 'a player joining the enculette sees its decor')
  await roux.locator('[data-decor-open]').click()
  await roux.locator('[data-decor-ambiance="foyer"]').click()
  await roux.locator('[role="dialog"] button[aria-label="Fermer"]').click()
  check(
    (await waitAmbiance(benel, 'foyer', 8000)) && (await waitAmbiance(viv, 'foyer', 8000)),
    "the enculette's choice reaches the three",
  )
  check((await mentionOn(viv)) === 'Roux a choisi le Foyer', 'told at the enculette too')
  for (const p of [benel, roux, viv]) {
    const go = p.getByRole('button', { name: /^Distribuer$/ })
    if (await go.isVisible().catch(() => false)) {
      await go.click()
      break
    }
  }
  await benel.locator('[data-testid="main"]').waitFor({ timeout: 30000 })
  await benel.waitForTimeout(1500)
  await snapshot(benel)
  await benel.locator('[data-decor-open]').click()
  await benel.locator('[data-decor-back="art-deco"]').click()
  await benel.locator('[role="dialog"] button[aria-label="Fermer"]').click()
  await benel.waitForTimeout(600)
  const encWorst = await moved(benel)
  check(
    encWorst <= TOLERANCE,
    "the enculette table's panel: open, choose, close, nothing moved",
    `${encWorst.toFixed(1)} px`,
  )
  const encDecor = await rest(`enculettes/${enc}/decor/current`)
  check(
    field(encDecor, 'back') === 'art-deco' && field(encDecor, 'ambiance') === 'foyer',
    "the enculette's decor document",
  )
  await benel.screenshot({ path: `${OUT}/decor-live-04-enculette-benel.png` })

  // --- Back home: Classic. Benel cancels the enculette; the two others go home from it.
  await benel.getByRole('button', { name: 'Quitter' }).first().click()
  await benel.getByRole('button', { name: 'Annuler la partie' }).click()
  for (const p of [roux, viv])
    await p.getByRole('button', { name: 'Accueil', exact: true }).click({ timeout: 20000 })
  for (const [name, p] of [
    ['Benel', benel],
    ['Roux', roux],
    ['Viv', viv],
  ]) {
    await p.waitForSelector('text=Qui es-tu', { timeout: 20000 }).catch(() => {})
    check(await waitAmbiance(p, 'classic', 8000), `${name} back home: Classic`)
  }

  // --- A game created from the named table starts from its decor; by its code alone, Classic.
  const tableNow = await rest(`tables/${TABLE}/decor/current`)
  await roux.getByRole('button', { name: 'Roux' }).first().click()
  await roux.getByRole('button', { name: /Lancer la partie de la table|Créer une nouvelle partie/ }).click()
  await roux.waitForSelector('text=Code de la partie :', { timeout: 20000 })
  check(
    await waitAmbiance(roux, field(tableNow, 'ambiance'), 8000),
    "a game created at the named table starts from the table's decor",
    `${field(tableNow, 'ambiance')}, ${field(tableNow, 'back')}`,
  )
  await viv.getByRole('button', { name: 'Viv' }).first().click()
  await viv.getByRole('button', { name: 'Créer une nouvelle partie' }).click()
  await viv.waitForSelector('text=Code de la partie :', { timeout: 20000 })
  await viv.waitForTimeout(1500)
  check((await ambiance(viv)) === 'classic', 'a game created by its code alone starts in Classic')
} catch (e) {
  for (const [name, p] of Object.entries(screens))
    await p.screenshot({ path: `${OUT}/decor-live-broken-${name}.png` }).catch(() => {})
  check(false, 'the journey went to its end', String(e).split('\n')[0])
}
// The decor's own errors fail the journey; the others (a write of the game refused by
// its rules, which the game retries or drops) are listed, to be read.
const decorErrors = errors.filter((e) => /decor/i.test(e))
const others = errors.filter((e) => !/decor/i.test(e))
check(
  decorErrors.length === 0,
  'no error from the decor in the consoles',
  decorErrors.slice(0, 8).join('\n     '),
)
if (others.length)
  console.log(
    `     other errors, not the decor's (${others.length}):\n     ${others.slice(0, 8).join('\n     ')}`,
  )
await browser.close()
console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nall checks passed')
process.exit(failures.length ? 1 : 0)
