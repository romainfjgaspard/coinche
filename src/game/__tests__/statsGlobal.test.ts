import { describe, expect, it } from 'vitest'
import type { Archive, ArchiveDeal, PlayerArchive } from '../archive'
import type { BiddingEntry } from '../bidding'
import type { Seating } from '../players'
import { BID_LEVELS } from '../statsBidding'
import {
  PAIRS,
  pairKey,
  duoStats,
  playersOf,
  playerStats,
  pairsPlayed,
  takesOf,
  tierGrids,
  globalSummary,
  groupBots,
  globalBidding,
  untalliedTens,
  panacheTitles,
  takeOfTheCentury,
  type PlayerStats,
  type TierCounts,
} from '../statsGlobal'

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

function game(opts: {
  code: string
  seating: Seating
  scores: [number, number]
  deals?: number
  target?: number
  players?: Partial<Record<string, Partial<PlayerArchive>>>
}): Archive {
  const players: Archive['players'] = Object.fromEntries(opts.seating.map((p) => [p, empty()]))
  for (const [j, p] of Object.entries(opts.players ?? {})) {
    Object.assign(players[j as keyof typeof players], p)
  }
  return {
    code: opts.code,
    finishedAt: 0,
    seating: opts.seating,
    scores: opts.scores,
    winner: opts.scores[0] > opts.scores[1] ? 0 : 1,
    deals: opts.deals ?? 10,
    bots: [],
    players,
    ...(opts.target ? { target: opts.target } : {}),
  }
}

/** The non-empty tiers of a grid line, as `{ tier: [wins, losses] }`. */
const tiersOf = (c: TierCounts): Record<string, [number, number]> =>
  Object.fromEntries(
    BID_LEVELS.map((t, i): [string, [number, number]] => [t, [c.wins[i], c.losses[i]]]).filter(
      ([, [w, l]]) => w + l > 0,
    ),
  )
const emptyCounts = (): TierCounts => ({ wins: [], losses: [] })

const bid = (player: string, value: number): BiddingEntry => ({ kind: 'contract', player, value, suit: 'h' })
const coinche = (player: string): BiddingEntry => ({ kind: 'coinche', player })
const surcoinche = (player: string): BiddingEntry => ({ kind: 'surcoinche', player })
const logged = (
  n: number,
  taker: string | null,
  value: number,
  status: ArchiveDeal['status'],
  bids: BiddingEntry[],
): ArchiveDeal => ({
  dealNumber: n,
  at: n,
  dealer: null,
  bids,
  taker,
  value,
  multiplier: bids.some((b) => b.kind === 'surcoinche') ? 4 : bids.some((b) => b.kind === 'coinche') ? 2 : 1,
  status,
  scores: [0, 0],
  desperate: false,
})

// Deux placements différents : les duos changent d'une partie à l'autre
const A: Seating = ['romain', 'benel', 'viv', 'roux'] // Romain+Viv contre Benel+Roux
const B: Seating = ['romain', 'viv', 'roux', 'benel'] // Romain+Roux contre Viv+Benel

const ARCHIVES: Archive[] = [
  game({
    code: 'AAAA',
    seating: A,
    scores: [1010, 600],
    players: {
      viv: {
        takes: 3,
        made: 3,
        scoredPoints: 300,
        detail: [
          { deal: 1, value: 90, strength: 10, isMade: true, capot: false },
          { deal: 2, value: 110, strength: 14, isMade: true, capot: false },
          { deal: 3, value: 250, strength: 18, isMade: true, capot: true },
        ],
      },
      roux: {
        takes: 2,
        downs: 2,
        conceded: 200,
        shameStars: 1,
        detail: [
          { deal: 4, value: 120, strength: 8, isMade: false, capot: false },
          { deal: 5, value: 100, strength: 9, isMade: false, capot: false },
        ],
      },
    },
  }),
  game({
    code: 'BBBB',
    seating: B,
    scores: [400, 1010],
    players: {
      benel: {
        takes: 2,
        made: 1,
        downs: 1,
        scoredPoints: 90,
        conceded: 100,
        detail: [
          { deal: 1, value: 90, strength: 11, isMade: true, capot: false },
          { deal: 2, value: 100, strength: 9, isMade: false, capot: false },
        ],
      },
    },
  }),
]

describe('les six paires', () => {
  it('existent toutes, une seule fois chacune', () => {
    expect(PAIRS).toHaveLength(6)
    expect(new Set(PAIRS.map(pairKey)).size).toBe(6)
  })
})

describe('statistiques par duo', () => {
  const duos = duoStats(ARCHIVES)

  it('ne compte que les duos qui ont joué', () => {
    // Deux parties, deux placements : quatre paires ont joué
    expect(duos).toHaveLength(4)
  })

  it('attribue la victoire au bon camp', () => {
    const winner = duos.find((d) => pairKey(d.pair) === pairKey(['romain', 'viv']))!
    expect(winner).toMatchObject({ games: 1, won: 1 })
    const loser = duos.find((d) => pairKey(d.pair) === pairKey(['benel', 'roux']))!
    expect(loser).toMatchObject({ games: 1, won: 0 })
  })

  it('additionne les prises des deux joueurs de la paire', () => {
    const rv = duos.find((d) => pairKey(d.pair) === pairKey(['romain', 'viv']))!
    expect(rv.takes).toBe(3)
    expect(rv.scoredPoints).toBe(300)
  })

  it('retient le pire score, pas le meilleur', () => {
    const br = duos.find((d) => pairKey(d.pair) === pairKey(['benel', 'roux']))!
    expect(br.worstScore).toBe(600)
  })

  it("compte une victoire pour l'objectif + 10, quel que soit le score final", () => {
    const big = game({ code: 'CCCC', seating: A, scores: [1160, 300], players: {} })
    const rv = duoStats([big]).find((d) => pairKey(d.pair) === pairKey(['romain', 'viv']))!
    expect(rv.averageScore).toBe(1010)
    const in500 = game({ code: 'DDDD', seating: A, scores: [580, 300], players: {}, target: 500 })
    const rv500 = duoStats([in500]).find((d) => pairKey(d.pair) === pairKey(['romain', 'viv']))!
    expect(rv500.averageScore).toBe(510)
    // La défaite garde son score réel
    expect(duoStats([big]).find((d) => pairKey(d.pair) === pairKey(['benel', 'roux']))!.averageScore).toBe(
      300,
    )
  })
})

