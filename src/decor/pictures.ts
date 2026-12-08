/**
 * The pictures of the decor (docs/DECOR.md, "Les images"): the pieces retouched with
 * ChatGPT, converted by `scripts/decor-images.sh` into `public/decor/`. Every piece listed
 * here is a picture and nothing else; the pieces left out are drawn (`feltLooks.ts`,
 * `edgeLooks.ts`, `CardBack.vue`): the felts without a picture, the print of the bar mats
 * around their medallion, brass's dark wood, the two lattices.
 *
 * Pure: which files a decor needs, so that they are loaded as soon as it is chosen and
 * never shown blank, and how a demi is cut at its level. Paths are relative to the base of
 * the site.
 */
import type { AmbianceId, ShownDecor } from './catalog'
import type { DrawnEdgeId } from './edgeLooks'
import type { ChipValue } from './poker'

/** The address of a file of `public/`, under the base of the site. */
export const asset = (file: string): string => `${import.meta.env.BASE_URL}${file}`

/** A felt's tile, and its mean colour, shown under it until it is loaded. */
export interface FeltPicture {
  file: string
  cloth: string
}

/** The plain felts, each a picture. */
export type PlainFeltId = 'green' | 'burgundy' | 'midnight' | 'black-gold'
/** A plain felt's tile, repeated: shown this wide, in CSS pixels. */
export const FELT_TILE = 320
export const FELT_PICTURES: Readonly<Record<PlainFeltId, FeltPicture>> = {
  green: { file: 'decor/felts/green.webp', cloth: '#005d26' },
  burgundy: { file: 'decor/felts/burgundy.webp', cloth: '#49130f' },
  midnight: { file: 'decor/felts/midnight.webp', cloth: '#0d203c' },
  'black-gold': { file: 'decor/felts/black-gold.webp', cloth: '#0c130a' },
}

/** The bar mats: a print drawn by the app around a pictured medallion. */
export type BarFeltId = 'bar-green' | 'bar-burgundy' | 'bar-blue' | 'bar-black'
/** The medallion printed in the middle of each bar mat, on a transparent ground. */
export const MEDALLIONS: Readonly<Record<BarFeltId, string>> = {
  'bar-green': 'decor/felts/bar-green-medallion.webp',
  'bar-burgundy': 'decor/felts/bar-burgundy-medallion.webp',
  'bar-blue': 'decor/felts/bar-blue-medallion.webp',
  'bar-black': 'decor/felts/bar-black-medallion.webp',
}

/** The rails of the catalogue that are a picture all along: every edge but brass. */
export type RailEdgeId = Exclude<DrawnEdgeId, 'brass' | 'bamboo'>
/**
 * A rail's texture: its tile for the top and the bottom (`x`), the same turned a quarter
 * for the left and the right (`y`), its mean colour, and its size in rails (`--rim`): a
 * leather tile is four diamonds wide, so that one row of them runs along the rail.
 */
export interface RailPicture {
  x: string
  y: string
  base: string
  tile: number
}
export const RAIL_PICTURES: Readonly<Record<RailEdgeId, RailPicture>> = {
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
}
/** Brass keeps its drawn dark wood around a thin frame of pictured brass. */
export const BRASS_FRAME = 'decor/edges/brass.webp'

/** The backs made with ChatGPT, full bleed, cut to the card; the Canopée deck's among them. */
export type RetouchedBackId = 'art-deco' | 'table-name' | 'casino' | 'coaster' | 'canopee' | 'foliage'
export const BACK_PICTURES: Readonly<Record<RetouchedBackId, string>> = {
  'art-deco': 'decor/backs/art-deco.webp',
  'table-name': 'decor/backs/table-name.webp',
  casino: 'decor/backs/casino.webp',
  coaster: 'decor/backs/coaster.webp',
  canopee: 'decor/backs/canopee.webp',
  foliage: 'decor/backs/foliage.webp',
}

