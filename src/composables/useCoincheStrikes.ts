/**
 * Plays the coinche's strike on this screen when a coinche or a surcoinche arrives in the
 * game's journal (docs/DECOR.md): the detector compares each state of the table with the
 * one before it (`coincheStrikes.ts`), the fist comes from the seat of the one who spoke.
 * Nothing is written. A screen in the background plays nothing, and takes the state it
 * finds on its return as already seen.
 */
import { watch } from 'vue'
import { newCalls, wordsState, type WordsState } from '../decor/coincheStrikes'
import type { Seat } from '../decor/tableScene'
import type { PlayerId } from '../game/players'
import { useSession } from '../stores/session'
import { useStrike } from '../stores/strike'

export function useCoincheStrikes(seatOf: (player: PlayerId) => Seat): void {
  const session = useSession()
  const strike = useStrike()
  let seen: WordsState | null = null
  watch(
    () => wordsState({ game: session.code, phase: session.game?.phase ?? 'lobby', events: session.events }),
    (now) => {
      const calls = newCalls(seen, now)
      seen = now
      // A surcoinche comes after its coinche: the strongest call is the last one.
      const call = calls.at(-1)
      if (!call || document.visibilityState === 'hidden') return
      strike.play(call.kind, seatOf(call.player))
    },
    { immediate: true },
  )
}