describe('statistiques par joueur', () => {
  const players = playerStats(ARCHIVES)

  it('compte toutes les parties pour tout le monde', () => {
    for (const j of players) expect(j.games).toBe(2)
  })

  it('suit le camp du joueur, qui change de partie en partie', () => {
    // Romain gagne la première (équipe 0) et perd la seconde (équipe 0 aussi)
    const romain = players.find((j) => j.player === 'romain')!
    expect(romain.won).toBe(1)
    // Benel perd la première puis gagne la seconde
    const benel = players.find((j) => j.player === 'benel')!
    expect(benel.won).toBe(1)
  })

  it('leaves the panache aside for games without their deal log', () => {
    const roux = players.find((j) => j.player === 'roux')!
    expect(roux.panache.opening).toEqual({ value: null, takes: 0, made: 0 })
  })
})

describe('les mêmes colonnes pour un duo et pour un joueur', () => {
  // Partie AAAA : Romain+Viv contre Benel+Roux. Viv tient 3 contrats (dont un capot), Roux en chute 2.
  const duos = duoStats(ARCHIVES)
  const players = playerStats(ARCHIVES)
  const rv = duos.find((d) => pairKey(d.pair) === pairKey(['romain', 'viv']))!
  const viv = players.find((j) => j.player === 'viv')!

  it("compte une donne gagnée pour son contrat tenu ou celui de l'adversaire chuté", () => {
    expect(rv.dealsWon).toBe(3 + 2)
    // Viv gagne aussi ces cinq donnes-là ; en BBBB (avec Benel), le contrat tenu de Benel
    expect(viv.dealsWon).toBe(5 + 1)
  })

  it("donne l'enchère moyenne sans les capots, pour le duo comme pour le joueur", () => {
    expect(rv.averageBid).toBe(100)
    expect(viv.averageBid).toBe(100)
  })

  it('compte capots et générales ensemble, la générale sans drapeau capot', () => {
    expect(rv).toMatchObject({ bigTakes: 1, bigMade: 1 })
    const withGenerale = game({
      code: 'GGGG',
      seating: A,
      scores: [1010, 0],
      players: {
        romain: {
          takes: 1,
          made: 0,
          downs: 1,
          detail: [{ deal: 1, value: 250, strength: 20, isMade: false, capot: false }],
        },
      },
    })
    const romain = playerStats([withGenerale]).find((j) => j.player === 'romain')!
    expect(romain).toMatchObject({ bigTakes: 1, bigMade: 0, averageBid: null })
  })

  it('additionne les coinches de la paire, gagnées et tentées', () => {
    const coinched = game({
      code: 'CCCC',
      seating: A,
      scores: [1010, 0],
      players: { romain: { coinches: 2, coinchesWon: 1 }, viv: { coinches: 1, coinchesWon: 1 } },
    })
    const d = duoStats([coinched]).find((x) => pairKey(x.pair) === pairKey(['romain', 'viv']))!
    expect(d).toMatchObject({ coinches: 3, coinchesWon: 2 })
  })

  it('counts in the column the coinches alone: a surcoinche is none', () => {
    // An archive written when the condensed archive still added the surcoinches to the
    // coinches: Romain's surcoinche sits in his `coinches`. Its deal summary tells them apart.
    const mixed = game({
      code: 'SURC',
      seating: A,
      scores: [1010, 0],
      players: { romain: { coinches: 1, coinchesWon: 1 }, benel: { coinches: 1, coinchesWon: 0 } },
    })
    mixed.dealLog = [logged(1, 'viv', 100, 'made', [bid('viv', 100), coinche('benel'), surcoinche('romain')])]
    const players = playerStats(groupBots([mixed]))
    expect(players.find((j) => j.player === 'benel')).toMatchObject({ coinches: 1, coinchesWon: 0 })
    expect(players.find((j) => j.player === 'romain')).toMatchObject({ coinches: 0, coinchesWon: 0 })
    const duo = duoStats(groupBots([mixed])).find((x) => pairKey(x.pair) === pairKey(['romain', 'viv']))!
    expect(duo).toMatchObject({ coinches: 0, coinchesWon: 0 })
  })

  it('leaves the desperate coinches out of the column when it reads the deal summary', () => {
    const desperate = game({ code: 'DESP', seating: A, scores: [1010, 0] })
    desperate.dealLog = [
      { ...logged(1, 'viv', 100, 'made', [bid('viv', 100), coinche('benel')]), desperate: true },
      logged(2, 'viv', 90, 'down', [bid('viv', 90), coinche('benel')]),
    ]
    const benel = playerStats(groupBots([desperate])).find((j) => j.player === 'benel')!
    expect(benel).toMatchObject({ coinches: 1, coinchesWon: 1 })
  })

  it('leaves aside, for both terms of the coinches, an archive that does not know the coinches won', () => {
    const counted = (code: string) =>
      game({
        code,
        seating: A,
        scores: [1010, 0],
        players: { benel: { coinches: 2, coinchesWon: 1 } },
      })
    // The same games, without the count of the coinches won: neither term may move.
    const uncounted = (code: string) =>
      game({ code, seating: A, scores: [1010, 0], players: { benel: { coinches: 2 } } })
    const all = [counted('C1'), uncounted('U1'), counted('C2'), uncounted('U2')]
    const benel = playerStats(all).find((j) => j.player === 'benel')!
    expect(benel).toMatchObject({ games: 4, coinches: 4, coinchesWon: 2 })
    const duo = duoStats(all).find((x) => pairKey(x.pair) === pairKey(['benel', 'roux']))!
    expect(duo).toMatchObject({ coinches: 4, coinchesWon: 2 })
  })

  it('keeps unknown the coinches won of two grouped bots whose archive does not count them', () => {
    const bots = {
      ...game({
        code: 'OLDBOTS',
        seating: ['romain', 'bot-basic-1', 'viv', 'bot-basic-2'] as Seating,
        scores: [1010, 0],
        players: { 'bot-basic-1': { coinches: 2 }, 'bot-basic-2': { coinches: 1 } },
      }),
      bots: ['bot-basic-1', 'bot-basic-2'],
    }
    const bot = playerStats(groupBots([bots])).find((j) => j.player === 'bot-basic')!
    expect(bot).toMatchObject({ coinches: 0, coinchesWon: 0 })
  })

  it('compte les plis du joueur, ceux du camp pour un duo, et ignore les archives sans plis', () => {
    const counted = {
      ...game({
        code: 'PPPP',
        seating: A,
        scores: [1010, 0],
        players: { romain: { tricks: 10 }, viv: { tricks: 14 }, benel: { tricks: 8 }, roux: { tricks: 8 } },
      }),
      tricksPlayed: 40,
    }
    const all = [...ARCHIVES, counted]
    expect(playerStats(all).find((j) => j.player === 'viv')).toMatchObject({ tricks: 14, tricksPlayed: 40 })
    const d = duoStats(all).find((x) => pairKey(x.pair) === pairKey(['romain', 'viv']))!
    expect(d).toMatchObject({ tricks: 24, tricksPlayed: 40 })
    // Sans aucune archive qui les compte : rien à afficher
    expect(rv).toMatchObject({ tricks: 0, tricksPlayed: 0 })
  })
})

