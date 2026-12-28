/**
 * Statistiques sur toutes les parties, agrégées depuis les archives.
 *
 * Pur : on ne relit jamais le journal ici. Chaque partie terminée a déposé son
 * condensé, et c'est lui qu'on additionne.
 */
import { type Archive, type ArchiveDeal, type PlayerArchive, type TakeDetail, endOf } from './archive'
import { RULES } from './rules'
import { type Panache, type TakeStrength, isMeasured, panacheBySituation } from './strength'
import { PLAYER_IDS, type PlayerId, type Seating, isBotId, levelOfBotId, teamOfPlayer } from './players'
import { type Timing, addTiming, average } from './stats'
import { withDealLog } from './statsDealLog'
import { type BiddingLine, type Situation, addBidding } from './statsBids'
import {
  type Gaps,
  type BidDistribution,
  type Times,
  type BidCategory,
  BID_LEVELS,
  addDistribution,
  bidCategory,
  emptyGaps,
  emptyTimes,
} from './statsBidding'

export type Pair = [PlayerId, PlayerId]

/** Toutes les paires possibles entre ces joueurs. */
export const pairsBetween = (players: readonly PlayerId[]): Pair[] =>
  players.flatMap((a, i) => players.slice(i + 1).map((b) => [a, b] as Pair))

/** Les six paires possibles entre les quatre du départ. */
export const PAIRS: Pair[] = pairsBetween(PLAYER_IDS)

export const pairKey = (p: Pair): string => [...p].sort().join('+')

/** The games in the order they were played: the streaks and the evenings follow it. */
const chronological = (archives: Archive[]): Archive[] => [...archives].sort((x, y) => endOf(x) - endOf(y))

/**
 * Les joueurs qui ont au moins une partie archivée : les quatre du départ en tête,
 * puis les autres dans l'ordre de leur première partie.
 */
export function playersOf(archives: Archive[]): PlayerId[] {
  const seenSet = new Set<PlayerId>()
  for (const a of chronological(archives)) for (const p of a.seating) seenSet.add(p)
  return [...PLAYER_IDS.filter((p) => seenSet.has(p)), ...[...seenSet].filter((p) => !PLAYER_IDS.includes(p))]
}

/** Les paires qui ont joué ensemble au moins une fois. */
export function pairsPlayed(archives: Archive[]): Pair[] {
  const keys = new Set(duoStats(archives).map((d) => pairKey(d.pair)))
  return pairsBetween(playersOf(archives)).filter((p) => keys.has(pairKey(p)))
}

/**
 * Les colonnes communes aux tableaux des duos et des joueurs : un duo se lit comme un
 * joueur, avec les prises, coinches et plis de ses deux membres réunis.
 */
export interface Line {
  games: number
  won: number
  averageScore: number
  worstScore: number | null
  deals: number
  /** Donnes gagnées par son camp : son contrat tenu, ou celui de l'adversaire chuté */
  dealsWon: number
  takes: number
  made: number
  scoredPoints: number
  conceded: number
  /** Moyenne des contrats chiffrés pris (capots et générales à part, ils fausseraient tout). */
  averageBid: number | null
  /**
   * Coinches laid against the opponents (surcoinches and desperate coinches aside), and
   * those won, on the games that count the coinches won: an archive that does not know
   * them enters neither.
   */
  coinches: number
  coinchesWon: number
  /** Capots et générales annoncés, et réussis */
  bigTakes: number
  bigMade: number
  /** Plis ramassés (par le joueur, ou par le duo), sur les plis joués des parties qui les comptent. */
  tricks: number
  tricksPlayed: number
  /** Série en cours, dans l'ordre des parties : positive en victoires, négative en défaites */
  streak: number
  /** Plus longues séries de victoires et de défaites */
  bestStreak: number
  worstStreak: number
  /**
   * Soutien du partenaire (voir `supportOf`) : donnes où une couleur du partenaire était en
   * jeu quand il a parlé, et celles où il l'a annoncée à son tour. Un duo réunit ses deux
   * joueurs : c'est la façon dont les deux « se trouvent ».
   */
  supportChances: number
  supports: number
  /**
   * Shame stars (a capot made without announcing it): a player's own; for a duo, one per
   * capot of the team, although both players get the star.
   */
  shameStars: number
}

