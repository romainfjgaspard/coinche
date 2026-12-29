/**
 * The "Partie" view of the statistics, built from a source: the game in progress (the
 * session) or a finished game read back. Every figure of the four sub-tabs (Score, Enchères,
 * Jeu, Donnes) derives from the source here, so both games show the same thing, and the game
 * in progress stays live: an event arrives, the figures move.
 *
 * The view is provided by the screen that shows a game and injected by its components; a
 * component shown outside the statistics (the review of a deal at the table) falls back on
 * the game in progress.
 */
import { type InjectionKey, type Ref, computed, effectScope, inject, provide, ref } from 'vue'
import { dealLogOf } from '../game/archive'
import type { JudgedCard } from '../game/cardAnalysis'
import { finesseTallies, finessesOfGame } from '../game/finesses'
import { type GameSource, tableOrder } from '../game/gameView'
import { deals, momentum, runningScores, takeOutcomes, tallies, thinkTimes } from '../game/stats'
import { bidDistribution, bidGaps, timesByPlayer } from '../game/statsBidding'
import { biddingOf, laidCoinches, takesByTier, teamBidding as teamBiddingOf } from '../game/statsBids'
import { DEFAULT_SEATING, type PlayerId, teamOfPlayer } from '../game/players'
import { analyzableDeals } from '../game/review'
import { RULES } from '../game/rules'
import { useSession } from '../stores/session'
import { gameColors } from './playerColors'
import { keepSummary } from './useAnalysisSummaries'

/**
 * What keeps the analyses of one game, whatever the screen shows by the time one is computed:
 * the player may have closed the view, or sat at another table.
 */
export interface AnalysisKeeper {
  /** The game they belong to */
  code: string
  /** The deal already has its analysis, from this device or another one */
  has: (dealNumber: number) => boolean
  /**
   * Keeps the analysis of a deal for everyone, and the summary of a finished game with its
   * last one. Rejects when one of them could not be kept (see `notKeptText`).
   */
  keep: (dealNumber: number, judged: JudgedCard[]) => Promise<void>
}

/** The card-by-card analyses of the game: those already kept, and what adds one. */
export interface GameAnalyses {
  /** The analyses already kept, by deal number */
  byDeal: Readonly<Ref<ReadonlyMap<number, JudgedCard[]>>>
  /** Null when this device may not run an analysis and keep it for everyone */
  keeper: Readonly<Ref<AnalysisKeeper | null>>
}