describe('jusqu’où on monte : les paliers', () => {
  it('ranks each contract of a player at its tier, capot included, made and failed apart', () => {
    const { climb } = tierGrids(ARCHIVES, 'player')
    expect(tiersOf(climb.get('viv')!)).toEqual({ '90': [1, 0], '110': [1, 0], capot: [1, 0] })
    expect(tiersOf(climb.get('roux')!)).toEqual({ '100': [0, 1], '120': [0, 1] })
    expect(tiersOf(climb.get('benel')!)).toEqual({ '90': [1, 0], '100': [0, 1] })
    expect(tiersOf(climb.get('romain')!)).toEqual({})
  })

  it('gives a duo the contracts of its two players, game by game', () => {
    const { climb } = tierGrids(ARCHIVES, 'duo')
    expect(tiersOf(climb.get(pairKey(['romain', 'viv']))!)).toEqual({
      '90': [1, 0],
      '110': [1, 0],
      capot: [1, 0],
    })
    expect(tiersOf(climb.get(pairKey(['viv', 'benel']))!)).toEqual({ '90': [1, 0], '100': [0, 1] })
    expect(tiersOf(climb.get(pairKey(['romain', 'roux']))!)).toEqual({})
  })

  it('ranks a générale at its own tier, above the capot', () => {
    const g = game({
      code: 'GENE',
      seating: A,
      scores: [1010, 0],
      players: { viv: { detail: [{ deal: 1, value: 250, strength: 20, isMade: false, capot: false }] } },
    })
    expect(tiersOf(tierGrids([g], 'player').climb.get('viv')!)).toEqual({ generale: [0, 1] })
  })

  it('counts the newcomers too', () => {
    const jean = game({
      code: 'JEAN',
      seating: ['romain', 'benel', 'viv', 'jean'],
      scores: [1020, 300],
      players: { jean: { detail: [{ deal: 1, value: 80, strength: 6, isMade: false, capot: false }] } },
    })
    expect(tiersOf(tierGrids([jean], 'player').climb.get('jean')!)).toEqual({ '80': [0, 1] })
  })
})

