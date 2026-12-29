import { describe, expect, it } from 'vitest'
import {
  type FilterChoice,
  type Filtered,
  groupOf,
  keeps,
  offeredBy,
  selectionOf,
  toggled,
} from '../archiveFilter'

const CORE = ['romain', 'benel', 'viv', 'roux']
const game = (target?: number, extra: Partial<Filtered> = {}): Filtered => ({
  seating: CORE,
  bots: [],
  ...(target ? { target } : {}),
  ...extra,
})
const WITH_GUEST = { seating: ['romain', 'benel', 'viv', 'jean'] }
const WITH_BOT = { bots: ['bot-basic-1'] }
/** A fresh page: no button was touched. */
const UNTOUCHED: FilterChoice = { groups: null, targets: null, modes: null }
const keptAmong = (games: Filtered[], choice: Partial<FilterChoice> = {}): Filtered[] => {
  const selection = selectionOf(games, { ...UNTOUCHED, ...choice })
  return games.filter((a) => keeps(a, selection))
}

describe('who plays', () => {
  const core = game()
  const guest = game(1000, WITH_GUEST)
  const bot = game(1000, WITH_BOT)
  const both = game(1000, { ...WITH_GUEST, ...WITH_BOT })
  const games = [core, guest, bot, both]

  it('puts every game in exactly one group: a bot at the table comes before a guest', () => {
    expect(games.map(groupOf)).toEqual(['core', 'guests', 'bots', 'bots'])
  })

  it('reads an unfinished game without a seating from its players', () => {
    expect(groupOf({ players: CORE })).toBe('core')
    expect(groupOf({ players: { romain: {}, jean: {} } })).toBe('guests')
  })

  it('shows the core team alone by default, without its games with a bot', () => {
    expect(keptAmong(games)).toEqual([core])
  })

  it('adds up the groups turned on, down to none', () => {
    expect(keptAmong(games, { groups: ['core', 'guests'] })).toEqual([core, guest])
    expect(keptAmong(games, { groups: ['bots'] })).toEqual([bot, both])
    expect(keptAmong(games, { groups: ['core', 'guests', 'bots'] })).toEqual(games)
    expect(keptAmong(games, { groups: [] })).toEqual([])
  })

  it('shows every group played when the core team has no game of its own', () => {
    expect(keptAmong([guest, bot])).toEqual([guest, bot])
  })
})

describe('the target', () => {
  it('is the classic 1000 alone by default, a game without a target being in 1000', () => {
    const games = [game(500), game(), game(1000), game(2000)]
    expect(keptAmong(games)).toEqual([games[1], games[2]])
  })

  it('is every target played by the chosen players when none of their games is in 1000', () => {
    const games = [game(500), game(2000), game(1000, WITH_GUEST)]
    expect(keptAmong(games)).toEqual([games[0], games[1]])
    expect(selectionOf(games, UNTOUCHED).targets).toEqual([500, 2000])
  })

  it('gives way to the targets turned on by hand, even to none', () => {
    const games = [game(500), game(1000)]
    expect(keptAmong(games, { targets: [500] })).toEqual([games[0]])
    expect(keptAmong(games, { targets: [500, 1000] })).toEqual(games)
    expect(keptAmong(games, { targets: [] })).toEqual([])
  })
})

describe('the mode', () => {
  const normal = game()
  const blitz = game(1000, { blitz: true })

  it('is normal alone by default, and blitz when nothing else was played', () => {
    expect(keptAmong([normal, blitz])).toEqual([normal])
    expect(keptAmong([blitz, game(1000, WITH_GUEST)])).toEqual([blitz])
  })

  it('adds up like the others', () => {
    expect(keptAmong([normal, blitz], { modes: ['blitz'] })).toEqual([blitz])
    expect(keptAmong([normal, blitz], { modes: ['normal', 'blitz'] })).toEqual([normal, blitz])
  })
})

describe('the buttons offered', () => {
  it('are the values played, in a fixed order, and each setting counts every game once', () => {
    const games = [game(2000, WITH_BOT), game(), game(500), game(500, { ...WITH_GUEST, blitz: true })]
    expect(offeredBy(games)).toEqual({
      groups: [
        { value: 'core', count: 2 },
        { value: 'guests', count: 1 },
        { value: 'bots', count: 1 },
      ],
      targets: [
        { value: 500, count: 2 },
        { value: 1000, count: 1 },
        { value: 2000, count: 1 },
      ],
      modes: [
        { value: 'normal', count: 3 },
        { value: 'blitz', count: 1 },
      ],
    })
  })

  it('do not depend on what is turned on, so that a click moves none of them', () => {
    const games = [game(), game(500, WITH_BOT)]
    expect(offeredBy(games).targets.map((t) => t.value)).toEqual([500, 1000])
  })

  it('leave a setting with a single value out of the filter: there is no button to change it', () => {
    const games = [game(500), game(500)]
    expect(selectionOf(games, UNTOUCHED)).toEqual({ groups: null, targets: null, modes: null })
    const unfinished = game(1000, { ...WITH_BOT, blitz: true })
    expect(keeps(unfinished, selectionOf(games, UNTOUCHED))).toBe(true)
  })
})

describe('a click on a button', () => {
  it('turns its value on or off, the others as they were', () => {
    expect(toggled(['core'], 'bots')).toEqual(['core', 'bots'])
    expect(toggled(['core', 'bots'], 'core')).toEqual(['bots'])
    expect(toggled([1000], 1000)).toEqual([])
  })
})
