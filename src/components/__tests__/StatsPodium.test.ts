// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import type { Line } from '../../game/statsGlobal'
import StatsPodium from '../StatsPodium.vue'

/** Only what the podium reads of a line of the table. */
const line = (l: Partial<Line>): Line =>
  ({ games: 0, won: 0, deals: 0, takes: 0, made: 0, scoredPoints: 0, conceded: 0, ...l }) as Line

describe('the podium of the players', () => {
  const rows = [
    { key: 'viv', name: 'Viv', line: line({ games: 4, won: 3, deals: 40, takes: 10, made: 7 }) },
    { key: 'roux', name: 'Roux', line: line({ games: 1, won: 0, deals: 9, takes: 0, made: 0 }) },
  ]
  const cards = mount(StatsPodium, { props: { rows, kind: 'player' } })
    .findAll('.rounded-xl')
    .map((c) => c.text())

  it('writes the share of contracts made on the takes', () => {
    expect(cards[0]).toContain('Viv')
    expect(cards[0]).toContain('70 % de contrats tenus')
  })

  it('writes a dash, not « 0 % », for a player who never took', () => {
    expect(cards[1]).toContain('Roux')
    expect(cards[1]).toContain('— de contrats tenus')
    expect(cards[1]).not.toContain('0 % de contrats tenus')
  })
})
