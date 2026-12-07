/**
 * The poker ambiance's table and counts (docs/DECOR.md): its rounded table with a padded
 * rail, the score of each side in stacks of chips, and the stake of the deal laid as a
 * pot. Pure: the drawing is `ambiances/poker/`.
 *
 * The figure written on a stack is what counts; the chips only show it at a glance.
 */
import { type BiddingState, highestBid, multiplier, outcome } from '../game/bidding'
import type { PlayerId } from '../game/players'
import { RULES } from '../game/rules'
import type { AmbianceTable } from './ambiances/kit'

/**
 * The casino's rounded table: its blocks well in from its broad corners, a line printed
 * inside its rim, and a padded rail more than twice as thick as the others, which keeps
 * clear of the line and of the names around the table.
 */
export const POKER_TABLE: AmbianceTable = {
  corner: 160,
  blockInset: 100,
  line: 20,
  rail: { outward: 8, inward: 12 },
}

/** The chips of the table, the largest first. */
export const CHIP_VALUES = [500, 100, 50, 10] as const
export type ChipValue = (typeof CHIP_VALUES)[number]

export interface ChipStack {
  value: ChipValue
  count: number
}

/** The chips of an amount, as few as possible, largest first; below ten, nothing. */
function chipsOf(amount: number): ChipValue[] {
  let rest = Math.max(0, Math.floor(amount / 10) * 10)
  const chips: ChipValue[] = []
  for (const value of CHIP_VALUES) {
    while (rest >= value) {
      chips.push(value)
      rest -= value
    }
  }
  return chips
}

/** A score in stacks, one per value of chip, the largest first. */
export function chipStacks(score: number): ChipStack[] {
  const chips = chipsOf(score)
  return CHIP_VALUES.map((value) => ({ value, count: chips.filter((c) => c === value).length })).filter(
    (s) => s.count > 0,
  )
}

/**
 * The pot: the stake of the contract in one pile, the largest chips at the bottom, laid
 * again at the coinche (two piles) and twice again at the surcoinche (four): the chips
 * added are seen, rather than the pile changing its chips.
 */
export function potPiles(value: number, times: 1 | 2 | 4): ChipValue[][] {
  return Array.from({ length: times }, () => chipsOf(value))
}

export interface Stake {
  value: number
  multiplier: 1 | 2 | 4
  taker: PlayerId
}

/**
 * The stake on the table: laid when the contract falls, or as soon as it is coinched (no
 * bid can top it any more, only a surcoinche); nothing while the bidding is open.
 */
export function stakeOf(state: BiddingState): Stake | null {
  const best = highestBid(state)
  if (!best) return null
  const times = multiplier(state)
  if (times === 1 && outcome(state).status !== 'contract') return null
  const value =
    best.kind === 'contract' ? best.value : best.kind === 'capot' ? RULES.capotValue : RULES.generaleValue
  return { value, multiplier: times, taker: best.player }
}
