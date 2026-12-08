/**
 * Pixel art drawn by the app (docs/DECOR.md, the Arcade): a sprite is a grid of
 * characters, one per pixel, `.` for an empty one and any other character a colour of a
 * palette. Drawn as crisp rectangles, one per run of a colour in a row, so that a sprite
 * stays sharp at any size and its frames can be swapped. A sprite that has to grow gains
 * pixels instead of growing them (`scale2x`); a glow is a ring of darker pixels (`halo`);
 * the rounded frames of the table are bands of whole pixels, their corners in steps
 * (`bandRuns`). A small pixel font, five pixels high, writes the words and figures under
 * the arcade's glass. Pure.
 */

/** Rows of pixels, top first: `.` is empty, another character a key of the palette. */
export type Sprite = readonly string[]

/** A run of pixels of one colour in a row. */
export interface PixelRun {
  x: number
  y: number
  w: number
  c: string
}

export const spriteSize = (sprite: Sprite): { w: number; h: number } => ({
  w: Math.max(0, ...sprite.map((row) => row.length)),
  h: sprite.length,
})

export function spriteRuns(sprite: Sprite): PixelRun[] {
  const runs: PixelRun[] = []
  sprite.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const c = row[x]
      let end = x + 1
      while (end < row.length && row[end] === c) end++
      if (c !== '.') runs.push({ x, y, w: end - x, c })
      x = end
    }
  })
  return runs
}

/** A rectangle of pixels of one colour: runs of the same width stacked on consecutive rows. */
export interface PixelRect extends PixelRun {
  h: number
}

/** Runs stacked into rectangles where consecutive rows repeat the same run: fewer shapes to draw. */
export function mergeRuns(runs: readonly PixelRun[]): PixelRect[] {
  const open = new Map<string, PixelRect>()
  const done: PixelRect[] = []
  const rows = [...new Set(runs.map((r) => r.y))].sort((a, b) => a - b)
  for (const y of rows) {
    const here = runs.filter((r) => r.y === y)
    const keys = new Set(here.map((r) => `${r.x},${r.w},${r.c}`))
    for (const [key, rect] of open)
      if (!keys.has(key) || rect.y + rect.h !== y) {
        done.push(rect)
        open.delete(key)
      }
    for (const r of here) {
      const key = `${r.x},${r.w},${r.c}`
      const rect = open.get(key)
      if (rect) rect.h += 1
      else open.set(key, { ...r, h: 1 })
    }
  }
  done.push(...open.values())
  return done.sort((a, b) => a.y - b.y || a.x - b.x)
}

/**
 * Scale2x (AdvMAME2x): every pixel becomes four, each a copy of it unless two of its
 * neighbours that meet at that corner agree and the others differ: the steps of a slope
 * are filled, a straight edge stays straight, and the sprite has twice the pixels instead
 * of pixels twice as big. Beyond the sprite is empty.
 */
export function scale2x(sprite: Sprite): Sprite {
  const { w, h } = spriteSize(sprite)
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? '.' : (sprite[y][x] ?? '.'))
  const rows: string[] = []
  for (let y = 0; y < h; y++) {
    let top = ''
    let bottom = ''
    for (let x = 0; x < w; x++) {
      const p = at(x, y)
      const a = at(x, y - 1)
      const b = at(x + 1, y)
      const c = at(x - 1, y)
      const d = at(x, y + 1)
      top += (c === a && c !== d && a !== b ? a : p) + (a === b && a !== c && b !== d ? b : p)
      bottom += (d === c && d !== b && c !== a ? c : p) + (b === d && b !== a && d !== c ? d : p)
    }
    rows.push(top, bottom)
  }
  return rows
}

/**
 * A sprite in its glow: one pixel of `ink` on every empty pixel that touches it (above,
 * below or beside), the sprite one pixel wider on each side to hold it. A neon or a lit
 * figure shines in darker pixels, never in a blur.
 */
export function halo(sprite: Sprite, ink: string): Sprite {
  const { w, h } = spriteSize(sprite)
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? '.' : (sprite[y][x] ?? '.'))
  return Array.from({ length: h + 2 }, (_, j) =>
    Array.from({ length: w + 2 }, (_, i) => {
      const [x, y] = [i - 1, j - 1]
      const p = at(x, y)
      if (p !== '.') return p
      const lit = [at(x, y - 1), at(x, y + 1), at(x - 1, y), at(x + 1, y)].some((n) => n !== '.')
      return lit ? ink : '.'
    }).join(''),
  )
}

/** A rounded rectangle on the grid, in pixels: its corner, its size, the radius of its corners. */
export interface CellRect {
  x: number
  y: number
  w: number
  h: number
  r: number
}

/** The rectangle `k` pixels larger all round (smaller if negative), its corners rounder with it. */
export function grow(rect: CellRect, k: number): CellRect {
  return {
    x: rect.x - k,
    y: rect.y - k,
    w: Math.max(0, rect.w + 2 * k),
    h: Math.max(0, rect.h + 2 * k),
    r: Math.max(0, rect.r + k),
  }
}

/** Whether the pixel at `(x, y)` lies in the rounded rectangle: its centre does. */
function holds(rect: CellRect, x: number, y: number): boolean {
  const cx = x + 0.5
  const cy = y + 0.5
  if (cx < rect.x || cy < rect.y || cx > rect.x + rect.w || cy > rect.y + rect.h) return false
  const r = Math.min(rect.r, rect.w / 2, rect.h / 2)
  const dx = Math.max(rect.x + r - cx, 0, cx - (rect.x + rect.w - r))
  const dy = Math.max(rect.y + r - cy, 0, cy - (rect.y + rect.h - r))
  return dx * dx + dy * dy <= r * r
}

