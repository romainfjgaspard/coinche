/**
 * Statistiques tirées du résumé des donnes (`dealLog`), déposé dans l'archive depuis le
 * 16/11/2026 et recalculé pour les parties d'avant : le soutien du partenaire, le temps
 * de jeu, et le niveau estimé de chacun.
 *
 * Pur, comme `statsGlobal` : on ne relit jamais le journal ici.
 */
import { type Archive, type Support, coinchesOf } from './archive'
import type { BiddingEntry } from './bidding'
import { SUITS, type Suit } from './cards'
import { type PlayerId, partnerOf, teamOfPlayer } from './players'
import { biddingOf, contractDeclaration, emptyBiddingLine, situationOf } from './statsBids'

// ——— Soutien du partenaire ————————————————————————————————————————————————

/** La couleur d'une annonce : un contrat, ou un capot / une générale à la couleur. */
function suitOf(b: BiddingEntry): Suit | null {
  if (b.kind === 'contract') return b.suit
  if (b.kind === 'capot' || b.kind === 'generale')
    return (SUITS as readonly string[]).includes(b.declaration) ? (b.declaration as Suit) : null
  return null
}

/**
 * Le soutien du partenaire, joueur par joueur. Sur une donne, un joueur a une **occasion**
 * de soutenir dès qu'il parle (passe, annonce ou coinche) alors que la dernière couleur
 * annoncée par son partenaire est en jeu ; il **soutient** s'il annonce ensuite cette
 * couleur. Une couleur que le joueur avait ouverte lui-même ne compte pas : c'est alors
 * le partenaire qui l'a soutenu, pas l'inverse. Une seule occasion par donne.
 *
 * A coinche closes the bidding: what is said after it (letting it play, or a surcoinche)
 * is no occasion, since nobody can announce a colour any more.
 */
export function supportOf(a: Archive): Map<PlayerId, Support> {
  const out = new Map<PlayerId, Support>(a.seating.map((p) => [p, { chances: 0, given: 0 }]))
  for (const d of a.dealLog ?? []) {
    for (const p of a.seating) {
      const partner = partnerOf(p, a.seating)
      const mine = new Set<Suit>()
      let theirs: Suit | null = null
      let chance = false
      let given = false
      const coincheAt = d.bids.findIndex((b) => b.kind === 'coinche')
      for (const b of coincheAt < 0 ? d.bids : d.bids.slice(0, coincheAt + 1)) {
        const suit = suitOf(b)
        if (b.player === partner) {
          if (suit) theirs = mine.has(suit) ? null : suit
          continue
        }
        if (b.player !== p) continue
        if (theirs) {
          chance = true
          if (suit === theirs) given = true
        }
        if (suit) mine.add(suit)
      }
      const s = out.get(p)!
      if (chance) s.chances += 1
      if (given) s.given += 1
    }
  }
  return out
}

// ——— The floor of a take, and its situation ————————————————————————————————————

/**
 * The least the taker could announce when he made his final announcement: 80, or 10 more
 * than the highest opponents' announcement before it. Going from 80 to 150 because the
 * opponents said 140 is not daring: the panache is measured above this floor. In support
 * (his partner had said the colour first, `situationOf`), the partner's last announcement
 * in the colour + 10 raises it too, so that only what he adds above his partner counts.
 */
export function floorOf(a: Archive, dealNumber: number, taker: PlayerId): number | null {
  const d = a.dealLog?.find((x) => x.dealNumber === dealNumber)
  if (!d) return null
  const team = teamOfPlayer(taker, a.seating)
  let last = -1
  d.bids.forEach((b, i) => {
    if (b.player === taker && (b.kind === 'contract' || b.kind === 'capot' || b.kind === 'generale')) last = i
  })
  if (last < 0) return null
  const before = d.bids.slice(0, last)
  let floor = 80
  for (const b of before)
    if (b.kind === 'contract' && teamOfPlayer(b.player, a.seating) !== team)
      floor = Math.max(floor, b.value + 10)
  if (situationOf(d, taker, a.seating) === 'support') {
    const colour = contractDeclaration(d)
    const partner = partnerOf(taker, a.seating)
    for (const b of before)
      if (b.kind === 'contract' && b.player === partner && b.suit === colour)
        floor = Math.max(floor, b.value + 10)
  }
  return floor
}

