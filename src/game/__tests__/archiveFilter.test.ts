import { describe, expect, it } from 'vitest'
import { type FilterChoice, type Filtered, keeps, playedTargets, shownTargetsOf } from '../archiveFilter'

const CORE = ['romain', 'benel', 'viv', 'roux']
const game = (target?: number, extra: Partial<Filtered> = {}): Filtered => ({
  seating: CORE,
  bots: [],
  ...(target ? { target } : {}),
  ...extra,
})
/** The choice a fresh page opens on: core team, without bot, normal games, no target ticked by hand. */
const DEFAULT: FilterChoice = {
  scope: 'core',
  withBots: false,
  withoutBots: true,
  targets: null,
  withNormal: true,
  withBlitz: false,
}
const keptAmong = (games: Filtered[], choice: FilterChoice = DEFAULT): Filtered[] => {
  const played = playedTargets(games.filter((a) => keeps(a, { ...choice, targets: [] }, [])))
  return games.filter((a) => keeps(a, choice, played))
}

describe('the targets shown by default', () => {
  it('are the classic 1000 alone when the selection has games in 1000', () => {
    expect(shownTargetsOf([500, 1000, 2000], null)).toEqual([1000])
    const games = [game(500), game(), game(1000), game(2000)]
    expect(keptAmong(games)).toEqual([games[1], games[2]])
  })

  it('are every target played when no game of the selection is in 1000', () => {
    expect(shownTargetsOf([500, 2000], null)).toEqual([500, 2000])
    const games = [game(500), game(2000), game(500)]
    expect(keptAmong(games)).toEqual(games)
  })

  it('give way to the targets ticked by hand, even to none', () => {
    expect(shownTargetsOf([500, 2000], [2000])).toEqual([2000])
    expect(shownTargetsOf([500, 1000], [])).toEqual([])
    const games = [game(500), game(2000)]
    expect(keptAmong(games, { ...DEFAULT, targets: [2000] })).toEqual([games[1]])
    expect(keptAmong(games, { ...DEFAULT, targets: [] })).toEqual([])
  })

  it('do not filter when a single target was played: there is no chip to choose it', () => {
    const games = [game(500), game(500)]
    expect(keptAmong(games)).toEqual(games)
    expect(keptAmong(games, { ...DEFAULT, targets: [1000] })).toEqual(games)
  })
})

describe('the targets played', () => {
  it('are counted on the games of the chosen players, in ascending order', () => {
    const games = [game(2000), game(), game(500), game(500)]
    expect(playedTargets(games)).toEqual([500, 1000, 2000])
  })
})

describe('the other switches', () => {
  it('keep the games with or without bot, normal or blitz, of the core team or of everybody', () => {
    const withBot = game(1000, { bots: ['bot-basic-1'] })
    const blitz = game(1000, { blitz: true })
    const guest = game(1000, { seating: ['romain', 'benel', 'viv', 'jean'] })
    const plain = game(1000)
    const games = [withBot, blitz, guest, plain]
    expect(keptAmong(games)).toEqual([plain])
    expect(keptAmong(games, { ...DEFAULT, withBots: true })).toEqual([withBot, plain])
    expect(keptAmong(games, { ...DEFAULT, withBlitz: true, withNormal: false })).toEqual([blitz])
    expect(keptAmong(games, { ...DEFAULT, scope: 'all' })).toEqual([guest, plain])
  })
})
