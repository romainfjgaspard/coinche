/**
 * Browser journey: three players switch their lobby from coinche to enculette and back,
 * an old code leads to the current lobby, and four humans cannot switch.
 *
 * Needs the emulator (`npm run emu`). Starts the dev server in emulator mode itself when
 * none answers on port 5173. Screenshots in `captures/` (or `$env:OUT_DIR`).
 */
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const OUT = process.env.OUT_DIR ?? 'captures'
mkdirSync(OUT, { recursive: true })
const URL = 'http://localhost:5173/coinche/'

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

const PHONE = { width: 390, height: 844 }
const PC = { width: 1440, height: 900 }
const browser = await chromium.launch()
const errors = []
const failures = []
const check = (ok, what) => {
  console.log(`${ok ? '✓' : '✗'} ${what}`)
  if (!ok) failures.push(what)
}

async function open(name, viewport) {
  const ctx = await browser.newContext({ viewport })
  const p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(`${name}: ${e}`))
  p.on('console', (m) => {
    // Players arriving together make Firestore refuse a commit computed from a state that
    // has just moved (400, 403); the app replays it, and the checks below prove it landed.
    const replayed = m.location().url.includes('/documents:commit') && /status of 40[03]/.test(m.text())
    if (m.type() === 'error' && !replayed) errors.push(`${name}: ${m.text()}`)
  })
  await p.goto(URL, { waitUntil: 'domcontentloaded' })
  await p.getByRole('button', { name, exact: false }).first().click()
  return { name, p }
}
const visible = (j, selector, timeout = 20000) =>
  j.p
    .waitForSelector(selector, { timeout })
    .then(() => true)
    .catch(() => false)
const coincheCode = async (j) =>
  (
    await j.p.locator('text=Code de la partie :').locator('xpath=following-sibling::span[1]').innerText()
  ).trim()
/** What each screen shows, and the lobby documents as the emulator holds them. */
async function dump(tag, players, codes) {
  console.log(`--- ${tag}`)
  for (const j of players) {
    const text = (await j.p.locator('body').innerText()).replace(/\s+/g, ' ')
    console.log(`   ${j.name}: ${text.slice(0, 220)}`)
  }
  for (const [kind, code] of codes) {
    const r = await fetch(
      `http://127.0.0.1:8080/v1/projects/demo-coinche/databases/(default)/documents/${kind}/${code}`,
      { headers: { Authorization: 'Bearer owner' } },
    )
    const f = (await r.json()).fields ?? {}
    const seats = Object.keys(f.seats?.mapValue?.fields ?? {}).join(',')
    console.log(
      `   ${kind}/${code}: phase=${f.phase?.stringValue} switchedTo=${f.switchedTo?.stringValue} seats=${seats}`,
    )
  }
}
const enculetteCode = async (j) => (await j.p.locator('h1:has-text("Enculette") + span').innerText()).trim()

try {
  const romain = await open('Romain', PC)
  const benel = await open('Benel', PHONE)
  const viv = await open('Viv', PHONE)
  const three = [romain, benel, viv]

  // A coinche lobby with three players.
  await romain.p.getByRole('button', { name: 'Créer une nouvelle partie' }).click()
  await visible(romain, 'text=Code de la partie :')
  const first = await coincheCode(romain)
  for (const j of [benel, viv]) {
    await j.p.locator('#code').fill(first)
    await j.p.getByRole('button', { name: 'Rejoindre' }).click()
    await visible(j, 'text=Code de la partie :')
  }
  check(
    !(await romain.p.getByRole('button', { name: 'Créer une enculette' }).count()),
    'home: no more « Créer une enculette » button',
  )
  await romain.p.screenshot({ path: `${OUT}/enc-lobby-1-coinche-pc.png` })
  await benel.p.screenshot({ path: `${OUT}/enc-lobby-1-coinche-phone.png` })

  // The three seated and their arrival written: switching earlier races with it.
  await romain.p.waitForFunction(() => document.body.innerText.includes('Viv'), null, { timeout: 15000 })
  await romain.p.waitForTimeout(1500)

  // Benel switches to the enculette: all three land in its lobby, seated, ready to deal.
  const button = benel.p.getByRole('button', { name: 'Enculette', exact: true })
  check(await button.isEnabled(), 'coinche lobby with three humans: « Enculette » is enabled')
  await button.click()
  const followed = []
  for (const j of three) followed.push(await visible(j, 'text=À table · 3/3'))
  if (followed.includes(false)) {
    const g = await fetch(
      `http://127.0.0.1:8080/v1/projects/demo-coinche/databases/(default)/documents/games/${first}`,
      { headers: { Authorization: 'Bearer owner' } },
    ).then((r) => r.json())
    await dump('after the switch', three, [
      ['games', first],
      ['enculettes', g.fields?.switchedTo?.stringValue ?? '----'],
    ])
  }
  three.forEach((j, i) => check(followed[i], `${j.name} follows into the enculette`))
  const enc = await enculetteCode(viv)
  check(enc !== first, `the enculette has its own code (${first} → ${enc})`)
  check(await visible(viv, 'button:has-text("Distribuer"):not([disabled])'), 'the enculette lobby can deal')
  await romain.p.screenshot({ path: `${OUT}/enc-lobby-2-enculette-pc.png` })
  await viv.p.screenshot({ path: `${OUT}/enc-lobby-2-enculette-phone.png` })

  // Viv goes back to the coinche: all three land in a new coinche lobby.
  await viv.p.getByRole('button', { name: 'Coinche', exact: true }).click()
  for (const j of three)
    check(await visible(j, 'text=Code de la partie :'), `${j.name} follows back to the coinche`)
  const back = await coincheCode(benel)
  check(back !== first && back !== enc, `the coinche lobby is a new one (${back})`)

  // A fourth player types the first code: the field moves on to the current lobby.
  const roux = await open('Roux', PHONE)
  await roux.p.locator('#code').fill(first)
  await roux.p
    .waitForFunction((c) => document.querySelector('#code')?.value === c, back, { timeout: 15000 })
    .catch(() => {})
  check(
    (await roux.p.locator('#code').inputValue()) === back,
    `an old code leads to the current lobby (${back})`,
  )

  // Four humans: the enculette is not offered, and the lobby options do not move on a phone.
  const options = async () =>
    (await benel.p.getByRole('button', { name: '500', exact: true }).boundingBox())?.y
  const before = await options()
  await roux.p.getByRole('button', { name: 'Rejoindre' }).click()
  await visible(roux, 'text=Code de la partie :')
  check(await visible(romain, 'text=Pas à quatre'), 'four humans: the reason is shown')
  await visible(benel, 'text=Pas à quatre')
  const after = await options()
  check(
    Math.abs(after - before) <= 1,
    `fourth arrival: the lobby options stay in place (y ${before} → ${after})`,
  )
  check(
    await romain.p.getByRole('button', { name: 'Enculette', exact: true }).isDisabled(),
    'four humans: « Enculette » is disabled',
  )
  await roux.p.screenshot({ path: `${OUT}/enc-lobby-3-four-phone.png` })
} finally {
  await browser.close()
  await server?.close()
}

for (const e of errors) console.log('console:', e)
if (errors.length) failures.push(`${errors.length} console error(s)`)
console.log(failures.length ? `\n${failures.length} failure(s)` : '\nall good')
process.exit(failures.length ? 1 : 0)
