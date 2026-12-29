/**
 * The expert bot keeps to its time. The clock is a fake one, that only the solver moves on:
 * a hand too long to solve must not keep the table waiting.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { chooseCard } from '../bot'
import { type ExpertView, chooseExpertCard } from '../botExpert'
import type { Card } from '../cards'
import { DEFAULT_SEATING } from '../players'

const clock = vi.hoisted(() => ({ now: 0, solved: 0, cost: 0 }))
vi.mock('../solver', () => ({
  solve: ({ hands }: { hands: Card[][] }) => {
    clock.now += clock.cost
    clock.solved += 1
    // The seven of spades kept in hand is worth the most: the best card is never the reflex.
    return hands[0].includes('7s') ? 0 : 162
  },
}))

/** The taker leads his first card with the jack of trumps in hand: his reflex is to draw trumps. */
const view: ExpertView = {
  me: DEFAULT_SEATING[0],
  seating: DEFAULT_SEATING,
  hand: ['Jh', '9h', 'Ah', '8h', '7s', '8c', '9d', 'Qd'],
  trump: 'h',
  taker: DEFAULT_SEATING[0],
  current: [],
  completed: [],
  contract: { value: 90, capot: false, generale: false },
  beloteDeclared: null,
}
const reflex = chooseCard(view, view.hand)

describe('the time of the expert bot', () => {
  beforeEach(() => {
    Object.assign(clock, { now: 0, solved: 0, cost: 0 })
    vi.spyOn(Date, 'now').mockImplementation(() => clock.now)
  })

  it('stops as soon as it is up, in the middle of a layout too', () => {
    clock.cost = 200
    chooseExpertCard(view, view.hand, { budgetMs: 500 })
    expect(clock.solved).toBeLessThanOrEqual(3)
  })

  it('plays like the simple bot when it had no time to judge', () => {
    clock.cost = 200
    expect(chooseExpertCard(view, view.hand, { budgetMs: 500 })).toBe(reflex)
  })

  it('plays the best card when it had', () => {
    clock.cost = 1
    expect(reflex).not.toBe('7s')
    expect(chooseExpertCard(view, view.hand, { budgetMs: 500 })).toBe('7s')
  })
})
