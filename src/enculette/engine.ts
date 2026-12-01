/**
 * L'enculette : le moteur, pur et sans réseau (règles dans docs/ENCULETTE.md).
 *
 * Trois joueurs, chacun pour soi, 24 cartes (sans les 7 ni les 8), huit cartes chacun.
 * Pas d'enchères : la donne commence sans atout, et la couleur de la première carte
 * posée par un joueur qui ne peut pas fournir devient l'atout jusqu'à la fin de la donne.
 * On veut faire **le moins de points** ; la partie s'arrête quand quelqu'un franchit la
 * limite.
 *
 * Comme pour la coinche, l'état d'une donne se déduit de la suite des cartes posées :
 * l'atout compris, puisqu'il naît d'une carte.
 */
import { type Card, DECK, type Suit, isTrump, rankOf, strength, suitOf, value } from '../game/cards'
import type { PlayerId } from '../game/players'

/** Les trois places, dans le sens du jeu. */
export type Seating3 = readonly [PlayerId, PlayerId, PlayerId]

/** Le paquet de 24 : le jeu de 32 sans les 7 ni les 8. */
export const DECK24: Card[] = DECK.filter((c) => rankOf(c) !== '7' && rankOf(c) !== '8')
export const DEAL_PATTERN = [3, 2, 3] as const
export const TRICKS_PER_DEAL = 8
export const LAST_TRICK_BONUS = 10
/** Capot : celui qui a tout ramassé marque 0, les deux autres prennent 50. */
export const CAPOT_PENALTY = 50

const seatOf = (p: PlayerId, s: Seating3): number => s.indexOf(p)
const atSeat = (seat: number, s: Seating3): PlayerId => s[((seat % 3) + 3) % 3]
/** Le joueur suivant, dans le sens du jeu : celui à gauche. */
export const nextOf = (p: PlayerId, s: Seating3): PlayerId => atSeat(seatOf(p, s) + 1, s)

// ——— La donne ——————————————————————————————————————————————————————————————————

/** 3-2-3, en commençant par le joueur à gauche du donneur. */
export function dealHands(pile: Card[], dealer: PlayerId, seating: Seating3): Record<PlayerId, Card[]> {
  if (pile.length !== 24) throw new Error(`Paquet de ${pile.length} cartes, 24 attendues`)
  const order = [1, 2, 3].map((i) => atSeat(seatOf(dealer, seating) + i, seating))
  const hands = Object.fromEntries(order.map((p) => [p, [] as Card[]])) as Record<PlayerId, Card[]>
  let i = 0
  for (const size of DEAL_PATTERN) {
    for (const p of order) {
      hands[p].push(...pile.slice(i, i + size))
      i += size
    }
  }
  return hands
}

