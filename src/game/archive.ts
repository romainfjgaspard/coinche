/**
 * Archive d'une partie terminée.
 *
 * Le journal complet reste la vérité, mais le parcourir pour afficher des
 * statistiques sur des dizaines de parties coûterait cher. À la fin de chaque
 * partie on écrit donc un condensé — quelques centaines d'octets — que la page
 * globale lit directement.
 */
import type { BiddingEntry } from './bidding'
import type { Card } from './cards'
import type { GameEvent } from './events'
import { RULES } from './rules'
import type { DealStatus } from './scoring'
import { handStrength } from './strength'
import { finesseTallies, finessesOfGame } from './finesses'
import { type PlayerId, type Seating, partnerOf, teamOfPlayer } from './players'
import { type ThinkTime, deals, thinkTimes } from './stats'
import { type BiddingLine, type Situation, biddingOf } from './statsBids'
import {
  type Gaps,
  type BidDistribution,
  type Times,
  bidGaps,
  bidDistribution,
  timesByPlayer,
} from './statsBidding'

/** Une prise, avec la main qui l'a permise — la matière du panache. */
export interface TakeDetail {
  deal: number
  value: number
  /** Force de la main au moment de l'enchère, barème de docs/REGLES.md */
  strength: number | null
  isMade: boolean
  capot: boolean
  /**
   * The least he could announce (`floorOf`): 80, the opponents' highest announcement + 10,
   * and in support his partner's last announcement in the colour + 10.
   * **Never written**: computed at read time from `dealLog` (`withDealLog`).
   */
  floor?: number
  /** At the opening or in support (`situationOf`). **Never written**, like `floor`. */
  situation?: Situation
}

export interface PlayerArchive {
  takes: number
  made: number
  downs: number
  scoredPoints: number
  conceded: number
  /**
   * Coinches laid against an opponents' contract, desperate ones aside (see
   * `desperateCoinches`). An archive without `surcoinches` adds his surcoinches here and in
   * `coinchesWon`: the statistics read both from `dealLog` whenever it is there (`withDealLog`).
   */
  coinches: number
  /** Coinches won: the contract failed. Absent from the archives laid before 24/09/2026. */
  coinchesWon?: number
  /**
   * Surcoinches laid, and those won: the contract was made. Absent from an archive written
   * when the surcoinches were counted among the coinches, and not rebuilt since.
   */
  surcoinches?: number
  surcoinchesWon?: number
  /**
   * Coinches de désespoir : posées quand le preneur gagnait la partie en faisant son
   * contrat. Elles ne coûtaient rien, on les compte à part. Absent avant le 16/11/2026.
   */
  desperateCoinches?: number
  belotesDeclared: number
  belotesForgotten: number
  shameStars: number
  /** Finesses tried (see `finesses.ts`) */
  finesses: number
  /** Finesses failed: the ace did not take the trick where it fell. Passed = tried − failed. */
  finessesFailed: number
  /**
   * Passed finesses where an opponent played the ten of the ace's suit in the trick of the
   * ace. Absent from the archives laid before 02/12/2026 and not rebuilt since.
   */
  finessesTenTaken?: number
  /**
   * Finesses where the ace took a trick holding any ten, the partner's or another suit's.
   * **No longer written nor read**: kept for the archives that carry it.
   */
  finessesWon?: number
  detail: TakeDetail[]
  /** Temps de réflexion mesurés. Absent des archives déposées avant le 24/09/2026. */
  thinkTime?: ThinkTime
  // Absents des archives déposées avant le 25/09/2026 :
  /** Ses prises de parole, par annonce (passe, 80… 170, capot, générale) */
  calls?: BidDistribution
  /**
   * Opener, follower or alone, on the deals his team had the contract. **No longer written
   * nor read**: kept for the archives that carry it. The roles are computed at read time
   * from `dealLog` (`biddingOf` in `statsBids.ts`), with the success of the contracts.
   */
  roles?: { opener: number; follower: number; alone: number }
  /** Points faits moins l'annonce, quand il a pris */
  gaps?: Gaps
  /** Chaque temps de réflexion, en secondes */
  times?: Times
  /** Plis ramassés. Absent des archives déposées avant le 29/10/2026. */
  tricks?: number
  /**
   * Soutien du partenaire, **jamais écrit** : calculé à la lecture depuis `dealLog`
   * (`withDealLog`), avant que les bots d'un même niveau ne soient regroupés.
   */
  support?: Support
}

/**
 * Sur combien de donnes le joueur a parlé après une couleur annoncée par son partenaire
 * (`chances`), et sur combien il a lui-même annoncé cette couleur ensuite (`given`).
 */
export interface Support {
  chances: number
  given: number
}

/**
 * Une donne jouée, en bref : de quoi calculer de nouvelles statistiques (soutien du
 * partenaire, enchères disputées, durées…) sans relire le journal.
 */
