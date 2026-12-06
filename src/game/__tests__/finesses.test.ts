import { describe, expect, it } from 'vitest'
import { type Card, rankOf } from '../cards'
import type { CompletedTrick, Play } from '../play'
import { finesseBar, finessesOfGame, finessesOfTricks, finesseTallies } from '../finesses'
import { DEFAULT_SEATING, PLAYER_IDS, type PlayerId } from '../players'
import { applyPlayed, currentPlayer, newPlay, playableFor } from '../play'
import type { GameEvent } from '../events'

/** Construit un pli terminé à la main : on teste la lecture, pas le moteur. */
function trick(cards: Array<[PlayerId, Card]>, winner: PlayerId): CompletedTrick {
  const plays: Play[] = cards.map(([player, card]) => ({ player, card }))
  return { leader: plays[0].player, plays, winner, points: 0 }
}

describe("détection de l'impasse", () => {
  it("garder l'as de la couleur entamée alors que personne n'a coupé", () => {
    const tricks = [
      // Benel entame pique, Viv garde son as et fournit le 9
      trick(
        [
          ['benel', 'Ks'],
          ['viv', '9s'],
          ['roux', '8s'],
          ['romain', '7s'],
        ],
        'benel',
      ),
      // The ace comes out later and catches the ten of Roux, an opponent: passed, ten taken
      trick(
        [
          ['benel', 'Qs'],
          ['viv', 'As'],
          ['roux', '10s'],
          ['romain', 'Js'],
        ],
        'viv',
      ),
    ]
    const [finesse] = finessesOfTricks(tricks, 'h', 3)
    expect(finesse).toMatchObject({
      player: 'viv',
      suit: 's',
      keptUntil: 1,
      leftAt: 2,
      result: 'passed',
      tenTaken: true,
      dealNumber: 3,
    })
  })

  it("l'as coupé derrière, c'est raté", () => {
    const tricks = [
      trick(
        [
          ['benel', 'Ks'],
          ['viv', '9s'],
          ['roux', '8s'],
          ['romain', '7s'],
        ],
        'benel',
      ),
      trick(
        [
          ['benel', 'Qs'],
          ['viv', 'As'],
          ['roux', '7h'],
          ['romain', '10s'],
        ],
        'roux',
      ),
    ]
    expect(finessesOfTricks(tricks, 'h')[0]).toMatchObject({ result: 'failed', tenTaken: false })
  })

  it("l'as ramasse mais sans dix : passée, sans dix piqué", () => {
    const tricks = [
      trick(
        [
          ['benel', 'Ks'],
          ['viv', '9s'],
          ['roux', '8s'],
          ['romain', '7s'],
        ],
        'benel',
      ),
      trick(
        [
          ['benel', 'Qs'],
          ['viv', 'As'],
          ['roux', 'Js'],
          ['romain', '9h'],
        ],
        'viv',
      ),
    ]
    expect(finessesOfTricks(tricks, 'h')[0]).toMatchObject({ result: 'passed', tenTaken: false })
  })

  /** Viv keeps the ace of spades at the first trick; the second trick is where it falls. */
  const keptThenFalls = (fall: Array<[PlayerId, Card]>, winner: PlayerId): CompletedTrick[] => [
    trick(
      [
        ['benel', 'Ks'],
        ['viv', '9s'],
        ['roux', '8s'],
        ['romain', '7s'],
      ],
      'benel',
    ),
    trick(fall, winner),
  ]

  it('le dix du partenaire laisse l’impasse passée, sans dix piqué', () => {
    // Romain sits opposite Viv in the default seating
    const tricks = keptThenFalls(
      [
        ['benel', 'Qs'],
        ['viv', 'As'],
        ['roux', 'Js'],
        ['romain', '10s'],
      ],
      'viv',
    )
    expect(finessesOfTricks(tricks, 'h')[0]).toMatchObject({ result: 'passed', tenTaken: false })
  })

  it('le dix d’une autre couleur, même adverse, ne pique rien', () => {
    const tricks = keptThenFalls(
      [
        ['benel', 'Qs'],
        ['viv', 'As'],
        ['roux', 'Js'],
        ['romain', '10d'],
      ],
      'viv',
    )
    expect(finessesOfTricks(tricks, 'h')[0]).toMatchObject({ result: 'passed', tenTaken: false })
  })

  it('le dix de la couleur joué par l’adversaire qui entame est piqué', () => {
    const tricks = keptThenFalls(
      [
        ['benel', '10s'],
        ['viv', 'As'],
        ['roux', 'Js'],
        ['romain', '9h'],
      ],
      'viv',
    )
    expect(finessesOfTricks(tricks, 'h')[0]).toMatchObject({ result: 'passed', tenTaken: true })
  })

  it('l’as entamé plus tard par son joueur pique le dix adverse', () => {
    const tricks = keptThenFalls(
      [
        ['viv', 'As'],
        ['roux', '10s'],
        ['romain', 'Js'],
        ['benel', 'Qs'],
      ],
      'viv',
    )
    expect(finessesOfTricks(tricks, 'h')[0]).toMatchObject({ result: 'passed', tenTaken: true })
  })

  it('l’as parti en défausse est raté, même sur le dix adverse de sa couleur', () => {
    const tricks = keptThenFalls(
      [
        ['benel', 'Kd'],
        ['viv', 'As'],
        ['roux', 'Ad'],
        ['romain', '10s'],
      ],
      'roux',
    )
    expect(finessesOfTricks(tricks, 'h')[0]).toMatchObject({ result: 'failed', tenTaken: false, leftAt: 2 })
  })

  it('l’as coupé par le partenaire est raté aussi', () => {
    const tricks = keptThenFalls(
      [
        ['benel', 'Qs'],
        ['viv', 'As'],
        ['roux', '10s'],
        ['romain', '7h'],
      ],
      'romain',
    )
    expect(finessesOfTricks(tricks, 'h')[0]).toMatchObject({ result: 'failed', tenTaken: false })
  })

  it("pas d'impasse si quelqu'un a déjà coupé avant lui", () => {
    const tricks = [
      trick(
        [
          ['benel', 'Ks'],
          ['roux', '7h'],
          ['viv', '9s'],
          ['romain', '7s'],
        ],
        'roux',
      ),
      trick(
        [
          ['roux', 'Qs'],
          ['viv', 'As'],
          ['romain', '10s'],
          ['benel', 'Js'],
        ],
        'viv',
      ),
    ]
    expect(finessesOfTricks(tricks, 'h')).toEqual([])
  })

  it("pas d'impasse quand l'atout est la couleur entamée", () => {
    const tricks = [
      trick(
        [
          ['benel', 'Kh'],
          ['viv', '9h'],
          ['roux', '8h'],
          ['romain', '7h'],
        ],
        'viv',
      ),
      trick(
        [
          ['viv', 'Ah'],
          ['roux', 'Qh'],
          ['romain', '10h'],
          ['benel', 'Jh'],
        ],
        'roux',
      ),
    ]
    expect(finessesOfTricks(tricks, 'h')).toEqual([])
  })

  it("l'entameur ne fait pas d'impasse : il choisit sa couleur", () => {
    const tricks = [
      trick(
        [
          ['viv', '9s'],
          ['roux', '8s'],
          ['romain', '7s'],
          ['benel', 'Ks'],
        ],
        'benel',
      ),
      trick(
        [
          ['benel', 'Qs'],
          ['viv', 'As'],
          ['roux', 'Js'],
          ['romain', '10s'],
        ],
        'viv',
      ),
    ]
    expect(finessesOfTricks(tricks, 'h')).toEqual([])
  })

  it("un as gardé deux fois ne compte qu'une impasse", () => {
    const tricks = [
      trick(
        [
          ['benel', 'Ks'],
          ['viv', '9s'],
          ['roux', '8s'],
          ['romain', '7s'],
        ],
        'benel',
      ),
      trick(
        [
          ['benel', 'Qs'],
          ['viv', '10s'],
          ['roux', 'Js'],
          ['romain', '7h'],
        ],
        'romain',
      ),
      trick(
        [
          ['benel', '8h'],
          ['viv', 'As'],
          ['roux', '9h'],
          ['romain', '10h'],
        ],
        'romain',
      ),
    ]
    const list = finessesOfTricks(tricks, 'h')
    expect(list).toHaveLength(1)
    expect(list[0].keptUntil).toBe(1)
  })

  it("tant que l'as n'est pas tombé, rien n'est visible", () => {
    const start = trick(
      [
        ['benel', 'Ks'],
        ['viv', '9s'],
        ['roux', '8s'],
        ['romain', '7s'],
      ],
      'benel',
    )
    expect(finessesOfTricks([start], 'h')).toEqual([])

    const next = trick(
      [
        ['benel', 'Qs'],
        ['viv', 'As'],
        ['roux', 'Js'],
        ['romain', '10s'],
      ],
      'viv',
    )
    expect(finessesOfTricks([start, next], 'h')).toHaveLength(1)
  })

  it('le décompte par joueur', () => {
    const t = finesseTallies([
      { player: 'viv', suit: 's', keptUntil: 1, leftAt: 2, result: 'passed', tenTaken: true, dealNumber: 1 },
      { player: 'viv', suit: 'd', keptUntil: 3, leftAt: 5, result: 'failed', tenTaken: false, dealNumber: 1 },
      { player: 'viv', suit: 'c', keptUntil: 2, leftAt: 4, result: 'passed', tenTaken: false, dealNumber: 2 },
    ])
    expect(t.get('viv')).toEqual({ tried: 3, passed: 2, tenTaken: 1, failed: 1 })
    // Qui n'a rien tenté n'apparaît pas : la liste des joueurs n'est plus figée.
    expect(t.get('roux')).toBeUndefined()
  })
})

