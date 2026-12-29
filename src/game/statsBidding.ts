/**
 * Bidding and time statistics, player by player, from the journal of a game:
 *
 * - the spread of his announcements, at every turn to speak in an open bidding (not only
 *   the final one; the pass that lets a coinche play is none, `withoutCoincheAnswers`);
 * - the points made minus the announcement, when he took;
 * - his thinking times, one per decision, to draw their distribution.
 *
 * Opener and follower, and the coinches, are read from the deal summaries (`statsBids.ts`).
 * Pure: neither Firestore nor Vue. The same functions serve the game in progress and the
 * archive written at the end of a game, which the global statistics add up.
 */
import type { BiddingEntry } from './bidding'
import type { GameEvent } from './events'
import { type PlayerId, type Seating, teamOfPlayer } from './players'
import { withoutCoincheAnswers } from './stats'

/** Les annonces possibles à son tour de parole, dans l'ordre de l'échelle. */
export const BID_CATEGORIES = [
  'pass',
  '80',
  '90',
  '100',
  '110',
  '120',
  '130',
  '140',
  '150',
  '160',
  '170',
  'capot',
  'generale',
] as const
export type BidCategory = (typeof BID_CATEGORIES)[number]
/** Les paliers seuls, sans la passe : l'axe des courbes. */
export const BID_LEVELS: BidCategory[] = BID_CATEGORIES.filter((c) => c !== 'pass')

export const BID_LABEL: Record<BidCategory, string> = Object.fromEntries(
  BID_CATEGORIES.map((c) => [
    c,
    c === 'pass' ? 'Passe' : c === 'capot' ? 'Capot' : c === 'generale' ? 'Gén.' : c,
  ]),
) as Record<BidCategory, string>

export type BidDistribution = Partial<Record<BidCategory, number>>

/** La catégorie d'une prise de parole ; nulle pour une coinche, qui se dit hors tour. */
export function bidCategory(entry: BiddingEntry): BidCategory | null {
  switch (entry.kind) {
    case 'pass':
      return 'pass'
    case 'capot':
      return 'capot'
    case 'generale':
      return 'generale'
    case 'contract': {
      const c = String(entry.value) as BidCategory
      return (BID_CATEGORIES as readonly string[]).includes(c) ? c : null
    }
    default:
      return null
  }
}

/**
 * Each player's turns to speak in an open bidding, counted by category. The pass that lets
 * a coinche play is not one of them.
 */
export function bidDistribution(events: GameEvent[]): Map<PlayerId, BidDistribution> {
  const out = new Map<PlayerId, BidDistribution>()
  for (const e of withoutCoincheAnswers(events)) {
    if (e.type !== 'bid') continue
    const c = bidCategory(e.entry)
    if (!c) continue
    const r = out.get(e.player) ?? {}
    r[c] = (r[c] ?? 0) + 1
    out.set(e.player, r)
  }
  return out
}

export interface Gaps {
  /** Points faits moins l'annonce, contrat réussi (≥ 0) */
  madeGaps: number[]
  /** Points faits moins l'annonce, contrat chuté (le plus souvent < 0) */
  downs: number[]
}
export const emptyGaps = (): Gaps => ({ madeGaps: [], downs: [] })

/**
 * Pour le preneur : les points faits (cartes, dix de der, belote) moins la valeur
 * annoncée. Capots et générales à part : ils ne se jouent pas aux points.
 */
export function bidGaps(events: GameEvent[], seating: Seating): Map<PlayerId, Gaps> {
  const out = new Map<PlayerId, Gaps>()
  let contract: { taker: PlayerId; value: number; onPoints: boolean } | null = null
  for (const e of events) {
    if (e.type === 'deal_started') contract = null
    else if (e.type === 'contract_set')
      contract = { taker: e.taker, value: e.value, onPoints: !e.capot && !e.generale }
    else if (e.type === 'deal_done' && contract?.onPoints && !e.blitz) {
      const playedTricks = e.compared[teamOfPlayer(contract.taker, seating)]
      const r = out.get(contract.taker) ?? emptyGaps()
      if (e.status === 'down') r.downs.push(playedTricks - contract.value)
      else r.madeGaps.push(playedTricks - contract.value)
      out.set(contract.taker, r)
    }
  }
  return out
}

export interface Times {
  /** Secondes, au dixième, pour chaque enchère prise à son tour */
  bids: number[]
  /** Secondes, au dixième, pour chaque carte jouée */
  cards: number[]
}
export const emptyTimes = (): Times => ({ bids: [], cards: [] })