/** Un capot ou une générale : la générale (ENC-9) n'a pas le drapeau capot, mais vaut plus que 170. */
export const isBigTake = (d: TakeDetail): boolean => d.capot || d.value > 170

/** Les contrats chiffrés, pour l'enchère moyenne. */
const numberedBids = (p: PlayerArchive): number[] =>
  p.detail.filter((d) => !d.capot && d.value <= 170).map((d) => d.value)

const averageOf = (l: number[]): number | null =>
  l.length ? Math.round(l.reduce((s, v) => s + v, 0) / l.length) : null

/**
 * Adds a game to the line of a side: a player or a duo (`side`), who played for `team`.
 * Everything is read among the players of one team (`teamPlayersOf`), so that bots of one
 * level sitting on both sides, who share one key once grouped, stay each with their own team.
 */
function addGame(
  line: Line,
  { bids, scores, results }: Acc,
  a: Archive,
  side: PlayerId[],
  team: 0 | 1,
): void {
  const teams = teamPlayersOf(a)
  const partners = teams[team]
  const opponents = teams[team === 0 ? 1 : 0]
  line.games += 1
  if (a.winner === team) line.won += 1
  results.push(a.winner === team)
  line.deals += a.deals
  // Une partie gagnée compte pour l'objectif + 10 (1010 en 1000) : le surplus de la
  // dernière donne n'est que le hasard du contrat qui a fini la partie.
  scores.push(a.winner === team ? (a.target ?? RULES.target) + 10 : a.scores[team])
  // Two partner bots of one level are one player once grouped (`groupBots`), whose
  // condensed archive already holds both: it is added once.
  const own = [...new Set(side)].map((j) => partners[j]).filter(Boolean)
  for (const p of own) {
    line.takes += p.takes
    line.made += p.made
    line.scoredPoints += p.scoredPoints
    line.conceded += p.conceded
    if (p.coinchesWon !== undefined) {
      line.coinches += p.coinches
      line.coinchesWon += p.coinchesWon
    }
    line.bigTakes += p.detail.filter(isBigTake).length
    line.bigMade += p.detail.filter((d) => isBigTake(d) && d.isMade).length
    line.supportChances += p.support?.chances ?? 0
    line.supports += p.support?.given ?? 0
    bids.push(...numberedBids(p))
  }
  // Une donne gagnée : un contrat tenu par son camp, ou un contrat chuté par l'adversaire.
  line.dealsWon += Object.values(partners).reduce((s, p) => s + p.made, 0)
  line.dealsWon += Object.values(opponents).reduce((s, p) => s + p.downs, 0)
  // Les plis : seulement les parties qui les comptent, toutes à la fois.
  if (a.tricksPlayed !== undefined && own.every((p) => p.tricks !== undefined)) {
    line.tricks += own.reduce((s, p) => s + p.tricks!, 0)
    line.tricksPlayed += a.tricksPlayed
  }
}

const emptyLine = (): Line => ({
  games: 0,
  won: 0,
  averageScore: 0,
  worstScore: null,
  deals: 0,
  dealsWon: 0,
  takes: 0,
  made: 0,
  scoredPoints: 0,
  conceded: 0,
  averageBid: null,
  coinches: 0,
  coinchesWon: 0,
  bigTakes: 0,
  bigMade: 0,
  tricks: 0,
  tricksPlayed: 0,
  streak: 0,
  bestStreak: 0,
  worstStreak: 0,
  supportChances: 0,
  supports: 0,
  shameStars: 0,
})

/** Ce qu'une ligne garde en route : contrats chiffrés, scores et résultats, dans l'ordre des parties. */
interface Acc {
  bids: number[]
  scores: number[]
  results: boolean[]
}
const emptyAcc = (): Acc => ({ bids: [], scores: [], results: [] })

/** Les séries d'une suite de résultats : celle en cours (signée), la meilleure, la pire. */
export function streaksOf(results: boolean[]): { streak: number; bestStreak: number; worstStreak: number } {
  let streak = 0
  let bestStreak = 0
  let worstStreak = 0
  for (const won of results) {
    streak = won ? Math.max(streak, 0) + 1 : Math.min(streak, 0) - 1
    bestStreak = Math.max(bestStreak, streak)
    worstStreak = Math.max(worstStreak, -streak)
  }
  return { streak, bestStreak, worstStreak }
}

