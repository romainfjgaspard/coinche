/**
 * The summaries of the analysed games, which the "Qualité du jeu" table adds up. They are
 * shared by the whole app: the summary of a game is written as soon as its last deal is
 * analysed, wherever that happens (the game's own view, the table once the game is finished,
 * the analysis of many games), and the game enters the table without anything read again.
 */
import { ref } from 'vue'
import { type AnalysisSummary, readAnalysisSummaries, saveAnalysisSummary } from '../firebase/analyses'
import type { JudgedCard } from '../game/cardAnalysis'
import { summarizeGame } from '../game/playQuality'

/** By game code; null until they are read. */
const summaries = ref<Map<string, AnalysisSummary> | null>(null)
let loading: Promise<void> | null = null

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

/** Every deal of the game is analysed and kept, but its summary could not be. */
class SummaryNotKept extends Error {}

/**
 * Keeps the summary of a finished game once each of its analysable deals has an analysis.
 * Returns whether the game is summed up: false as long as a deal is missing. Rejects with
 * `SummaryNotKept` when the summary could not be kept.
 */
async function keepSummary(
  code: string,
  deals: readonly { number: number }[],
  analyses: ReadonlyMap<number, JudgedCard[]>,
): Promise<boolean> {
  if (summaries.value?.has(code)) return true
  const summary = summarizeGame(
    deals.map((d) => d.number),
    analyses,
  )
  if (!summary) return false
  const kept = await saveAnalysisSummary({ code, ...summary }).catch((e) => {
    console.warn('[analyses] bilan non gardé', code, e)
    throw new SummaryNotKept(code)
  })
  // Summaries being read were perhaps read before this one was written: it is added after.
  await loading
  if (summaries.value) summaries.value = new Map(summaries.value).set(code, kept)
  return true
}

/** What the screen says when an analysis, or the summary of its game, could not be kept. */
const notKeptText = (e: unknown): string =>
  e instanceof SummaryNotKept
    ? 'Toutes les donnes sont analysées et gardées, mais pas le bilan de la partie : pour qu’elle entre dans « Qualité du jeu », relancer l’analyse depuis l’onglet Joueurs, sans rien à recalculer.'
    : 'L’analyse n’a pas pu être gardée : vérifier la connexion, puis réessayer.'

export { SummaryNotKept, keepSummary, loadSummaries, notKeptText, summaries }