/** Un paquet mélangé, hasard injectable pour que les tests soient sûrs. */
export function shuffled(random: () => number = Math.random): Card[] {
  const out = [...DECK24]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// ——— Le jeu de la carte ————————————————————————————————————————————————————————

export interface Play {
  player: PlayerId
  card: Card
}

export interface Trick {
  leader: PlayerId
  plays: Play[]
  winner: PlayerId
}

export interface DealState {
  seating: Seating3
  /** À gauche du donneur */
  firstLeader: PlayerId
  /** Null tant que tout le monde a fourni ; fixé par la première coupe, jusqu'à la fin */
  trump: Suit | null
  current: Play[]
  completed: Trick[]
}

export const newDeal = (seating: Seating3, dealer: PlayerId): DealState => ({
  seating,
  firstLeader: nextOf(dealer, seating),
  trump: null,
  current: [],
  completed: [],
})

export const isDealOver = (s: DealState): boolean => s.completed.length === TRICKS_PER_DEAL

/** Qui entame le pli en cours : le gagnant du précédent, sinon le joueur à gauche du donneur. */
export const leaderOf = (s: DealState): PlayerId => s.completed.at(-1)?.winner ?? s.firstLeader

export function currentPlayer(s: DealState): PlayerId | null {
  if (isDealOver(s)) return null
  return atSeat(seatOf(leaderOf(s), s.seating) + s.current.length, s.seating)
}

/**
 * L'index de la carte maîtresse du pli. Sans atout (ou tant qu'aucun atout n'est tombé),
 * la plus forte de la couleur demandée (A > 10 > R > D > V > 9) ; sinon le plus fort atout.
 */
function winningIndex(plays: Play[], trump: Suit | null): number {
  const lead = suitOf(plays[0].card)
  let best = 0
  for (let i = 1; i < plays.length; i++) {
    const c = plays[i].card
    const b = plays[best].card
    const cTrump = isTrump(c, trump)
    const bTrump = isTrump(b, trump)
    if (cTrump && !bTrump) best = i
    else if (cTrump === bTrump && suitOf(c) === suitOf(b) && strength(c, trump) > strength(b, trump)) best = i
    else if (!cTrump && !bTrump && suitOf(b) !== lead && suitOf(c) === lead) best = i
  }
  return best
}

/**
 * Les cartes qu'un joueur a le droit de poser.
 * - Celui qui entame joue ce qu'il veut.
 * - Il faut fournir la couleur demandée ; à l'atout, monter si on le peut.
 * - Sans atout encore : qui ne peut pas fournir joue ce qu'il veut, et sa couleur
 *   devient l'atout.
 * - Atout fixé : qui ne peut pas fournir doit couper, surcouper s'il le peut, sinon
 *   sous-couper ; sans atout en main, il joue ce qu'il veut. Pas de partenaire : on
 *   n'est jamais dispensé de couper.
 */
export function playable(s: DealState, hand: Card[]): Card[] {
  if (s.current.length === 0) return [...hand]
  const lead = suitOf(s.current[0].card)
  const followers = hand.filter((c) => suitOf(c) === lead)
  const best = s.current[winningIndex(s.current, s.trump)].card

  if (followers.length > 0) {
    if (lead === s.trump) {
      const higher = followers.filter((c) => strength(c, s.trump) > strength(best, s.trump))
      return higher.length > 0 ? higher : followers
    }
    return followers
  }
  if (s.trump === null) return [...hand]
  const trumps = hand.filter((c) => isTrump(c, s.trump))
  if (trumps.length === 0) return [...hand]
  if (isTrump(best, s.trump)) {
    const higher = trumps.filter((c) => strength(c, s.trump) > strength(best, s.trump))
    return higher.length > 0 ? higher : trumps
  }
  return trumps
}

export class IllegalPlay extends Error {}

/** Applique un coup déjà journalisé, sans le revalider : l'atout naît de la première coupe. */
export function applyPlayed(s: DealState, player: PlayerId, card: Card): DealState {
  if (isDealOver(s)) throw new IllegalPlay('La donne est terminée')
  const trump =
    s.trump === null && s.current.length > 0 && suitOf(card) !== suitOf(s.current[0].card)
      ? suitOf(card)
      : s.trump
  const current = [...s.current, { player, card }]
  if (current.length < 3) return { ...s, trump, current }
  const winner = current[winningIndex(current, trump)].player
  return {
    ...s,
    trump,
    current: [],
    completed: [...s.completed, { leader: leaderOf(s), plays: current, winner }],
  }
}

/** Pose une carte, après avoir vérifié que c'est son tour et que le coup est permis. */
export function play(s: DealState, player: PlayerId, card: Card, hand: Card[]): DealState {
  if (player !== currentPlayer(s)) throw new IllegalPlay(`Ce n'est pas à ${player} de jouer`)
  if (!hand.includes(card)) throw new IllegalPlay(`${card} n'est pas dans la main de ${player}`)
  if (!playable(s, hand).includes(card)) throw new IllegalPlay(`${card} n'est pas jouable ici`)
  return applyPlayed(s, player, card)
}

// ——— Le décompte ———————————————————————————————————————————————————————————————

export interface DealResult {
  /** Points marqués par chacun sur la donne */
  points: Record<PlayerId, number>
  /** Points ramassés dans les plis, dix de der compris, avant la règle du capot */
  cardPoints: Record<PlayerId, number>
  tricks: Record<PlayerId, number>
  trump: Suit | null
  /** Celui qui a ramassé les huit plis, s'il y en a un */
  capot: PlayerId | null
}

/**
 * Chacun marque les points de ses plis, comptés à l'**atout final** (valet 20, neuf 14
 * à l'atout) — y compris les plis joués avant la coupe — plus 10 pour le dernier pli.
 * Sans coupe de toute la donne, tout se compte sans atout : 130 points au lieu de 162.
 * Capot : celui qui a tout pris marque 0, les deux autres 50.
 */
export function scoreDeal(s: DealState): DealResult {
  if (!isDealOver(s)) throw new Error('La donne n’est pas terminée')
  const cardPoints = Object.fromEntries(s.seating.map((p) => [p, 0])) as Record<PlayerId, number>
  const tricks = Object.fromEntries(s.seating.map((p) => [p, 0])) as Record<PlayerId, number>
  for (const t of s.completed) {
    cardPoints[t.winner] += t.plays.reduce((sum, p) => sum + value(p.card, s.trump), 0)
    tricks[t.winner] += 1
  }
  cardPoints[s.completed.at(-1)!.winner] += LAST_TRICK_BONUS
  const capot = s.seating.find((p) => tricks[p] === TRICKS_PER_DEAL) ?? null
  const points = capot
    ? (Object.fromEntries(s.seating.map((p) => [p, p === capot ? 0 : CAPOT_PENALTY])) as Record<
        PlayerId,
        number
      >)
    : { ...cardPoints }
  return { points, cardPoints, tricks, trump: s.trump, capot }
}

// ——— La partie —————————————————————————————————————————————————————————————————

/** La partie s'arrête dès qu'un joueur dépasse la limite (comme la coinche : strictement). */
export const isGameOver = (totals: Record<PlayerId, number>, target: number): boolean =>
  Object.values(totals).some((v) => v > target)

/** Les gagnants : le moins de points. À égalité, la victoire est partagée. */
export function winnersOf(totals: Record<PlayerId, number>): PlayerId[] {
  const min = Math.min(...Object.values(totals))
  return Object.keys(totals).filter((p) => totals[p] === min)
}

/** Le donneur suivant : le joueur à gauche. */
export const nextDealer = (dealer: PlayerId, seating: Seating3): PlayerId => nextOf(dealer, seating)
