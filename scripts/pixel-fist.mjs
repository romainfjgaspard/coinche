#!/usr/bin/env node
/**
 * The Arcade's fist (docs/DECOR.md, A11): the coinche's fist brought onto the pixel grid.
 * The fist picture of the other ambiances (`public/decor/strike/fist.webp`) is shrunk to
 * WIDTH pixels by area, its edge cut at half opacity, its colours reduced to a few (those
 * of the skin and of the sleeve, found by k-means, no dithering), a pixel alone in its
 * colour among its four neighbours taking their most frequent one, then outlined with one
 * dark pixel, as the Arcade's sprites are. Written at one pixel per pixel of the grid
 * (`public/decor/strike/fist-pixel.png`): the app shows it at a whole number of screen
 * pixels per pixel, `image-rendering: pixelated`.
 *
 *   node scripts/pixel-fist.mjs [<source>] [<output>]
 *
 * Needs ffmpeg. Deterministic: the same source gives the same file.
 */
import { execFileSync } from 'node:child_process'

const SRC = process.argv[2] ?? 'public/decor/strike/fist.webp'
const OUT = process.argv[3] ?? 'public/decor/strike/fist-pixel.png'
const WIDTH = 30
const COLOURS = 6
const OUTLINE = [0x16, 0x0b, 0x2e]

const probe = execFileSync('ffprobe', [
  '-v',
  'error',
  '-show_entries',
  'stream=width,height',
  '-of',
  'csv=p=0',
  SRC,
])
const [sw, sh] = probe.toString().trim().split(',').map(Number)
const w = WIDTH
const h = Math.round((sh * w) / sw)
const raw = execFileSync('ffmpeg', [
  '-v',
  'error',
  '-i',
  SRC,
  '-vf',
  `scale=${w}:${h}:flags=area,format=rgba`,
  '-f',
  'rawvideo',
  '-',
])

/** The opaque pixels of the shrunk picture, their colour. */
const solid = []
for (let i = 0; i < w * h; i++) if (raw[4 * i + 3] >= 128) solid.push(i)
const colour = (i) => [raw[4 * i], raw[4 * i + 1], raw[4 * i + 2]]
const dist = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2

// k-means, seeded by brightness so that the run is the same every time.
const byLight = [...solid].sort(
  (a, b) => colour(a).reduce((s, v) => s + v) - colour(b).reduce((s, v) => s + v),
)
let centres = Array.from({ length: COLOURS }, (_, k) =>
  colour(byLight[Math.floor(((k + 0.5) * byLight.length) / COLOURS)]),
)
const nearest = (c) => centres.reduce((best, m, k) => (dist(c, m) < dist(c, centres[best]) ? k : best), 0)
for (let round = 0; round < 20; round++) {
  const sums = centres.map(() => [0, 0, 0, 0])
  for (const i of solid) {
    const c = colour(i)
    const s = sums[nearest(c)]
    s[0] += c[0]
    s[1] += c[1]
    s[2] += c[2]
    s[3]++
  }
  centres = sums.map((s, k) => (s[3] ? s.slice(0, 3).map((v) => Math.round(v / s[3])) : centres[k]))
}

// Each solid pixel's colour, then the lone ones, unlike all four neighbours, take the
// colour most of their eight neighbours have.
const index = new Int16Array(w * h).fill(-1)
for (const i of solid) index[i] = nearest(colour(i))
const at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? index[y * w + x] : -1)
const cleaned = Int16Array.from(index)
for (const i of solid) {
  const [x, y] = [i % w, Math.floor(i / w)]
  const k = index[i]
  const four = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)]
  if (four.includes(k)) continue
  const counts = new Map()
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const n = at(x + dx, y + dy)
      if ((dx || dy) && n >= 0) counts.set(n, (counts.get(n) ?? 0) + 1)
    }
  let best = k
  for (const [n, c] of counts)
    if (c > (counts.get(best) ?? 0) || (c === (counts.get(best) ?? 0) && n < best)) best = n
  cleaned[i] = best
}

// One pixel more all round for the outline.
const W = w + 2
const H = h + 2
const out = Buffer.alloc(W * H * 4)
const isSolid = new Uint8Array(w * h)
for (const i of solid) isSolid[i] = 1
const solidAt = (x, y) => x >= 0 && y >= 0 && x < w && y < h && isSolid[y * w + x] === 1
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const [sx, sy] = [x - 1, y - 1]
    const o = 4 * (y * W + x)
    let rgb = null
    if (solidAt(sx, sy)) rgb = centres[cleaned[sy * w + sx]]
    else if (solidAt(sx - 1, sy) || solidAt(sx + 1, sy) || solidAt(sx, sy - 1) || solidAt(sx, sy + 1))
      rgb = OUTLINE
    if (!rgb) continue
    out[o] = rgb[0]
    out[o + 1] = rgb[1]
    out[o + 2] = rgb[2]
    out[o + 3] = 255
  }

execFileSync(
  'ffmpeg',
  ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', '-', OUT],
  {
    input: out,
  },
)
console.log(`${OUT}: ${W} × ${H} pixels, ${COLOURS} colours and the outline`)