describe('jusqu’où on coinche, coinchés et surcoinches', () => {
  // Romain and Viv against Benel and Roux.
  const LOGGED = game({ code: 'LOG', seating: A, scores: [1010, 600] })
  LOGGED.dealLog = [
    // Benel coinches Romain's 100, which fails.
    logged(1, 'romain', 100, 'down', [bid('romain', 100), coinche('benel')]),
    // Roux coinches Viv's 120, Viv surcoinches, and makes it.
    logged(2, 'viv', 120, 'made', [bid('viv', 120), coinche('roux'), surcoinche('viv')]),
    // Romain coinches Benel's capot, which fails.
    logged(3, 'benel', 250, 'down', [
      { kind: 'capot', player: 'benel', declaration: 'h' },
      coinche('romain'),
    ]),
    // Viv's coinche on Roux's 90 cost nothing: Roux won the game by making it.
    { ...logged(4, 'roux', 90, 'made', [bid('roux', 90), coinche('viv')]), desperate: true },
    // Everybody passed.
    logged(5, null, 0, 'made', []),
    // Romain makes a générale, nobody coinches.
    logged(6, 'romain', 250, 'generale', [{ kind: 'generale', player: 'romain', declaration: 's' }]),
  ]
  const OLD = game({ code: 'OLD', seating: A, scores: [1010, 600] })

  it('ranks each coinche at the tier of the coinched contract, won when it fails', () => {
    const { coinches } = tierGrids([LOGGED], 'player')
    expect(tiersOf(coinches.get('benel')!)).toEqual({ '100': [1, 0] })
    expect(tiersOf(coinches.get('roux')!)).toEqual({ '120': [0, 1] })
    expect(tiersOf(coinches.get('romain')!)).toEqual({ capot: [1, 0] })
  })

  it('leaves the desperate coinches out, and the surcoinches of the grid', () => {
    const { coinches } = tierGrids([LOGGED], 'player')
    expect(tiersOf(coinches.get('viv') ?? emptyCounts())).toEqual({})
  })

  it('gives a duo the coinches of its two players', () => {
    const { coinches } = tierGrids([LOGGED], 'duo')
    expect(tiersOf(coinches.get(pairKey(['benel', 'roux']))!)).toEqual({ '100': [1, 0], '120': [0, 1] })
    expect(tiersOf(coinches.get(pairKey(['romain', 'viv']))!)).toEqual({ capot: [1, 0] })
  })

  it('counts the contracts coinched by the opponents, those made anyway, and the surcoinches', () => {
    const { climb } = tierGrids([LOGGED], 'player')
    expect(climb.get('romain')).toMatchObject({
      loggedTakes: 2,
      coinched: 1,
      coinchedMade: 0,
      surcoinches: 0,
    })
    expect(climb.get('viv')).toMatchObject({
      loggedTakes: 1,
      coinched: 1,
      coinchedMade: 1,
      surcoinches: 1,
      surcoinchesWon: 1,
    })
    expect(climb.get('benel')).toMatchObject({ loggedTakes: 1, coinched: 1, coinchedMade: 0 })
    // The desperate coinche says nothing of the contract.
    expect(climb.get('roux')).toMatchObject({ loggedTakes: 1, coinched: 0 })
  })

  it('adds up the two players of a duo', () => {
    const { climb } = tierGrids([LOGGED], 'duo')
    expect(climb.get(pairKey(['romain', 'viv']))).toMatchObject({
      loggedTakes: 3,
      coinched: 2,
      coinchedMade: 1,
      surcoinches: 1,
      surcoinchesWon: 1,
    })
    expect(climb.get(pairKey(['benel', 'roux']))).toMatchObject({ loggedTakes: 2, coinched: 1 })
  })

  it('leaves aside a game without its deal log, and says how many', () => {
    const { coinches, climb, unlogged } = tierGrids([LOGGED, OLD], 'player')
    expect(unlogged).toBe(1)
    expect(tiersOf(coinches.get('benel')!)).toEqual({ '100': [1, 0] })
    expect(climb.get('romain')).toMatchObject({ loggedTakes: 2 })
    expect(tierGrids([LOGGED], 'player').unlogged).toBe(0)
  })

  it('reads the grouped bots by the seating they had, so that the two teams do not mix', () => {
    // A basic bot on each side: grouped, both are « Bot ».
    const bots = game({
      code: 'BOTS',
      seating: ['bot-basic-1', 'bot-basic-2', 'viv', 'roux'],
      scores: [1010, 600],
    })
    bots.bots = ['bot-basic-1', 'bot-basic-2']
    bots.dealLog = [logged(1, 'bot-basic-2', 110, 'down', [bid('bot-basic-2', 110), coinche('bot-basic-1')])]
    const [grouped] = groupBots([bots])
    const duos = tierGrids([grouped], 'duo')
    expect(tiersOf(duos.coinches.get(pairKey(['bot-basic', 'viv']))!)).toEqual({ '110': [1, 0] })
    expect(duos.climb.get(pairKey(['bot-basic', 'roux']))).toMatchObject({ loggedTakes: 1, coinched: 1 })
    const players = tierGrids([grouped], 'player')
    expect(tiersOf(players.coinches.get('bot-basic')!)).toEqual({ '110': [1, 0] })
    expect(players.climb.get('bot-basic')).toMatchObject({ loggedTakes: 1, coinched: 1 })
  })
})

describe('nuage force × annonce', () => {
  it("rassemble les prises d'un joueur dont on connaît la main", () => {
    expect(takesOf(ARCHIVES, 'viv')).toHaveLength(3)
    expect(takesOf(ARCHIVES, 'romain')).toHaveLength(0)
  })
})

describe('au-delà des quatre du départ', () => {
  // Jean remplace Roux le temps d'une partie
  const C: Seating = ['romain', 'benel', 'viv', 'jean']
  const WITH_JEAN = [
    ...ARCHIVES,
    game({
      code: 'CCCC',
      seating: C,
      scores: [1020, 300],
      players: {
        jean: {
          takes: 1,
          downs: 1,
          conceded: 160,
          detail: [{ deal: 1, value: 80, strength: 6, isMade: false, capot: false }],
        },
      },
    }),
  ]

  it('liste les quatre du départ puis les nouveaux', () => {
    expect(playersOf(WITH_JEAN)).toEqual(['benel', 'roux', 'viv', 'romain', 'jean'])
  })

  it("ne compte à chacun que les parties qu'il a jouées", () => {
    const j = playerStats(WITH_JEAN)
    expect(j.find((x) => x.player === 'jean')).toMatchObject({ games: 1, won: 0, takes: 1, downs: 1 })
    expect(j.find((x) => x.player === 'roux')!.games).toBe(2)
    expect(j.find((x) => x.player === 'romain')!.games).toBe(3)
  })

  it('un duo garde la trace de chaque paire affrontée', () => {
    const rv = duoStats(WITH_JEAN).find((d) => pairKey(d.pair) === pairKey(['romain', 'viv']))!
    expect(rv.games).toBe(2)
    expect(rv.against.map(pairKey).sort()).toEqual(
      [pairKey(['benel', 'jean']), pairKey(['benel', 'roux'])].sort(),
    )
  })

  it('ne propose que les paires qui ont joué ensemble', () => {
    const keys = pairsPlayed(WITH_JEAN).map(pairKey)
    expect(keys).toContain(pairKey(['benel', 'jean']))
    expect(keys).not.toContain(pairKey(['jean', 'roux']))
  })

  it('le résumé tient compte du nouveau', () => {
    expect(globalSummary(WITH_JEAN).takes).toBe(8)
  })
})

