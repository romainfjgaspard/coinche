import { describe, expect, it } from 'vitest'
import { readShowcaseAddress } from '../address'

describe('readShowcaseAddress', () => {
  it('reads the ambiance, the moment, the felt, the edge, the deck and the back', () => {
    expect(
      readShowcaseAddress(
        '?vitrine=foyer&moment=coinche&felt=burgundy&edge=oak&deck=presidentiel&back=art-deco',
      ),
    ).toEqual({
      ambiance: 'foyer',
      felt: 'burgundy',
      edge: 'oak',
      deck: 'presidentiel',
      back: 'art-deco',
      moment: 'coinche',
      players: 4,
      catalogue: false,
      then: null,
      strike: null,
    })
  })

  it('shows the play of the card at the coinche table when the address says no more', () => {
    expect(readShowcaseAddress('?vitrine=classic')).toEqual({
      ambiance: 'classic',
      felt: null,
      edge: null,
      deck: null,
      back: null,
      moment: 'play',
      players: 4,
      catalogue: false,
      then: null,
      strike: null,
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

  it('reads a change to play out (then=), at the coinche table only', () => {
    expect(readShowcaseAddress('?vitrine=poker&then=deal-end').then).toBe('deal-end')
    expect(readShowcaseAddress('?vitrine=foyer&then=next-deal').then).toBe('next-deal')
    expect(readShowcaseAddress('?vitrine=poker&then=dessert').then).toBeNull()
    expect(readShowcaseAddress('?vitrine=poker&then=deal-end&players=3').then).toBeNull()
  })

  it('reads the changes the foyer reacts to: a contract that falls, the end of the game', () => {
    expect(readShowcaseAddress('?vitrine=foyer&then=fall').then).toBe('fall')
    expect(readShowcaseAddress('?vitrine=foyer&then=game-end').then).toBe('game-end')
  })

  it('plays the end of the game at the enculette too, and no other change', () => {
    expect(readShowcaseAddress('?vitrine=foyer&then=game-end&players=3').then).toBe('game-end')
    expect(readShowcaseAddress('?vitrine=foyer&then=coinche&players=3').then).toBeNull()
  })

  it('reads a strike to play again (strike=), at the coinche table only', () => {
    expect(readShowcaseAddress('?vitrine=foyer&moment=coinche&strike=coinche').strike).toBe('coinche')
    expect(readShowcaseAddress('?vitrine=foyer&moment=coinche&strike=surcoinche').strike).toBe('surcoinche')
    expect(readShowcaseAddress('?vitrine=foyer&strike=bam').strike).toBeNull()
    expect(readShowcaseAddress('?vitrine=foyer&strike=coinche&players=3').strike).toBeNull()
  })
})
