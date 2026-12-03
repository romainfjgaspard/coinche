import { describe, expect, it } from 'vitest'
import { readShowcaseAddress } from '../address'

describe('readShowcaseAddress', () => {
  it('reads the ambiance, the moment, the felt and the back', () => {
    expect(readShowcaseAddress('?vitrine=foyer&moment=coinche&felt=leopard&back=art-deco')).toEqual({
      ambiance: 'foyer',
      felt: 'leopard',
      back: 'art-deco',
      moment: 'coinche',
      players: 4,
      catalogue: false,
    })
  })

  it('shows the play of the card at the coinche table when the address says no more', () => {
    expect(readShowcaseAddress('?vitrine=classic')).toEqual({
      ambiance: 'classic',
      felt: null,
      back: null,
      moment: 'play',
      players: 4,
      catalogue: false,
    })
  })

  it('opens the enculette with players=3, without the moments it does not have', () => {
    expect(readShowcaseAddress('?vitrine=classic&players=3&moment=deal-end').players).toBe(3)
    expect(readShowcaseAddress('?vitrine=classic&players=3&moment=deal-end').moment).toBe('deal-end')
    expect(readShowcaseAddress('?vitrine=classic&players=3&moment=bidding').moment).toBe('play')
    expect(readShowcaseAddress('?vitrine=classic&players=3&moment=coinche').moment).toBe('play')
  })

  it('falls back to the play of the card on an unknown moment', () => {
    expect(readShowcaseAddress('?vitrine=poker&moment=dessert').moment).toBe('play')
  })

  it('opens the catalogue of every felt and every back with vitrine=catalogue', () => {
    expect(readShowcaseAddress('?vitrine=catalogue').catalogue).toBe(true)
    expect(readShowcaseAddress('?vitrine=classic&moment=lobby').catalogue).toBe(false)
  })
})