/**
 * The archive with what the statistics draw from the deal summaries and that depends on
 * the exact seating: the support of each player, and the floor and situation of each
 * take. Done before the bots of one level are grouped, which no longer know which bot
 * partnered which.
 *
 * The coinches and surcoinches of each player are read there too, in place of the counts
 * of his condensed archive: an archive written when `coinches` still added the surcoinches
 * to the coinches then reads like any other.
 */
export function withDealLog(a: Archive): Archive {
  if (!a.dealLog) return a
  const support = supportOf(a)
  const bidding = biddingOf(a.dealLog, a.seating)
  const deals = new Map(a.dealLog.map((d) => [d.dealNumber, d]))
  return {
    ...a,
    players: Object.fromEntries(
      Object.entries(a.players).map(([p, v]) => [
        p,
        {
          ...v,
          ...coinchesOf(bidding.get(p) ?? emptyBiddingLine()),
          ...(support.has(p) ? { support: support.get(p) } : {}),
          detail: v.detail.map((d) => {
            const deal = deals.get(d.deal)
            const situation = deal ? situationOf(deal, p, a.seating) : null
            const floor = floorOf(a, d.deal, p)
            return {
              ...d,
              ...(floor === null ? {} : { floor }),
              ...(situation === null ? {} : { situation }),
            }
          }),
        },
      ]),
    ),
  }
}

// ——— Temps de jeu ————————————————————————————————————————————————————————————

/** Au-delà de 20 minutes entre deux donnes, la table a fait une pause (ou s'est arrêtée là). */
export const PAUSE_MS = 20 * 60 * 1000

const sum = (l: number[]): number => l.reduce((s, v) => s + v, 0)
const median = (l: number[]): number | null => {
  if (!l.length) return null
  const s = [...l].sort((x, y) => x - y)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export interface PlayingTime {
  /** Temps de jeu, pauses retirées, en ms */
  ms: number
  /** La durée de chaque donne jouée d'une traite, en ms */
  dealMs: number[]
  /** Pauses retirées : chacune compte pour une donne de durée médiane */
  pauses: number
}

/**
 * The playing time of a game: from the dealing of its first deal to the dealing of the
 * next one, and so on until the end of the game. A game resumed the next day must not
 * count the night: a gap of more than 20 minutes is a pause, replaced by a deal of median
 * length.
 */
export function playingTime(a: Archive): PlayingTime | null {
  const log = a.dealLog
  if (!log?.length || !a.endedAt || log.some((d) => !d.at)) return null
  const marks = [...log.map((d) => d.at), a.endedAt]
  const gaps = marks.slice(1).map((t, i) => t - marks[i])
  const dealMs = gaps.filter((g) => g <= PAUSE_MS)
  const pauses = gaps.length - dealMs.length
  return { ms: sum(dealMs) + pauses * (median(dealMs) ?? 0), dealMs, pauses }
}

export interface Durations {
  /** Parties dont on connaît le temps de jeu */
  games: number
  /** Temps de jeu moyen d'une partie, et d'une donne, en ms */
  perGame: number | null
  perDeal: number | null
  longest: { archive: Archive; ms: number } | null
  shortest: { archive: Archive; ms: number } | null
  /** Parties interrompues par au moins une pause */
  paused: number
}

export function durations(archives: Archive[]): Durations {
  const times = archives.flatMap((a) => {
    const t = playingTime(a)
    return t ? [{ archive: a, ...t }] : []
  })
  const deals = times.flatMap((t) => t.dealMs)
  const byLength = [...times].sort((x, y) => x.ms - y.ms)
  const pick = (t: (typeof times)[number] | undefined) => (t ? { archive: t.archive, ms: t.ms } : null)
  return {
    games: times.length,
    perGame: times.length ? sum(times.map((t) => t.ms)) / times.length : null,
    perDeal: deals.length ? sum(deals) / deals.length : null,
    longest: pick(byLength.at(-1)),
    shortest: pick(byLength[0]),
    paused: times.filter((t) => t.pauses > 0).length,
  }
}

// ——— Niveau estimé ——————————————————————————————————————————————————————————

export interface Level {
  player: PlayerId
  /** Points apportés à l'écart de son équipe à chaque donne, par rapport à la moyenne du groupe */
  level: number
  /** Écart type a posteriori de ce niveau */
  sd: number
  /** Donnes jouées */
  deals: number
}

/** A range of eight chances in ten: 1.28 standard deviations on each side of a level. */
export const LEVEL_Z = 1.28

/** Where a player's contribution lies, eight chances in ten. */
export const levelRange = (l: Level): { low: number; high: number } => ({
  low: l.level - LEVEL_Z * l.sd,
  high: l.level + LEVEL_Z * l.sd,
})

/** Inverse d'une petite matrice symétrique définie positive (Gauss-Jordan). */
function inverse(m: number[][]): number[][] {
  const n = m.length
  const a = m.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))])
  for (let c = 0; c < n; c++) {
    let pivot = c
    for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[pivot][c])) pivot = r
    ;[a[c], a[pivot]] = [a[pivot], a[c]]
    const k = a[c][c]
    for (let j = 0; j < 2 * n; j++) a[c][j] /= k
    for (let r = 0; r < n; r++) {
      if (r === c || a[r][c] === 0) continue
      const f = a[r][c]
      for (let j = 0; j < 2 * n; j++) a[r][j] -= f * a[c][j]
    }
  }
  return a.map((row) => row.slice(n))
}

