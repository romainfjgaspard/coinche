import { describe, expect, it } from 'vitest'
import type { Archive, ArchiveDeal, PlayerArchive } from '../archive'
import type { BiddingEntry } from '../bidding'
import type { Seating } from '../players'
import {
  LEVEL_Z,
  PAUSE_MS,
  durations,
  floorOf,
  levelRange,
  levels,
  playingTime,
  supportOf,
} from '../statsDealLog'
import { duoStats, groupBots, playerStats, streaksOf, takesWithStrength } from '../statsGlobal'

const empty = (): PlayerArchive => ({
  takes: 0,
  made: 0,
  downs: 0,
  scoredPoints: 0,
  conceded: 0,
  coinches: 0,
  belotesDeclared: 0,
  belotesForgotten: 0,
  shameStars: 0,
  finesses: 0,
  finessesFailed: 0,
  detail: [],
})

const deal = (n: number, opts: Partial<ArchiveDeal> = {}): ArchiveDeal => ({
  dealNumber: n,
  at: n * 60_000,
  dealer: null,
  bids: [],
  taker: null,
  value: 80,
  multiplier: 1,
  status: 'made',
  scores: [0, 0],
  desperate: false,
  ...opts,
})

function game(seating: Seating, dealLog: ArchiveDeal[], opts: Partial<Archive> = {}): Archive {
  return {
    code: 'TEST',
    finishedAt: 0,
    seating,
    scores: [1010, 500],
    winner: 0,
    deals: dealLog.length,
    bots: [],
    players: Object.fromEntries(seating.map((p) => [p, empty()])),
    dealLog,
    ...opts,
  }
}

// Romain et Viv contre Benel et Roux
const SEATING: Seating = ['romain', 'benel', 'viv', 'roux']
const pass = (player: string): BiddingEntry => ({ kind: 'pass', player })
const bid = (player: string, value: number, suit: 'h' | 's' | 'd' | 'c'): BiddingEntry => ({
  kind: 'contract',
  player,
  value,
  suit,
})

describe('le soutien du partenaire', () => {
  it('compte une occasion quand le partenaire a ouvert une couleur, un soutien quand on la reprend', () => {
    const a = game(SEATING, [
      // Romain ouvre cœur, Viv monte à cœur : soutien de Viv.
      deal(1, { bids: [bid('romain', 80, 'h'), pass('benel'), bid('viv', 100, 'h'), pass('roux')] }),
      // Romain ouvre pique, Viv passe : occasion manquée.
      deal(2, { bids: [bid('romain', 80, 's'), pass('benel'), pass('viv'), pass('roux')] }),
      // Benel ouvre carreau, Roux annonce trèfle : une occasion, pas un soutien.
      deal(3, { bids: [pass('romain'), bid('benel', 80, 'd'), pass('viv'), bid('roux', 90, 'c')] }),
    ])
    const s = supportOf(a)
    expect(s.get('viv')).toEqual({ chances: 2, given: 1 })
    expect(s.get('roux')).toEqual({ chances: 1, given: 0 })
    // Romain a parlé avant Viv : aucune occasion.
    expect(s.get('romain')).toEqual({ chances: 0, given: 0 })
  })

  it("ne compte pas comme soutien la couleur qu'on avait ouverte soi-même", () => {
    const a = game(SEATING, [
      deal(1, {
        bids: [
          bid('romain', 80, 'h'),
          pass('benel'),
          bid('viv', 90, 'h'),
          pass('roux'),
          bid('romain', 100, 'h'),
        ],
      }),
    ])
    expect(supportOf(a).get('romain')).toEqual({ chances: 0, given: 0 })
    expect(supportOf(a).get('viv')).toEqual({ chances: 1, given: 1 })
  })

  it('gives no occasion to the partner who lets a coinche play: the bidding was closed', () => {
    const coinche = (player: string): BiddingEntry => ({ kind: 'coinche', player })
    // Romain says 80 spades, Benel coinches, Romain and Viv both let it play.
    const letPlay = game(SEATING, [
      deal(1, {
        taker: 'romain',
        bids: [bid('romain', 80, 's'), coinche('benel'), pass('romain'), pass('viv')],
      }),
    ])
    expect(supportOf(letPlay).get('viv')).toEqual({ chances: 0, given: 0 })
    // A surcoinche is no occasion either: nobody can announce a colour any more.
    const surcoinched = game(SEATING, [
      deal(1, {
        taker: 'romain',
        bids: [bid('romain', 80, 's'), coinche('benel'), { kind: 'surcoinche', player: 'viv' }],
      }),
    ])
    expect(supportOf(surcoinched).get('viv')).toEqual({ chances: 0, given: 0 })
    // What he said while the bidding was open still counts: here his pass over 80 spades.
    const passedFirst = game(SEATING, [
      deal(1, {
        taker: 'romain',
        bids: [
          bid('romain', 80, 's'),
          pass('benel'),
          pass('viv'),
          coinche('roux'),
          pass('romain'),
          pass('viv'),
        ],
      }),
    ])
    expect(supportOf(passedFirst).get('viv')).toEqual({ chances: 1, given: 0 })
  })

  it('se retrouve dans les tableaux des joueurs et des duos', () => {
    const a = game(SEATING, [
      deal(1, { bids: [bid('romain', 80, 'h'), pass('benel'), bid('viv', 100, 'h'), pass('roux')] }),
      deal(2, { bids: [pass('romain'), bid('benel', 80, 'd'), pass('viv'), bid('roux', 90, 'd')] }),
    ])
    const grouped = groupBots([a])
    expect(playerStats(grouped).find((p) => p.player === 'viv')).toMatchObject({
      supportChances: 1,
      supports: 1,
    })
    const duo = duoStats(grouped).find((d) => d.pair.includes('benel'))!
    expect(duo).toMatchObject({ supportChances: 1, supports: 1 })
  })
})