describe('impasses lues depuis le journal', () => {
  it('une donne entière donne le même résultat que la lecture des plis', () => {
    const hands: Record<PlayerId, Card[]> = {
      // romain a trois piques dont l'as : de quoi le garder au deuxième pli
      romain: ['10s', 'As', '7s', '7h', '8h', 'Ad', '7d', '7c'],
      benel: ['Ks', '9s', '8s', '9h', '10h', 'Kd', '8d', '8c'],
      viv: ['Qs', 'Ah', 'Kh', 'Qd', '9d', 'Ac', 'Kc', '9c'],
      roux: ['Js', 'Qh', 'Jh', 'Jd', '10d', 'Qc', 'Jc', '10c'],
    }
    // benel donne, donc romain entame ; atout cœur
    let state = newPlay('h', 'romain', DEFAULT_SEATING)
    const remainingHands = new Map(PLAYER_IDS.map((p) => [p, [...hands[p]]]))
    const events: GameEvent[] = [
      { type: 'deal_started', dealNumber: 1, dealer: 'benel' } as GameEvent,
      {
        type: 'contract_set',
        taker: 'romain',
        value: 100,
        trump: 'h',
        multiplier: 1,
        capot: false,
        generale: false,
      } as GameEvent,
    ]

    for (let i = 0; i < 32; i++) {
      const player = currentPlayer(state)!
      const hand = remainingHands.get(player)!
      // on garde les as tant qu'on peut : c'est exactement ce qui crée les impasses
      const playable = playableFor(state, player, hand)
      const card = playable.find((c) => rankOf(c) !== 'A') ?? playable[0]
      hand.splice(hand.indexOf(card), 1)
      events.push({
        type: 'card_played',
        player: player,
        card: card,
        trickNumber: state.completed.length + 1,
      } as GameEvent)
      state = applyPlayed(state, player, card)
    }

    const direct = finessesOfTricks(state.completed, 'h', 1)
    expect(finessesOfGame(events, 'benel', DEFAULT_SEATING)).toEqual(direct)
    expect(direct.length).toBeGreaterThan(0)
  })
})

describe('the bar of the finesses of a player', () => {
  it('splits the tried ones into tens taken, other passed and failed, in % of the tried', () => {
    expect(finesseBar({ tried: 8, passed: 6, tenTaken: 2, failed: 2, tenOf: 8 })).toEqual({
      tens: 25,
      passed: 50,
      failed: 25,
    })
  })

  it('leaves the tens inside the passed when some games do not count them', () => {
    expect(finesseBar({ tried: 10, passed: 6, tenTaken: 1, failed: 4, tenOf: 5 })).toEqual({
      tens: 0,
      passed: 60,
      failed: 40,
    })
  })

  it('is empty without any finesse', () => {
    expect(finesseBar({ tried: 0, passed: 0, tenTaken: 0, failed: 0, tenOf: 0 })).toEqual({
      tens: 0,
      passed: 0,
      failed: 0,
    })
  })
})
