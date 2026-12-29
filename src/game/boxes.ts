/**
 * The numbers behind a box plot (`StatsGaps.vue`): the quartiles of a list of values, and
 * a common axis for several boxes, which keeps its scale whatever subset is shown.
 *
 * Pure: no Vue, so that it is tested on its own.
 */

export interface BoxStats {
  n: number
  min: number
  q1: number
  median: number
  q3: number
  max: number
  mean: number
}

/**
 * The quantile `p` (0 to 1) of values sorted in ascending order, by linear interpolation
 * between the two nearest ranks (the usual method of spreadsheets, `QUARTILE.INC`).
 */
export function quantile(sorted: number[], p: number): number {
  if (!sorted.length) return NaN
  const at = (sorted.length - 1) * p
  const lo = Math.floor(at)
  const hi = Math.ceil(at)
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (at - lo)
}

/** Minimum, quartiles, maximum and mean of a list of values; null when it is empty. */
export function boxStats(values: number[]): BoxStats | null {
  if (!values.length) return null
  const s = [...values].sort((a, b) => a - b)
  return {
    n: s.length,
    min: s[0],
    q1: quantile(s, 0.25),
    median: quantile(s, 0.5),
    q3: quantile(s, 0.75),
    max: s[s.length - 1],
    mean: s.reduce((t, v) => t + v, 0) / s.length,
  }
}

export interface AxisScale {
  min: number
  max: number
  /** The graduations, zero always among them */
  ticks: number[]
}

/** Graduation steps, smallest first: the first that keeps the axis to `MAX_TICKS` wins. */
const STEPS = [5, 10, 20, 25, 50, 100, 200, 500]
const MAX_TICKS = 9

/**
 * A common axis for all these values, zero always on it: its ends are the extreme values
 * rounded outwards to a graduation step, chosen so that the axis has at most nine
 * graduations. Built on every value that any view can show, it keeps its scale when the
 * view changes. With no value, or only zeros, the axis runs from −10 to +10. `steps` are the
 * graduation steps to choose from, smallest first, for values on another order of magnitude.
 */
export function axisScale(values: number[], steps: readonly number[] = STEPS): AxisScale {
  const lo = Math.min(0, ...values)
  const hi = Math.max(0, ...values)
  if (lo === hi) return { min: -10, max: 10, ticks: [-10, 0, 10] }
  const span = (step: number): [number, number] => [Math.floor(lo / step) * step, Math.ceil(hi / step) * step]
  const step =
    steps.find((k) => {
      const [min, max] = span(k)
      return (max - min) / k + 1 <= MAX_TICKS
    }) ?? steps[steps.length - 1]
  const [min, max] = span(step)
  return { min, max, ticks: Array.from({ length: (max - min) / step + 1 }, (_, i) => min + i * step) }
}

/** Where a value sits on the axis, in percent of its length, from 0 (left) to 100 (right). */
export const positionOn = (scale: AxisScale, v: number): number =>
  (100 * (v - scale.min)) / (scale.max - scale.min)