describe('les séries', () => {
  it('donne la série en cours, la meilleure et la pire', () => {
    expect(streaksOf([true, true, true, false, false, true])).toEqual({
      streak: 1,
      bestStreak: 3,
      worstStreak: 2,
    })
    expect(streaksOf([true, false, false])).toEqual({ streak: -2, bestStreak: 1, worstStreak: 2 })
    expect(streaksOf([])).toEqual({ streak: 0, bestStreak: 0, worstStreak: 0 })
  })

  it("suit l'ordre des parties, pas celui des archives", () => {
    const won = (finishedAt: number, w: 0 | 1) => game(SEATING, [], { finishedAt, winner: w })
    const romain = playerStats([won(3, 1), won(1, 0), won(2, 0)]).find((p) => p.player === 'romain')!
    expect(romain).toMatchObject({ streak: -1, bestStreak: 2, worstStreak: 1 })
  })

  it('keeps the order played when an archive was written long after its game', () => {
    const HOUR = 3_600_000
    // Lost, won, won, in that order. The archive of the first game was only written the
    // next day, after the two others: the time it was written says nothing of when it ended.
    const played = (endedAt: number, finishedAt: number, w: 0 | 1) =>
      game(SEATING, [], { endedAt, finishedAt, winner: w })
    const archives = [
      played(1 * HOUR, 30 * HOUR, 1),
      played(2 * HOUR, 2 * HOUR, 0),
      played(3 * HOUR, 3 * HOUR, 0),
    ]
    const romain = playerStats(archives).find((p) => p.player === 'romain')!
    expect(romain).toMatchObject({ streak: 2, bestStreak: 2, worstStreak: 1 })
  })

  it('falls back on the time the archive was written when the end of the game is unknown', () => {
    const won = (finishedAt: number, w: 0 | 1, endedAt?: number) =>
      game(SEATING, [], { finishedAt, winner: w, ...(endedAt === undefined ? {} : { endedAt }) })
    // An archive from before the end of a game was kept, between two that have it.
    const romain = playerStats([won(50, 0, 30), won(20, 1), won(11, 0, 10)]).find(
      (p) => p.player === 'romain',
    )!
    expect(romain).toMatchObject({ streak: 1, bestStreak: 1, worstStreak: 1 })
  })
})

