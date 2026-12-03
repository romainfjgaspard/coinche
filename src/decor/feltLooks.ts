/**
 * How each felt of the catalogue looks (docs/DECOR.md): its cloth, and the layers laid
 * over it, as CSS backgrounds that `TableSurface.vue` paints.
 *
 * Flat illustration, soft shadows, a light grain. The grains (grass, fur, a starry haze,
 * gold flecks) are SVG filters (`feTurbulence`) inside a small tile, an image the browser
 * rasterizes once and repeats: never a filter recomputed over the whole screen. Pure: no
 * Vue, the same strings every time (the spots and the stars come from a seeded draw).
 *
 * Two felts are papered with a portrait (`public/portraits/`, credits in its `LICENCE.md`): a
 * tile of two faces in discs, a file the browser fetches only when the felt is shown. A
 * third lays a poster once, whole and centred, as a sheet on a deep blue cloth. "Siamo tutti
 * antifascisti" is drawn here: the slogan under a raised fist, white on black.
 */
import type { FeltId } from './catalog'

/** Which way the surface runs: the phone's felt stands upright, the PC's lies wide. */
export type Orientation = 'portrait' | 'landscape'

export interface FeltLook {
  /** The cloth's colour, given to `--felt-cloth`; absent, the ambiance's own (the green). */
  cloth?: string
  /** CSS `background-image`, top layer first, over the cloth. */
  layers: (o: Orientation) => string
  /** CSS `background-size`, one per layer; absent, each layer's own. */
  sizes?: (o: Orientation) => string
  /** CSS `background-repeat` and `background-position`, one per layer; absent, repeated from the corner. */
  repeat?: string
  position?: string
  /**
   * What is printed over the whole surface: the white lines of a football pitch, or the
   * print of a café's coinche mat (a double border, the four suits in the corners, a
   * medallion in the middle) in its ink.
   */
  markings?: { kind: 'pitch' } | { kind: 'bar'; ink: string }
}

/** Today's felt: a fine weave of two gradients over the cloth. */
export const WEAVE =
  'repeating-linear-gradient(45deg, rgba(255,255,255,.028) 0 2px, transparent 2px 5px),' +
  'repeating-linear-gradient(-45deg, rgba(0,0,0,.055) 0 2px, transparent 2px 5px)'

const svgUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
const tile = (size: number, body: string) =>
  svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'>${body}</svg>`)

/**
 * A grain: fractal noise, stitched so that the tile repeats without a seam, turned into
 * one colour whose opacity follows the noise (`gain` × noise + `offset`, clipped).
 */
export function grain(o: {
  size: number
  frequency: number
  octaves: number
  rgb: readonly [number, number, number]
  gain: number
  offset: number
  seed?: number
}): string {
  const [r, g, b] = o.rgb.map((c) => (c / 255).toFixed(3))
  return tile(
    o.size,
    `<filter id='g' x='0' y='0' width='100%' height='100%'>` +
      `<feTurbulence type='fractalNoise' baseFrequency='${o.frequency}' numOctaves='${o.octaves}' seed='${o.seed ?? 3}' stitchTiles='stitch'/>` +
      `<feColorMatrix values='0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} ${o.gain} 0 0 0 ${o.offset}'/>` +
      `</filter><rect width='100%' height='100%' filter='url(#g)'/>`,
  )
}

/** A small seeded generator (mulberry32): the same spots and stars on every screen. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const n1 = (x: number) => x.toFixed(1)

/** Points spread over a tile, kept off its edges so that no shape is cut by the repeat. */
function scatter(seed: number, count: number, size: number, margin: number): [number, number][] {
  const rnd = seeded(seed)
  return Array.from({ length: count }, () => [
    margin + rnd() * (size - 2 * margin),
    margin + rnd() * (size - 2 * margin),
  ])
}

/** The leopard's rosettes: three to five dark blobs in a ring around a deeper tan heart. */
function rosettes(): string {
  const size = 230
  const rnd = seeded(11)
  const shapes = scatter(7, 15, size, 18)
    .map(([x, y]) => {
      const r = 8 + rnd() * 4
      const count = 3 + Math.floor(rnd() * 3)
      const start = rnd() * Math.PI * 2
      const blobs = Array.from({ length: count }, (_, j) => {
        const a = start + (j * Math.PI * 2) / count + (rnd() - 0.5) * 0.5
        const bx = x + r * Math.cos(a)
        const by = y + r * Math.sin(a)
        const turn = Math.round((a * 180) / Math.PI + 90)
        return (
          `<ellipse cx='${n1(bx)}' cy='${n1(by)}' rx='${n1(r * (0.5 + rnd() * 0.25))}' ry='${n1(r * 0.3)}' ` +
          `transform='rotate(${turn} ${n1(bx)} ${n1(by)})'/>`
        )
      }).join('')
      return `<circle cx='${n1(x)}' cy='${n1(y)}' r='${n1(r * 0.85)}' fill='#4a2a0e' fill-opacity='.5'/><g fill='#1c120a'>${blobs}</g>`
    })
    .join('')
  return tile(size, shapes)
}