/** Score moyen, pire score, enchère moyenne et séries, une fois toutes les parties ajoutées. */
const closeLine = <T extends Line>(line: T, { scores, bids, results }: Acc): T => ({
  ...line,
  averageScore: averageOf(scores) ?? 0,
  worstScore: scores.length ? Math.min(...scores) : null,
  averageBid: averageOf(bids),
  ...streaksOf(results),
})

/** Le classement des pages Duos et Joueurs : parties gagnées, puis bilan par donne. */
export const byWinRate = <T extends Line>(lines: T[]): T[] =>
  [...lines].sort(
    (a, b) =>
      b.won / (b.games || 1) - a.won / (a.games || 1) ||
      (b.scoredPoints - b.conceded) / (b.deals || 1) - (a.scoredPoints - a.conceded) / (a.deals || 1),
  )

export interface DuoStats extends Line {
  pair: Pair
  /** Les paires affrontées : une seule à quatre joueurs, plusieurs au-delà */
  against: Pair[]
}

/**
 * The shame stars of each team in a game. Both partners get each star, so the team counts
 * it once: the larger count of its two players, or what `groupBots` kept before merging bots.
 */
export function teamShameStars(a: Archive): [number, number] {
  if (a.teamShameStars) return a.teamShameStars
  const of = (team: 0 | 1): number =>
    Math.max(0, ...pairsOf(a)[team].map((p) => a.players[p]?.shameStars ?? 0))
  return [of(0), of(1)]
}

/** Les deux paires d'une partie, déduites du placement. */
export function pairsOf(a: Archive): [Pair, Pair] {
  return [
    [a.seating[0], a.seating[2]],
    [a.seating[1], a.seating[3]],
  ]
}

/**
 * The condensed archive of the players of each team: what `groupBots` kept team by team,
 * or the two pairs of the seating for a game it did not have to group.
 */
export function teamPlayersOf(
  a: Archive,
): [Record<PlayerId, PlayerArchive>, Record<PlayerId, PlayerArchive>] {
  if (a.teamPlayers) return a.teamPlayers
  const of = (pair: Pair): Record<PlayerId, PlayerArchive> =>
    Object.fromEntries(pair.filter((p) => a.players[p]).map((p) => [p, a.players[p]]))
  const [first, second] = pairsOf(a)
  return [of(first), of(second)]
}

export function duoStats(archives: Archive[]): DuoStats[] {
  const out = new Map<string, { d: DuoStats; acc: Acc }>()

  for (const a of chronological(archives)) {
    const [pairA, pairB] = pairsOf(a)
    const sides: [Pair, Pair, 0 | 1][] = [
      [pairA, pairB, 0],
      [pairB, pairA, 1],
    ]

    // Two pairs of bots of one level share a key: their line counts the game on each side.
    for (const [pair, against, team] of sides) {
      const key = pairKey(pair)
      let acc = out.get(key)
      if (!acc) {
        acc = { d: { ...emptyLine(), pair, against: [] }, acc: emptyAcc() }
        out.set(key, acc)
      }
      if (!acc.d.against.some((x) => pairKey(x) === pairKey(against))) acc.d.against.push(against)
      addGame(acc.d, acc.acc, a, pair, team)
      acc.d.shameStars += teamShameStars(a)[team]
    }
  }

  return byWinRate([...out.values()].map(({ d, acc }) => closeLine(d, acc)))
}

export interface PlayerStats extends Line {
  player: PlayerId
  downs: number
  belotesDeclared: number
  belotesForgotten: number
  /** Finesses tried, passed (the ace took its trick) and failed, on every archive */
  finesses: number
  finessesPassed: number
  finessesFailed: number
  /**
   * Passed finesses where an opponent's ten fell under the ace, read on the archives that
   * count them only (`finessesTenTaken`), and the finesses tried in those same archives.
   */
  finessesTenTaken: number
  finessesTenOf: number
  /** At the opening and in support, each against the group in the same situation */
  panache: Record<Situation, Panache>
  /** Temps de réflexion moyen, en ms : pour annoncer, pour jouer une carte. Null sans mesure. */
  bidTime: number | null
  cardTime: number | null
}

