/**
 * The foyer's table (docs/DECOR.md): old stained wood, its planks and its grain, the
 * rings left by glasses, warm light falling from a hanging lamp on the middle and the
 * edges in the shade. Laid like a felt (`feltLooks.ts`): CSS backgrounds over a cloth;
 * the grain is an SVG filter in a tile, rasterized once and repeated. Pure.
 */
import type { FeltLook, Orientation } from '../../feltLooks'

const svgUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`

/** Long fibres along the planks: noise stretched one way, turned into dark streaks. */
const fibres = (o: Orientation) => {
  const along = o === 'portrait'
  const [w, h] = along ? [180, 360] : [360, 180]
  const frequency = along ? '0.09 0.004' : '0.004 0.09'
  return svgUrl(
    `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>` +
      `<filter id='f' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${frequency}' numOctaves='3' seed='7' stitchTiles='stitch'/>` +
      `<feColorMatrix values='0 0 0 0 0.11 0 0 0 0 0.06 0 0 0 0 0.03 0 0 0 2.4 -1.05'/></filter>` +
      `<rect width='100%' height='100%' filter='url(#f)'/></svg>`,
  )
}

/** The rings of glasses set down over the years, at fixed places on a wide tile. */
const RINGS: readonly [number, number, number][] = [
  [92, 118, 34],
  [338, 72, 30],
  [470, 300, 36],
  [210, 392, 31],
  [60, 470, 29],
  [396, 470, 33],
]
const rings = svgUrl(
  `<svg xmlns='http://www.w3.org/2000/svg' width='540' height='540'>` +
    RINGS.map(
      ([x, y, r]) =>
        `<circle cx='${x}' cy='${y}' r='${r}' fill='none' stroke='rgb(20,10,4)' stroke-opacity='.22' stroke-width='3.5'/>` +
        `<circle cx='${x + 1}' cy='${y + 1}' r='${r - 3}' fill='none' stroke='rgb(20,10,4)' stroke-opacity='.10' stroke-width='1.5'/>`,
    ).join('') +
    `</svg>`,
)

/** The seams between planks, about every 96 px across the grain. */
const planks = (o: Orientation) =>
  `repeating-linear-gradient(${o === 'portrait' ? '90deg' : '0deg'}, rgba(0,0,0,.34) 0 2px, rgba(255,220,170,.05) 2px 3px, transparent 3px 97px)`

export const WOOD: FeltLook = {
  cloth: '#4a3221',
  layers: (o) =>
    'radial-gradient(ellipse 58% 52% at 50% 46%, rgba(255,196,120,.24), rgba(255,170,90,.07) 55%, transparent 78%),' +
    'radial-gradient(ellipse 90% 85% at 50% 46%, transparent 52%, rgba(8,4,2,.55) 100%),' +
    `${rings},${planks(o)},${fibres(o)}`,
  sizes: () => 'auto,auto,540px 540px,auto,auto',
}
