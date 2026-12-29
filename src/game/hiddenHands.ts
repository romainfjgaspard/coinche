/**
 * Dealing the cards a player does not see between the three others, for the analysis. First
 * every layout that fits the cards he knows is exactly as likely as another
 * (`layoutSampler`); then those that fit what was said are kept more often (`likelyLayouts`).
 *
 * Placing the cards one by one, at random among the seats that may hold them, does not do
 * the first: as soon as one seat has shown a void, lopsided layouts come out far too often.
 * Here the layouts are counted instead. Cards that the same seats may hold are interchangeable:
 * they form a group, and a layout is first a number of cards of each group at each seat. How
 * many layouts each of those splits stands for is known exactly, so a split is drawn in that
 * proportion, then the cards of the group are shuffled into it. No draw can fail.
 *
 * Pure: no Vue, no Firestore.
 */
import { type Card, shuffle } from './cards'

export interface HiddenCards {
  /** The cards to deal: neither in the player's hand nor on the table */
  cards: Card[]
  /** How many cards each seat still holds, by seat */
  spots: number[]
  /** The cards each seat has shown it cannot hold, by seat (`impossibleCards`) */
  forbidden: Set<Card>[]
  /** The seats to deal to: the three others */
  seats: number[]
}

/** Draws a layout: the hands by seat, empty for the seats that were not dealt to. */
export type LayoutDraw = (r: () => number) => Card[][]

interface Group {
  cards: Card[]
  /** Ranks, among the seats dealt to, of those that may hold these cards */
  holders: number[]
}

interface Split {
  /** Cards of the group for each seat dealt to */
  counts: number[]
  /** Layouts it stands for, those of the groups after it included */
  layouts: number
}

function groupsOf({ cards, forbidden, seats }: HiddenCards): Group[] {
  const groups = new Map<string, Group>()
  for (const card of cards) {
    const holders = seats.flatMap((s, rank) => (forbidden[s].has(card) ? [] : [rank]))
    const key = holders.join()
    const group = groups.get(key) ?? { cards: [], holders }
    group.cards.push(card)
    groups.set(key, group)
  }
  return [...groups.values()]
}

/** Every way to give `n` cards to the holders within the places left, as counts by seat. */
function sharings(n: number, holders: number[], left: number[]): number[][] {
  if (holders.length === 0) return n === 0 ? [left.map(() => 0)] : []
  const [first, ...others] = holders
  const out: number[][] = []
  for (let k = 0; k <= Math.min(n, left[first]); k++)
    for (const rest of sharings(n - k, others, left)) out.push(rest.map((n, i) => (i === first ? k : n)))
  return out
}

const factorial = (n: number): number => (n < 2 ? 1 : n * factorial(n - 1))

/** Prepares the draws for one position; null when no layout fits. */
export function layoutSampler(hidden: HiddenCards): LayoutDraw | null {
  const groups = groupsOf(hidden)
  const places = hidden.seats.map((s) => hidden.spots[s])
  const known = new Map<string, { splits: Split[]; layouts: number }>()

  /** The splits of a group, the places left being those, and the layouts they add up to. */
  function splitsOf(rank: number, left: number[]): { splits: Split[]; layouts: number } {
    if (rank === groups.length) return { splits: [], layouts: left.every((n) => n === 0) ? 1 : 0 }
    const key = `${rank}:${left.join()}`
    const already = known.get(key)
    if (already) return already
    const { cards, holders } = groups[rank]
    const splits = sharings(cards.length, holders, left).flatMap((counts): Split[] => {
      const after = splitsOf(
        rank + 1,
        left.map((n, i) => n - counts[i]),
      ).layouts
      const ways = counts.reduce((w, k) => w / factorial(k), factorial(cards.length))
      return after > 0 ? [{ counts, layouts: Math.round(ways) * after }] : []
    })
    const found = { splits, layouts: splits.reduce((sum, s) => sum + s.layouts, 0) }
    known.set(key, found)
    return found
  }

  if (splitsOf(0, places).layouts === 0) return null

  return (r) => {
    const hands: Card[][] = hidden.spots.map(() => [])
    let left = places
    groups.forEach(({ cards }, rank) => {
      const { splits, layouts } = splitsOf(rank, left)
      let at = r() * layouts
      const { counts } = splits.find((s) => (at -= s.layouts) < 0) ?? splits[splits.length - 1]
      const pile = shuffle(cards, r)
      let next = 0
      counts.forEach((k, i) => {
        hands[hidden.seats[i]].push(...pile.slice(next, (next += k)))
      })
      left = left.map((n, i) => n - counts[i])
    })
    return hands
  }
}

/** A layout kept for the analysis, and how many of the draws it stands for. */
export interface KeptLayout {
  hands: Card[][]
  times: number
}

/**
 * Layouts drawn for each one kept, when some are likelier than others: enough for the kept
 * ones to follow the likelihood closely, and still next to nothing beside solving one.
 */
const CANDIDATES = 100

/**
 * `samples` layouts, each kept in proportion to its likelihood: many are drawn as they come,
 * then every kept one is picked at an even step along their added likelihoods. Without a
 * likelihood, they are kept as they come.
 */
export function likelyLayouts(
  draw: LayoutDraw,
  samples: number,
  likelihood: ((hands: Card[][]) => number) | null,
  r: () => number,
): KeptLayout[] {
  if (!likelihood) return Array.from({ length: samples }, () => ({ hands: draw(r), times: 1 }))
  const drawn = Array.from({ length: samples * CANDIDATES }, () => {
    const hands = draw(r)
    return { hands, weight: likelihood(hands) }
  })
  const step = drawn.reduce((sum, d) => sum + d.weight, 0) / samples
  let next = r() * step
  let reached = 0
  return drawn.flatMap(({ hands, weight }) => {
    reached += weight
    let times = 0
    for (; next < reached && step > 0; next += step) times += 1
    return times ? [{ hands, times }] : []
  })
}