/**
 * The pixels of `outer` that are not in `inner` (all of them without one), in runs of
 * `ink` stacked into rectangles: a band around a table, a neon one pixel wide, a filled
 * plate. Rounded corners come out in steps, the same at the four corners.
 */
export function bandRuns(outer: CellRect, inner: CellRect | null, ink: string): PixelRect[] {
  const runs: PixelRun[] = []
  const x0 = Math.floor(outer.x)
  const x1 = Math.ceil(outer.x + outer.w)
  for (let y = Math.floor(outer.y); y < Math.ceil(outer.y + outer.h); y++) {
    let start: number | null = null
    for (let x = x0; x <= x1; x++) {
      const on = x < x1 && holds(outer, x, y) && !(inner && holds(inner, x, y))
      if (on && start === null) start = x
      if (!on && start !== null) {
        runs.push({ x: start, y, w: x - start, c: ink })
        start = null
      }
    }
  }
  return mergeRuns(runs)
}

export const GLYPH_HEIGHT = 5

/** The pixel font: capitals, figures and the signs the arcade writes, in ink `x`. */
const GLYPHS: Readonly<Record<string, Sprite>> = {
  ' ': ['...', '...', '...', '...', '...'],
  '0': ['xxx', 'x.x', 'x.x', 'x.x', 'xxx'],
  '1': ['.x.', 'xx.', '.x.', '.x.', 'xxx'],
  '2': ['xxx', '..x', 'xxx', 'x..', 'xxx'],
  '3': ['xxx', '..x', '.xx', '..x', 'xxx'],
  '4': ['x.x', 'x.x', 'xxx', '..x', '..x'],
  '5': ['xxx', 'x..', 'xxx', '..x', 'xxx'],
  '6': ['xxx', 'x..', 'xxx', 'x.x', 'xxx'],
  '7': ['xxx', '..x', '.x.', '.x.', '.x.'],
  '8': ['xxx', 'x.x', 'xxx', 'x.x', 'xxx'],
  '9': ['xxx', 'x.x', 'xxx', '..x', 'xxx'],
  A: ['.x.', 'x.x', 'xxx', 'x.x', 'x.x'],
  B: ['xx.', 'x.x', 'xx.', 'x.x', 'xx.'],
  C: ['.xx', 'x..', 'x..', 'x..', '.xx'],
  D: ['xx.', 'x.x', 'x.x', 'x.x', 'xx.'],
  E: ['xxx', 'x..', 'xx.', 'x..', 'xxx'],
  F: ['xxx', 'x..', 'xx.', 'x..', 'x..'],
  G: ['.xx', 'x..', 'x.x', 'x.x', '.xx'],
  H: ['x.x', 'x.x', 'xxx', 'x.x', 'x.x'],
  I: ['xxx', '.x.', '.x.', '.x.', 'xxx'],
  J: ['..x', '..x', '..x', 'x.x', '.x.'],
  K: ['x.x', 'x.x', 'xx.', 'x.x', 'x.x'],
  L: ['x..', 'x..', 'x..', 'x..', 'xxx'],
  M: ['x...x', 'xx.xx', 'x.x.x', 'x...x', 'x...x'],
  N: ['x..x', 'xx.x', 'x.xx', 'x..x', 'x..x'],
  O: ['.x.', 'x.x', 'x.x', 'x.x', '.x.'],
  P: ['xx.', 'x.x', 'xx.', 'x..', 'x..'],
  Q: ['.x.', 'x.x', 'x.x', 'xx.', '.xx'],
  R: ['xx.', 'x.x', 'xx.', 'x.x', 'x.x'],
  S: ['.xx', 'x..', '.x.', '..x', 'xx.'],
  T: ['xxx', '.x.', '.x.', '.x.', '.x.'],
  U: ['x.x', 'x.x', 'x.x', 'x.x', 'xxx'],
  V: ['x.x', 'x.x', 'x.x', 'x.x', '.x.'],
  W: ['x...x', 'x...x', 'x.x.x', 'xx.xx', 'x...x'],
  X: ['x.x', 'x.x', '.x.', 'x.x', 'x.x'],
  Y: ['x.x', 'x.x', '.x.', '.x.', '.x.'],
  Z: ['xxx', '..x', '.x.', 'x..', 'xxx'],
  '×': ['...', 'x.x', '.x.', 'x.x', '...'],
  '?': ['xxx', '..x', '.x.', '...', '.x.'],
  '!': ['x', 'x', 'x', '.', 'x'],
  // Arms two pixels long: Scale2x keeps it a cross (a shorter one turns into a diamond).
  '+': ['..x..', '..x..', 'xxxxx', '..x..', '..x..'],
  '-': ['...', '...', 'xxx', '...', '...'],
  '.': ['.', '.', '.', '.', 'x'],
}

/** A letter as the font knows it: in capitals, without its accent; an unknown sign is a space. */
const glyphOf = (ch: string): Sprite => {
  const plain = ch.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase()
  return GLYPHS[plain] ?? GLYPHS[ch] ?? GLYPHS[' ']
}

/** A line of text in the pixel font, a column between two glyphs, in the ink asked for. */
export function pixelText(text: string, ink = 'x'): Sprite {
  const glyphs = [...text].map(glyphOf)
  return Array.from({ length: GLYPH_HEIGHT }, (_, y) =>
    glyphs
      .map((g) => g[y])
      .join('.')
      .replaceAll('x', ink),
  )
}

/** A sprite as an SVG document, one unit per pixel, crisp at any size, its runs stacked. */
export function svgOf(sprite: Sprite, palette: Readonly<Record<string, string>>): string {
  const { w, h } = spriteSize(sprite)
  const rects = mergeRuns(spriteRuns(sprite))
    .map((r) => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${palette[r.c] ?? r.c}"/>`)
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${rects}</svg>`
}
