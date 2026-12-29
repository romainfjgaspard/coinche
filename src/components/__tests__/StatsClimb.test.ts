// @vitest-environment happy-dom
/**
 * The two blocks of tier bars, contracts and coinches: both draw the same cards, so that a
 * duo or a player is found at the same place in each.
 */
import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { BID_LEVELS } from '../../game/statsBidding'
import type { ClimbLine, TierCounts } from '../../game/statsGlobal'
import StatsClimb from '../StatsClimb.vue'

const tiers = (wins: number, losses: number): TierCounts => ({
  wins: BID_LEVELS.map((_, i) => (i === 0 ? wins : 0)),
  losses: BID_LEVELS.map((_, i) => (i === 0 ? losses : 0)),
})
const line = (wins: number, losses: number, more: Partial<ClimbLine> = {}): ClimbLine => ({
  ...tiers(wins, losses),
  loggedTakes: wins + losses,
  coinched: 0,
  coinchedMade: 0,
  surcoinches: 0,
  surcoinchesWon: 0,
  ...more,
})

const grids = vi.hoisted(() => ({
  climb: new Map<string, unknown>(),
  coinches: new Map<string, unknown>(),
  unlogged: 0,
}))
vi.mock('../../game/statsGlobal', async (original) => ({
  ...(await original<typeof import('../../game/statsGlobal')>()),
  tierGrids: () => grids,
  globalCalls: () => new Map(),
  playersOf: () => [],
}))

const ROWS = [
  { key: 'a', name: 'Coinchers' },
  { key: 'b', name: 'Quiet' },
  { key: 'c', name: 'Only coinched' },
  { key: 'd', name: 'Never played' },
]

/** The names on the cards of each block, and the whole text of each card. */
function blocksOf(): { names: string[]; cards: string[] }[] {
  const w = mount(StatsClimb, { props: { archives: [], rows: ROWS, kind: 'duo' } })
  return w.findAll('section').map((s) => {
    const cards = s.findAll('.rounded-lg')
    return { names: cards.map((c) => c.find('.truncate').text()), cards: cards.map((c) => c.text()) }
  })
}

describe('the cards of the coinches by tier', () => {
  grids.climb.set('a', line(3, 1))
  grids.climb.set('b', line(2, 2))
  grids.coinches.set('a', tiers(1, 1))
  // A duo that never took a contract, but laid a coinche.
  grids.coinches.set('c', tiers(0, 1))

  it('draws a card for whoever has one among the contracts, even without any coinche', () => {
    const [contracts, coinches] = blocksOf()
    expect(contracts.names).toEqual(['Coinchers', 'Quiet'])
    expect(coinches.names).toEqual(['Coinchers', 'Quiet', 'Only coinched'])
    expect(coinches.cards[1]).toContain('aucune coinche')
  })

  it('leaves out whoever has nothing in either block', () => {
    const [contracts, coinches] = blocksOf()
    expect(contracts.names).not.toContain('Never played')
    expect(coinches.names).not.toContain('Never played')
  })
})
