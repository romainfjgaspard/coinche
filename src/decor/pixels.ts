/**
 * Pixel art drawn by the app (docs/DECOR.md, the Arcade): a sprite is a grid of
 * characters, one per pixel, `.` for an empty one and any other character a colour of a
 * palette. Drawn as crisp rectangles, one per run of a colour in a row, so that a sprite
 * stays sharp at any size and its frames can be swapped. A small pixel font, five pixels
 * high, writes the words and figures under the arcade's glass. Pure.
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
  '+': ['...', '.x.', 'xxx', '.x.', '...'],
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

/** A sprite as an SVG document, one unit per pixel, crisp at any size. */
export function svgOf(sprite: Sprite, palette: Readonly<Record<string, string>>): string {
  const { w, h } = spriteSize(sprite)
  const rects = spriteRuns(sprite)
    .map((r) => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="1" fill="${palette[r.c] ?? r.c}"/>`)
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${rects}</svg>`
}
