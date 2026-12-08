/**
 * The coinche's strike at the Arcade (docs/DECOR.md, A11): the fist on the grid, a cabinet's
 * banner in place of the stamp, « COINCHE ! » blinking then « ×2 COMBO », and pixel sparks
 * flying from each impact. Its timing is the strike's (`strike.ts`). Pure.
 */
import { type Sprite, halo, pixelText, scale2x } from './pixels'
import { type StrikeKind, durationOf, impactsOf } from './strike'

/** What the banner says: the call, then its combo. */
export function bannerTexts(kind: StrikeKind): { label: string; combo: string } {
  return kind === 'surcoinche'
    ? { label: 'SURCOINCHE !', combo: '×4 COMBO' }
    : { label: 'COINCHE !', combo: '×2 COMBO' }
}

/**
 * The banner's letters: the pixel font refined by Scale2x, twice its pixels and its steps
 * rounded, never grown, in `ink`, outlined in the glass's dark line to read on any ground.
 */
export function bannerSprite(text: string, ink: string): Sprite {
  return halo(scale2x(pixelText(text, ink)), 'k')
}

/** From that moment, the banner shows the call, the combo, or nothing. */
export interface BannerStep {
  at: number
  text: 'label' | 'combo' | null
}

/** Each blow makes the call blink: lit, off, lit, off, then held. */
const BLINK: readonly { after: number; lit: boolean }[] = [
  { after: 0, lit: true },
  { after: 90, lit: false },
  { after: 150, lit: true },
  { after: 240, lit: false },
  { after: 300, lit: true },
]
/** How long after the last blow the combo replaces the call. */
const COMBO_AFTER = 420

/**
 * The banner's steps, in milliseconds from the strike's start: from the first blow the call
 * blinks (again at a surcoinche's second blow), then holds, then the combo until the end.
 * Without motion, nothing blinks: the call, then the combo.
 */
export function bannerSteps(kind: StrikeKind, reduced: boolean): BannerStep[] {
  const impacts = impactsOf(kind)
  const combo = impacts.at(-1)! + COMBO_AFTER
  const calls: BannerStep[] = reduced
    ? [{ at: impacts[0], text: 'label' }]
    : impacts.flatMap((ms) =>
        BLINK.map((b) => ({ at: ms + b.after, text: b.lit ? ('label' as const) : null })),
      )
  const steps = [
    ...calls.filter((s) => s.at < combo),
    { at: combo, text: 'combo' as const },
    { at: durationOf(kind), text: null },
  ].sort((a, b) => a.at - b.at)
  // A later blow overrides the blinking of the one before; a step that changes nothing goes.
  return steps.filter(
    (s, i) =>
      (i === steps.length - 1 || steps[i + 1].at !== s.at) && (i === 0 || steps[i - 1].text !== s.text),
  )
}

/**
 * How far down the table the banner stands: on a large screen below the bidding panel,
 * which covers its upper middle while the bids go on; on a phone above it, the panel
 * covering the lower part.
 */
const BANNER_DOWN = { pc: 0.72, phone: 0.46 }

/**
 * The middle of the banner, in screen pixels on the table: across its middle, at its
 * height for the screen, on the grid, the whole banner on the table.
 */
export function bannerCenter(
  surface: { w: number; h: number },
  banner: { w: number; h: number },
  shape: 'phone' | 'pc',
  pixel: number,
): { x: number; y: number } {
  const clamp = (v: number, half: number, size: number) => Math.min(Math.max(v, half), size - half)
  const x = clamp(surface.w / 2, banner.w / 2, surface.w)
  const y = clamp(surface.h * BANNER_DOWN[shape], banner.h / 2, surface.h)
  const inside = (v: number, half: number, size: number) => {
    const snapped = onGrid(v, pixel)
    return snapped - half < 0 || snapped + half > size ? v : snapped
  }
  return { x: inside(x, banner.w / 2, surface.w), y: inside(y, banner.h / 2, surface.h) }
}

/** A spark: its way out of the impact, how far it flies in pixels of the grid, its ink, when it flies. */
export interface Spark {
  dx: -1 | 0 | 1
  dy: -1 | 0 | 1
  reach: number
  ink: 'y' | 'p' | 'c'
  delay: number
}

/** The eight ways out of the impact, the diagonals and the way down shorter; each in fours, flown in four steps. */
const WAYS: readonly { dx: -1 | 0 | 1; dy: -1 | 0 | 1; reach: number }[] = [
  { dx: 0, dy: -1, reach: 12 },
  { dx: 1, dy: -1, reach: 8 },
  { dx: 1, dy: 0, reach: 12 },
  { dx: 1, dy: 1, reach: 8 },
  { dx: 0, dy: 1, reach: 8 },
  { dx: -1, dy: 1, reach: 8 },
  { dx: -1, dy: 0, reach: 12 },
  { dx: -1, dy: -1, reach: 8 },
]
const SPARK_INKS = ['y', 'p', 'c'] as const

/** The sparks of a strike: eight from each blow, in the coin's gold and the two neons. */
export function sparksOf(kind: StrikeKind): Spark[] {
  return impactsOf(kind).flatMap((delay, blow) =>
    WAYS.map((way, i) => ({ ...way, ink: SPARK_INKS[(i + blow) % SPARK_INKS.length], delay })),
  )
}

/** A length in screen pixels, rounded to whole pixels of the grid. */
export const onGrid = (length: number, pixel: number): number => Math.round(length / pixel) * pixel