export function useGameView(source: () => GameSource, analyses: GameAnalyses) {
  // One computed per field: a figure is recomputed only when what it reads has changed.
  const events = computed(() => source().events)
  const seating = computed(() => source().seating)
  const dealer = computed(() => source().dealer)
  const target = computed(() => source().target)
  const blitz = computed(() => source().blitz)
  const us = computed(() => source().us)
  const me = computed(() => source().me)
  const them = computed<0 | 1>(() => (us.value === 0 ? 1 : 0))

  const dealSummaries = computed(() => deals(events.value, seating.value))
  /** The deals played to the end: neither the deal in progress nor the passed-out ones */
  const dealsPlayed = computed(() => dealSummaries.value.filter((d) => d.status !== null).length)
  const scoreCurve = computed(() => runningScores(dealSummaries.value))
  /**
   * The scores of the two teams, by team number: the end of the curve, counted from the
   * journal. The game document receives the points of the last deal in a later write than
   * the journal: read there, the headline would lag behind the curve drawn under it.
   */
  const scores = computed<[number, number]>(() => scoreCurve.value[scoreCurve.value.length - 1].scores)
  const momentumBars = computed(() => momentum(dealSummaries.value))
  const outcomes = computed(() => takeOutcomes(dealSummaries.value, seating.value))
  /**
   * What the point of a team says on the score curve after a deal: the contract made or
   * failed, on the line of the team that took it. Null on the other team's line.
   */
  const takeMark = (deal: number, team: 0 | 1): 'made' | 'down' | null => {
    const outcome = outcomes.value.get(deal)
    return outcome?.team === team ? (outcome.made ? 'made' : 'down') : null
  }
  const playerTallies = computed(() => tallies(dealSummaries.value, seating.value))
  const thinkTimesByPlayer = computed(() => thinkTimes(events.value))
  /** Finesses show trick after trick: final at the end of each deal. */
  const finesseCounts = computed(() =>
    finesseTallies(finessesOfGame(events.value, dealer.value, seating.value)),
  )
  /** Me, my partner, then the two others: the order and the colours of the per-player blocks. */
  const players = computed<PlayerId[]>(() => tableOrder(me.value, seating.value))
  const playerColors = computed(() => gameColors(players.value))
  const calls = computed(() => bidDistribution(events.value))
  /** The deals played so far, summed up as the archive keeps them: coinches and roles read them. */
  const dealLog = computed(() => dealLogOf(events.value, seating.value, target.value))
  const bidding = computed(() => biddingOf(dealLog.value, seating.value))
  /** The contracts each one took, tier by tier: the bars of the bidding tab. */
  const tierTakes = computed(() => takesByTier(dealLog.value))
  /** The same lines added up by team, and every coinche laid: the team table and the card. */
  const teamBidding = computed(() => teamBiddingOf(bidding.value, seating.value))
  const coinches = computed(() => laidCoinches(dealLog.value))
  const gaps = computed(() => bidGaps(events.value, seating.value))
  const times = computed(() => timesByPlayer(events.value))

  /** The players of a team, in the order of the seating, and their names. */
  const teamPlayers = (team: 0 | 1): PlayerId[] =>
    seating.value.filter((p) => teamOfPlayer(p, seating.value) === team)

  return {
    events,
    seating,
    target,
    blitz,
    scores,
    us,
    them,
    me,
    dealSummaries,
    dealsPlayed,
    scoreCurve,
    momentumBars,
    takeMark,
    playerTallies,
    thinkTimes: thinkTimesByPlayer,
    finesseCounts,
    players,
    playerColors,
    calls,
    dealLog,
    bidding,
    tierTakes,
    teamBidding,
    coinches,
    gaps,
    times,
    teamPlayers,
    analyses,
  }
}

export type GameView = ReturnType<typeof useGameView>

const KEY: InjectionKey<GameView> = Symbol('gameView')

/** Shows this game to the components below. */
export function provideGameView(view: GameView): void {
  provide(KEY, view)
}

/** The game shown here: the one provided above, or else the game in progress. */
export function injectGameView(): GameView {
  return inject(KEY, null) ?? sessionGameView()
}

/** The source of the game in progress, read from the session. */
export function sessionSource(session: ReturnType<typeof useSession>): GameSource {
  const seating = session.seating
  return {
    events: session.events,
    seating,
    dealer: session.game?.dealer ?? DEFAULT_SEATING[1],
    target: session.game?.target ?? RULES.target,
    blitz: Boolean(session.game?.blitz),
    us: session.myTeam,
    me: session.playerId && seating.includes(session.playerId) ? session.playerId : seating[0],
  }
}

/** Keeps the analyses of the game this device sits at, in the name of its player. */
function sessionKeeper(session: ReturnType<typeof useSession>): AnalysisKeeper | null {
  const { code, playerId } = session
  if (!code || !playerId) return null
  return {
    code,
    has: (n) => session.code === code && session.analyses.has(n),
    keep: async (n, judged) => {
      await session.storeAnalysis(code, playerId, n, judged)
      // Still at this game, and finished: the last analysis brings its summary.
      if (session.code === code && session.game?.phase === 'finished')
        await keepSummary(code, analyzableDeals(session.events, session.seating), session.analyses)
    },
  }
}

/** One view of the game in progress per session, kept for the whole life of the app. */
const sessionViews = new WeakMap<object, GameView>()

export function sessionGameView(): GameView {
  const session = useSession()
  let view = sessionViews.get(session)
  if (!view) {
    // Detached: the view outlives the component that first asked for it.
    view = effectScope(true).run(() =>
      useGameView(() => sessionSource(session), {
        byDeal: computed(() => session.analyses),
        keeper: computed(() => sessionKeeper(session)),
      }),
    )!
    sessionViews.set(session, view)
  }
  return view
}

/** Analyses that nobody may add to: a game read before its journal arrives. */
export const noAnalyses = (): GameAnalyses => ({
  byDeal: ref(new Map()),
  keeper: ref(null),
})
