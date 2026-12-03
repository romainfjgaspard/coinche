/**
 * The bars of the panache: two per player, at the opening and in support, drawn from the
 * group's median at the centre of a track, more daring to the right, more cautious to the
 * left. Pure: the component only lays them out.
 */
import type { Situation } from './statsBids'
import { type Panache, isMeasured } from './strength'

export interface PanacheBar {
  value: number | null
  /** The takes compared, written beside the bar, and those made */
  takes: number
  made: number
  /** Enough takes to draw the bar (`isMeasured`); otherwise « pas assez de prises » */
  measured: boolean
  /** Start and width on the track, in % of its width; the centre is at 50 */
  left: number
  width: number
}

export interface PanacheRow extends Record<Situation, PanacheBar> {
  player: string
}

/** The bars never fill the track for less than this many points: small gaps stay small. */
const LEAST_SCALE = 10

/**
 * One row per player with at least one compared take: first the players measured at the
 * opening, by their panache there, the most daring on top; then the others, in their
 * order. Both situations share one scale, set by the measured panaches only.
 */
export function panacheBars(
  players: { player: string; panache: Record<Situation, Panache> }[],
): PanacheRow[] {
  const shown = players.filter((j) => j.panache.opening.takes > 0 || j.panache.support.takes > 0)
  const measured = shown.flatMap((j) => [j.panache.opening, j.panache.support]).filter(isMeasured)
  const scale = Math.max(LEAST_SCALE, ...measured.map((p) => Math.abs(p.value!)))
  const bar = (p: Panache): PanacheBar => {
    const drawn = isMeasured(p)
    const width = drawn ? (Math.abs(p.value!) / scale) * 50 : 0
    return {
      value: p.value,
      takes: p.takes,
      made: p.made,
      measured: drawn,
      left: drawn && p.value! < 0 ? 50 - width : 50,
      width,
    }
  }
  const order = (j: (typeof shown)[number]) =>
    isMeasured(j.panache.opening) ? -j.panache.opening.value! : Number.MAX_VALUE
  return [...shown]
    .sort((a, b) => order(a) - order(b))
    .map((j) => ({ player: j.player, opening: bar(j.panache.opening), support: bar(j.panache.support) }))
}
