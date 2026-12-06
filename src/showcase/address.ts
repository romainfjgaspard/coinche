/**
 * The showcase's address: `?vitrine=<ambiance>&moment=<moment>`, and optionally
 * `&felt=<felt>`, `&edge=<edge>`, `&deck=<deck>`, `&back=<back>`, `&players=3` for the enculette; `?vitrine=catalogue`
 * shows every felt and every back at once; `&then=<change>` plays a change out, from the
 * moment just before it; `&strike=<coinche|surcoinche>` plays the coinche's strike on the
 * table again, a moment after opening; `&tricks=<0 to 7>` stops the play of the card at the
 * start of a trick, that many tricks gathered (the piles of tricks), `&as=<player>` sees
 * the table from another seat, and `&rain=on` or `&rain=soon` lets the Jungle's shower fall
 * from the opening or a moment after it; otherwise it never rains in the showcase, whose
 * captures stay the same from one run to the next (docs/DECOR.md).
 *
 * Pure. The decor ids are passed on as they are: the decor's own resolution replaces an
 * unknown one with Classic's, exactly as it would for a decor read from a table.
 */
import type { PlayerId } from '../game/players'

/** The moments of a game the showcase freezes. */
export const MOMENTS = ['lobby', 'bidding', 'play', 'coinche', 'deal-end', 'game-end'] as const
export type Moment = (typeof MOMENTS)[number]

/**
 * The changes the showcase plays out, a moment after opening: a card played, the last card
 * of a trick (the trick then gathered onto its pile), a coinche,
 * a surcoinche, the last card and the count of the deal, the same with a contract that
 * falls, the next deal, the last card of the game.
 */
export const TRANSITIONS = [
  'next-card',
  'gather',
  'coinche',
  'surcoinche',
  'deal-end',
  'fall',
  'next-deal',
  'game-end',
] as const
export type Transition = (typeof TRANSITIONS)[number]
/** The enculette plays out the end of its game only. */
export const ENCULETTE_TRANSITIONS: readonly Transition[] = ['game-end']

/** The strikes the showcase plays again: a coinche, a surcoinche. */
export const STRIKES = ['coinche', 'surcoinche'] as const

/** The Jungle's shower in the showcase: from the opening, or a moment after it. */
export const RAINS = ['on', 'soon'] as const

/** The enculette has neither bidding nor coinche. */
export const ENCULETTE_MOMENTS: readonly Moment[] = ['lobby', 'play', 'deal-end', 'game-end']

export interface ShowcaseRequest {
  ambiance: string
  felt: string | null
  edge: string | null
  deck: string | null
  back: string | null
  moment: Moment
  /** 3: the enculette's table; 4: the coinche's. */
  players: 3 | 4
  /** The page of the whole catalogue rather than a table. */
  catalogue: boolean
  /** A change to play out, rather than a frozen moment. */
  then: Transition | null
  /** The coinche's strike to play again on the table, at the coinche table. */
  strike: (typeof STRIKES)[number] | null
  /** The play of the card stopped at the start of a trick, that many tricks gathered. */
  tricks: number | null
  /** Who the table is seen by, rather than me: a player of its scene. */
  viewer: PlayerId | null
  /** The shower falling: from the opening, or a moment after it; null, never. */
  rain: (typeof RAINS)[number] | null
}

/** The players of each table of the showcase: the coinche's four, the enculette's three. */
const SEATED: Record<3 | 4, readonly PlayerId[]> = {
  4: ['romain', 'benel', 'viv', 'roux'],
  3: ['romain', 'benel', 'viv'],
}

/** The `vitrine` value that opens the catalogue page. */
export const CATALOGUE = 'catalogue'

/** The moment shown when the address names none, or one the game does not have. */
export const DEFAULT_MOMENT: Moment = 'play'

export function readShowcaseAddress(search: string): ShowcaseRequest {
  const params = new URLSearchParams(search)
  const players = params.get('players') === '3' ? 3 : 4
  const moments: readonly Moment[] = players === 3 ? ENCULETTE_MOMENTS : MOMENTS
  const asked = params.get('moment')
  const then = params.get('then')
  const changes = players === 4 ? TRANSITIONS : ENCULETTE_TRANSITIONS
  return {
    ambiance: params.get('vitrine') ?? '',
    felt: params.get('felt'),
    edge: params.get('edge'),
    deck: params.get('deck'),
    back: params.get('back'),
    moment: moments.find((m) => m === asked) ?? DEFAULT_MOMENT,
    players,
    catalogue: params.get('vitrine') === CATALOGUE,
    then: changes.find((t) => t === then) ?? null,
    strike: players === 4 ? (STRIKES.find((k) => k === params.get('strike')) ?? null) : null,
    tricks: /^[0-7]$/.test(params.get('tricks') ?? '') ? Number(params.get('tricks')) : null,
    viewer: SEATED[players].find((p) => p === params.get('as')) ?? null,
    rain: RAINS.find((r) => r === params.get('rain')) ?? null,
  }
}