describe('bots regroupés, soirées, enchères et temps', () => {
  it("deux « Bot » d'une même partie n'en font qu'un, avec leurs chiffres additionnés", async () => {
    const { groupBots, playersOf: jd } = await import('../statsGlobal')
    const a = game({
      code: 'BOTS',
      seating: ['romain', 'bot-basic-1', 'bot-expert-1', 'bot-basic-2'],
      scores: [1000, 500],
      players: {
        'bot-basic-1': { takes: 2, calls: { pass: 3, '80': 1 } },
        'bot-basic-2': { takes: 1, calls: { pass: 2 } },
      },
    })
    const [r] = groupBots([{ ...a, bots: ['bot-basic-1', 'bot-expert-1', 'bot-basic-2'] }])
    expect(r.seating).toEqual(['romain', 'bot-basic', 'bot-expert', 'bot-basic'])
    expect(r.bots.sort()).toEqual(['bot-basic', 'bot-expert'])
    expect(r.players['bot-basic']).toMatchObject({ takes: 3, calls: { pass: 5, '80': 1 } })
    expect(jd([r])).toEqual(['romain', 'bot-basic', 'bot-expert'])
  })

  it('deux « Bot » partenaires : les chiffres de leur duo ne sont pas comptés deux fois', async () => {
    const { groupBots, duoStats: ds } = await import('../statsGlobal')
    const a = game({
      code: 'DUO',
      seating: ['romain', 'bot-basic-1', 'viv', 'bot-basic-2'],
      scores: [500, 1000],
      players: { 'bot-basic-1': { takes: 2 }, 'bot-basic-2': { takes: 1 } },
    })
    const [r] = groupBots([{ ...a, bots: ['bot-basic-1', 'bot-basic-2'] }])
    const duo = ds([r]).find((d) => d.pair.every((p) => p === 'bot-basic'))!
    expect(duo.takes).toBe(3)
  })

  it("les soirées réunissent les parties enchaînées, les plus récentes d'abord", async () => {
    const { evenings } = await import('../statsGlobal')
    const x = (code: string, evening: string | undefined, finishedAt: number, scores: [number, number]) => ({
      ...game({ code, seating: A, scores }),
      finishedAt,
      ...(evening ? { evening } : {}),
    })
    const s = evenings([
      x('P1', 'P1', 10, [1000, 0]),
      x('P2', 'P1', 20, [0, 1000]),
      x('P3', 'P1', 30, [1000, 0]),
      x('Q1', undefined, 100, [0, 1000]),
    ])
    expect(s.map((v) => v.key)).toEqual(['Q1', 'P1'])
    expect(s[1].games.map((p) => p.code)).toEqual(['P1', 'P2', 'P3'])
    expect(s[1].victories[0]).toMatchObject({ won: 2 })
  })

  it('dates an evening and orders its games by the end of each game, not by its archive', async () => {
    const { evenings } = await import('../statsGlobal')
    const x = (code: string, evening: string, endedAt: number, finishedAt: number) => ({
      ...game({ code, seating: A, scores: [1000, 0] }),
      evening,
      endedAt,
      finishedAt,
    })
    // P1 was archived long after the evening, later than the whole evening Q.
    const s = evenings([x('P1', 'P1', 10, 500), x('P2', 'P1', 20, 21), x('Q1', 'Q1', 100, 101)])
    expect(s.map((v) => v.key)).toEqual(['Q1', 'P1'])
    expect(s[1]).toMatchObject({ start: 10, end: 20 })
    expect(s[1].games.map((p) => p.code)).toEqual(['P1', 'P2'])
    expect(globalSummary([x('P1', 'P1', 10, 500), x('P2', 'P1', 20, 21)]).since).toBe(10)
  })

  it("additionne écarts et temps d'une partie à l'autre", async () => {
    const { globalGaps, globalTimes, globalCalls } = await import('../statsGlobal')
    const arch = [
      game({
        code: 'R1',
        seating: A,
        scores: [1000, 0],
        players: {
          romain: {
            gaps: { madeGaps: [10], downs: [] },
            times: { bids: [1.2], cards: [3] },
            calls: { '90': 1 },
          },
        },
      }),
      game({
        code: 'R2',
        seating: A,
        scores: [1000, 0],
        players: {
          romain: {
            gaps: { madeGaps: [], downs: [-20] },
            times: { bids: [4], cards: [] },
            calls: { '90': 2, pass: 1 },
          },
        },
      }),
    ]
    expect(globalGaps(arch).get('romain')).toEqual({ madeGaps: [10], downs: [-20] })
    expect(globalTimes(arch).get('romain')).toEqual({ bids: [1.2, 4], cards: [3] })
    expect(globalCalls(arch).get('romain')).toEqual({ '90': 3, pass: 1 })
    expect(globalGaps(arch).get('viv')).toBeUndefined()
  })
})

