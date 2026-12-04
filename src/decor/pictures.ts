/**
 * The pictures of the decor (docs/DECOR.md, "Les images"): the pieces retouched with
 * ChatGPT, converted by `scripts/decor-images.sh` into `public/decor/`. A piece listed here
 * shows its picture in place of its drawing; a piece left out keeps its drawing, which is
 * still in the code (`feltLooks.ts`, `edgeLooks.ts`, the backs and the objects).
 *
 * Pure: which files a decor needs, so that they are loaded as soon as it is chosen and
 * never shown blank, and how a demi is cut at its level. Paths are relative to the base of
 * the site.
 */
import type { AmbianceId, DrawnBackId, FeltId, ShownDecor } from './catalog'
import type { DrawnEdgeId } from './edgeLooks'
import type { ChipValue } from './poker'

/** The address of a file of `public/`, under the base of the site. */
export const asset = (file: string): string => `${import.meta.env.BASE_URL}${file}`

/** A felt's tile, and its mean colour, shown under it until it is loaded. */
export interface FeltPicture {
  file: string
  cloth: string
}

/** The plain felts, a tile repeated: shown this wide, in CSS pixels. */
export const FELT_TILE = 320
export const FELT_PICTURES: Partial<Record<FeltId, FeltPicture>> = {
  green: { file: 'decor/felts/green.webp', cloth: '#005d26' },
  burgundy: { file: 'decor/felts/burgundy.webp', cloth: '#49130f' },
  midnight: { file: 'decor/felts/midnight.webp', cloth: '#0d203c' },
  'black-gold': { file: 'decor/felts/black-gold.webp', cloth: '#0c130a' },
}

/** The medallion printed in the middle of each bar mat, on a transparent ground. */
export const MEDALLIONS: Partial<Record<FeltId, string>> = {
  'bar-green': 'decor/felts/bar-green-medallion.webp',
  'bar-burgundy': 'decor/felts/bar-burgundy-medallion.webp',
  'bar-blue': 'decor/felts/bar-blue-medallion.webp',
  'bar-black': 'decor/felts/bar-black-medallion.webp',
}

/**
 * A rail's texture: its tile for the top and the bottom (`x`), the same turned a quarter
 * for the left and the right (`y`), its mean colour, and its size in rails (`--rim`): a
 * leather tile is four diamonds wide, so that one row of them runs along the rail. Brass
 * keeps its drawn dark wood and takes a picture for its frame of brass only.
 */
export interface EdgePicture {
  x?: string
  y?: string
  base?: string
  tile?: number
  frame?: string
}
export const EDGE_PICTURES: Partial<Record<DrawnEdgeId, EdgePicture>> = {
  walnut: { x: 'decor/edges/walnut-x.webp', y: 'decor/edges/walnut-y.webp', base: '#431f0c', tile: 8 },
  oak: { x: 'decor/edges/oak-x.webp', y: 'decor/edges/oak-y.webp', base: '#cc8d4c', tile: 8 },
  'black-leather': {
    x: 'decor/edges/black-leather-x.webp',
    y: 'decor/edges/black-leather-y.webp',
    base: '#1f1f1f',
    tile: 4,
  },
  'burgundy-leather': {
    x: 'decor/edges/burgundy-leather-x.webp',
    y: 'decor/edges/burgundy-leather-y.webp',
    base: '#44131d',
    tile: 4,
  },
  brass: { frame: 'decor/edges/brass.webp' },
}

/** The backs, full bleed, cut to the card. */
export const BACK_PICTURES: Partial<Record<DrawnBackId, string>> = {
  'red-lattice': 'decor/backs/red-lattice.webp',
  'blue-lattice': 'decor/backs/blue-lattice.webp',
  'art-deco': 'decor/backs/art-deco.webp',
  'table-name': 'decor/backs/table-name.webp',
  casino: 'decor/backs/casino.webp',
  coaster: 'decor/backs/coaster.webp',
}

/** One chip per value, seen from three quarters, that the app piles up. */
export const CHIP_PICTURES: Partial<Record<ChipValue, string>> = {
  10: 'decor/chips/10.svg',
  50: 'decor/chips/50.svg',
  100: 'decor/chips/100.svg',
  500: 'decor/chips/500.svg',
}

/** The foyer's objects: the demi full and empty, framed alike, the slate, the ashtray. */
export const FOYER_PICTURES = {
  beerFull: 'decor/foyer/beer-full.webp',
  beerEmpty: 'decor/foyer/beer-empty.webp',
  slate: 'decor/foyer/slate.webp',
  ashtray: 'decor/foyer/ashtray.webp',
} as const

/** The pictures of an ambiance's own objects, loaded with its kit. */
export function ambiancePictures(ambiance: AmbianceId): string[] {
  if (ambiance === 'poker') return Object.values(CHIP_PICTURES)
  if (ambiance === 'foyer') return Object.values(FOYER_PICTURES)
  return []
}

/**
 * Every picture a decor shows on the table: its felt (or a bar mat's medallion), its
 * edge, its back, its ambiance's objects. The thumbnails of the panel load their own.
 */
export function picturesOf(shown: ShownDecor): string[] {
  const felt = shown.felt ? [FELT_PICTURES[shown.felt]?.file, MEDALLIONS[shown.felt]] : []
  const edge = shown.edge && shown.edge !== 'none' ? EDGE_PICTURES[shown.edge] : undefined
  const files = [...felt, edge?.x, edge?.y, edge?.frame, BACK_PICTURES[shown.back]]
  return [...files.filter((f): f is string => !!f), ...ambiancePictures(shown.ambiance)]
}

/**
 * The demi's pictures, as fractions of their height: the head of foam ends at `FOAM_END`
 * (its top rises over the rim), the beer at `BEER_END`. The glass narrows towards its
 * foot: `GLASS_TOP_WIDTH` wide (in fractions of the picture's width) where the head ends,
 * `GLASS_TAPER` narrower per unit of height.
 */
export const FOAM_END = 0.31
export const BEER_END = 0.96
const GLASS_TOP_WIDTH = 0.917
const GLASS_TAPER = 0.4
/** Below this level, the last sip has no head. */
const HEADLESS = 0.12
/** The head's thickness at an empty glass, in fractions of a full head's. */
const THINNEST_HEAD = 0.4

/**
 * How a demi at a level (0 to 1) is cut: the full glass shows from `liquid` down (over the
 * empty one), and its head, moved down by `foamShift`, narrowed to the glass there by
 * `foamScale` and thinned by `foamThickness` (from its foot up), sits on the beer. All in
 * fractions of the picture's height.
 */
export function beerCut(level: number): {
  liquid: number
  foamShift: number
  foamScale: number
  foamThickness: number
  foam: boolean
} {
  const l = Math.min(1, Math.max(0, level))
  const liquid = FOAM_END + (1 - l) * (BEER_END - FOAM_END)
  const shift = liquid - FOAM_END
  const width = (y: number) => GLASS_TOP_WIDTH - (y - FOAM_END) * GLASS_TAPER
  return {
    liquid,
    foamShift: shift,
    foamScale: shift === 0 ? 1 : width(liquid) / width(FOAM_END),
    foamThickness: THINNEST_HEAD + (1 - THINNEST_HEAD) * l,
    foam: l >= HEADLESS,
  }
}
