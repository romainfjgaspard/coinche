/**
 * The objects of the ambiances keep clear of the game (docs/DECOR.md): in the decor
 * showcase, for every ambiance, moment and size, no object (`[data-ambiance-object]`)
 * stands under a card, a place of the trick, a button or a line of text, nor outside the
 * screen (what leans in from off it, `[data-ambiance-overhang]`, by what shows of it); and
 * nothing on the table moves while a card is played. A panel laid over the table
 * (`[data-overlay]`: the bidding panel, the count of a deal, a dialog) may hide an object whole, never half of it. The header's buttons and every text stay on the
 * screen, whatever the title font of the ambiance. On the PC, nothing kept clear crosses
 * the line printed inside the felt (`[data-table-line]`: the stitching, a bar mat's
 * border, the casino's line), straight or rounded: a rounder table must push its blocks
 * in; a text on a pill of its own (`[data-pill]`, a player's word) may lie over a line,
 * which the pill hides. The piles of tricks (`[data-trick-pile]`, the box of a whole
 * deal's tricks, even empty) are kept clear like a card, and lie themselves under no card,
 * place of the trick, button or text. No two objects lie on each other, but on the room's
 * backdrop (`[data-ambiance-backdrop]`, the Jungle's leaves), which anything may lie on.
 *
 * While the coinche strikes the table (`&strike=`), frame after frame, nothing outside
 * the table's surface moves (the hand, the cards, the buttons, the panels, the header),
 * while the surface itself jolts: the measure sees transformations.
 *
 * No emulator needed: the showcase fills its stores itself. Starts the dev server in
 * emulator mode when none answers on port 5173.
 *
 * AMBIANCES (poker,foyer,neon,jungle by default), FELTS (a felt each in turn), TABLES (coinche,enculette),
 * SIZES (tel, tel-small, pc, pc-small, pc-laptop, pc-wide) and MOMENTS narrow the run; DUMP=1 prints what each screen keeps clear, to place objects.
 * Exits 1 on the first overlap list that is not empty.
 */
import { chromium } from 'playwright'

const URL = 'http://localhost:5173/coinche/'
const list = (value, fallback) => (value ?? fallback).split(',').filter(Boolean)
const AMBIANCES = list(process.env.AMBIANCES, 'poker,foyer,neon,jungle')
/** '' stands for the ambiance's own felt. */
const FELTS = list(process.env.FELTS, '').length ? list(process.env.FELTS, '') : ['']
const TABLES = list(process.env.TABLES, 'coinche,enculette')
const keep = (all, value) => (value ? all.filter((x) => value.split(',').includes(x.name ?? x)) : all)
const SIZES = keep(
  [
    { name: 'tel', width: 390, height: 844 },
    { name: 'tel-small', width: 360, height: 640 },
    { name: 'pc', width: 1920, height: 1080 },
    { name: 'pc-small', width: 1366, height: 768 },
    { name: 'pc-laptop', width: 1536, height: 864 },
    { name: 'pc-wide', width: 2560, height: 1440 },
  ],
  process.env.SIZES,
)
const MOMENTS = {
  coinche: keep(['lobby', 'bidding', 'play', 'coinche', 'deal-end', 'game-end'], process.env.MOMENTS),
  enculette: keep(['lobby', 'play', 'deal-end', 'game-end'], process.env.MOMENTS),
}
const DUMP = process.env.DUMP === '1'
const SETTLE_MS = 2500
/** Two boxes closer than this touch. */
const MARGIN = 2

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
const failures = []