describe('bots of one level on both sides', () => {
  // Romain and a basic bot against two basic bots: grouped, the three bots are « Bot ».
  const take = (deal: number, value: number, isMade: boolean) => ({
    deal,
    value,
    strength: 10,
    isMade,
    capot: false,
  })
  const MIXED: Archive = {
    ...game({
      code: 'MIXED',
      seating: ['romain', 'bot-basic-1', 'bot-basic-2', 'bot-basic-3'],
      scores: [600, 1010],
      deals: 12,
      players: {
        romain: {
          takes: 3,
          made: 2,
          downs: 1,
          tricks: 20,
          detail: [take(1, 80, true), take(2, 90, true), take(3, 100, false)],
        },
        'bot-basic-2': {
          takes: 2,
          made: 1,
          downs: 1,
          tricks: 16,
          detail: [take(4, 110, true), take(5, 120, false)],
        },
        'bot-basic-1': {
          takes: 3,
          made: 3,
          tricks: 30,
          detail: [take(6, 80, true), take(7, 80, true), take(8, 130, true)],
        },
        'bot-basic-3': {
          takes: 4,
          made: 2,
          downs: 2,
          tricks: 30,
          detail: [take(9, 90, true), take(10, 90, true), take(11, 140, false), take(12, 150, false)],
        },
      },
    }),
    bots: ['bot-basic-1', 'bot-basic-2', 'bot-basic-3'],
    tricksPlayed: 96,
  }
  const grouped = groupBots([MIXED])
  const duoOf = (a: string, b: string) => duoStats(grouped).find((d) => pairKey(d.pair) === pairKey([a, b]))!
  const playerOf = (p: string) => playerStats(grouped).find((j) => j.player === p)!

  it('gives the human the deals won by his own side only', () => {
    // His side made 2 + 1 contracts, the opponents failed 0 + 2.
    expect(playerOf('romain')).toMatchObject({ games: 1, won: 0, deals: 12, dealsWon: 5 })
    expect(playerOf('romain')).toMatchObject({ takes: 3, made: 2, tricks: 20, tricksPlayed: 96 })
  })

  it('gives each duo the takes, the deals won and the tricks of its own two players', () => {
    expect(duoOf('romain', 'bot-basic')).toMatchObject({
      games: 1,
      won: 0,
      takes: 5,
      made: 3,
      dealsWon: 5,
      tricks: 36,
      tricksPlayed: 96,
    })
    expect(duoOf('bot-basic', 'bot-basic')).toMatchObject({
      games: 1,
      won: 1,
      takes: 7,
      made: 5,
      dealsWon: 7,
      tricks: 60,
      tricksPlayed: 96,
    })
  })

  it('counts the game once on each side for « Bot », each with the figures of its own bots', () => {
    expect(playerOf('bot-basic')).toMatchObject({
      games: 2,
      won: 1,
      deals: 24,
      dealsWon: 5 + 7,
      takes: 2 + 7,
      made: 1 + 5,
      tricks: 16 + 60,
      tricksPlayed: 2 * 96,
    })
    // What does not depend on the side is counted once: every contract failed by a bot.
    expect(playerOf('bot-basic').downs).toBe(3)
  })

  it('counts the game once for « Bot » when its bots sit on one side only', () => {
    const oneSide = groupBots([
      {
        ...game({
          code: 'ONESIDE',
          seating: ['romain', 'bot-basic-1', 'viv', 'bot-basic-2'],
          scores: [600, 1010],
          deals: 12,
          players: { 'bot-basic-1': { takes: 3, made: 3 }, 'bot-basic-2': { takes: 4, made: 2, downs: 2 } },
        }),
        bots: ['bot-basic-1', 'bot-basic-2'],
      },
    ])
    expect(playerStats(oneSide).find((j) => j.player === 'bot-basic')).toMatchObject({
      games: 1,
      won: 1,
      deals: 12,
      takes: 7,
    })
  })

  it('ranks in the grid of a duo the contracts of its own two players', () => {
    const { climb } = tierGrids(grouped, 'duo')
    expect(tiersOf(climb.get(pairKey(['romain', 'bot-basic']))!)).toEqual({
      '80': [1, 0],
      '90': [1, 0],
      '100': [0, 1],
      '110': [1, 0],
      '120': [0, 1],
    })
    expect(tiersOf(climb.get(pairKey(['bot-basic', 'bot-basic']))!)).toEqual({
      '80': [2, 0],
      '90': [2, 0],
      '130': [1, 0],
      '140': [0, 1],
      '150': [0, 1],
    })
    // As a player, « Bot » keeps the contracts of every bot of its level.
    const bot = tierGrids(grouped, 'player').climb.get('bot-basic')!
    expect(bot.wins.reduce((s, n) => s + n, 0) + bot.losses.reduce((s, n) => s + n, 0)).toBe(9)
  })
})

