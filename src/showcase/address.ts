/**
 * The showcase's address: `?vitrine=<ambiance>&moment=<moment>`, and optionally
 * `&felt=<felt>`, `&back=<back>`, `&players=3` for the enculette; `?vitrine=catalogue`
 * shows every felt and every back at once; `&then=<change>` plays a change out at the
 * coinche table, from the moment just before it (docs/DECOR.md).
 *
 * Pure. The decor ids are passed on as they are: the decor's own resolution replaces an
 * unknown one with Classic's, exactly as it would for a decor read from a table.
 */

/** The moments of a game the showcase freezes. */
export const MOMENTS = ['lobby', 'bidding', 'play', 'coinche', 'deal-end', 'game-end'] as const
export type Moment = (typeof MOMENTS)[number]

/**
 * The changes the showcase plays out, a moment after opening: a card played, a coinche,
 * a surcoinche, the last card and the count of the deal, the next deal.
 */
export const TRANSITIONS = ['next-card', 'coinche', 'surcoinche', 'deal-end', 'next-deal'] as const
export type Transition = (typeof TRANSITIONS)[number]

/** The enculette has neither bidding nor coinche. */
export const ENCULETTE_MOMENTS: readonly Moment[] = ['lobby', 'play', 'deal-end', 'game-end']

export interface ShowcaseRequest {
  ambiance: string
  felt: string | null
  back: string | null
  moment: Moment
  /** 3: the enculette's table; 4: the coinche's. */
  players: 3 | 4
  /** The page of the whole catalogue rather than a table. */
  catalogue: boolean
  /** A change to play out at the coinche table, rather than a frozen moment. */
  then: Transition | null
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
  return {
    ambiance: params.get('vitrine') ?? '',
    felt: params.get('felt'),
    back: params.get('back'),
    moment: moments.find((m) => m === asked) ?? DEFAULT_MOMENT,
    players,
    catalogue: params.get('vitrine') === CATALOGUE,
    then: players === 4 ? (TRANSITIONS.find((t) => t === then) ?? null) : null,
  }
}
