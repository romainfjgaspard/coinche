/**
 * The card-by-card analysis of many finished games, one after the other, from the global
 * stats: each deal not yet analysed is computed and kept (as from a game's own view), and a
 * game whose deals are all analysed gets its summary, which the global stats read.
 *
 * Everything lives at module level: a run goes on while the app stays open, whatever tab or
 * screen is shown, and every view sees where it is. Reloading the page stops it; the next
 * run takes up where it stopped, since every analysed deal is kept as soon as it is computed.
 */
import { computed, ref } from 'vue'
import { type AnalysisSummary, readAnalysisSummaries, saveAnalysisSummary } from '../firebase/analyses'
import { keepAnalysis, readGameBack } from '../firebase/readBack'
import { analyzableDeals } from '../game/review'
import { tallyGame } from '../game/playQuality'
import type { JudgedCard } from '../game/cardAnalysis'
import type { PlayerId } from '../game/players'
import { type DealRun, analyzeInWorkers } from './useCardAnalysis'

export interface BulkProgress {
  /** Rank of the game being analysed, from 1, and how many games the run covers */
  game: number
  games: number
  /** Rank of the deal being computed in that game, from 1, and how many are missing */
  deal: number
  deals: number
  /** Cards judged in that deal, out of its cards */
  cards: number
  cardsTotal: number
}

const summaries = ref<Map<string, AnalysisSummary> | null>(null)
let loading: Promise<void> | null = null
const running = ref(false)
const stopAsked = ref(false)
const progress = ref<BulkProgress | null>(null)
/** Games that could not be read or analysed during the last run */
const failed = ref<string[]>([])
/** Set when a run ends: how many games it summed up, and whether it was stopped */
const lastRun = ref<{ analysed: number; stopped: boolean } | null>(null)
let current: DealRun | null = null

/** How far the run is, in %: whole games done, plus the share of the game under way. */
const percent = computed(() => {
  const p = progress.value
  if (!p) return 0
  const inDeal = p.cardsTotal ? p.cards / p.cardsTotal : 0
  const inGame = p.deals ? (p.deal - 1 + inDeal) / p.deals : 0
  return (100 * (p.game - 1 + inGame)) / Math.max(1, p.games)
})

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
  running.value = true
  stopAsked.value = false
  failed.value = []
  lastRun.value = null
  let analysed = 0
  try {
    await loadSummaries()
    const todo = codes.filter((code) => !summaries.value?.has(code))
    for (const [g, code] of todo.entries()) {
      if (stopAsked.value) break
      progress.value = { game: g + 1, games: todo.length, deal: 0, deals: 0, cards: 0, cardsTotal: 0 }
      try {
        const read = await readGameBack(code)
        const deals = analyzableDeals(read.events, read.game.seating)
        const missing = deals.filter((d) => !read.analyses.has(d.number))
        progress.value = { ...progress.value, deals: missing.length }
        for (const [i, d] of missing.entries()) {
          if (stopAsked.value) break
          progress.value = { ...progress.value, deal: i + 1, cards: 0, cardsTotal: 0 }
          current = analyzeInWorkers(d, read.game.seating, (cards, cardsTotal) => {
            if (progress.value) progress.value = { ...progress.value, cards, cardsTotal }
          })
          const judged = await current.result
          current = null
          if (stopAsked.value && !judged) break
          if (!judged) throw new Error(`donne ${d.number} non analysée`)
          await keepAnalysis(code, d.number, judged, by)
        }
        if (stopAsked.value) break
        const all = deals.map((d) => read.analyses.get(d.number)).filter((j): j is JudgedCard[] => !!j)
        if (all.length !== deals.length) throw new Error('analyses incomplètes')
        const kept = await saveAnalysisSummary({ code, players: tallyGame(all), deals: all.length })
        summaries.value = new Map(summaries.value).set(code, kept)
        analysed += 1
      } catch (e) {
        console.warn('[analyses] partie non analysée', code, e)
        failed.value = [...failed.value, code]
      }
    }
  } finally {
    lastRun.value = { analysed, stopped: stopAsked.value }
    running.value = false
    progress.value = null
    current = null
  }
}

/** Stops at once: the deal being computed is dropped, every deal already done stays kept. */
function stop(): void {
  stopAsked.value = true
  current?.cancel()
}

export function useBulkAnalysis() {
  return { summaries, loadSummaries, run, stop, running, progress, percent, failed, lastRun }
}