/** One chip per value, seen from three quarters, that the app piles up. */
export const CHIP_PICTURES: Readonly<Record<ChipValue, string>> = {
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

/**
 * The foyer's table, old planks: a tile shown `FOYER_WOOD_TILE` px wide, its planks across
 * on the PC's wide table (`landscape`), the same turned a quarter on the phone's upright one
 * (`portrait`). Under it until it is loaded, its mean colour.
 */
export const FOYER_WOOD = {
  landscape: 'decor/foyer/wood-x.webp',
  portrait: 'decor/foyer/wood-y.webp',
  cloth: '#3f2412',
} as const
export const FOYER_WOOD_TILE = 600

/**
 * The Jungle's objects, each on a transparent ground: the empty coconut (the app draws its
 * milk) and its straw; the fruits; the blank sign (the app paints the score); the three
 * leaves and the heliconia leaning in from the edges, their stem at the bottom.
 */
export const JUNGLE_PICTURES = {
  coconut: 'decor/jungle/coconut.webp',
  straw: 'decor/jungle/straw.webp',
  mango: 'decor/jungle/mango.webp',
  lime: 'decor/jungle/lime.webp',
  hibiscus: 'decor/jungle/hibiscus.webp',
  sign: 'decor/jungle/sign.webp',
  leafMonstera: 'decor/jungle/leaf-monstera.webp',
  leafPalm: 'decor/jungle/leaf-palm.webp',
  leafBanana: 'decor/jungle/leaf-banana.webp',
  leafHeliconia: 'decor/jungle/leaf-heliconia.webp',
} as const

/**
 * The Jungle's cloth, a warm madras with large checks: a tile shown `JUNGLE_CLOTH.tile` px wide, the same
 * both ways; under it until it is loaded, its mean colour.
 */
export const JUNGLE_CLOTH = { file: 'decor/jungle/madras.webp', cloth: '#c57f34', tile: 640 } as const

/**
 * The Jungle's rail, one cane of bamboo along each side: its tile along the top and the
 * bottom (`x`), turned a quarter for the sides (`y`), a rail thick and `length` rails long
 * (three nodes); under it, a shade for the room between its nodes. At each corner, a knot
 * of rope ties the two canes (`knot`, the top left one's picture, turned over for the
 * others): its box in rails from the rail's outer corner, its height following its width.
 * The cane in its picture is as thick as the rail's cane without its nodes.
 */
export const JUNGLE_BAMBOO = {
  x: 'decor/jungle/bamboo-x.webp',
  y: 'decor/jungle/bamboo-y.webp',
  base: 'rgba(24,14,4,.35)',
  length: 1024 / 96,
  knot: { file: 'decor/jungle/knot.webp', left: -0.274, top: -0.372, width: 2.125, height: 2.367 },
} as const

/** The thumbnail of each ambiance offered in the decor panel, 5:3. */
export const AMBIANCE_TILES: Readonly<Partial<Record<AmbianceId, string>>> = {
  classic: 'decor/tiles/classic.webp',
  poker: 'decor/tiles/poker.webp',
  foyer: 'decor/tiles/foyer.webp',
  jungle: 'decor/tiles/jungle.webp',
}

/** The fist that strikes the table at a coinche, seen from above, on a transparent ground. */
export const STRIKE_FIST = 'decor/strike/fist.webp'
/**
 * The same fist on the Arcade's grid, one picture pixel per grid pixel, in a few colours
 * (`scripts/pixel-fist.mjs`): a lossless picture, shown at whole pixels, crisp.
 */
export const STRIKE_FIST_PIXEL = 'decor/strike/fist-pixel.png'

/** The pictures of an ambiance's own objects and surface, loaded with its kit. */
export function ambiancePictures(ambiance: AmbianceId): string[] {
  if (ambiance === 'poker') return Object.values(CHIP_PICTURES)
  if (ambiance === 'foyer')
    return [...Object.values(FOYER_PICTURES), FOYER_WOOD.landscape, FOYER_WOOD.portrait]
  if (ambiance === 'jungle')
    return [
      ...Object.values(JUNGLE_PICTURES),
      JUNGLE_CLOTH.file,
      JUNGLE_BAMBOO.x,
      JUNGLE_BAMBOO.y,
      JUNGLE_BAMBOO.knot.file,
    ]
  if (ambiance === 'neon') return [STRIKE_FIST_PIXEL]
  return []
}

/**
 * Every picture a decor shows on the table: its felt (or a bar mat's medallion), its
 * edge, its back, its ambiance's objects. The thumbnails of the panel load their own.
 */
export function picturesOf(shown: ShownDecor): string[] {
  const own = <K extends string, V>(record: Readonly<Record<K, V>>, key: string | null) =>
    key !== null && key in record ? record[key as K] : undefined
  const rail = own(RAIL_PICTURES, shown.edge)
  const files = [
    own(FELT_PICTURES, shown.felt)?.file,
    own(MEDALLIONS, shown.felt),
    rail?.x,
    rail?.y,
    shown.edge === 'brass' ? BRASS_FRAME : undefined,
    own(BACK_PICTURES, shown.back),
  ]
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