export interface ArchiveDeal {
  dealNumber: number
  /** Début de la donne, en ms */
  at: number
  dealer: PlayerId | null
  /** Toutes les paroles, dans l'ordre : passes, enchères, coinche, surcoinche */
  bids: BiddingEntry[]
  taker: PlayerId | null
  value: number
  multiplier: 1 | 2 | 4
  status: DealStatus
  /** Points marqués par chaque équipe */
  scores: [number, number]
  /** La coinche ne coûtait rien : le preneur gagnait la partie en faisant son contrat */
  desperate: boolean
}

export interface Archive {
  code: string
  /**
   * When this archive was written, in ms: right after the game for the phone that ended it,
   * much later when another device wrote it instead. Never a date for the game: `endOf`.
   */
  finishedAt: number
  seating: Seating
  scores: [number, number]
  winner: 0 | 1
  deals: number
  /** Sièges tenus par un bot. Vide pour une partie entre humains. */
  bots: PlayerId[]
  players: Record<PlayerId, PlayerArchive>
  /** La soirée (code de sa première partie). Absente des archives d'avant le 25/09/2026. */
  evening?: string
  /** Points à dépasser, et partie en blitz. Absents : 1000 et partie normale. */
  target?: number
  blitz?: boolean
  /** Plis joués dans la partie, les donnes blitz n'en ont pas. Absent avant le 29/10/2026. */
  tricksPlayed?: number
  /**
   * First deal dealt, and end of the game (the count of its last deal), in ms. Absent
   * before 16/11/2026. Read the end through `endOf`.
   */
  startedAt?: number
  endedAt?: number
  /** Les donnes jouées, dans l'ordre. Absent avant le 16/11/2026. */
  dealLog?: ArchiveDeal[]
  /**
   * Shame stars of each team, **never written**: set at read time by `groupBots` before the
   * bots of one level are merged, which would otherwise mix the stars of both teams.
   */
  teamShameStars?: [number, number]
  /**
   * The seating before the bots of one level were grouped, **never written**: set at read
   * time by `groupBots`. The deal log names each bot by its own seat, and only this seating
   * tells which team it played for once two bots of each side have become one.
   */
  rawSeating?: Seating
  /**
   * The players of each team, **never written**: set at read time by `groupBots`, which
   * groups the bots of one level within each team here. `players` then holds every bot of
   * a level under one key, both teams together when such bots sit on both sides: whatever
   * is counted for one team is read here.
   */
  teamPlayers?: [Record<PlayerId, PlayerArchive>, Record<PlayerId, PlayerArchive>]
}

/**
 * When a game ended, in ms: the one reading of it, for every order and every date shown.
 * The end of the game when the archive has it, the time the archive was written otherwise
 * (archives from before the end was kept), which is a moment later for a game archived by
 * the phone that ended it.
 */
export const endOf = (a: Pick<Archive, 'endedAt' | 'finishedAt'>): number => a.endedAt ?? a.finishedAt

/** The coinches and surcoinches of a player as his condensed archive keeps them. */
export const coinchesOf = (
  line: BiddingLine,
): Pick<PlayerArchive, 'coinches' | 'coinchesWon' | 'surcoinches' | 'surcoinchesWon'> => ({
  coinches: line.coinches,
  coinchesWon: line.coinchesWon,
  surcoinches: line.surcoinches,
  surcoinchesWon: line.surcoinchesWon,
})

const empty = (): PlayerArchive => ({
  takes: 0,
  made: 0,
  downs: 0,
  scoredPoints: 0,
  conceded: 0,
  coinches: 0,
  coinchesWon: 0,
  surcoinches: 0,
  surcoinchesWon: 0,
  desperateCoinches: 0,
  belotesDeclared: 0,
  belotesForgotten: 0,
  shameStars: 0,
  finesses: 0,
  finessesFailed: 0,
  finessesTenTaken: 0,
  detail: [],
})

/** Les paroles de chaque donne, et l'heure de sa distribution. */
function auctions(events: GameEvent[]): Map<number, { at: number; bids: BiddingEntry[] }> {
  const out = new Map<number, { at: number; bids: BiddingEntry[] }>()
  let current: { at: number; bids: BiddingEntry[] } | null = null
  for (const e of events) {
    if (e.type === 'deal_started') {
      current = { at: e.at, bids: [] }
      out.set(e.dealNumber, current)
    } else if (!current) continue
    else if (e.type === 'bid') current.bids.push(e.entry)
    else if (e.type === 'coinche' || e.type === 'surcoinche')
      current.bids.push({ kind: e.type, player: e.player })
  }
  return out
}

/**
 * The deals of a game in brief, as the archive keeps them (`dealLog`): every deal played to
 * its end, with its bids, contract, outcome and whether a coinche was a desperate one. The
 * statistics of the game in progress read the same summary, so that a figure is computed
 * once, on `ArchiveDeal`, for a live game and for an archived one. `target` is the score to
 * pass, which tells a desperate coinche.
 */
