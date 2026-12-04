/**
 * How each felt of the catalogue looks (docs/DECOR.md): its cloth, and the layers laid
 * over it, as CSS backgrounds that `TableSurface.vue` paints.
 *
 * Flat illustration, soft shadows, a light grain. A grain (the gold flecks) is an SVG
 * filter (`feTurbulence`) inside a small tile, an image the browser rasterizes once and
 * repeats: never a filter recomputed over the whole screen. Pure: no Vue, the same strings
 * every time.
 *
 * The plain felts show a picture retouched with ChatGPT in place of their drawing, kept here
 * (`feltLook`, `pictures.ts`).
 *
 * Two felts are papered with a portrait (`public/portraits/`, credits in its `LICENCE.md`): a
 * tile of two faces in discs, a file the browser fetches only when the felt is shown. A
 * third lays a poster once, whole and centred, as a sheet on a deep blue cloth. "Siamo tutti
 * antifascisti" is drawn here: the slogan under a raised fist, white on black.
 */
import type { FeltId } from './catalog'
import { FELT_PICTURES, FELT_TILE, asset } from './pictures'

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
   * What is printed over the whole surface: the print of a café's coinche mat (a double
   * border, the four suits in the corners, a medallion in the middle) in its ink.
   */
  markings?: { kind: 'bar'; ink: string }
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

/** The gold flecks of the black-and-gold felt. */
const GOLD_FLECKS = grain({
  size: 160,
  frequency: 0.85,
  octaves: 1,
  rgb: [230, 186, 90],
  gain: 9,
  offset: -6.5,
  seed: 9,
})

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

export const FELT_LOOKS: Readonly<Record<FeltId, FeltLook>> = {
  green: { layers: () => WEAVE },
  burgundy: { cloth: '#5a1a25', layers: () => WEAVE },
  midnight: { cloth: '#172747', layers: () => WEAVE },
  'black-gold': {
    cloth: '#14130f',
    layers: () =>
      `${GOLD_FLECKS},linear-gradient(160deg, rgba(212,173,85,.07), transparent 35% 65%, rgba(212,173,85,.06)),${WEAVE}`,
  },
  'bar-green': { cloth: '#1d6a41', layers: () => WEAVE, markings: { kind: 'bar', ink: '#f2dc96' } },
  'bar-burgundy': { cloth: '#681c29', layers: () => WEAVE, markings: { kind: 'bar', ink: '#e6c378' } },
  'bar-blue': { cloth: '#1c3b74', layers: () => WEAVE, markings: { kind: 'bar', ink: '#eef2fb' } },
  'bar-black': { cloth: '#181817', layers: () => WEAVE, markings: { kind: 'bar', ink: '#d4ad55' } },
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
}

/**
 * How a felt shows: its picture when it has one (`pictures.ts`), a tile repeated over its
 * mean colour, or else its drawing.
 */
export function feltLook(id: FeltId): FeltLook {
  const picture = FELT_PICTURES[id]
  if (!picture) return FELT_LOOKS[id]
  return {
    cloth: picture.cloth,
    layers: () => `url("${asset(picture.file)}")`,
    sizes: () => `${FELT_TILE}px ${FELT_TILE}px`,
  }
}
