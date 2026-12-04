/**
 * How each edge of the catalogue looks (docs/DECOR.md): the rail drawn around the felt by
 * `TableEdge.vue`. Pure: CSS strings, the same every time.
 *
 * A rail is four sides, mitred at the corners like a frame, each painted with small tiles
 * that repeat along it: a fractal noise stretched along the side for the grain of a wood,
 * quilted diamonds with a button at each crossing for a leather. A tile is one rail thick
 * (`--rim`, set by the surface: thinner on the phone), so that one row of diamonds runs
 * along each side. The tiles are SVG images, rasterized once by the browser and repeated:
 * no filter is recomputed over the screen (D8).
 *
 * The relief is shadows: over the whole rail, light on its outer arête and its rounded
 * profile (`bevel`, inset shadows that follow its rounded corners); at the felt's border,
 * the step down to the cloth (`lip`, shadows the felt's edge casts outwards, on the rail).
 * Brass is a dark wood whose lip is a thin gold frame around the felt.
 *
 * The rails retouched with ChatGPT show their picture in place of these tiles, the relief
 * kept (`edgeLook`, `pictures.ts`); the drawings stay here.
 */
import type { EdgeId } from './catalog'
import { EDGE_PICTURES, asset } from './pictures'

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
}

/** The edges that draw a rail: every one but the felt running to its end. */
export type DrawnEdgeId = Exclude<EdgeId, 'none'>
export const DRAWN_EDGES: readonly DrawnEdgeId[] = [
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

/** One diamond of the quilting, `w` long and a rail thick, centred on (cx, cy). */
const diamond = (cx: number, cy: number, w: number) =>
  `<polygon points='${cx},${cy - T / 2} ${cx + w / 2},${cy} ${cx},${cy + T / 2} ${cx - w / 2},${cy}' fill='url(#p)'/>`

/**
 * The quilting of a leather, along x: a padded diamond in the middle of the tile and the
 * quarters of its four neighbours, each lighter at its heart; the creases between them, a
 * dark fold under a light one; a button at each crossing, half of them on the rail's edges.
 * Along y, the same drawing turned a quarter.
 */
function quilt(run: Run): string {
  const w = 48
  const puff =
    `<defs><radialGradient id='p' cx='50%' cy='46%' r='58%'>` +
    `<stop offset='0' stop-color='#fff' stop-opacity='.17'/>` +
    `<stop offset='.55' stop-color='#fff' stop-opacity='.04'/>` +
    `<stop offset='1' stop-color='#000' stop-opacity='.42'/></radialGradient></defs>`
  const pads = [diamond(w / 2, T / 2, w), ...[0, w].flatMap((x) => [0, T].map((y) => diamond(x, y, w)))]
  const folds = `0,${T / 2} ${w / 2},0 ${w},${T / 2} ${w / 2},${T} 0,${T / 2}`
  const creases =
    `<polyline points='${folds}' fill='none' stroke='#000' stroke-opacity='.6' stroke-width='2.2'/>` +
    `<polyline points='${folds}' fill='none' stroke='#fff' stroke-opacity='.09' stroke-width='1' transform='translate(0 1.6)'/>`
  const buttons = [
    [0, T / 2],
    [w, T / 2],
    [w / 2, 0],
    [w / 2, T],
  ]
    .map(
      ([x, y]) =>
        `<circle cx='${x}' cy='${y}' r='3.4' fill='#000' fill-opacity='.72'/>` +
        `<circle cx='${x}' cy='${y}' r='2.3' fill='#fff' fill-opacity='.1'/>` +
        `<circle cx='${x - 0.8}' cy='${y - 0.9}' r='.9' fill='#fff' fill-opacity='.45'/>`,
    )
    .join('')
  const drawing = `${puff}${pads.join('')}${creases}${buttons}`
  // Along y, the drawing turned a quarter: x becomes y.
  const body = run === 'x' ? drawing : `<g transform='matrix(0 1 1 0 0 0)'>${drawing}</g>`
  return sideTile(run, w, body)
}

/** The fine grain of a leather, the same whichever way the side runs. */
const LEATHER_GRAIN = svgUrl(
  `<svg xmlns='http://www.w3.org/2000/svg' width='90' height='90'>` +
    `<filter id='g' x='0' y='0' width='100%' height='100%'>` +
    `<feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' seed='4' stitchTiles='stitch'/>` +
    `<feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.6 0 0 0 -.62'/>` +
    `</filter><rect width='100%' height='100%' filter='url(#g)'/></svg>`,
)

/** A quilted leather in its colour. */
function leather(base: string): Pick<EdgeLook, 'base' | 'layers' | 'sizes'> {
  return {
    base,
    layers: (run) => `${quilt(run)},${LEATHER_GRAIN}`,
    sizes: (run) => `${railSize(run)},calc(var(--rim) * 2.2) calc(var(--rim) * 2.2)`,
  }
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

export const EDGE_LOOKS: Readonly<Record<DrawnEdgeId, EdgeLook>> = {
  walnut: { ...wood('#33241a', [14, 8, 4], [118, 78, 44]), bevel: VARNISH, lip: STEP },
  oak: { ...wood('#a07a4b', [72, 46, 20], [214, 178, 128], 0.9), bevel: VARNISH, lip: STEP },
  'black-leather': { ...leather('#141012'), bevel: PADDING, lip: STEP },
  'burgundy-leather': { ...leather('#5c1823'), bevel: PADDING, lip: STEP },
  brass: {
    ...wood('#1e140e', [4, 2, 1], [86, 56, 32], 0.8),
    bevel: VARNISH,
    // A thin frame of brass around the felt: a bright line, its body, a dark seam in the wood.
    lip: `0 0 0 1px #f4dd94,0 0 0 2.5px #b68a36,0 0 0 3.5px rgba(20,12,4,.85),${STEP}`,
  },
}

/**
 * How an edge shows: the rail's picture when it has one (`pictures.ts`), its tile for the
 * top and the bottom and the same turned a quarter for the sides, a whole number of rails
 * wide; brass keeps its drawn wood around a frame of pictured brass. The relief (bevel,
 * lip) is kept. Without a picture, the drawing.
 */
export function edgeLook(id: DrawnEdgeId): EdgeLook {
  const drawn = EDGE_LOOKS[id]
  const picture = EDGE_PICTURES[id]
  if (!picture) return drawn
  const look: EdgeLook = { ...drawn }
  const { x, y, tile } = picture
  if (x && y && tile) {
    const size = `calc(var(--rim) * ${tile}) calc(var(--rim) * ${tile})`
    look.base = picture.base ?? drawn.base
    look.layers = (run) => `url("${asset(run === 'x' ? x : y)}")`
    look.sizes = () => size
  }
  if (picture.frame) {
    look.frame = {
      image: `url("${asset(picture.frame)}")`,
      width: 'calc(var(--rim) * .3)',
      size: 'calc(var(--rim) * 6) calc(var(--rim) * 6)',
    }
    // The frame is the brass now: a dark seam in the wood around it, and the step down.
    look.lip = STEP
  }
  return look
}