describe('shame stars in the tables', () => {
  // A star goes to both players of the team that made the unannounced capot.
  const STARRED: Archive[] = [
    game({
      code: 'S1',
      seating: A,
      scores: [1010, 300],
      players: { romain: { shameStars: 1 }, viv: { shameStars: 1 } },
    }),
    game({
      code: 'S2',
      seating: A,
      scores: [1010, 500],
      players: { romain: { shameStars: 2 }, viv: { shameStars: 2 } },
    }),
  ]

  it('gives a player the sum of their own stars', () => {
    const lines = playerStats(STARRED)
    expect(lines.find((j) => j.player === 'romain')!.shameStars).toBe(3)
    expect(lines.find((j) => j.player === 'benel')!.shameStars).toBe(0)
  })

  it('counts a star once for a duo, not once per player', () => {
    const duo = duoStats(STARRED).find((d) => pairKey(d.pair) === pairKey(['romain', 'viv']))!
    expect(duo.shameStars).toBe(3)
    expect(duoStats(STARRED).find((d) => pairKey(d.pair) === pairKey(['benel', 'roux']))!.shameStars).toBe(0)
  })

  it('counts a star once for two partner bots of one level grouped into one player', async () => {
    const { groupBots } = await import('../statsGlobal')
    const a = game({
      code: 'BOTSTAR',
      seating: ['romain', 'bot-basic-1', 'viv', 'bot-basic-2'],
      scores: [400, 1010],
      players: { 'bot-basic-1': { shameStars: 1 }, 'bot-basic-2': { shameStars: 1 } },
    })
    const grouped = groupBots([{ ...a, bots: ['bot-basic-1', 'bot-basic-2'] }])
    const duo = duoStats(grouped).find((d) => d.pair.every((p) => p === 'bot-basic'))!
    expect(duo.shameStars).toBe(1)
    // As a player, « Bot » sums the stars of both bots, like its takes.
    expect(playerStats(grouped).find((j) => j.player === 'bot-basic')!.shameStars).toBe(2)
  })

  it('keeps the stars of each team apart when bots of one level sit on both sides', async () => {
    const { groupBots } = await import('../statsGlobal')
    const a = game({
      code: 'BOTSIDES',
      seating: ['bot-basic-1', 'bot-basic-2', 'romain', 'viv'],
      scores: [1010, 400],
      players: { 'bot-basic-1': { shameStars: 1 }, romain: { shameStars: 1 } },
    })
    const grouped = groupBots([{ ...a, bots: ['bot-basic-1', 'bot-basic-2'] }])
    const starsOf = (other: string) =>
      duoStats(grouped).find((d) => pairKey(d.pair) === pairKey(['bot-basic', other]))!.shameStars
    expect(starsOf('romain')).toBe(1)
    expect(starsOf('viv')).toBe(0)
  })
})

describe('takes at the opening and in support, coinches and surcoinches, all games together', () => {
  // Romain and Viv against Benel and Roux; the hearts of `bid` are the colour of every contract.
  const ONE = game({ code: 'B1', seating: A, scores: [1010, 600] })
  ONE.dealLog = [
    // Romain opens hearts, Viv follows and takes: made. Benel coinches: lost.
    logged(1, 'viv', 100, 'made', [bid('romain', 80), bid('viv', 100), coinche('benel')]),
    // Romain alone: down. Roux coinches: won; Romain surcoinches: lost.
    logged(2, 'romain', 110, 'down', [bid('romain', 110), coinche('roux'), surcoinche('romain')]),
  ]
  const TWO = game({ code: 'B2', seating: A, scores: [1010, 600] })
  // Romain opens alone again, and makes it this time.
  TWO.dealLog = [logged(1, 'romain', 90, 'made', [bid('romain', 90)])]
  const OLD = game({ code: 'B0', seating: A, scores: [1010, 600] })

  it('adds up the games, with the success of his own takes by situation', () => {
    const { lines, unlogged } = globalBidding([ONE, TWO])
    expect(unlogged).toBe(0)
    expect(lines.get('romain')).toMatchObject({
      opening: 2,
      openingMade: 1,
      support: 0,
      surcoinches: 1,
      surcoinchesWon: 0,
    })
    expect(lines.get('viv')).toMatchObject({ opening: 0, support: 1, supportMade: 1 })
    expect(lines.get('benel')).toMatchObject({ coinches: 1, coinchesWon: 0 })
    expect(lines.get('roux')).toMatchObject({ coinches: 1, coinchesWon: 1 })
  })

  it('leaves aside a game without its deal log, and says how many', () => {
    const { lines, unlogged } = globalBidding([ONE, OLD])
    expect(unlogged).toBe(1)
    expect(lines.get('romain')).toMatchObject({ opening: 1 })
  })

  it('reads the bots by the seating they had, then groups them by level', () => {
    // A basic bot on each side: bot-basic-1 with Viv, bot-basic-2 with Roux.
    const bots = game({
      code: 'BOTB',
      seating: ['bot-basic-1', 'bot-basic-2', 'viv', 'roux'],
      scores: [1010, 600],
    })
    bots.bots = ['bot-basic-1', 'bot-basic-2']
    // The bot of Roux's side opens, Roux raises and takes: the other bot is no partner of Roux.
    bots.dealLog = [
      logged(1, 'roux', 100, 'made', [bid('bot-basic-2', 80), bid('roux', 100), coinche('bot-basic-1')]),
    ]
    const { lines } = globalBidding(groupBots([bots]))
    expect(lines.get('bot-basic')).toMatchObject({ opening: 0, support: 0, coinches: 1 })
    expect(lines.get('roux')).toMatchObject({ support: 1, supportMade: 1 })
    expect(lines.get('viv')).toBeUndefined()
  })
})