/** What a screen keeps clear, and where the objects stand, in page pixels. */
function measure() {
  const objectsLayer = '[data-testid="ambiance-objects"]'
  /** The showcase's own controls float over everything and are none of the game's. */
  const outside = `${objectsLayer}, [data-showcase-controls]`
  const box = (r, what) => ({
    what,
    x: Math.round(r.left),
    y: Math.round(r.top),
    w: Math.round(r.width),
    h: Math.round(r.height),
  })
  const visible = (el) => {
    const s = getComputedStyle(el)
    return s.display !== 'none' && s.opacity !== '0'
  }
  const overlays = [...document.querySelectorAll('[data-overlay]')]
  const overlayOf = (el) => overlays.indexOf(el.closest('[data-overlay]'))
  const kept = []
  for (const el of document.querySelectorAll('[data-card], [data-trick-spot], button, [data-trick-pile]')) {
    if (el.closest(outside) || !visible(el)) continue
    // A pile is kept clear as a whole, its cards with it.
    if (el.dataset.trickPile === undefined && el.closest('[data-trick-pile]')) continue
    const r = el.getBoundingClientRect()
    if (r.width && r.height)
      kept.push({
        ...box(
          r,
          el.dataset.trickPile !== undefined
            ? 'pile'
            : el.dataset.trickSpot !== undefined
              ? 'trick'
              : el.dataset.card !== undefined
                ? 'card'
                : 'button',
        ),
        overlay: overlayOf(el),
      })
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent.trim() || node.parentElement.closest(outside)) continue
    if (node.parentElement.closest('[data-card], button')) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    for (const r of range.getClientRects())
      if (r.width && r.height)
        kept.push({
          ...box(r, `text "${node.textContent.trim().slice(0, 24)}"`),
          overlay: overlayOf(node.parentElement),
          /** Printed on the felt itself, like a bar mat's suits: part of the line's own drawing. */
          print: !!node.parentElement.closest('[data-table-felt]'),
          /** On a pill of its own (a player's word on the PC), which hides the line under it. */
          pill: !!node.parentElement.closest('[data-pill]'),
        })
  }
  /** What leans in from off the screen (a leaf) is judged by what shows of it. */
  const shown = (el) => {
    const r = el.getBoundingClientRect()
    if (el.dataset.ambianceOverhang === undefined) return r
    const left = Math.ceil(Math.max(r.left, 0))
    const top = Math.ceil(Math.max(r.top, 0))
    return {
      left,
      top,
      width: Math.floor(Math.min(r.right, innerWidth)) - left,
      height: Math.floor(Math.min(r.bottom, innerHeight)) - top,
    }
  }
  const objects = [...document.querySelectorAll('[data-ambiance-object]')].map((el) => ({
    ...box(shown(el), el.dataset.ambianceObject),
    backdrop: el.hasAttribute('data-ambiance-backdrop'),
  }))
  const panels = overlays.map((el) => box(el.getBoundingClientRect(), 'panel'))
  /** The lines printed inside a PC felt: their box and their rounding, in pixels. */
  const lines = [...document.querySelectorAll('[data-table-line]')].flatMap((el) => {
    const radius = getComputedStyle(el).borderTopLeftRadius
    if (radius.includes('%')) return []
    const felt = el.closest('[data-table-felt]')?.getBoundingClientRect()
    if (!felt) return []
    return [
      { ...box(el.getBoundingClientRect(), 'line'), r: parseFloat(radius) || 0, felt: box(felt, 'felt') },
    ]
  })
  /** The header's buttons: an ambiance's title font must leave them all on the screen. */
  const header = [...document.querySelectorAll('header button')].map((el) =>
    box(
      el.getBoundingClientRect(),
      `header button "${(el.textContent.trim() || el.getAttribute('aria-label') || '').slice(0, 16)}"`,
    ),
  )
  return { kept, objects, panels, lines, header, width: innerWidth, height: innerHeight }
}

/** Whether a box lies within another: what straddles the felt's own edge is the table's business. */
const within = (k, f) => k.x >= f.x && k.y >= f.y && k.x + k.w <= f.x + f.w && k.y + k.h <= f.y + f.h

/** Whether a point lies inside a rounded box, `margin` pixels in from its line. */
function insideRounded(px, py, l, margin) {
  const x0 = l.x + margin
  const y0 = l.y + margin
  const x1 = l.x + l.w - margin
  const y1 = l.y + l.h - margin
  if (px < x0 || px > x1 || py < y0 || py > y1) return false
  const r = Math.max(l.r - margin, 0)
  const cx = px < x0 + r ? x0 + r : px > x1 - r ? x1 - r : px
  const cy = py < y0 + r ? y0 + r : py > y1 - r ? y1 - r : py
  return (px - cx) ** 2 + (py - cy) ** 2 <= r ** 2
}

