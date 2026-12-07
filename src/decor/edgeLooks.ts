/**
 * How each edge of the catalogue looks (docs/DECOR.md): the rail drawn around the felt by
 * `TableEdge.vue`. Pure: CSS strings, the same every time.
 *
 * A rail is four sides, mitred at the corners like a frame, each painted with a tile that
 * repeats along it: the picture of a wood or a leather retouched with ChatGPT
 * (`pictures.ts`), for the top and the bottom and the same turned a quarter for the sides,
 * a whole number of rails (`--rim`, set by the surface: thinner on the phone) wide. Brass
 * is a dark wood drawn here, a fractal noise stretched along the side, rasterized once by
 * the browser and repeated (D8), around a thin frame of pictured brass.
 *
 * The relief is shadows: over the whole rail, light on its outer arête and its rounded
 * profile (`bevel`, inset shadows that follow its rounded corners); at the felt's border,
 * the step down to the cloth (`lip`, shadows the felt's edge casts outwards, on the rail).
 */
import type { AmbianceEdgeId, EdgeId } from './catalog'
import { BRASS_FRAME, JUNGLE_BAMBOO, RAIL_PICTURES, type RailEdgeId, asset } from './pictures'

/** Which way a side runs: `x` along the top and the bottom, `y` down the left and the right. */
export type Run = 'x' | 'y'

export interface EdgeLook {
  /** The rail's colour, under its texture. */
  base: string
  /** CSS `background-image` of a side, top layer first. */
  layers: (run: Run) => string
  /** CSS `background-size`, one per layer, a rail thick. */
  sizes: (run: Run) => string
  /** Inset shadows over the whole rail: light on its outer arête, its rounded profile. */
  bevel: string
  /** Shadows cast outwards by the felt's border, on the inner side of the rail. */
  lip: string
  /**
   * A band of metal around the felt, under its lip: its picture, its width and the size
   * of its tile (brass).
   */
  frame?: { image: string; width: string; size: string }
  /** Its tiles start from the middle of each side, alike at both ends (the bamboo's nodes). */
  centred?: boolean
  /**
   * A knot tying the sides at each corner of a square table, over them: its picture, the top
   * left one, turned over for the others, and its box in rails from the outer corner.
   */
  knot?: { image: string; left: number; top: number; width: number; height: number }
}

/**
 * The rails drawn: every edge of the catalogue but the felt running to its end, and an
 * ambiance's own (the Jungle's bamboo).
 */
export type DrawnEdgeId = Exclude<EdgeId, 'none'> | AmbianceEdgeId
/** The edges of the catalogue that draw a rail, offered in the panel. */
export const DRAWN_EDGES: readonly Exclude<EdgeId, 'none'>[] = [
  'walnut',
  'oak',
  'black-leather',
  'burgundy-leather',
  'brass',
]

/** The thickness of a tile across the rail, in its own units; scaled to `--rim`. */
const T = 40

const svgUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
/** A tile `along` units long and one rail thick, turned for the run of its side. */
const sideTile = (run: Run, along: number, body: string) => {
  const [w, h] = run === 'x' ? [along, T] : [T, along]
  return svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${body}</svg>`)
}
/** A tile's size on the screen: one rail thick, its length in proportion. */
const railSize = (run: Run) => (run === 'x' ? 'auto var(--rim)' : 'var(--rim) auto')

/**
 * The grain of a wood: fractal noise stretched along the side (a low frequency along it,
 * a high one across), stitched so that the tile repeats without a seam, turned into one
 * colour whose opacity follows the noise (`gain` × noise + `offset`, clipped).
 */
function woodGrain(
  run: Run,
  o: {
    along: number
    across: number
    octaves: number
    rgb: readonly [number, number, number]
    gain: number
    offset: number
    seed: number
  },
): string {
  const [r, g, b] = o.rgb.map((c) => (c / 255).toFixed(3))
  const [fx, fy] = run === 'x' ? [o.along, o.across] : [o.across, o.along]
  return sideTile(
    run,
    480,
    `<filter id='w' x='0' y='0' width='100%' height='100%'>` +
      `<feTurbulence type='fractalNoise' baseFrequency='${fx} ${fy}' numOctaves='${o.octaves}' seed='${o.seed}' stitchTiles='stitch'/>` +
      `<feColorMatrix values='0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} ${o.gain} 0 0 0 ${o.offset}'/>` +
      `</filter><rect width='100%' height='100%' filter='url(#w)'/>`,
  )
}

/** A wood: its dark grain over a lighter figure, both running along the side. */
function wood(
  base: string,
  grain: readonly [number, number, number],
  figure: readonly [number, number, number],
  strength = 1,
): Pick<EdgeLook, 'base' | 'layers' | 'sizes'> {
  const layers = (run: Run) =>
    woodGrain(run, {
      along: 0.006,
      across: 0.2,
      octaves: 3,
      rgb: grain,
      gain: 2.4 * strength,
      offset: -1.05,
      seed: 5,
    }) +
    ',' +
    woodGrain(run, {
      along: 0.003,
      across: 0.07,
      octaves: 2,
      rgb: figure,
      gain: 1.5 * strength,
      offset: -0.62,
      seed: 8,
    })
  return { base, layers, sizes: (run) => `${railSize(run)},${railSize(run)}` }
}

/** Light on the outer arête, the varnish catching it, the rail rounding away at its edges. */
const VARNISH =
  'inset 0 1px 0 rgba(255,255,255,.26),inset 0 0 0 1px rgba(0,0,0,.55),' +
  'inset 0 calc(var(--rim) * .3) calc(var(--rim) * .35) calc(var(--rim) * -.2) rgba(255,255,255,.1),' +
  'inset 0 0 calc(var(--rim) * .45) rgba(0,0,0,.42)'
/** A padded rail: a softer light, deeper rounding. */
const PADDING =
  'inset 0 1px 0 rgba(255,255,255,.16),inset 0 0 0 1px rgba(0,0,0,.6),' +
  'inset 0 calc(var(--rim) * .25) calc(var(--rim) * .4) calc(var(--rim) * -.2) rgba(255,255,255,.06),' +
  'inset 0 0 calc(var(--rim) * .5) calc(var(--rim) * .05) rgba(0,0,0,.5)'
/** The rail stepping down to the felt: a dark line, and its inner side in shadow. */
const STEP = '0 0 0 1px rgba(0,0,0,.55),0 0 calc(var(--rim) * .4) rgba(0,0,0,.4)'

/** A rail that is a picture all along, under its relief. */
function railPicture(id: RailEdgeId, bevel: string): EdgeLook {
  const { x, y, base, tile } = RAIL_PICTURES[id]
  const size = `calc(var(--rim) * ${tile}) calc(var(--rim) * ${tile})`
  return {
    base,
    layers: (run) => `url("${asset(run === 'x' ? x : y)}")`,
    sizes: () => size,
    bevel,
    lip: STEP,
  }
}

/**
 * The Jungle's rail: one cane of bamboo along each side, its picture a rail thick and a
 * stretch of nodes long, started from the middle of the side; the canes are tied with rope
 * at the corners. A cane is round, lit in its picture: no bevel, no step.
 */
const BAMBOO: EdgeLook = {
  base: JUNGLE_BAMBOO.base,
  layers: (run) => `url("${asset(run === 'x' ? JUNGLE_BAMBOO.x : JUNGLE_BAMBOO.y)}")`,
  sizes: (run) =>
    run === 'x'
      ? `calc(var(--rim) * ${JUNGLE_BAMBOO.length}) var(--rim)`
      : `var(--rim) calc(var(--rim) * ${JUNGLE_BAMBOO.length})`,
  bevel: 'none',
  lip: 'none',
  centred: true,
  knot: { ...JUNGLE_BAMBOO.knot, image: asset(JUNGLE_BAMBOO.knot.file) },
}

export const EDGE_LOOKS: Readonly<Record<DrawnEdgeId, EdgeLook>> = {
  walnut: railPicture('walnut', VARNISH),
  oak: railPicture('oak', VARNISH),
  'black-leather': railPicture('black-leather', PADDING),
  'burgundy-leather': railPicture('burgundy-leather', PADDING),
  brass: {
    ...wood('#1e140e', [4, 2, 1], [86, 56, 32], 0.8),
    bevel: VARNISH,
    // The frame is the brass: a dark seam in the wood around it, and the step down.
    lip: STEP,
    frame: {
      image: `url("${asset(BRASS_FRAME)}")`,
      width: 'calc(var(--rim) * .3)',
      size: 'calc(var(--rim) * 6) calc(var(--rim) * 6)',
    },
  },
  bamboo: BAMBOO,
}

/**
 * The rounding of the phone's felt inside its rail, in pixels: none where the rail is tied
 * at the corners (its knots lie on square corners), soft inside any other.
 */
export function phoneFeltCorner(edge: DrawnEdgeId | null): number {
  return edge && EDGE_LOOKS[edge].knot ? 0 : 12
}
