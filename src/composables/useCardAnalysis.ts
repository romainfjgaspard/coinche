/**
 * L'analyse carte par carte d'une donne, répartie entre plusieurs fils : un par cœur du
 * processeur (un de laissé libre pour la page), dans la limite de six. Les cartes sont
 * distribuées une sur N, pour que chaque fil ait sa part des premières, les plus longues.
 *
 * `analyzeInWorkers` runs one deal outside any component (the analysis of all the games
 * outlives the page that started it); `useCardAnalysis` wraps it for a component, which
 * stops its analysis when it goes away.
 */
import { onBeforeUnmount, ref } from 'vue'
import type { JudgedCard } from '../game/cardAnalysis'
import type { ReviewedDeal } from '../game/review'
import type { Seating } from '../game/players'

/** Tirages par carte : assez pour que le jugement ne soit pas du bruit. */
export const SAMPLES = 40

/** A deal being analysed: its outcome (null when it failed or was cancelled), and how to stop it. */
export interface DealRun {
  result: Promise<JudgedCard[] | null>
  cancel: () => void
}

/** Analyses one deal in workers; `onProgress` gets the cards judged so far, out of `total`. */
export function analyzeInWorkers(
  deal: ReviewedDeal,
  seating: Seating,
  onProgress: (done: number, total: number) => void = () => {},
): DealRun {
  let workers: Worker[] = []
  let settle: (judged: JudgedCard[] | null) => void = () => {}
  const halt = (): void => {
    for (const f of workers) f.terminate()
    workers = []
  }
  const result = new Promise<JudgedCard[] | null>((finished) => {
    settle = (judged) => {
      halt()
      settle = () => {}
      finished(judged)
    }
    const cardCount = deal.tricks.reduce((n, p) => n + p.cards.length, 0)
    onProgress(0, cardCount)
    const n = Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4) - 1))
    const outcomes: JudgedCard[][] = []
    const advancement = new Array<number>(n).fill(0)
    // Des objets simples : un fil ne reçoit pas les proxys réactifs de Vue.
    const raw = JSON.parse(JSON.stringify({ deal, seating })) as { deal: ReviewedDeal; seating: Seating }
    for (let i = 0; i < n; i++) {
      const only = [...Array(cardCount).keys()].filter((k) => k % n === i)
      const f = new Worker(new URL('../game/cardAnalysis.worker.ts', import.meta.url), { type: 'module' })
      workers.push(f)
      f.onmessage = (
        e: MessageEvent<{ type: 'progress'; done: number } | { type: 'done'; judged: JudgedCard[] }>,
      ) => {
        if (e.data.type === 'progress') {
          advancement[i] = e.data.done
          onProgress(
            advancement.reduce((a, b) => a + b, 0),
            cardCount,
          )
          return
        }
        outcomes.push(e.data.judged)
        f.terminate()
        if (outcomes.length === n) {
          // Remises dans l'ordre de la donne : pli, puis ordre de pose.
          const order = deal.tricks.flatMap((p) => p.cards.map((c) => c.card))
          settle(outcomes.flat().sort((a, b) => order.indexOf(a.card) - order.indexOf(b.card)))
        }
      }
      f.onerror = () => settle(null)
      f.postMessage({ ...raw, samples: SAMPLES, seed: 1, only })
    }
  })
  return { result, cancel: () => settle(null) }
}

export function useCardAnalysis() {
  const judged = ref<JudgedCard[] | null>(null)
  const pendingAction = ref(false)
  const done = ref(0)
  const total = ref(0)
  const error = ref<string | null>(null)
  let current: DealRun | null = null
  /** Gone with its component: no new analysis starts, the one under way stops. */
  let unmounted = false

  onBeforeUnmount(() => {
    unmounted = true
    current?.cancel()
  })

  async function launch(deal: ReviewedDeal, seating: Seating): Promise<JudgedCard[] | null> {
    if (pendingAction.value || unmounted) return null
    pendingAction.value = true
    error.value = null
    judged.value = null
    current = analyzeInWorkers(deal, seating, (d, t) => {
      done.value = d
      total.value = t
    })
    const outcome = await current.result
    current = null
    pendingAction.value = false
    if (outcome) judged.value = outcome
    else error.value = 'L’analyse a échoué.'
    return outcome
  }

  return { judged, pendingAction, done, total, error, launch }
}