export function dealLogOf(
  events: GameEvent[],
  seating: Seating,
  target: number = RULES.target,
): ArchiveDeal[] {
  const bidsOf = auctions(events)
  // The score before each deal: enough to know whether the taker won the game by making it.
  const before: [number, number] = [0, 0]
  return deals(events, seating)
    .filter((d) => d.status !== null)
    .map((d) => {
      const takerTeam = d.taker ? teamOfPlayer(d.taker, seating) : null
      const desperate = takerTeam !== null && d.coinchers.length > 0 && before[takerTeam] + d.value > target
      before[0] += d.scores[0]
      before[1] += d.scores[1]
      return {
        dealNumber: d.dealNumber,
        at: bidsOf.get(d.dealNumber)?.at ?? 0,
        dealer: d.dealer,
        bids: bidsOf.get(d.dealNumber)?.bids ?? [],
        taker: d.taker,
        value: d.value,
        multiplier: d.multiplier,
        status: d.status!,
        scores: d.scores,
        desperate,
      }
    })
}

/**
 * Construit le condensé. `hands` associe chaque numéro de donne aux quatre mains
 * distribuées, lues dans `deals/{n}` une fois la partie terminée ; `target`, l'objectif,
 * sert à reconnaître les coinches de désespoir.
 */
export function buildArchive(
  code: string,
  events: GameEvent[],
  seating: Seating,
  hands: Record<number, Record<string, Card[]>>,
  bots: PlayerId[] = [],
  target: number = RULES.target,
): Archive {
  const list = deals(events, seating).filter((d) => d.status !== null)
  const players = Object.fromEntries(seating.map((p) => [p, empty()])) as Record<PlayerId, PlayerArchive>
  // The same deals, in the same order: the summary tells which coinches were desperate.
  const dealLog = dealLogOf(events, seating, target)

  list.forEach((d, i) => {
    const { desperate } = dealLog[i]
    if (d.taker) {
      const a = players[d.taker]
      const team = teamOfPlayer(d.taker, seating)
      const isMade = d.status !== 'down'
      const hand = hands[d.dealNumber]?.[d.taker]
      a.takes += 1
      if (isMade) {
        a.made += 1
        a.scoredPoints += d.scores[team]
      } else {
        a.downs += 1
        a.conceded += d.scores[team === 0 ? 1 : 0]
      }
      a.detail.push({
        deal: d.dealNumber,
        value: d.value,
        strength: hand ? handStrength(hand, d.trump) : null,
        isMade,
        capot: d.capot,
      })
    }
    // Only the defence's coinche can be a desperate one; a surcoinche answers it.
    const defends = (p: PlayerId) =>
      d.taker !== null && teamOfPlayer(p, seating) !== teamOfPlayer(d.taker, seating)
    for (const c of d.coinchers) if (desperate && defends(c)) players[c].desperateCoinches! += 1
    if (d.beloteDeclaredBy) players[d.beloteDeclaredBy].belotesDeclared += 1
    if (d.beloteForgottenBy) players[d.beloteForgottenBy].belotesForgotten += 1
    // DEC-8 — l'étoile revient à l'équipe : ses deux joueurs la portent (depuis le 20/10/2026).
    if (d.shameStar) {
      players[d.shameStar].shameStars += 1
      const partner = partnerOf(d.shameStar, seating)
      if (players[partner]) players[partner].shameStars += 1
    }
  })

  // Coinches and surcoinches, each in its own count, as the deal summary tells them: the
  // same reading as the bidding statistics, desperate coinches aside.
  for (const [p, line] of biddingOf(dealLog, seating))
    if (players[p]) Object.assign(players[p], coinchesOf(line))

  for (const [p, r] of thinkTimes(events)) if (players[p]) players[p].thinkTime = r
  for (const [p, r] of bidDistribution(events)) if (players[p]) players[p].calls = r
  for (const [p, r] of bidGaps(events, seating)) if (players[p]) players[p].gaps = r
  for (const [p, r] of timesByPlayer(events)) if (players[p]) players[p].times = r

  const tricks = events.filter((e) => e.type === 'trick_done')
  for (const p of Object.values(players)) p.tricks = 0
  for (const e of tricks) if (players[e.winner]) players[e.winner].tricks! += 1

  for (const [p, t] of finesseTallies(finessesOfGame(events, seating[1], seating))) {
    players[p].finesses = t.tried
    players[p].finessesFailed = t.failed
    players[p].finessesTenTaken = t.tenTaken
  }

  const scores: [number, number] = [
    list.reduce((s, d) => s + d.scores[0], 0),
    list.reduce((s, d) => s + d.scores[1], 0),
  ]

  // The game ended when its last deal was counted. The `game_over` event is a write apart:
  // when the phone that counted the deal vanished before it, another one writes it later.
  const gameOver = events.find((e) => e.type === 'game_over')
  const lastCount = [...events].reverse().find((e) => e.type === 'deal_done')
  return {
    code,
    finishedAt: Date.now(),
    ...(dealLog.length ? { startedAt: dealLog[0].at } : {}),
    ...(gameOver ? { endedAt: lastCount?.at ?? gameOver.at } : {}),
    dealLog,
    seating,
    scores,
    winner: scores[0] > scores[1] ? 0 : 1,
    deals: list.length,
    tricksPlayed: tricks.length,
    bots,
    players,
  }
}