export function playerStats(archives: Archive[]): PlayerStats[] {
  // Every take whose hand is known, the player's included: each panache then leaves his
  // own takes out of the reference.
  const every = takesWithStrength(archives)

  return byWinRate(
    playersOf(archives).map((player) => {
      const acc = emptyAcc()
      const base = {
        ...emptyLine(),
        player,
        downs: 0,
        belotesDeclared: 0,
        belotesForgotten: 0,
        finesses: 0,
        finessesPassed: 0,
        finessesFailed: 0,
        finessesTenTaken: 0,
        finessesTenOf: 0,
      }
      let bidTiming: Timing = { total: 0, n: 0, max: 0 }
      let cardTiming: Timing = { total: 0, n: 0, max: 0 }
      for (const a of chronological(archives)) {
        const p = a.players[player]
        if (!p) continue
        // A player sits on one side; bots of one level grouped into one player may sit on
        // both, and the game then counts once on each side, with the figures of its own bots.
        for (const team of [0, 1] as const)
          if (pairsOf(a)[team].includes(player)) addGame(base, acc, a, [player], team)
        base.downs += p.downs
        if (p.thinkTime) {
          bidTiming = addTiming(bidTiming, p.thinkTime.bids)
          cardTiming = addTiming(cardTiming, p.thinkTime.cards)
        }
        base.belotesDeclared += p.belotesDeclared
        base.belotesForgotten += p.belotesForgotten
        base.shameStars += p.shameStars
        base.finesses += p.finesses
        base.finessesPassed += p.finesses - p.finessesFailed
        base.finessesFailed += p.finessesFailed
        if (p.finessesTenTaken !== undefined) {
          base.finessesTenTaken += p.finessesTenTaken
          base.finessesTenOf += p.finesses
        }
      }

      return {
        ...closeLine(base, acc),
        panache: panacheBySituation(player, every),
        bidTime: average(bidTiming),
        cardTime: average(cardTiming),
      }
    }),
  )
}

/** The titles of the panache: who dares and makes it, who dares and fails, who holds back. */
export interface PanacheTitle {
  kind: 'dashing' | 'kamikaze' | 'accountant'
  player: PlayerId
  /** His panache at the opening */
  panache: number
  /** The success of his takes at the opening, in % */
  success: number
}

const percent = (a: number, b: number): number => (b === 0 ? 0 : Math.round((a / b) * 100))

/**
 * The titles, read on the panache at the opening, the only one that measures a hand
 * alone, and among the players measured there (`isMeasured`): the most daring one who
 * makes his contracts at least as often as the group (dashing), the most daring one who
 * makes them less often (kamikaze), the most cautious one (accountant). The group's
 * success is that of every take at the opening compared.
 */
export function panacheTitles(players: PlayerStats[]): PanacheTitle[] {
  const opening = (j: PlayerStats) => j.panache.opening
  const measured = players.filter((j) => isMeasured(opening(j)))
  if (!measured.length) return []
  const all = players.reduce(
    (s, j) => ({ made: s.made + opening(j).made, takes: s.takes + opening(j).takes }),
    { made: 0, takes: 0 },
  )
  const group = percent(all.made, all.takes)
  const success = (j: PlayerStats) => percent(opening(j).made, opening(j).takes)
  const title = (kind: PanacheTitle['kind'], j: PlayerStats): PanacheTitle => ({
    kind,
    player: j.player,
    panache: opening(j).value!,
    success: success(j),
  })
  const bold = [...measured].sort((a, b) => opening(b).value! - opening(a).value!)
  const out: PanacheTitle[] = []
  const dashing = bold.find((j) => opening(j).value! > 0 && success(j) >= group)
  if (dashing) out.push(title('dashing', dashing))
  const kamikaze = bold.find((j) => opening(j).value! > 0 && success(j) < group)
  if (kamikaze) out.push(title('kamikaze', kamikaze))
  const accountant = [...bold].reverse().find((j) => opening(j).value! < 0)
  if (accountant) out.push(title('accountant', accountant))
  return out
}

