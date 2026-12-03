/**
 * When the coinche strikes the table (docs/DECOR.md): the coinches and surcoinches a
 * screen sees arrive, between two states of the game's journal. Each screen plays the
 * strike when it sees a call it had not seen yet; nothing is written for it, everything
 * comes from the words already in the journal. Pure.
 *
 * A screen never plays a call it finds on its first look at a game (a game loaded already
 * coinched), a call it catches up on once the cards are being played (a screen back from a
 * lost connection), a call of a game that is over (read again, not played), nor a call
 * taken back by a vote: the journal it reads leaves those out.
 */
import type { GameEvent } from '../game/events'
import type { PlayerId } from '../game/players'
import { currentDeal, withoutUndone } from '../game/replay'

/** A coinche or a surcoinche, said by a player, at its number in the journal. */
export interface Call {
  kind: 'coinche' | 'surcoinche'
  player: PlayerId
  seq: number
}

/** What the detector keeps of one state of the game. */
export interface WordsState {
  game: string | null
  /** Over or cancelled: whatever arrives is read again, never played. */
  over: boolean
  /** The highest number of the journal seen. */
  lastSeq: number
  /** The calls standing in the current deal, in the order they were said. */
  calls: Call[]
  /** The deal has moved past its words: a card is played, or the deal is counted. */
  settled: boolean
}

export function wordsState(input: { game: string | null; phase: string; events: GameEvent[] }): WordsState {
  const deal = withoutUndone(currentDeal(input.events))
  const calls: Call[] = []
  for (const e of deal) {
    if (e.type === 'coinche' || e.type === 'surcoinche')
      calls.push({ kind: e.type, player: e.player, seq: e.seq })
  }
  return {
    game: input.game,
    over: input.phase === 'finished' || input.phase === 'cancelled',
    lastSeq: input.events.reduce((most, e) => Math.max(most, e.seq), 0),
    calls,
    settled: deal.some((e) => e.type === 'card_played' || e.type === 'deal_done'),
  }
}

/** The calls of `after` that `before` had not seen, and that are still to be played. */
export function newCalls(before: WordsState | null, after: WordsState): Call[] {
  if (!before || before.game !== after.game || after.over || after.settled) return []
  return after.calls.filter((c) => c.seq > before.lastSeq)
}
