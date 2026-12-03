/**
 * The coinche's strike on the table (docs/DECOR.md): the one playing, if any, and who
 * struck. The table's listener plays it when the detector sees a coinche or a surcoinche
 * arrive (`useCoincheStrikes`); the showcase plays it again on demand. The strike leaves
 * by itself once over; nothing waits for it.
 *
 * `live` says whether the table plays strikes at all: only the showcase turns it on, the
 * table's shared decor setting not being wired yet.
 */
import { ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { type StrikeKind, durationOf } from '../decor/strike'
import type { Seat } from '../decor/tableScene'
import { useSound } from './sound'

export interface Strike {
  kind: StrikeKind
  /** Where the one who struck sits, seen from my seat: the fist comes from there. */
  seat: Seat
  /** A new one for each strike, so that the same call twice plays twice. */
  id: number
}

export const useStrike = defineStore('strike', () => {
  const live = ref(false)
  const current = shallowRef<Strike | null>(null)
  let count = 0
  let timer: ReturnType<typeof setTimeout> | null = null

  function play(kind: StrikeKind, seat: Seat): void {
    if (!live.value) return
    if (timer) clearTimeout(timer)
    const strike = { kind, seat, id: ++count }
    current.value = strike
    useSound().strike(kind)
    timer = setTimeout(() => {
      if (current.value === strike) current.value = null
    }, durationOf(kind))
  }

  return { live, current, play }
})
