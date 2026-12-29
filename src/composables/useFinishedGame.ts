/**
 * A finished game opened from the statistics: read back once per session, then shown in the
 * same "Partie" view as the game in progress, from the reader's team when they played it.
 * The analyses already kept show to everyone, and any signed-in device may run a missing one
 * and keep it. With the last one, the game gets its summary and enters "Qualité du jeu".
 */
import { computed, ref, shallowRef, watch } from 'vue'
import { type GameReadBack, ReadBackError, keepAnalysis, readGameBack } from '../firebase/readBack'
import type { JudgedCard } from '../game/cardAnalysis'
import { type GameSource, finishedSource, writerOf } from '../game/gameView'
import { DEFAULT_SEATING } from '../game/players'
import { analyzableDeals } from '../game/review'
import { RULES } from '../game/rules'
import { useSession } from '../stores/session'
import { keepSummary } from './useAnalysisSummaries'
import { useGameView } from './useGameView'

/** Where the reading stands; `refused`, `unfinished` and `failed` are said on screen. */
export type ReadBackStatus = 'reading' | 'ready' | ReadBackError['kind']

/** Nothing read yet: an empty game, never shown. */
const EMPTY: GameSource = {
  events: [],
  seating: DEFAULT_SEATING,
  dealer: DEFAULT_SEATING[1],
  target: RULES.target,
  blitz: false,
  us: 0,
  me: DEFAULT_SEATING[0],
}

export function useFinishedGame(code: () => string) {
  const session = useSession()
  const status = ref<ReadBackStatus>('reading')
  const read = shallowRef<GameReadBack | null>(null)
  /** The analyses read with the game, and those kept since from this device. */
  const analyses = shallowRef<ReadonlyMap<number, JudgedCard[]>>(new Map())

  async function load(): Promise<void> {
    const asked = code()
    status.value = 'reading'
    read.value = null
    try {
      const r = await readGameBack(asked)
      if (asked !== code()) return
      read.value = r
      analyses.value = new Map(r.analyses)
      status.value = 'ready'
    } catch (e) {
      if (asked !== code()) return
      status.value = e instanceof ReadBackError ? e.kind : 'failed'
    }
  }
  watch(code, () => void load(), { immediate: true })

  const source = computed<GameSource>(() =>
    read.value ? finishedSource(read.value.game, read.value.events, read.value.uid, session.playerId) : EMPTY,
  )
  /**
   * The name an analysis is kept under: the seat this device held, or else the player known
   * on this device. A finished game may be analysed from any signed-in device.
   */
  const writer = computed(() =>
    read.value
      ? (writerOf(read.value.game.seating, read.value.game.seats, read.value.uid) ??
        session.playerId ??
        'stats')
      : null,
  )
  const view = useGameView(() => source.value, {
    byDeal: analyses,
    keeper: computed(() => {
      const [game, by, analysed] = [read.value, writer.value, code()]
      if (!game || !by) return null
      return {
        code: analysed,
        has: (n) => game.analyses.has(n),
        keep: async (n, judged) => {
          await keepAnalysis(analysed, n, judged, by)
          // What was read now holds the analysis that is kept. The view may show another game.
          if (read.value === game) analyses.value = new Map(game.analyses)
          await keepSummary(analysed, analyzableDeals(game.events, game.game.seating), game.analyses)
        },
      }
    }),
  })

  return { status, view, retry: load }
}