describe('le temps de jeu', () => {
  // Une heure de départ quelconque : 0 voudrait dire « heure inconnue ».
  const T = 1_800_000_000_000
  it("va d'une première annonce à la suivante, puis jusqu'à la fin", () => {
    const a = game(
      SEATING,
      [deal(1, { at: T + 0 }), deal(2, { at: T + 180_000 }), deal(3, { at: T + 420_000 })],
      {
        endedAt: T + 600_000,
      },
    )
    expect(playingTime(a)).toEqual({ ms: 600_000, dealMs: [180_000, 240_000, 180_000], pauses: 0 })
  })

  it('remplace une pause par une donne de durée médiane', () => {
    const a = game(
      SEATING,
      [deal(1, { at: T + 0 }), deal(2, { at: T + 120_000 }), deal(3, { at: T + 120_000 + PAUSE_MS + 1 })],
      { endedAt: T + 120_000 + PAUSE_MS + 1 + 240_000 },
    )
    expect(playingTime(a)).toEqual({ ms: 120_000 + 240_000 + 180_000, dealMs: [120_000, 240_000], pauses: 1 })
  })

  it('fait la moyenne sur les parties qui la connaissent', () => {
    const quick = game(SEATING, [deal(1, { at: T + 0 })], { code: 'VITE', endedAt: T + 300_000 })
    const slow = game(SEATING, [deal(1, { at: T + 0 })], { code: 'LENT', endedAt: T + 900_000 })
    const old = game(SEATING, [], { dealLog: undefined })
    const d = durations([quick, slow, old])
    expect(d).toMatchObject({ games: 2, perGame: 600_000, perDeal: 600_000, paused: 0 })
    expect(d.longest?.archive.code).toBe('LENT')
    expect(d.shortest?.archive.code).toBe('VITE')
  })
})

describe('le niveau estimé', () => {
  it('retrouve le plus fort, même quand il change de partenaire', () => {
    // Romain apporte 40 points d'écart par donne ; les autres rien. Chacun joue avec tous.
    const seatings: Seating[] = [
      ['romain', 'benel', 'viv', 'roux'],
      ['romain', 'viv', 'roux', 'benel'],
      ['romain', 'roux', 'benel', 'viv'],
    ]
    const archives = seatings.map((s, g) =>
      game(
        s,
        Array.from({ length: 30 }, (_, i) => {
          const noise = ((i * 37 + g * 11) % 7) * 20 - 60
          const romainSide = s.indexOf('romain') % 2 === 0 ? 1 : -1
          const diff = 40 * romainSide + noise
          return deal(i + 1, { scores: [Math.max(0, diff), Math.max(0, -diff)] })
        }),
      ),
    )
    const l = levels(archives)
    expect(l[0].player).toBe('romain')
    expect(l[0].level).toBeGreaterThan(15)
    expect(l[0].sd).toBeGreaterThan(0)
    // Des niveaux rendus par rapport à la moyenne du groupe.
    expect(l.reduce((s, x) => s + x.level, 0)).toBeCloseTo(0, 6)
    expect(l.every((x) => x.deals === 90)).toBe(true)
  })

  it('ne dit rien sans donnes', () => {
    expect(levels([game(SEATING, [], { dealLog: undefined })])).toEqual([])
  })
})

