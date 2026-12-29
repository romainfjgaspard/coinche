/**
 * The curve of a deal: the odds of the contract before the first card, then after each one.
 *
 * Before the first card, they are those the first judged player could keep for his side with
 * his best card: the highest for the taker's side, the lowest for the defence. A best card
 * therefore starts the curve flat, whoever leads. A forced card has no odds of its own.
 *
 * Pure: no Vue, no Firestore.
 */
import type { JudgedCard } from './cardAnalysis'

export function oddsCurve(judged: JudgedCard[]): number[] {
  // The options are sorted from the best to the worst for the player who had to choose.
  const best = judged.find((x) => x.options.length > 0)?.options[0]
  const values = [best ? best.odds : 50]
  for (const x of judged) values.push(x.oddsAfter >= 0 ? x.oddsAfter : values[values.length - 1])
  return values
}