export interface CenturyTake {
  player: PlayerId
  value: number
  strength: number
  /** End of its game, in ms */
  endedAt: number
}

/**
 * The take of the century: the contract made at the opening that announced the most for
 * its hand (value − 8 × strength). Capots and générales aside; a take whose situation is
 * unknown (a game without its deal log) too.
 */
export function takeOfTheCentury(archives: Archive[]): CenturyTake | null {
  let best: CenturyTake | null = null
  const boldness = (t: { value: number; strength: number }) => t.value - 8 * t.strength
  for (const a of archives) {
    for (const [p, j] of Object.entries(a.players)) {
      for (const d of j.detail) {
        if (!d.isMade || d.strength === null || d.situation !== 'opening' || isBigTake(d)) continue
        const take = { player: p, value: d.value, strength: d.strength, endedAt: endOf(a) }
        if (!best || boldness(take) > boldness(best)) best = take
      }
    }
  }
  return best
}

/**
 * The games that do not count the tens taken under a finesse: laid before they were
 * counted, and not rebuilt since (or never rebuildable, their journal not giving back the
 * score). Every player of an archive has the counter, or none has.
 */
export const untalliedTens = (archives: Archive[]): number =>
  archives.filter((a) => Object.values(a.players).some((p) => p.finessesTenTaken === undefined)).length

/** L'en-tête de la page : combien de parties, de donnes, de prises, et depuis quand. */
export function globalSummary(archives: Archive[]): {
  games: number
  deals: number
  takes: number
  since: number | null
} {
  return {
    games: archives.length,
    deals: archives.reduce((s, a) => s + a.deals, 0),
    takes: archives.reduce((s, a) => s + Object.values(a.players).reduce((t, p) => t + p.takes, 0), 0),
    since: archives.length ? Math.min(...archives.map(endOf)) : null,
  }
}

/**
 * Every take with a figure whose hand strength is known, for the panache: what counts is
 * what he announced **above the floor** (`floorOf`), in his situation, at the opening or in
 * support. Both come from the deal summary: a game without one is left aside. Capots and
 * générales aside too: they are played for the tricks, not the points.
 */
export function takesWithStrength(archives: Archive[]): TakeStrength[] {
  return archives.flatMap((a) =>
    Object.entries(a.players).flatMap(([p, j]) =>
      j.detail
        .filter(
          (d): d is TakeDetail & { strength: number; floor: number; situation: Situation } =>
            d.strength !== null && d.floor !== undefined && d.situation !== undefined && !isBigTake(d),
        )
        .map((d) => ({
          player: p,
          strength: d.strength,
          value: d.value - d.floor,
          made: d.isMade,
          situation: d.situation,
        })),
    ),
  )
}

// --- "How high each one climbs" and "how high each one coinches": one grid line per duo or player.

/**
 * Contracts at each tier (`BID_LEVELS` of statsBidding: 80 to 170, capot, générale),
 * split by outcome: made and failed for a contract; won and lost for a coinche, which is
 * won when the contract fails. Both arrays follow the order of `BID_LEVELS`.
 */
export interface TierCounts {
  wins: number[]
  losses: number[]
}

/** A line of "how high each one climbs": its contracts by tier, and what the deal log says of them. */
export interface ClimbLine extends TierCounts {
  /** Its contracts in the games that have a deal log: the base of the next two counts. */
  loggedTakes: number
  /** Those the opponents coinched (desperate coinches aside), and those made anyway. */
  coinched: number
  coinchedMade: number
  /** Surcoinches it laid, and those won (the contract made). */
  surcoinches: number
  surcoinchesWon: number
}

export interface TierGrids {
  /** By duo (`pairKey`) or by player. */
  climb: Map<string, ClimbLine>
  coinches: Map<string, TierCounts>
  /** Games without a deal log, left out of the coinches. */
  unlogged: number
}

const emptyTiers = (): TierCounts => ({
  wins: BID_LEVELS.map(() => 0),
  losses: BID_LEVELS.map(() => 0),
})
const emptyClimb = (): ClimbLine => ({
  ...emptyTiers(),
  loggedTakes: 0,
  coinched: 0,
  coinchedMade: 0,
  surcoinches: 0,
  surcoinchesWon: 0,
})

