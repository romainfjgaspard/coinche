/**
 * The weather over the table (docs/DECOR.md): whether the Jungle's shower falls, as its
 * table sees it by the clock (`showerAt`, `src/decor/jungle.ts`), so that its rain is
 * heard with the room's loop. The showcase decides alone (`forced`): it never rains there
 * unless its address asks, so that its captures stay the same from one run to the next.
 */
import { ref } from 'vue'
import { defineStore } from 'pinia'

export const useWeather = defineStore('weather', () => {
  /** It rains on the table shown. */
  const raining = ref(false)
  /** Set by the showcase: rain (true) or none (false); null, the clock decides. */
  const forced = ref<boolean | null>(null)
  return { raining, forced }
})
