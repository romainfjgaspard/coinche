/**
 * The card-by-card analyses asked for from the review of a deal or from the view of a game,
 * done one after the other: two at once would only slow each other down.
 *
 * Everything lives at module level: an analysis goes on while the player goes back to the
 * table, opens another screen or another game, and is kept in the game it was asked for.
 * Every view of that game sees where it is. Reloading the page stops it.
 */
import { reactive, shallowReactive } from 'vue'
import type { JudgedCard } from '../game/cardAnalysis'
import type { Seating } from '../game/players'
import type { ReviewedDeal } from '../game/review'
import { type DealRun, analyzeInWorkers } from './analysisWorkers'
import type { AnalysisKeeper } from './useGameView'

/**
 * Where the analysis of a deal is. One that is kept stays here: a view of the game read before
 * that finds it.
 */
export interface DealTask {
  deal: number
  state: 'waiting' | 'computing' | 'keeping' | 'kept' | 'notComputed' | 'notKept'
  /** Cards judged, out of the cards of the deal */
  done: number
  total: number
  /** What was computed: it shows before it is kept, and is not computed again to be kept */
  judged: JudgedCard[] | null
  /** Why it could not be kept; stays while it is tried again */
  error: unknown
}

/** The deals of a game asked for since it last had none under way: how many, how many are over. */
interface Round {
  asked: number
  over: number
}

interface Job {
  key: string
  deal: ReviewedDeal
  seating: Seating
  keeper: AnalysisKeeper
}

const tasks = shallowReactive(new Map<string, DealTask>())
const rounds = reactive(new Map<string, Round>())
/** The jobs to do, the one under way first */
let queue: Job[] = []
let working = false
let current: DealRun | null = null

const keyOf = (code: string, deal: number): string => `${code}|${deal}`
const underWay = (t: DealTask | undefined): boolean =>
  t?.state === 'waiting' || t?.state === 'computing' || t?.state === 'keeping'

function update(job: Job, change: Partial<DealTask>): void {
  tasks.set(job.key, { ...tasks.get(job.key)!, ...change })
}

/** Takes these jobs off the list. A game with none left ends its round. */
function remove(gone: readonly Job[]): void {
  queue = queue.filter((j) => !gone.includes(j))
  for (const { keeper } of gone) {
    const round = rounds.get(keeper.code)
    if (round) round.over += 1
    if (!queue.some((j) => j.keeper.code === keeper.code)) rounds.delete(keeper.code)
  }
}

/** Drops jobs before their end: their deals can be asked for again. */
function drop(jobs: readonly Job[]): void {
  for (const j of jobs) tasks.delete(j.key)
  remove(jobs)
}

async function analyse(job: Job): Promise<void> {
  const { deal, seating, keeper } = job
  let judged = tasks.get(job.key)!.judged
  if (!judged) {
    // Another player may have analysed it while it waited.
    if (keeper.has(deal.number)) return void tasks.delete(job.key)
    update(job, { state: 'computing' })
    current = analyzeInWorkers(deal, seating, (done, total) => {
      if (queue.includes(job)) update(job, { done, total })
    })
    judged = await current.result.catch(() => null)
    current = null
    // Stopped meanwhile: the deal may even have been asked for again.
    if (!queue.includes(job)) return
    if (!judged) return update(job, { state: 'notComputed' })
  }
  update(job, { state: 'keeping', judged })
  try {
    await keeper.keep(deal.number, judged)
    if (queue.includes(job)) update(job, { state: 'kept', error: null })
  } catch (error) {
    console.warn('[analyses] non gardée', keeper.code, deal.number, error)
    if (!queue.includes(job)) return
    update(job, { state: 'notKept', error })
    // The next deals of the game would be computed for nothing: they would not be kept either.
    drop(queue.filter((j) => j !== job && j.keeper.code === keeper.code))
  }
}

async function work(): Promise<void> {
  if (working) return
  working = true
  while (queue.length) {
    const job = queue[0]
    await analyse(job)
    if (queue.includes(job)) remove([job])
  }
  working = false
}

/**
 * Asks for the analysis of these deals of a game, after those already asked for. One computed
 * but not kept is only kept again.
 */
function ask(keeper: AnalysisKeeper, seating: Seating, deals: readonly ReviewedDeal[]): void {
  for (const deal of deals) {
    const key = keyOf(keeper.code, deal.number)
    const known = tasks.get(key)
    if (underWay(known) || known?.state === 'kept') continue
    const { judged, error } = known ?? { judged: null, error: null }
    tasks.set(key, { deal: deal.number, state: 'waiting', done: 0, total: 0, judged, error })
    queue.push({ key, deal, seating, keeper })
    const round = rounds.get(keeper.code)
    if (round) round.asked += 1
    else rounds.set(keeper.code, { asked: 1, over: 0 })
  }
  void work()
}

/** Stops the analyses of a game, or of one of its deals: what is already kept stays kept. */
function stop(code: string, deal?: number): void {
  const jobs = queue.filter((j) => j.keeper.code === code && (deal ?? j.deal.number) === j.deal.number)
  const computing = jobs.includes(queue[0])
  drop(jobs)
  if (computing) current?.cancel()
}

/** The analysis of a deal; null when it was not asked for on this device, or was stopped. */
const taskOf = (code: string, deal: number): DealTask | null => tasks.get(keyOf(code, deal)) ?? null

/** The analyses of a game asked for on this device, in the order of the deals. */
const tasksOf = (code: string): DealTask[] =>
  [...tasks].flatMap(([key, t]) => (key === keyOf(code, t.deal) ? [t] : [])).sort((a, b) => a.deal - b.deal)

/** How far the analyses of a game are; null when none is under way. */
const roundOf = (code: string): Readonly<Round> | null => rounds.get(code) ?? null

export function useDealAnalysis() {
  return { ask, stop, taskOf, tasksOf, roundOf, underWay }
}
