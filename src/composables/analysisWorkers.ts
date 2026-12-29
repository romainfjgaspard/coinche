/**
 * The card-by-card analysis of one deal, shared between several workers: one per core of the
 * processor (one core is left to the page), six at most. The cards are dealt out one in N, so
 * that each worker gets its share of the first ones, the longest.
 *
 * It belongs to no screen: `useDealAnalysis` (the deals asked for one by one, or a game) and
 * `useBulkAnalysis` (many games) decide what runs, and when it stops.
 */
import { SAMPLES, SEED } from '../game/analysisMethod'
import type { JudgedCard } from '../game/cardAnalysis'
import type { ReviewedDeal } from '../game/review'
import type { Seating } from '../game/players'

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
    // Plain objects: a worker does not take Vue's reactive proxies.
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
          // Back in the order of the deal: trick after trick, card after card.
          const order = deal.tricks.flatMap((p) => p.cards.map((c) => c.card))
          settle(outcomes.flat().sort((a, b) => order.indexOf(a.card) - order.indexOf(b.card)))
        }
      }
      f.onerror = () => settle(null)
      f.postMessage({ ...raw, samples: SAMPLES, seed: SEED, only })
    }
  })
  return { result, cancel: () => settle(null) }
}
