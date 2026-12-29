/**
 * Shared set-up of the browser journeys: four players at one table, the first deal dealt.
 * Needs the emulator (npm run emu) and the dev server (npm run dev:emu).
 */
export const URL = 'http://localhost:5173/coinche/'

/** Phone and computer. SIZE=tel or SIZE=pc keeps one, so that two runs can go side by side. */
export const SIZES = [
  { name: 'tel', width: 390, height: 844 },
  { name: 'pc', width: 1920, height: 1080 },
].filter((s) => !process.env.SIZE || s.name === process.env.SIZE)

/** The buttons that run past the sides of the screen, or of the bar that holds them. */
export const buttonsOutside = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('button')]
      .filter((b) => {
        const r = b.getBoundingClientRect()
        const bar = b.parentElement
        const cut = bar.scrollWidth > bar.clientWidth + 1 && r.right > bar.getBoundingClientRect().right + 0.5
        return r.width > 0 && (cut || r.left < -0.5 || r.right > window.innerWidth + 0.5)
      })
      .map((b) => b.innerText.trim() || b.getAttribute('aria-label')),
  )

/** A new browser context at this size, on the home page; its errors go to `errors`. */
export async function openPage(browser, name, size, errors, path = '') {
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height } })
  const p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(`${name}: ${e}`))
  p.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`))
  await p.goto(URL + path, { waitUntil: 'domcontentloaded' })
  return p
}

/**
 * Benel creates a game, Roux, Viv and Romain join it, the dealer deals. Returns Benel's page,
 * at the table, and the others; close them all with `closeTable`.
 */
export async function openTable(browser, size, errors) {
  const benel = await openPage(browser, 'Benel', size, errors)
  await benel.getByRole('button', { name: 'Benel' }).first().click()
  await benel.getByRole('button', { name: 'Créer une nouvelle partie' }).click()
  await benel.waitForSelector('text=Code de la partie', { timeout: 20000 })
  const code = (
    await benel.locator('text=Code de la partie :').locator('xpath=following-sibling::span[1]').innerText()
  ).trim()

  const others = []
  for (const name of ['Roux', 'Viv', 'Romain']) {
    const p = await openPage(browser, name, size, errors)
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
  // The table is reached once its Stats button shows (the deal label varies with the width);
  // the lobby's « stats » link is not it.
  await benel.getByRole('button', { name: 'Stats', exact: true }).waitFor({ timeout: 30000 })
  await benel.waitForTimeout(1500)
  return { benel, others }
}

export async function closeTable({ benel, others }) {
  for (const p of [benel, ...others]) await p.context().close()
}
