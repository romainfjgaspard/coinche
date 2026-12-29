/**
 * Statistiques, calculées depuis le seul journal d'événements.
 *
 * Pur : aucune dépendance à Firestore ni à Vue. Les écrans s'abonnent au journal,
 * qui est déjà temps réel, donc les chiffres bougent au fil de la partie.
 */
import type { Suit } from './cards'
import type { GameEvent } from './events'
import { type PlayerId, type Seating, partnerOf, teamOfPlayer } from './players'
import { seatingOf } from './replay'
import type { DealStatus } from './scoring'

export type Team = 0 | 1

/** Ce qu'on retient d'une donne une fois qu'elle est finie. */
export interface DealSummary {
  dealNumber: number
  dealer: PlayerId | null
  taker: PlayerId | null
  value: number
  trump: Suit | null
  multiplier: 1 | 2 | 4
  capot: boolean
  status: DealStatus | null
  /** Points marqués par chaque équipe sur cette donne */
  scores: [number, number]
  cardPoints: [number, number]
  coinchers: PlayerId[]
  beloteDeclaredBy: PlayerId | null
  beloteForgottenBy: PlayerId | null
  shameStar: PlayerId | null
}

const empty = (dealNumber: number, dealer: PlayerId | null): DealSummary => ({
  dealNumber,
  dealer,
  taker: null,
  value: 0,
  trump: null,
  multiplier: 1,
  capot: false,
  status: null,
  scores: [0, 0],
  cardPoints: [0, 0],
  coinchers: [],
  beloteDeclaredBy: null,
  beloteForgottenBy: null,
  shameStar: null,
})

/**
 * Découpe le journal en donnes, y compris celle en cours. `table` is the game's seating:
 * a seating drawn when the fourth player sat down is on the game, not in the journal.
 */
export function deals(events: GameEvent[], table: Seating): DealSummary[] {
  const out: DealSummary[] = []
  let currentOne: DealSummary | null = null
  const seating = seatingOf(events, table)

  for (const e of events) {
    switch (e.type) {
      case 'deal_started':
        if (currentOne) out.push(currentOne)
        currentOne = empty(e.dealNumber, e.dealer)
        break
      case 'contract_set':
        if (currentOne) {
          currentOne.taker = e.taker
          currentOne.value = e.value
          currentOne.trump = e.trump
          currentOne.multiplier = e.multiplier
          currentOne.capot = e.capot
        }
        break
      case 'coinche':
      case 'surcoinche':
        currentOne?.coinchers.push(e.player)
        break
      case 'deal_done':
        if (currentOne) {
          currentOne.status = e.status
          currentOne.scores = e.scores
          currentOne.cardPoints = e.cardPoints
          currentOne.beloteDeclaredBy = e.beloteDeclaredBy
          // Une belote en défense ne compte pas : ne pas l'annoncer n'est pas un oubli. Les
          // parties d'avant le 20/10/2026 la relevaient quand même : on la retire ici.
          currentOne.beloteForgottenBy =
            e.beloteForgottenBy &&
            currentOne.taker &&
            teamOfPlayer(e.beloteForgottenBy, seating) === teamOfPlayer(currentOne.taker, seating)
              ? e.beloteForgottenBy
              : null
          currentOne.shameStar = e.shameStar
        }
        break
    }
  }
  if (currentOne) out.push(currentOne)
  return out
}

/** The score after a deal; `deal` 0 is the start of the game, 0 to 0. */
export interface ScorePoint {
  deal: number
  scores: [number, number]
}

/** The running score after each deal, starting from 0 to 0. */
export function runningScores(list: DealSummary[]): ScorePoint[] {
  const points: ScorePoint[] = [{ deal: 0, scores: [0, 0] }]
  let a = 0
  let b = 0
  for (const d of list) {
    if (d.status === null) continue
    a += d.scores[0]
    b += d.scores[1]
    points.push({ deal: d.dealNumber, scores: [a, b] })
  }
  return points
}

/** What the contract of a deal became: the team that took it, and whether it made it. */
export interface TakeOutcome {
  team: Team
  made: boolean
}

/**
 * The outcome of every deal played to its end, by deal number: the score curve marks it on
 * the line of the team that took. The deal in progress and a deal nobody took are not in it.
 */
export function takeOutcomes(list: DealSummary[], seating: Seating): Map<number, TakeOutcome> {
  const outcomes = new Map<number, TakeOutcome>()
  for (const d of list) {
    if (d.status === null || !d.taker) continue
    outcomes.set(d.dealNumber, { team: teamOfPlayer(d.taker, seating), made: d.status !== 'down' })
  }
  return outcomes
}