/** The tier of a contract taken: a générale has no capot flag, but is worth more than 170. */
function tierOfTake(d: TakeDetail): number {
  const tier: BidCategory = d.capot ? 'capot' : d.value > 170 ? 'generale' : (String(d.value) as BidCategory)
  return BID_LEVELS.indexOf(tier)
}

/** The tier of the contract of a logged deal: its last announcement. */
function tierOfDeal(d: ArchiveDeal): number {
  const last = [...d.bids]
    .reverse()
    .find((b) => b.kind === 'contract' || b.kind === 'capot' || b.kind === 'generale')
  const tier = last ? bidCategory(last) : null
  return tier ? BID_LEVELS.indexOf(tier) : -1
}

function count(c: TierCounts, tier: number, won: boolean): void {
  if (tier < 0) return
  if (won) c.wins[tier] += 1
  else c.losses[tier] += 1
}

/**
 * The two grids under the table of the duos or of the players:
 *
 * - how high each one climbs: its contracts by tier, taken from the condensed archive
 *   (every game has it); a duo adds up the contracts of its two players. At the end of
 *   the line, from the deal log: its contracts coinched by the opponents, and its
 *   surcoinches;
 * - how high each one coinches: its coinches by tier of the opposing contract, won when
 *   the contract fails. Desperate coinches (they cost nothing) are left out, and so is a
 *   game without a deal log.
 *
 * The deal log keeps the bots under their own seat: they are read with the seating they
 * had (`rawSeating`), so that a bot of each team does not mix the two teams once grouped.
 */
export function tierGrids(archives: Archive[], kind: 'duo' | 'player'): TierGrids {
  const climb = new Map<string, ClimbLine>()
  const coinches = new Map<string, TierCounts>()
  const climbOf = (key: string): ClimbLine => {
    if (!climb.has(key)) climb.set(key, emptyClimb())
    return climb.get(key)!
  }
  const coinchesOf = (key: string): TierCounts => {
    if (!coinches.has(key)) coinches.set(key, emptyTiers())
    return coinches.get(key)!
  }
  let unlogged = 0

  for (const a of archives) {
    const pairs = pairsOf(a)
    // Each side's contracts, from the condensed archive: a duo reads those of its own team,
    // a player all of his (every bot of his level, for bots grouped into one player).
    const sides: [string, PlayerArchive[]][] =
      kind === 'duo'
        ? teamPlayersOf(a).map((team, i) => [pairKey(pairs[i]), Object.values(team)])
        : Object.entries(a.players).map(([p, v]) => [p, [v]])
    for (const [key, who] of sides) {
      const line = climbOf(key)
      for (const p of who) for (const d of p.detail) count(line, tierOfTake(d), d.isMade)
    }

    if (!a.dealLog) {
      unlogged += 1
      continue
    }
    const seating = a.rawSeating ?? a.seating
    const keyOf = (p: PlayerId): string =>
      kind === 'duo' ? pairKey(pairs[teamOfPlayer(p, seating)]) : a.seating.includes(p) ? p : playerKey(p)
    for (const d of a.dealLog) {
      if (!d.taker) continue
      const made = d.status !== 'down'
      const taker = climbOf(keyOf(d.taker))
      taker.loggedTakes += 1
      const coinche = d.bids.find((b) => b.kind === 'coinche')
      if (coinche && !d.desperate) {
        taker.coinched += 1
        if (made) taker.coinchedMade += 1
        count(coinchesOf(keyOf(coinche.player)), tierOfDeal(d), !made)
      }
      for (const b of d.bids) {
        if (b.kind !== 'surcoinche') continue
        const line = climbOf(keyOf(b.player))
        line.surcoinches += 1
        if (made) line.surcoinchesWon += 1
      }
    }
  }
  return { climb, coinches, unlogged }
}

/** Toutes les prises d'un joueur, pour le nuage force × annonce. */
export function takesOf(archives: Archive[], player: PlayerId): TakeDetail[] {
  return archives.flatMap((a) => a.players[player]?.detail ?? []).filter((d) => d.strength !== null)
}

// --- Les bots regroupés par niveau, et les nouvelles statistiques d'enchères et de temps.