describe('le minimum à annoncer, pour le panache', () => {
  it("vaut 80 sans annonce adverse, l'annonce adverse + 10 sinon", () => {
    const a = game(SEATING, [
      // Romain ouvre à 80, Benel monte à 130, Viv soutient à 140, Romain finit à 150.
      deal(1, {
        bids: [
          bid('romain', 80, 'h'),
          bid('benel', 130, 's'),
          bid('viv', 140, 'h'),
          pass('roux'),
          bid('romain', 150, 'h'),
        ],
      }),
      deal(2, { bids: [pass('romain'), bid('benel', 100, 'd'), pass('viv'), pass('roux')] }),
    ])
    // Le 140 de Viv, son partenaire, ne relève pas le minimum : seul le 130 de Benel compte.
    expect(floorOf(a, 1, 'romain')).toBe(140)
    expect(floorOf(a, 2, 'benel')).toBe(80)
    expect(floorOf(a, 3, 'benel')).toBeNull()
  })

  it('mesure le panache au-delà du minimum, capots à part', () => {
    const a = game(SEATING, [
      deal(1, {
        taker: 'romain',
        bids: [
          bid('romain', 80, 'h'),
          bid('benel', 130, 's'),
          pass('viv'),
          pass('roux'),
          bid('romain', 150, 'h'),
        ],
      }),
    ])
    a.players.romain.detail = [
      { deal: 1, value: 150, strength: 12, isMade: true, capot: false },
      { deal: 2, value: 250, strength: 18, isMade: true, capot: true },
    ]
    expect(takesWithStrength(groupBots([a]))).toEqual([
      { player: 'romain', strength: 12, value: 10, made: true, situation: 'opening' },
    ])
  })

  it('in support, counts only what the taker adds above his partner', () => {
    const a = game(SEATING, [
      // Viv opens hearts, Benel bids spades, Romain raises hearts: in support.
      deal(1, {
        taker: 'romain',
        bids: [bid('viv', 80, 'h'), bid('benel', 100, 's'), bid('romain', 120, 'h')],
      }),
      // Viv says hearts twice, the second time over Benel: her last word in hearts counts.
      deal(2, {
        taker: 'romain',
        bids: [bid('viv', 80, 'h'), bid('benel', 90, 's'), bid('viv', 100, 'h'), bid('romain', 120, 'h')],
      }),
      // Viv's diamonds are another colour: only her 80 in hearts raises the floor.
      deal(3, {
        taker: 'romain',
        bids: [
          bid('viv', 80, 'h'),
          pass('benel'),
          pass('romain'),
          pass('roux'),
          bid('viv', 100, 'd'),
          pass('benel'),
          bid('romain', 110, 'h'),
        ],
      }),
      // Nobody of his team said hearts before Romain: at the opening, the floor is unchanged.
      deal(4, { taker: 'romain', bids: [bid('viv', 90, 'd'), pass('benel'), bid('romain', 100, 'h')] }),
    ])
    // The higher of 80, the opponents' 100 + 10 and the partner's 80 + 10.
    expect(floorOf(a, 1, 'romain')).toBe(110)
    expect(floorOf(a, 2, 'romain')).toBe(110)
    expect(floorOf(a, 3, 'romain')).toBe(90)
    expect(floorOf(a, 4, 'romain')).toBe(80)
  })

  it('tells the situation of each take, and leaves aside a game without its deal log', () => {
    const a = game(SEATING, [
      deal(1, { taker: 'romain', bids: [bid('viv', 80, 'h'), pass('benel'), bid('romain', 100, 'h')] }),
      deal(2, { taker: 'romain', bids: [bid('romain', 90, 's')] }),
    ])
    a.players.romain.detail = [
      { deal: 1, value: 100, strength: 12, isMade: false, capot: false },
      { deal: 2, value: 90, strength: 9, isMade: true, capot: false },
    ]
    expect(takesWithStrength(groupBots([a]))).toEqual([
      { player: 'romain', strength: 12, value: 10, made: false, situation: 'support' },
      { player: 'romain', strength: 9, value: 10, made: true, situation: 'opening' },
    ])
    const unlogged = { ...a, dealLog: undefined }
    expect(takesWithStrength(groupBots([unlogged]))).toEqual([])
  })
})

describe('the range of a contribution', () => {
  it('spans 1.28 standard deviations on each side: eight chances in ten', () => {
    expect(LEVEL_Z).toBe(1.28)
    const { low, high } = levelRange({ player: 'romain', level: 15, sd: 10, deals: 40 })
    expect(low).toBeCloseTo(2.2)
    expect(high).toBeCloseTo(27.8)
  })

  it('is a point when nothing is uncertain', () => {
    expect(levelRange({ player: 'viv', level: -3, sd: 0, deals: 1 })).toEqual({ low: -3, high: -3 })
  })
})