/** The small solid spots between the rosettes, on a tile of another size. */
function spots(): string {
  const size = 137
  const rnd = seeded(23)
  const shapes = scatter(19, 8, size, 6)
    .map(
      ([x, y]) =>
        `<ellipse cx='${n1(x)}' cy='${n1(y)}' rx='${n1(1.8 + rnd() * 1.6)}' ry='${n1(1.4 + rnd() * 1.1)}' ` +
        `transform='rotate(${Math.round(rnd() * 180)} ${n1(x)} ${n1(y)})' fill='#1c120a' fill-opacity='.85'/>`,
    )
    .join('')
  return tile(size, shapes)
}

/** A field of stars: `count` dots of radius `r0` to `r0 + dr`, brighter or dimmer. */
function stars(seed: number, size: number, count: number, r0: number, dr: number): string {
  const rnd = seeded(seed + 1)
  const dots = scatter(seed, count, size, 3)
    .map(
      ([x, y]) =>
        `<circle cx='${n1(x)}' cy='${n1(y)}' r='${n1(r0 + rnd() * dr)}' fill='#fff' fill-opacity='${(0.35 + rnd() * 0.6).toFixed(2)}'/>`,
    )
    .join('')
  return tile(size, dots)
}

/** A few bright stars with four points, on the largest tile. */
function sparkles(): string {
  const size = 331
  const shapes = scatter(41, 4, size, 14)
    .map(
      ([x, y]) =>
        `<path transform='translate(${n1(x)} ${n1(y)})' d='M0 -7 Q1 -1 7 0 Q1 1 0 7 Q-1 1 -7 0 Q-1 -1 0 -7Z' fill='#fff8e0' fill-opacity='.9'/>` +
        `<circle cx='${n1(x)}' cy='${n1(y)}' r='4' fill='#fff8e0' fill-opacity='.18'/>`,
    )
    .join('')
  return tile(size, shapes)
}

const LEOPARD = { rosettes: rosettes(), spots: spots() }
const STARS = {
  small: stars(31, 173, 42, 0.45, 0.6),
  bright: stars(37, 257, 9, 1, 0.9),
  sparkles: sparkles(),
}
const GRAINS = {
  grass: grain({ size: 180, frequency: 0.55, octaves: 2, rgb: [12, 48, 16], gain: 1.6, offset: -0.55 }),
  fur: grain({ size: 200, frequency: 0.7, octaves: 2, rgb: [60, 30, 8], gain: 1.4, offset: -0.5 }),
  haze: grain({ size: 300, frequency: 0.01, octaves: 3, rgb: [120, 140, 230], gain: 0.55, offset: -0.24 }),
  gold: grain({
    size: 160,
    frequency: 0.85,
    octaves: 1,
    rgb: [230, 186, 90],
    gain: 9,
    offset: -6.5,
    seed: 9,
  }),
}

/** The tile of a portrait felt: two faces in discs, staggered, on 220 px. */
const PORTRAIT_TILE = 220
/** A printed ring around each face of the tile (its centres and radius, from the file). */
const ring = (at: number) =>
  `radial-gradient(circle at ${at}px ${at}px, transparent 43.5px, rgba(242,230,200,.75) 44px 46.5px, transparent 47px)`

/**
 * A felt papered with a portrait: a veil over the faces, so that the cards and the words
 * laid on the felt still read, the printed rings, the faces, and the weave on the cloth.
 */
function portrait(cloth: string, file: string): FeltLook {
  const tile = `${PORTRAIT_TILE}px ${PORTRAIT_TILE}px`
  return {
    cloth,
    layers: () =>
      `linear-gradient(rgba(0,0,0,.22), rgba(0,0,0,.22)),${ring(55)},${ring(165)},` +
      `url("${import.meta.env.BASE_URL}${file}"),${WEAVE}`,
    sizes: () => `auto,${tile},${tile},${tile},auto,auto`,
  }
}

/** Light falling on the middle of the table, the edges a little darker. */
const VIGNETTE = 'radial-gradient(ellipse at 50% 45%, transparent 40%, rgba(0,0,0,.32) 100%)'

/**
 * A raised fist, white, its fingers and thumb cut in the cloth's black: drawn in a 100 × 130
 * box, the knuckles at the top.
 */
const FIST =
  `<path fill='#f4f1ea' d='M30 128 L33 80 Q14 74 14 56 L14 30 Q14 16 26 16 Q32 8 41 13 Q48 6 57 12` +
  ` Q66 7 73 14 Q86 12 86 28 L86 56 Q86 76 67 80 L70 128 Z'/>` +
  `<g stroke='#0b0b0b' stroke-width='3' stroke-linecap='round' fill='none'>` +
  `<path d='M32 17 L32 44 M50 13 L50 44 M68 15 L68 44'/>` +
  `<path d='M16 48 Q36 42 58 50 Q64 53 60 60'/>` +
  `<path d='M36 80 Q50 84 64 80'/></g>`

