import { describe, expect, it } from 'vitest'
import type { GameEvent, NewEvent } from '../../game/events'
import { type WordsState, newCalls, wordsState } from '../coincheStrikes'

/** A journal numbered as the database would, one event at a time. */
function journal() {
  const events: GameEvent[] = []
  const add = (e: NewEvent): GameEvent[] => {
    events.push({ ...e, seq: events.length + 1, at: 0 } as GameEvent)
    return [...events]
  }
  return { events, add }
}

const contract = (player: string, value = 80) =>
  ({ type: 'bid', player, round: 1, entry: { kind: 'contract', player, value, suit: 'h' } }) as NewEvent
const pass = (player: string) =>
  ({ type: 'bid', player, round: 1, entry: { kind: 'pass', player } }) as NewEvent

/** A deal up to Roux's coinche of my 80, then the states that follow it. */
function coinchedDeal() {
  const j = journal()
  j.add({ type: 'deal_started', dealNumber: 5, dealer: 'roux', cut: 16 })
  j.add(contract('romain'))
  j.add(pass('benel'))
  const beforeCoinche = j.add(pass('viv'))
  const coinched = j.add({ type: 'coinche', player: 'roux' })
  return { j, beforeCoinche, coinched }
}

const state = (events: GameEvent[], phase = 'bidding', game: string | null = 'ABCD'): WordsState =>
  wordsState({ game, phase, events })

describe('newCalls', () => {
  it('finds the coinche that arrives between two states, and who said it', () => {
    const { beforeCoinche, coinched } = coinchedDeal()
    expect(newCalls(state(beforeCoinche), state(coinched))).toEqual([
      { kind: 'coinche', player: 'roux', seq: 5 },
    ])
  })

  it('finds the surcoinche that answers it, and only it', () => {
    const { j, coinched } = coinchedDeal()
    const surcoinched = j.add({ type: 'surcoinche', player: 'romain' })
    expect(newCalls(state(coinched), state(surcoinched))).toEqual([
      { kind: 'surcoinche', player: 'romain', seq: 6 },
    ])
  })

  it('finds both when the coinche and the surcoinche arrive together', () => {
    const { j, beforeCoinche } = coinchedDeal()
    const surcoinched = j.add({ type: 'surcoinche', player: 'romain' })
    expect(newCalls(state(beforeCoinche), state(surcoinched, 'playing')).map((c) => c.kind)).toEqual([
      'coinche',
      'surcoinche',
    ])
  })

  it('never plays at the first state seen: a game loaded already coinched', () => {
    const { coinched } = coinchedDeal()
    expect(newCalls(null, state(coinched))).toEqual([])
  })

  it('finds nothing new when the state moves on without a call', () => {
    const { j, coinched } = coinchedDeal()
    const contractSet = j.add({
      type: 'contract_set',
      taker: 'romain',
      value: 80,
      trump: 'h',
      multiplier: 2,
      capot: false,
      generale: false,
    })
    expect(newCalls(state(coinched), state(coinched))).toEqual([])
    expect(newCalls(state(coinched), state(contractSet, 'playing'))).toEqual([])
  })

  it('never plays a coinche taken back, nor one that arrives with its undoing', () => {
    const { j, beforeCoinche, coinched } = coinchedDeal()
    j.add({ type: 'undo_requested', player: 'roux', bidSeq: 5 })
    j.add({ type: 'undo_answered', player: 'romain', accept: true })
    j.add({ type: 'undo_answered', player: 'benel', accept: true })
    const undone = j.add({ type: 'bid_undone', of: 'roux', by: 'viv', bidSeq: 5 })
    expect(newCalls(state(coinched), state(undone))).toEqual([])
    expect(newCalls(state(beforeCoinche), state(undone))).toEqual([])
  })

  it('plays a new coinche said after one taken back', () => {
    const { j } = coinchedDeal()
    j.add({ type: 'undo_requested', player: 'roux', bidSeq: 5 })
    const undone = j.add({ type: 'bid_undone', of: 'roux', by: 'viv', bidSeq: 5 })
    const again = j.add({ type: 'coinche', player: 'benel' })
    expect(newCalls(state(undone), state(again))).toEqual([{ kind: 'coinche', player: 'benel', seq: 8 }])
  })

  it('never plays the calls a screen catches up on once the cards are being played (a reconnection)', () => {
    const { j, beforeCoinche } = coinchedDeal()
    j.add({
      type: 'contract_set',
      taker: 'romain',
      value: 80,
      trump: 'h',
      multiplier: 2,
      capot: false,
      generale: false,
    })
    const played = j.add({ type: 'card_played', player: 'romain', card: 'Jh', trickNumber: 1, position: 0 })
    expect(newCalls(state(beforeCoinche), state(played, 'playing'))).toEqual([])
  })

  it('never plays when the screen moves to another game', () => {
    const { beforeCoinche, coinched } = coinchedDeal()
    expect(newCalls(state(beforeCoinche, 'bidding', 'ABCD'), state(coinched, 'bidding', 'EFGH'))).toEqual([])
  })

  it('never plays in a game that is over: it is read again, not played', () => {
    const { beforeCoinche, coinched } = coinchedDeal()
    expect(newCalls(state(beforeCoinche, 'finished'), state(coinched, 'finished'))).toEqual([])
    expect(newCalls(state(beforeCoinche), state(coinched, 'cancelled'))).toEqual([])
  })

  it('plays the coinche of the next deal, not those of the deals before', () => {
    const { j, coinched } = coinchedDeal()
    j.add({ type: 'deal_started', dealNumber: 6, dealer: 'romain', cut: 9 })
    j.add(contract('benel', 90))
    const nextDeal = j.add(pass('viv'))
    const coinchedAgain = j.add({ type: 'coinche', player: 'viv' })
    expect(newCalls(state(coinched), state(nextDeal))).toEqual([])
    expect(newCalls(state(nextDeal), state(coinchedAgain))).toEqual([
      { kind: 'coinche', player: 'viv', seq: 9 },
    ])
  })
})