/** A box crosses a printed line when some points of its edges are inside it and some are not. */
function crossesLine(k, l) {
  const steps = [0, 0.25, 0.5, 0.75, 1]
  const corners = steps.flatMap((t) => [
    [k.x + t * k.w, k.y],
    [k.x + t * k.w, k.y + k.h],
    [k.x, k.y + t * k.h],
    [k.x + k.w, k.y + t * k.h],
  ])
  const outer = { ...l, x: l.x - 1, y: l.y - 1, w: l.w + 2, h: l.h + 2 }
  const touching = corners.some(([x, y]) => insideRounded(x, y, outer, -MARGIN))
  return touching && !corners.every(([x, y]) => insideRounded(x, y, l, MARGIN))
}

const overlaps = (a, b) =>
  a.x < b.x + b.w - MARGIN && b.x < a.x + a.w - MARGIN && a.y < b.y + b.h - MARGIN && b.y < a.y + a.h - MARGIN

async function check(ambiance, felt, table, moment, size) {
  const params = new URLSearchParams({ vitrine: ambiance, moment })
  if (table === 'enculette') params.set('players', '3')
  if (felt) params.set('felt', felt)
  const where = `${ambiance}${felt ? ` ${felt}` : ''} ${table} ${moment} ${size.name}`
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height } })
  const page = await ctx.newPage()
  await page.goto(`${URL}?${params}`, { waitUntil: 'load' })
  await page.waitForTimeout(SETTLE_MS)
  const m = await page.evaluate(measure)
  if (DUMP) {
    console.log(`\n== ${where}`)
    for (const k of m.kept)
      console.log(`  keep ${k.what.padEnd(30)} x ${k.x}..${k.x + k.w}  y ${k.y}..${k.y + k.h}`)
    for (const o of m.objects)
      console.log(`  OBJECT ${o.what.padEnd(28)} x ${o.x}..${o.x + o.w}  y ${o.y}..${o.y + o.h}`)
  }
  for (const l of m.lines)
    for (const k of m.kept)
      if (k.overlay < 0 && !k.print && !k.pill && within(k, l.felt) && crossesLine(k, l))
        failures.push(`${where}: ${k.what} crosses the table's line (${k.x},${k.y} ${k.w}×${k.h})`)
  for (const pile of m.kept.filter((k) => k.what === 'pile'))
    for (const k of m.kept)
      if (k !== pile && k.what !== 'pile' && k.overlay < 0 && overlaps(pile, k))
        failures.push(`${where}: a pile of tricks lies under ${k.what} (${k.x},${k.y} ${k.w}×${k.h})`)
  const inside = (o, p) => o.x >= p.x && o.y >= p.y && o.x + o.w <= p.x + p.w && o.y + o.h <= p.y + p.h
  m.objects.forEach((o, i) => {
    for (const p of m.objects.slice(i + 1))
      if (!o.backdrop && !p.backdrop && overlaps(o, p) && !inside(o, p) && !inside(p, o))
        failures.push(`${where}: ${o.what} and ${p.what} lie on each other`)
  })
  for (const b of [...m.header, ...m.kept.filter((k) => k.what.startsWith('text') && k.overlay < 0)])
    if (b.w && (b.x < 0 || b.x + b.w > m.width))
      failures.push(`${where}: ${b.what} leaves the screen (${b.x},${b.y} ${b.w}×${b.h})`)
  for (const o of m.objects) {
    if (o.x < 0 || o.y < 0 || o.x + o.w > m.width || o.y + o.h > m.height)
      failures.push(`${where}: ${o.what} leaves the screen (${o.x},${o.y} ${o.w}×${o.h})`)
    const hiddenBy = new Set()
    m.panels.forEach((p, i) => {
      if (inside(o, p)) hiddenBy.add(i)
      else if (overlaps(o, p))
        failures.push(`${where}: ${o.what} half under a panel (${p.x},${p.y} ${p.w}×${p.h})`)
    })
    for (const k of m.kept)
      if (!hiddenBy.has(k.overlay) && overlaps(o, k))
        failures.push(`${where}: ${o.what} under ${k.what} (${k.x},${k.y} ${k.w}×${k.h})`)
  }
  await ctx.close()
  return m.objects.length
}