/**
 * Each measured thinking time, in seconds: enough to draw their distribution. The pass that
 * lets a coinche play is no time to bid.
 */
export function timesByPlayer(events: GameEvent[]): Map<PlayerId, Times> {
  const out = new Map<PlayerId, Times>()
  for (const e of withoutCoincheAnswers(events)) {
    if ((e.type !== 'bid' && e.type !== 'card_played') || e.thinkMs === undefined) continue
    const t = out.get(e.player) ?? emptyTimes()
    ;(e.type === 'bid' ? t.bids : t.cards).push(Math.round(e.thinkMs / 100) / 10)
    out.set(e.player, t)
  }
  return out
}

// --- Distributions : les courbes des écrans de statistiques.

/** Une tranche d'une distribution : son étiquette, et la part des valeurs qui y tombent. */
export interface Bucket {
  label: string
  /** Part en pourcentage, de 0 à 100 */
  share: number
  count: number
}

/** Répartit des valeurs dans des tranches [bornes[i], bornes[i+1]) ; la dernière est ouverte. */
export function histogram(
  values: number[],
  bounds: number[],
  label: (a: number, b: number | null) => string,
): Bucket[] {
  const n = values.length
  return bounds.map((a, i) => {
    const b = i + 1 < bounds.length ? bounds[i + 1] : null
    const count = values.filter((v) => v >= a && (b === null || v < b)).length
    return { label: label(a, b), share: n ? (100 * count) / n : 0, count }
  })
}

/** Les tranches des temps de réflexion, en secondes. */
export const TIME_BOUNDS = [0, 2, 5, 10, 20, 40]
export const timeLabel = (a: number, b: number | null): string =>
  b === null ? `> ${a}` : a === 0 ? `< ${b}` : `${a}–${b}`

/**
 * What a band of thinking time is counted in: the decisions that fell into it, or the time
 * spent in it, so that four thoughts of 30 s weigh what they cost.
 */
export type TimeMeasure = 'decisions' | 'time'

/**
 * Thinking times (in seconds) spread over the bands of `TIME_BOUNDS`: per band, the number
 * of decisions, or the seconds spent in them. Each band is then read as a share of the row:
 * of all the decisions, or of the player's whole thinking time.
 */
export function timeSpread(values: number[], measure: TimeMeasure): number[] {
  return TIME_BOUNDS.map((a, i) => {
    const b = i + 1 < TIME_BOUNDS.length ? TIME_BOUNDS[i + 1] : null
    const inBand = values.filter((v) => v >= a && (b === null || v < b))
    return measure === 'decisions' ? inBand.length : inBand.reduce((s, v) => s + v, 0)
  })
}

/**
 * The band a row of a spread weighs most in, and its share of the row as a whole percentage:
 * the worked example written above a grid. Null for a row without any measure.
 */
export function topBand(spread: number[]): { band: number; share: number } | null {
  const total = spread.reduce((s, v) => s + v, 0)
  if (!total) return null
  const band = spread.indexOf(Math.max(...spread))
  return { band, share: Math.round((100 * spread[band]) / total) }
}

/** Les tranches des écarts à l'annonce, de 10 en 10. */
export const GAP_BOUNDS = [-Infinity, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50]
export const gapLabel = (a: number, b: number | null): string =>
  a === -Infinity ? `< ${b}` : b === null ? `≥ ${a}` : a >= 0 ? `+${a}` : `${a}`

export const averageOf = (v: number[]): number | null =>
  v.length ? v.reduce((s, x) => s + x, 0) / v.length : null

/** L'enchère moyenne d'un joueur sur les paliers chiffrés, hors capot et générale. */
export function averageBidOf(r: BidDistribution): number | null {
  let total = 0
  let n = 0
  for (const c of BID_LEVELS) {
    if (c === 'capot' || c === 'generale') continue
    const k = r[c] ?? 0
    total += Number(c) * k
    n += k
  }
  return n ? total / n : null
}

/** Additionne deux répartitions : d'une partie à l'autre, pour les statistiques globales. */
export function addDistribution(a: BidDistribution, b: BidDistribution): BidDistribution {
  const out: BidDistribution = { ...a }
  for (const c of BID_CATEGORIES) if (b[c]) out[c] = (out[c] ?? 0) + b[c]!
  return out
}