/**
 * La clé d'un joueur dans les statistiques globales : tous les bots d'un même niveau
 * n'en font qu'un, « Bot » ou « Bot ★ ». Sans cela, chaque « bot-simple-2 » faisait
 * sa propre ligne.
 */
export const playerKey = (p: PlayerId): PlayerId =>
  isBotId(p) ? (levelOfBotId(p) === 'expert' ? 'bot-expert' : 'bot-basic') : p

/** Deux condensés du même joueur réunis : deux bots du même niveau dans une partie. */
function merge(a: PlayerArchive, b: PlayerArchive): PlayerArchive {
  const sum = (x?: number, y?: number) => (x ?? 0) + (y ?? 0)
  const lists = <T>(x?: T[], y?: T[]) => [...(x ?? []), ...(y ?? [])]
  return {
    takes: a.takes + b.takes,
    made: a.made + b.made,
    downs: a.downs + b.downs,
    scoredPoints: a.scoredPoints + b.scoredPoints,
    conceded: a.conceded + b.conceded,
    coinches: a.coinches + b.coinches,
    // Every player of an archive has each of these counts, or none has.
    ...(a.coinchesWon !== undefined || b.coinchesWon !== undefined
      ? { coinchesWon: sum(a.coinchesWon, b.coinchesWon) }
      : {}),
    ...(a.surcoinches !== undefined || b.surcoinches !== undefined
      ? {
          surcoinches: sum(a.surcoinches, b.surcoinches),
          surcoinchesWon: sum(a.surcoinchesWon, b.surcoinchesWon),
        }
      : {}),
    belotesDeclared: a.belotesDeclared + b.belotesDeclared,
    belotesForgotten: a.belotesForgotten + b.belotesForgotten,
    shameStars: a.shameStars + b.shameStars,
    finesses: a.finesses + b.finesses,
    finessesFailed: a.finessesFailed + b.finessesFailed,
    ...(a.finessesTenTaken !== undefined || b.finessesTenTaken !== undefined
      ? { finessesTenTaken: sum(a.finessesTenTaken, b.finessesTenTaken) }
      : {}),
    detail: lists(a.detail, b.detail),
    ...(a.tricks !== undefined || b.tricks !== undefined ? { tricks: sum(a.tricks, b.tricks) } : {}),
    ...(a.support || b.support
      ? {
          support: {
            chances: sum(a.support?.chances, b.support?.chances),
            given: sum(a.support?.given, b.support?.given),
          },
        }
      : {}),
    ...(a.thinkTime || b.thinkTime
      ? {
          thinkTime: {
            bids: addTiming(
              a.thinkTime?.bids ?? { total: 0, n: 0, max: 0 },
              b.thinkTime?.bids ?? { total: 0, n: 0, max: 0 },
            ),
            cards: addTiming(
              a.thinkTime?.cards ?? { total: 0, n: 0, max: 0 },
              b.thinkTime?.cards ?? { total: 0, n: 0, max: 0 },
            ),
          },
        }
      : {}),
    ...(a.calls || b.calls ? { calls: addDistribution(a.calls ?? {}, b.calls ?? {}) } : {}),
    ...(a.gaps || b.gaps
      ? {
          gaps: {
            madeGaps: lists(a.gaps?.madeGaps, b.gaps?.madeGaps),
            downs: lists(a.gaps?.downs, b.gaps?.downs),
          },
        }
      : {}),
    ...(a.times || b.times
      ? {
          times: {
            bids: lists(a.times?.bids, b.times?.bids),
            cards: lists(a.times?.cards, b.times?.cards),
          },
        }
      : {}),
  }
}

/**
 * The archives as the global statistics read them: the support of each player and the
 * floor of each take computed first (they need to know which bot partnered whom), then the
 * bots grouped by level. `players` holds every bot of a level under one key, for what is
 * told player by player; `teamPlayers` groups them within each team, for what is counted
 * for one side when bots of one level sit on both.
 */
