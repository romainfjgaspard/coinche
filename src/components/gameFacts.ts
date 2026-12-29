/**
 * The words of two cards of « Ce qui s'est passé », in the Donnes sub-tab of a game: the
 * coinches and the biggest deal. Shared by the phone and the computer, so that both say the
 * same thing; the figures come from the game view, these functions only word them.
 */
import type { PlayerId } from '../game/players'
import type { BiggestDeal } from '../game/stats'
import type { LaidCoinche } from '../game/statsBids'

export interface Fact {
  value: string
  /** Lines under the value, the most telling first; none when there is nothing to add */
  details: string[]
}

type NameOf = (p: PlayerId) => string

const plural = (n: number, one: string, many: string): string => `${n} ${n > 1 ? many : one}`
const laid = (c: LaidCoinche, name: NameOf): string => `${name(c.player)} donne ${c.dealNumber}`

/**
 * The coinches of the game as the bidding block counts them: won out of laid, desperate
 * coinches and surcoinches aside, each said on a line of its own.
 */
export function coinchesFact(coinches: LaidCoinche[], name: NameOf): Fact {
  const counted = coinches.filter((c) => c.kind === 'coinche' && !c.desperate)
  const desperate = coinches.filter((c) => c.kind === 'coinche' && c.desperate)
  const surcoinches = coinches.filter((c) => c.kind === 'surcoinche')
  const won = counted.filter((c) => c.won).length
  const outcome = (c: LaidCoinche): string => `${laid(c, name)} (${c.won ? 'gagnée' : 'perdue'})`
  const details: string[] = []
  if (counted.length) details.push(counted.map(outcome).join(', '))
  if (surcoinches.length)
    details.push(
      `${surcoinches.length > 1 ? 'Surcoinches' : 'Surcoinche'} : ${surcoinches.map(outcome).join(', ')}`,
    )
  if (desperate.length)
    details.push(`De désespoir, à part : ${desperate.map((c) => laid(c, name)).join(', ')}`)
  return {
    value: counted.length ? `${plural(won, 'gagnée', 'gagnées')} sur ${counted.length}` : 'aucune',
    details,
  }
}

/**
 * The biggest deal: its points, and the team that scored them, which is the defence when
 * the taker fell. A contract coinched then surcoinched is said surcoinched.
 */
export function biggestDealFact(
  deal: BiggestDeal | null,
  teamName: (team: 0 | 1) => string,
  name: NameOf,
): Fact {
  if (!deal) return { value: '—', details: [] }
  const doubled = deal.multiplier === 4 ? ' surcoinché' : deal.multiplier === 2 ? ' coinché' : ''
  const contract = `contrat${doubled}${deal.taker ? ` de ${name(deal.taker)}` : ''}`
  return {
    value: `${deal.points} points · donne ${deal.dealNumber}`,
    details: [`Pour ${teamName(deal.team)} : ${deal.fell ? `chute du ${contract}` : `${contract} réussi`}`],
  }
}
