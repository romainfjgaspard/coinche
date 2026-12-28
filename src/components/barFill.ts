/**
 * How the game's graphs tell a made contract from points won on the taker's fall: a
 * solid bar or point for a made contract, a hatched bar or a hollow point for a fall.
 */

/** The felt under the graphs: the inside of a hollow point. */
export const FELT = '#0a2a1f'

/** A bar won on the taker's fall is hatched in its team's colour; a made contract is solid. */
export const barFill = (color: string, fell: boolean): Record<string, string> =>
  fell
    ? {
        background: `repeating-linear-gradient(135deg, ${color} 0 3px, transparent 3px 6px)`,
        boxShadow: `inset 0 0 0 1px ${color}`,
      }
    : { background: color }