/**
 * The slogan, laid once in the middle of the cloth: a raised fist, a rule, "Siamo tutti",
 * "ANTIFASCISTI !" in a typewriter's letters, a rule. Taller on the phone's upright felt,
 * where the second line breaks in two.
 */
function slogan(o: Orientation): string {
  const ink = '#f4f1ea'
  const type = `font-family='Courier New, Courier, Nimbus Mono PS, monospace' font-weight='700' fill='${ink}' text-anchor='middle'`
  const rule = (y: number) =>
    `<line x1='500' y1='${y}' x2='500' y2='${y + 60}' stroke='${ink}' stroke-width='3'/>`
  const lines =
    o === 'portrait'
      ? [
          `<text x='500' y='390' font-size='118' ${type}>Siamo tutti</text>`,
          `<text x='500' y='520' font-size='118' ${type} letter-spacing='4'>ANTIFA-</text>`,
          `<text x='500' y='650' font-size='118' ${type} letter-spacing='4'>SCISTI !</text>`,
        ]
      : [
          `<text x='500' y='390' font-size='112' ${type}>Siamo tutti</text>`,
          `<text x='500' y='520' font-size='112' ${type} letter-spacing='2'>ANTIFASCISTI !</text>`,
        ]
  const height = o === 'portrait' ? 790 : 660
  return svgUrl(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1000 ${height}' width='1000' height='${height}'>` +
      `<g transform='translate(450 30)'>${FIST}</g>${rule(185)}${lines.join('')}${rule(height - 100)}</svg>`,
  )
}

/** The mowed stripes of a pitch run across its length. */
const mowing = (o: Orientation) =>
  `repeating-linear-gradient(${o === 'portrait' ? '180deg' : '90deg'}, rgba(255,255,255,.05) 0 44px, transparent 44px 88px)`

export const FELT_LOOKS: Readonly<Record<FeltId, FeltLook>> = {
  green: { layers: () => WEAVE },
  burgundy: { cloth: '#5a1a25', layers: () => WEAVE },
  midnight: { cloth: '#172747', layers: () => WEAVE },
  'black-gold': {
    cloth: '#14130f',
    layers: () =>
      `${GRAINS.gold},linear-gradient(160deg, rgba(212,173,85,.07), transparent 35% 65%, rgba(212,173,85,.06)),${WEAVE}`,
  },
  'bar-green': { cloth: '#1d6a41', layers: () => WEAVE, markings: { kind: 'bar', ink: '#f2dc96' } },
  'bar-burgundy': { cloth: '#681c29', layers: () => WEAVE, markings: { kind: 'bar', ink: '#e6c378' } },
  'bar-blue': { cloth: '#1c3b74', layers: () => WEAVE, markings: { kind: 'bar', ink: '#eef2fb' } },
  'bar-black': { cloth: '#181817', layers: () => WEAVE, markings: { kind: 'bar', ink: '#d4ad55' } },
  football: {
    cloth: '#2c7436',
    layers: (o) => `${GRAINS.grass},${mowing(o)}`,
    markings: { kind: 'pitch' },
  },
  leopard: {
    cloth: '#74501f',
    layers: () => `${VIGNETTE},${LEOPARD.spots},${LEOPARD.rosettes},${GRAINS.fur}`,
  },
  glucksmann: portrait('#262a44', 'portraits/glucksmann-tile.webp'),
  melenchon: portrait('#37202c', 'portraits/melenchon-tile.webp'),
  antifascisti: {
    cloth: '#0b0b0b',
    layers: (o) => `${WEAVE},${slogan(o)}`,
    sizes: (o) => (o === 'portrait' ? 'auto,auto,80% auto' : 'auto,auto,auto 56%'),
    repeat: 'repeat,repeat,no-repeat',
    position: '0 0,0 0,center',
  },
  'antifa-poster': {
    // The poster as a sheet laid in the middle, on the deep blue of the photo it came from:
    // the names and the bids around the table stay on a dark cloth.
    cloth: '#0d4257',
    layers: () =>
      `linear-gradient(rgba(0,0,0,.06), rgba(0,0,0,.06)),url("${import.meta.env.BASE_URL}portraits/antifa-poster-felt.webp"),${WEAVE}`,
    sizes: (o) => (o === 'portrait' ? 'auto,62% auto,auto,auto' : 'auto,auto 84%,auto,auto'),
    repeat: 'repeat,no-repeat,repeat,repeat',
    position: '0 0,center,0 0,0 0',
  },
  starry: {
    cloth: '#0c1733',
    layers: () =>
      `${STARS.sparkles},${STARS.bright},${STARS.small},` +
      'linear-gradient(115deg, transparent 28%, rgba(150,170,255,.07) 42%, rgba(190,200,255,.11) 50%, rgba(150,170,255,.07) 58%, transparent 72%),' +
      `${GRAINS.haze}`,
  },
}