/**
 * Where an ambiance lays nothing on the table, for want of room, so that a card played has
 * no object to watch: the Arcade keeps its objects inside its neon, and a 360 × 640 phone
 * leaves no free place inside it (its objects are left out, docs/DECOR.md).
 */
const ROOMLESS = new Set(['neon tel-small'])

/** A card played: every object stays where it was, to the pixel. */
async function stillDuringPlay(ambiance, size) {
  const where = `${ambiance} card played ${size.name}`
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height } })
  const page = await ctx.newPage()
  await page.goto(`${URL}?vitrine=${ambiance}&then=next-card`, { waitUntil: 'load' })
  await page.waitForTimeout(800)
  const before = await page.evaluate(measure)
  await page.waitForTimeout(SETTLE_MS)
  const after = await page.evaluate(measure)
  const key = (o) => `${o.what} ${o.x},${o.y} ${o.w}×${o.h}`
  const a = before.objects.map(key).join('\n')
  const b = after.objects.map(key).join('\n')
  if (a !== b) failures.push(`${where}: objects moved\n${a}\n→\n${b}`)
  if (!before.objects.length && !ROOMLESS.has(`${ambiance} ${size.name}`))
    failures.push(`${where}: no object to watch`)
  await ctx.close()
}

/**
 * The coinche strikes the table: every frame of the strike, what lies outside the table's
 * surface (`[data-table-surface]`) stays where it was, to the pixel; the surface jolts.
 */
async function stillDuringStrike(ambiance, kind, size) {
  const where = `${ambiance} ${kind} strike ${size.name}`
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height } })
  const page = await ctx.newPage()
  await page.goto(`${URL}?vitrine=${ambiance}&moment=coinche&strike=${kind}`, { waitUntil: 'load' })
  await page.waitForTimeout(800)
  const result = await page.evaluate(
    () =>
      new Promise((done) => {
        const surface = document.querySelector('[data-table-surface]')
        const watched = [
          ...document.querySelectorAll('[data-card], button, header, [data-testid="main"], [data-overlay]'),
        ].filter((el) => !surface?.contains(el))
        const rect = (el) => {
          const r = el.getBoundingClientRect()
          return [r.left, r.top, r.width, r.height]
        }
        const name = (el) => `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 20)}"`
        const start = watched.map(rect)
        const surfaceStart = surface && rect(surface)
        let moved = []
        let jolt = 0
        let struck = false
        const t0 = performance.now()
        const frame = () => {
          struck ||= document.getAnimations().some((a) => String(a.id).startsWith('strike'))
          watched.forEach((el, i) => {
            const d = Math.max(...rect(el).map((v, k) => Math.abs(v - start[i][k])))
            if (d > 0.5) moved.push(`${name(el)} by ${d.toFixed(1)} px`)
          })
          if (surface) jolt = Math.max(jolt, ...rect(surface).map((v, k) => Math.abs(v - surfaceStart[k])))
          if (performance.now() - t0 < 2600) requestAnimationFrame(frame)
          else done({ moved: [...new Set(moved)].slice(0, 6), jolt, struck, watched: watched.length })
        }
        requestAnimationFrame(frame)
      }),
  )
  if (!result.struck) failures.push(`${where}: no strike played`)
  if (result.moved.length) failures.push(`${where}: moved during the strike: ${result.moved.join('; ')}`)
  if (result.jolt < 1) failures.push(`${where}: the table did not jolt (${result.jolt})`)
  if (result.watched < 5) failures.push(`${where}: only ${result.watched} elements watched`)
  await ctx.close()
}

let n = 0
for (const ambiance of AMBIANCES) {
  for (const size of SIZES) {
    for (const felt of FELTS)
      for (const table of TABLES)
        for (const moment of MOMENTS[table]) n += await check(ambiance, felt, table, moment, size)
    if (TABLES.includes('coinche') && ambiance !== 'classic') await stillDuringPlay(ambiance, size)
    if (TABLES.includes('coinche'))
      for (const kind of ['coinche', 'surcoinche']) await stillDuringStrike(ambiance, kind, size)
  }
}

console.log(`${n} objects checked`)
console.log(failures.length ? `failures:\n${failures.join('\n')}` : 'failures: none')
await browser.close()
await server?.close()
process.exit(failures.length ? 1 : 0)