/**
 * Le niveau de chacun, estimé donne par donne. Modèle : l'écart de points d'une donne
 * (points de l'équipe moins points de l'adversaire) vaut la somme des niveaux des deux
 * partenaires moins celle des deux adversaires, plus un bruit gaussien (la donne, les
 * cartes). Chaque niveau suit a priori une loi normale centrée d'écart type `prior` :
 * avec peu de donnes, un joueur reste près de la moyenne. La variance du bruit est
 * estimée par EM. On rend chaque niveau par rapport à la moyenne du groupe, avec son
 * incertitude a posteriori.
 *
 * Les bots d'un même niveau regroupés ne font qu'un joueur : deux partenaires comptent
 * double, deux adversaires s'annulent.
 */
export function levels(archives: Archive[], prior = 20): Level[] {
  const players = [...new Set(archives.filter((a) => a.dealLog?.length).flatMap((a) => a.seating))]
  const n = players.length
  if (n < 2) return []
  const index = new Map(players.map((p, i) => [p, i]))
  const xtx = players.map(() => players.map(() => 0))
  const xty = players.map(() => 0)
  const dealsOf = players.map(() => 0)
  let yy = 0
  let m = 0
  for (const a of archives) {
    const x = players.map(() => 0)
    a.seating.forEach((p, seat) => (x[index.get(p)!] += seat % 2 === 0 ? 1 : -1))
    const present = players.map((_, i) => a.seating.some((p) => index.get(p) === i))
    for (const d of a.dealLog ?? []) {
      const y = d.scores[0] - d.scores[1]
      for (let i = 0; i < n; i++) {
        if (present[i]) dealsOf[i] += 1
        xty[i] += x[i] * y
        for (let j = 0; j < n; j++) xtx[i][j] += x[i] * x[j]
      }
      yy += y * y
      m += 1
    }
  }
  if (m === 0) return []

  let noise = yy / m
  let mean: number[] = []
  let cov: number[][] = []
  for (let step = 0; step < 50; step++) {
    cov = inverse(xtx.map((row, i) => row.map((v, j) => v / noise + (i === j ? 1 / prior ** 2 : 0))))
    mean = cov.map((row) => row.reduce((s, v, j) => s + (v * xty[j]) / noise, 0))
    // E[‖y − Xβ‖²] sous la loi a posteriori : résidus de la moyenne, plus tr(XᵀX Σ).
    let rss = yy
    for (let i = 0; i < n; i++) {
      rss -= 2 * mean[i] * xty[i]
      for (let j = 0; j < n; j++) rss += mean[i] * xtx[i][j] * mean[j] + xtx[i][j] * cov[j][i]
    }
    const next = Math.max(1, rss / m)
    if (Math.abs(next - noise) < 1e-6 * noise) break
    noise = next
  }

  // Par rapport à la moyenne du groupe : βᵢ − β̄, de variance (eᵢ − 1/n)ᵀ Σ (eᵢ − 1/n).
  const avg = sum(mean) / n
  const total = sum(cov.map((row) => sum(row)))
  return players
    .map((player, i) => ({
      player,
      level: mean[i] - avg,
      sd: Math.sqrt(Math.max(0, cov[i][i] - (2 / n) * sum(cov[i]) + total / n ** 2)),
      deals: dealsOf[i],
    }))
    .sort((x, y) => y.level - x.level)
}