/**
 * One bar per deal: the team that scored, how much, and whether it scored on the taker's
 * fall (`fell`) rather than by making its own contract. The momentum.
 */
export function momentum(list: DealSummary[]): { deal: number; team: Team; points: number; fell: boolean }[] {
  return list
    .filter((d) => d.status !== null && d.scores[0] + d.scores[1] > 0)
    .map((d) => ({
      deal: d.dealNumber,
      team: (d.scores[0] > 0 ? 0 : 1) as Team,
      points: Math.max(d.scores[0], d.scores[1]),
      fell: d.status === 'down',
    }))
}

/**
 * Le momentum en cascade : l'écart cumulé (nous − eux) avant et après chaque donne.
 * Chaque barre part de là où la précédente s'est arrêtée : on lit d'un coup d'œil qui
 * mène, et de combien, en plus de ce que chaque donne a rapporté.
 */
export function cascade(
  bars: { deal: number; team: Team; points: number; fell: boolean }[],
  us: Team,
): { deal: number; us: boolean; points: number; fell: boolean; before: number; after: number }[] {
  let gap = 0
  return bars.map((b) => {
    const before = gap
    gap += b.team === us ? b.points : -b.points
    return { deal: b.deal, us: b.team === us, points: b.points, fell: b.fell, before, after: gap }
  })
}

/** Des durées de réflexion additionnées : la moyenne se déduit, et s'additionne entre parties. */
export interface Timing {
  total: number
  n: number
  /** La plus longue hésitation */
  max: number
}

export interface ThinkTime {
  bids: Timing
  cards: Timing
}

const emptyTiming = (): Timing => ({ total: 0, n: 0, max: 0 })

/**
 * The journal without the passes that answer a coinche. A coinche closes the bidding: the
 * taker and his partner then each let it play (a pass) or surcoinche. That pass is no turn
 * to speak in an open bidding, so it counts neither among a player's passes nor among his
 * thinking times to bid.
 */
export function withoutCoincheAnswers(events: GameEvent[]): GameEvent[] {
  let coinched = false
  return events.filter((e) => {
    if (e.type === 'deal_started') coinched = false
    else if (e.type === 'coinche') coinched = true
    return !(coinched && e.type === 'bid' && e.entry.kind === 'pass')
  })
}

/**
 * Thinking time of each player, to bid and to play a card. Only the times really measured
 * count (`thinkMs`, kept since 24/09/2026): the gap between two events would mix in the
 * wait for the trick to show, or the network. A coinche, taken out of turn, has none, and
 * the pass that lets a coinche play is left out (`withoutCoincheAnswers`).
 */
export function thinkTimes(events: GameEvent[]): Map<PlayerId, ThinkTime> {
  const out = new Map<PlayerId, ThinkTime>()
  for (const e of withoutCoincheAnswers(events)) {
    if ((e.type !== 'bid' && e.type !== 'card_played') || e.thinkMs === undefined) continue
    let r = out.get(e.player)
    if (!r) {
      r = { bids: emptyTiming(), cards: emptyTiming() }
      out.set(e.player, r)
    }
    const c = e.type === 'bid' ? r.bids : r.cards
    c.total += e.thinkMs
    c.n += 1
    c.max = Math.max(c.max, e.thinkMs)
  }
  return out
}

/** Additionne deux décomptes : d'une partie à l'autre, pour les statistiques globales. */
export const addTiming = (a: Timing, b: Timing): Timing => ({
  total: a.total + b.total,
  n: a.n + b.n,
  max: Math.max(a.max, b.max),
})

export const average = (c: Timing): number | null => (c.n ? c.total / c.n : null)

export interface Tally {
  takes: number
  made: number
  downs: number
  /** Points rapportés à son camp en prenant et en réussissant */
  scoredPoints: number
  /** Points offerts à l'adversaire en chutant */
  conceded: number
  /** The values of his numbered contracts: capots and générales aside, as for his team */
  bids: number[]
  belotesDeclared: number
  belotesForgotten: number
  shameStars: number
}

const emptyTally = (): Tally => ({
  takes: 0,
  made: 0,
  downs: 0,
  scoredPoints: 0,
  conceded: 0,
  bids: [],
  belotesDeclared: 0,
  belotesForgotten: 0,
  shameStars: 0,
})

/** Bilan net : ce qu'on rapporte moins ce qu'on offre. */
export const balance = (t: Tally): number => t.scoredPoints - t.conceded