export function groupBots(archives: Archive[]): Archive[] {
  return archives.map(withDealLog).map((a) => {
    if (!a.seating.some(isBotId)) return a
    const grouped = (ids: PlayerId[]): Record<PlayerId, PlayerArchive> => {
      const out: Record<PlayerId, PlayerArchive> = {}
      for (const p of ids) {
        const v = a.players[p]
        if (!v) continue
        const k = playerKey(p)
        out[k] = out[k] ? merge(out[k], v) : v
      }
      return out
    }
    const [first, second] = pairsOf(a)
    return {
      ...a,
      teamShameStars: teamShameStars(a),
      rawSeating: a.seating,
      seating: a.seating.map(playerKey) as unknown as Seating,
      bots: [...new Set((a.bots ?? []).map(playerKey))],
      players: grouped(Object.keys(a.players)),
      teamPlayers: [grouped(first), grouped(second)],
    }
  })
}

/** Les annonces de chacun, toutes parties confondues. */
export function globalCalls(archives: Archive[]): Map<PlayerId, BidDistribution> {
  const out = new Map<PlayerId, BidDistribution>()
  for (const a of archives) {
    for (const [p, v] of Object.entries(a.players)) {
      if (v.calls) out.set(p, addDistribution(out.get(p) ?? {}, v.calls))
    }
  }
  return out
}

/**
 * Each player's own takes at the opening and in support, his coinches and surcoinches, all
 * games together, read from the deal summaries: a game without one is left aside, and
 * counted in `unlogged`.
 * The bots are read under the seating they had (`rawSeating`), so that each one counts
 * with his own partner, then grouped by level like everywhere else.
 */
export function globalBidding(archives: Archive[]): { lines: Map<PlayerId, BiddingLine>; unlogged: number } {
  const lines = new Map<PlayerId, BiddingLine>()
  let unlogged = 0
  for (const a of archives) {
    if (!a.dealLog) {
      unlogged += 1
      continue
    }
    addBidding(lines, a.dealLog, a.rawSeating ?? a.seating, (p) => (a.seating.includes(p) ? p : playerKey(p)))
  }
  return { lines, unlogged }
}

export function globalGaps(archives: Archive[]): Map<PlayerId, Gaps> {
  const out = new Map<PlayerId, Gaps>()
  for (const a of archives) {
    for (const [p, v] of Object.entries(a.players)) {
      if (!v.gaps) continue
      const r = out.get(p) ?? emptyGaps()
      out.set(p, { madeGaps: [...r.madeGaps, ...v.gaps.madeGaps], downs: [...r.downs, ...v.gaps.downs] })
    }
  }
  return out
}

export function globalTimes(archives: Archive[]): Map<PlayerId, Times> {
  const out = new Map<PlayerId, Times>()
  for (const a of archives) {
    for (const [p, v] of Object.entries(a.players)) {
      if (!v.times) continue
      const r = out.get(p) ?? emptyTimes()
      out.set(p, { bids: [...r.bids, ...v.times.bids], cards: [...r.cards, ...v.times.cards] })
    }
  }
  return out
}

/**
 * Les soirées : les parties enchaînées avec « Rejouer » partagent la même. Les plus
 * récentes d'abord ; une partie sans soirée connue (avant le 25/09/2026) est la sienne.
 */
export interface Evening {
  key: string
  start: number
  end: number
  games: Archive[]
  /** Victoires par paire, sur la soirée */
  victories: { pair: Pair; won: number }[]
}
export function evenings(archives: Archive[]): Evening[] {
  const groups = new Map<string, Archive[]>()
  for (const a of archives) {
    const key = a.evening ?? a.code
    groups.set(key, [...(groups.get(key) ?? []), a])
  }
  return [...groups.entries()]
    .map(([key, games]) => {
      const sort = chronological(games)
      const victories = new Map<string, { pair: Pair; won: number }>()
      for (const a of sort) {
        for (const [pair, team] of [
          [pairsOf(a)[0], 0],
          [pairsOf(a)[1], 1],
        ] as const) {
          const k = pairKey(pair)
          const v = victories.get(k) ?? { pair, won: 0 }
          if (a.winner === team) v.won += 1
          victories.set(k, v)
        }
      }
      return {
        key,
        start: endOf(sort[0]),
        end: endOf(sort.at(-1)!),
        games: sort,
        victories: [...victories.values()].sort((x, y) => y.won - x.won),
      }
    })
    .sort((x, y) => y.end - x.end)
}
