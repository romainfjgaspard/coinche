// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { readStatsAddress, writeStatsAddress } from '../statsAddress'

const visit = (search: string): void => history.replaceState(null, '', `/coinche/${search}`)

beforeEach(() => visit(''))

describe('the page of the statistics in the address', () => {
  it('reads a page of all the games, and of the game in progress', () => {
    visit('?stats=toutes/joueurs')
    expect(readStatsAddress()).toEqual({ tab: 'global', view: 'players' })
    visit('?code=MSEV&stats=partie/jeu')
    expect(readStatsAddress()).toEqual({ tab: 'game', view: 'playing' })
  })

  it('reads a finished game opened from the Parties sub-tab, and its sub-tab', () => {
    visit('?stats=toutes/parties/KDVA/encheres')
    expect(readStatsAddress()).toEqual({
      tab: 'global',
      view: 'games',
      game: { code: 'KDVA', view: 'bidding' },
    })
    // Typed by hand: the code in small letters, no sub-tab.
    visit('?stats=toutes/parties/kdva')
    expect(readStatsAddress()?.game).toEqual({ code: 'KDVA', view: 'score' })
  })

  it('ignores a code that is not one, or a game outside the Parties sub-tab', () => {
    visit('?stats=toutes/parties/K1')
    expect(readStatsAddress()).toEqual({ tab: 'global', view: 'games' })
    visit('?stats=toutes/duos/KDVA/score')
    expect(readStatsAddress()).toEqual({ tab: 'global', view: 'duos' })
  })

  it('writes a readable address, and reads it back', () => {
    visit('?code=MSEV')
    writeStatsAddress({ tab: 'global', view: 'games', game: { code: 'KDVA', view: 'deals' } })
    expect(location.search).toBe('?code=MSEV&stats=toutes/parties/KDVA/donnes')
    expect(readStatsAddress()?.game).toEqual({ code: 'KDVA', view: 'deals' })
    writeStatsAddress({ tab: 'global', view: 'playing' })
    expect(location.search).toBe('?code=MSEV&stats=toutes/jeu')
    writeStatsAddress(null)
    expect(location.search).toBe('?code=MSEV')
  })

  it('opens the times of an earlier link in « Jeu », where they live now', () => {
    visit('?stats=toutes/temps')
    expect(readStatsAddress()).toEqual({ tab: 'global', view: 'playing' })
  })
})
