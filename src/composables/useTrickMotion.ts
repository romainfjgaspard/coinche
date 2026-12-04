/**
 * The move of the trick's cards: each card leaves the hand of the player who lays it and
 * slides to its place on the felt; the trick gathered flies to the pile of the side that
 * took it (docs/DECOR.md), turning face down on the way, and lands on its top. Quick, yet
 * slow enough for the eye to follow.
 *
 * The tables give, for each place, the vector from the card laid there to its player
 * (`origins`), the centre of each card laid (`centers`), and, when a trick is gathered,
 * where its pile's top lies in the same frame (`gatherTo`). While the trick flies, the
 * pile it goes to shows one trick less (`landing`), so that the trick lands on it rather
 * than appear there first. When the device asks for less motion, nothing moves: the cards
 * appear, and the trick shows on its pile at once.
 */
import { type ComputedRef, ref } from 'vue'
import { gatherFrames } from '../decor/handsPiles'

export interface Vector {
  x: number
  y: number
}

/** Where a gathered trick lands: the top of a pile, in the frame of the trick's cards. */
export interface PileTop {
  /** The seat the pile lies in front of. */
  spot: string
  center: Vector
  /** The size of the pile's cards over the trick's. */
  scale: number
  /** How the pile's top is turned, in degrees. */
  tilt: number
}

/** Durations, in milliseconds. */
export const PLAY_MS = 380
export const GATHER_MS = 520

const reducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export function useTrickMotion<S extends string>(input: {
  origins: ComputedRef<Record<S, Vector>>
  centers: ComputedRef<Record<S, Vector>>
  /** The top of the pile the trick just gathered goes to, read when it leaves the felt. */
  gatherTo: () => PileTop | null
}) {
  /** The pile a trick is flying to, until it lands. */
  const landing = ref<string | null>(null)
  let flying = 0

  /** The card comes from its player's hand. */
  const enter = (spot: S) => (el: Element, done: () => void) => {
    if (reducedMotion()) return done()
    const o = input.origins.value[spot]
    const a = (el as HTMLElement).animate(
      [
        { transform: `translate(${o.x}px, ${o.y}px) scale(.82)`, opacity: 0.6 },
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      ],
      { duration: PLAY_MS, easing: 'cubic-bezier(.2,.75,.3,1)' },
    )
    a.onfinish = () => done()
    a.oncancel = () => done()
  }

  /** The trick gathered flies to its pile and turns over; the pile shows it once it lands. */
  const leave = (spot: S) => (el: Element, done: () => void) => {
    const top = reducedMotion() ? null : input.gatherTo()
    if (!top) return done()
    const from = input.centers.value[spot]
    const to = { x: top.center.x - from.x, y: top.center.y - from.y }
    const [start, end] = gatherFrames(to, top.scale, top.tilt)
    landing.value = top.spot
    flying += 1
    const a = (el as HTMLElement).animate([{ transform: start }, { transform: end }], {
      duration: GATHER_MS,
      easing: 'cubic-bezier(.45,.05,.35,1)',
      fill: 'forwards',
    })
    const land = () => {
      flying -= 1
      if (flying === 0) landing.value = null
      done()
    }
    a.onfinish = land
    a.oncancel = land
  }

  return { enter, leave, landing }
}
