/**
 * The card-by-card analysis of many finished games, one after the other, from the global
 * stats: each deal not yet analysed is computed and kept (as from a game's own view), and a
 * game whose deals are all analysed gets its summary, which the global stats read.
 *
 * The summaries are shared (module level), read once per session. A run belongs to the
 * component that started it: leaving the page stops it, and the next run takes up where it
 * stopped, since every analysed deal is kept as soon as it is computed.
 */
import { ref } from 'vue'
import { type AnalysisSummary, readAnalysisSummaries, saveAnalysisSummary } from '../firebase/analyses'
import { keepAnalysis, readGameBack } from '../firebase/readBack'
import { analyzableDeals } from '../game/review'
import { tallyGame } from '../game/playQuality'
import type { JudgedCard } from '../game/cardAnalysis'
import type { PlayerId } from '../game/players'
import { useCardAnalysis } from './useCardAnalysis'

const summaries = ref<Map<string, AnalysisSummary> | null>(null)
let loading: Promise<void> | null = null

export interface BulkProgress {
  /** Rank of the game being analysed, from 1, and how many games the run covers */
  game: number
  games: number
  /** Rank of the deal being computed in that game, from 1, and how many are missing */
  deal: number
  deals: number
}

export function useBulkAnalysis() {
  const { done, total, launch } = useCardAnalysis()
  const running = ref(false)
  const stopAsked = ref(false)
  const progress = ref<BulkProgress | null>(null)
  /** Games that could not be read or analysed during the last run */
  const failed = ref<string[]>([])

  function loadSummaries(): Promise<void> {
    loading ??= readAnalysisSummaries()
      .then((list) => {
        summaries.value = new Map(list.map((s) => [s.code, s]))
      })
      .catch((e) => {
        console.warn('[analyses] bilans illisibles', e)
        summaries.value = new Map()
        loading = null
      })
    return loading
  }

  /** Analyses the games of `codes` that have no summary yet, keeping each deal as it goes. */
  async function run(codes: string[], by: PlayerId): Promise<void> {
    if (running.value) return
    await loadSummaries()
    const todo = codes.filter((code) => !summaries.value?.has(code))
    running.value = true
    stopAsked.value = false
    failed.value = []
    try {
      for (const [g, code] of todo.entries()) {
        if (stopAsked.value) break
        progress.value = { game: g + 1, games: todo.length, deal: 0, deals: 0 }
        try {
          const read = await readGameBack(code)
          const deals = analyzableDeals(read.events, read.game.seating)
          const missing = deals.filter((d) => !read.analyses.has(d.number))
          progress.value = { ...progress.value, deals: missing.length }
          for (const [i, d] of missing.entries()) {
            if (stopAsked.value) break
            progress.value = { ...progress.value, deal: i + 1 }
            const judged = await launch(d, read.game.seating)
            if (!judged) throw new Error(`donne ${d.number} non analysée`)
            await keepAnalysis(code, d.number, judged, by)
          }
          if (stopAsked.value) break
          const all = deals.map((d) => read.analyses.get(d.number)).filter((j): j is JudgedCard[] => !!j)
          if (all.length !== deals.length) throw new Error('analyses incomplètes')
          const kept = await saveAnalysisSummary({ code, players: tallyGame(all), deals: all.length })
          summaries.value = new Map(summaries.value).set(code, kept)
        } catch (e) {
          console.warn('[analyses] partie non analysée', code, e)
          failed.value = [...failed.value, code]
        }
      }
    } finally {
      running.value = false
      progress.value = null
    }
  }

  /** Stops after the deal being computed: it is kept, the next run starts from the next one. */
  function stop(): void {
    stopAsked.value = true
  }

  return {
    summaries,
    loadSummaries,
    run,
    stop,
    running,
    stopAsked,
    progress,
    failed,
    cards: done,
    cardsTotal: total,
  }
}