describe('finesses: passed, tens taken, failed', () => {
  // OLD was laid before the tens taken were counted: it has tried and failed only.
  const OLD = game({
    code: 'OLD',
    seating: A,
    scores: [1010, 300],
    players: { viv: { finesses: 4, finessesFailed: 1, finessesWon: 2 } },
  })
  const NEW = game({
    code: 'NEW',
    seating: A,
    scores: [1010, 500],
    players: {
      viv: { finesses: 5, finessesFailed: 2, finessesTenTaken: 1 },
      romain: { finessesTenTaken: 0 },
      benel: { finessesTenTaken: 0 },
      roux: { finessesTenTaken: 0 },
    },
  })

  it('reads passed as tried minus failed, on every archive', () => {
    const viv = playerStats([OLD, NEW]).find((j) => j.player === 'viv')!
    expect(viv).toMatchObject({ finesses: 9, finessesPassed: 6, finessesFailed: 3 })
  })

  it('counts the tens taken on the archives that carry them only, with their own tries', () => {
    const viv = playerStats([OLD, NEW]).find((j) => j.player === 'viv')!
    expect(viv).toMatchObject({ finessesTenTaken: 1, finessesTenOf: 5 })
    expect(playerStats([OLD]).find((j) => j.player === 'viv')).toMatchObject({
      finessesTenTaken: 0,
      finessesTenOf: 0,
    })
  })

  it('says how many games do not count the tens taken', () => {
    expect(untalliedTens([OLD, NEW])).toBe(1)
    expect(untalliedTens([NEW])).toBe(0)
  })

  it('adds up the tens taken of two bots of one level', () => {
    const a = game({
      code: 'BOTTEN',
      seating: ['romain', 'bot-basic-1', 'viv', 'bot-basic-2'],
      scores: [400, 1010],
      players: {
        romain: { finessesTenTaken: 0 },
        viv: { finessesTenTaken: 0 },
        'bot-basic-1': { finesses: 2, finessesTenTaken: 1 },
        'bot-basic-2': { finesses: 1, finessesFailed: 1, finessesTenTaken: 0 },
      },
    })
    const [r] = groupBots([{ ...a, bots: ['bot-basic-1', 'bot-basic-2'] }])
    expect(r.players['bot-basic']).toMatchObject({ finesses: 3, finessesFailed: 1, finessesTenTaken: 1 })
    expect(untalliedTens([r])).toBe(0)
  })
})

describe('the panache, at the opening and in support', () => {
  /**
   * A game where each player takes twice with a hand of strength 10: at the opening at
   * `open[p]` (made), then in support at `raise[p]` over his partner's 80.
   */
  function twoTakes(
    code: string,
    open: Record<string, number>,
    raise: Record<string, number>,
    supportMade = false,
  ): Archive {
    const g = game({ code, seating: A, scores: [1010, 500] })
    const dealLog: ArchiveDeal[] = []
    A.forEach((p, seat) => {
      const partner = A[(seat + 2) % 4]
      const n = 2 * seat + 1
      dealLog.push(logged(n, p, open[p], 'made', [bid(p, open[p])]))
      g.players[p].detail.push({ deal: n, value: open[p], strength: 10, isMade: true, capot: false })
      dealLog.push(
        logged(n + 1, p, raise[p], supportMade ? 'made' : 'down', [bid(partner, 80), bid(p, raise[p])]),
      )
      g.players[p].detail.push({
        deal: n + 1,
        value: raise[p],
        strength: 10,
        isMade: supportMade,
        capot: false,
      })
    })
    return { ...g, dealLog }
  }
  const open = { romain: 120, benel: 90, viv: 100, roux: 100 }
  const raise = { romain: 100, benel: 130, viv: 110, roux: 110 }
  const lines = playerStats(groupBots([twoTakes('P1', open, raise), twoTakes('P2', open, raise)]))
  const of = (p: string) => lines.find((j) => j.player === p)!

  it('measures each one against the others in the same situation', () => {
    // At the opening the others say 0 to 20 above 80, median 20: Romain says 40, so +20.
    expect(of('romain').panache.opening).toEqual({ value: 20, takes: 2, made: 2 })
    // In support the floor is the partner's 80 + 10: Romain adds 10, the others 20 or 40.
    expect(of('romain').panache.support).toEqual({ value: -10, takes: 2, made: 0 })
    expect(of('benel').panache.support).toEqual({ value: 20, takes: 2, made: 0 })
  })

  const stats = (player: string, value: number | null, takes: number, made: number): PlayerStats =>
    ({
      player,
      panache: { opening: { value, takes, made }, support: { value: null, takes: 0, made: 0 } },
    }) as PlayerStats

  it('gives the titles on the panache at the opening, to the players measured only', () => {
    const titles = panacheTitles([
      // Group success at the opening: 33 made out of 52 takes, 63 %.
      stats('romain', 8, 12, 9),
      stats('benel', 5, 10, 4),
      stats('viv', -6, 15, 12),
      stats('roux', 30, 6, 6),
      stats('paul', -12, 9, 2),
    ])
    expect(titles).toEqual([
      { kind: 'dashing', player: 'romain', panache: 8, success: 75 },
      { kind: 'kamikaze', player: 'benel', panache: 5, success: 40 },
      { kind: 'accountant', player: 'viv', panache: -6, success: 80 },
    ])
    expect(panacheTitles([stats('roux', 30, 6, 6)])).toEqual([])
  })

  it('finds the take of the century among the takes at the opening', () => {
    const a = twoTakes(
      'P3',
      { romain: 160, benel: 90, viv: 100, roux: 100 },
      { romain: 100, benel: 170, viv: 110, roux: 110 },
      true,
    )
    a.endedAt = 42
    a.finishedAt = 9000
    // Benel's 170, made too, is in support: the century goes to Romain's 160 at the opening.
    expect(takeOfTheCentury(groupBots([a]))).toEqual({
      player: 'romain',
      value: 160,
      strength: 10,
      endedAt: 42,
    })
    expect(takeOfTheCentury([{ ...a, dealLog: undefined }])).toBeNull()
  })
})