/** A numbered contract, 80 to 170: a capot or a générale has no height to average. */
const isNumbered = (d: DealSummary): boolean => !d.capot && d.value <= 170

const averageOf = (bids: number[]): number | null =>
  bids.length === 0 ? null : Math.round(bids.reduce((s, v) => s + v, 0) / bids.length)

/** A player's average bid over his numbered contracts; null when he took none. */
export const averageBid = (t: Tally): number | null => averageOf(t.bids)

/**
 * The count of each player over the deals played to their end. Coinches are not counted
 * here: they are read in the deal summaries (`statsBids.ts`), the one count of the game.
 */
export function tallies(list: DealSummary[], seating: Seating): Map<PlayerId, Tally> {
  const out = new Map<PlayerId, Tally>()
  const tallyFor = (p: PlayerId): Tally => {
    let t = out.get(p)
    if (!t) {
      t = emptyTally()
      out.set(p, t)
    }
    return t
  }

  for (const d of list) {
    if (d.status === null) continue

    if (d.taker) {
      const t = tallyFor(d.taker)
      t.takes += 1
      if (isNumbered(d)) t.bids.push(d.value)
      const team = teamOfPlayer(d.taker, seating)
      if (d.status === 'down') {
        t.downs += 1
        t.conceded += d.scores[team === 0 ? 1 : 0]
      } else {
        t.made += 1
        t.scoredPoints += d.scores[team]
      }
    }
    if (d.beloteDeclaredBy) tallyFor(d.beloteDeclaredBy).belotesDeclared += 1
    if (d.beloteForgottenBy) tallyFor(d.beloteForgottenBy).belotesForgotten += 1
    // DEC-8 — l'étoile revient à l'équipe du preneur : ses deux joueurs la portent.
    if (d.shameStar) {
      tallyFor(d.shameStar).shameStars += 1
      tallyFor(partnerOf(d.shameStar, seating)).shameStars += 1
    }
  }
  return out
}

/**
 * A team over the game: the « Par équipe » table of the statistics. Its coinches come from
 * the deal summaries (`teamBidding`, in `statsBids.ts`).
 */
export interface TeamTally {
  /** Deals where the team scored */
  dealsWon: number
  takes: number
  made: number
  /** Over its numbered contracts; null when it took none */
  averageBid: number | null
  shameStars: number
}

export function teamTallies(list: DealSummary[], seating: Seating): [TeamTally, TeamTally] {
  const empty = (): TeamTally & { bids: number[] } => ({
    dealsWon: 0,
    takes: 0,
    made: 0,
    averageBid: null,
    shameStars: 0,
    bids: [],
  })
  const teams = [empty(), empty()]
  for (const d of list) {
    if (d.status === null) continue
    for (const t of [0, 1] as const) if (d.scores[t] > 0) teams[t].dealsWon += 1
    if (d.taker) {
      const e = teams[teamOfPlayer(d.taker, seating)]
      e.takes += 1
      if (d.status !== 'down') e.made += 1
      if (isNumbered(d)) e.bids.push(d.value)
    }
    if (d.shameStar) teams[teamOfPlayer(d.shameStar, seating)].shameStars += 1
  }
  const end = ({ bids, ...e }: TeamTally & { bids: number[] }): TeamTally => ({
    ...e,
    averageBid: averageOf(bids),
  })
  return [end(teams[0]), end(teams[1])]
}

/** The deal that brought the most points to one team. */
export interface BiggestDeal {
  dealNumber: number
  points: number
  /** The team that scored them */
  team: Team
  taker: PlayerId | null
  multiplier: 1 | 2 | 4
  /** The taker fell: the team that scored was defending */
  fell: boolean
}

/** The biggest deal played to its end, the first one when several tie; null before any. */
export function biggestDeal(list: DealSummary[]): BiggestDeal | null {
  let best: DealSummary | null = null
  for (const d of list) {
    if (d.status === null) continue
    if (!best || Math.max(...d.scores) > Math.max(...best.scores)) best = d
  }
  if (!best) return null
  return {
    dealNumber: best.dealNumber,
    points: Math.max(...best.scores),
    team: best.scores[0] >= best.scores[1] ? 0 : 1,
    taker: best.taker,
    multiplier: best.multiplier,
    fell: best.status === 'down',
  }
}

/** Plis remportés par équipe sur la donne en cours — pour la bande d'information. */
export function dealsPlayed(list: DealSummary[]): number {
  return list.filter((d) => d.status !== null).length
}
