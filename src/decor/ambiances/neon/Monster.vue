<script setup lang="ts">
/**
 * The Arcade's monster (docs/DECOR.md) and its lives, three hearts over its head: it
 * jumps when the coinche strikes the table, twice at a surcoinche; it loses a life at
 * every fall of a taker, blinking with its little sound, and is knocked out once it has
 * none left, until the next game. Without motion (`prefers-reduced-motion`), it stays
 * still; the life still goes, and its sound still plays.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { HEART, MONSTER, type MonsterPose } from '../../arcadeArt'
import { MAX_LIVES } from '../../arcade'
import { spriteSize } from '../../pixels'
import { impactsOf } from '../../strike'
import type { Strike } from '../../../stores/strike'
import { useSound } from '../../../stores/sound'
import PixelArt from './PixelArt.vue'

const props = withDefaults(defineProps<{ lives: number; width: number; strike?: Strike | null }>(), {
  strike: null,
})

/** The drawing: the hearts' row is the widest, the monster under it. */
const HEART_SIZE = spriteSize(HEART)
const ROW = MAX_LIVES * HEART_SIZE.w + (MAX_LIVES - 1)
const scale = computed(() => props.width / ROW)
const jumping = ref(false)
const pose = computed<MonsterPose>(() => (jumping.value ? 'jump' : props.lives === 0 ? 'ko' : 'idle'))

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const body = ref<HTMLElement | null>(null)
const moves: Animation[] = []
let landing: ReturnType<typeof setTimeout> | undefined

watch(
  () => props.strike,
  (strike) => {
    const el = body.value
    if (!strike || !el || reduced()) return
    for (const a of moves.splice(0)) a.cancel()
    const rise = scale.value * (strike.kind === 'surcoinche' ? 7 : 5)
    const impacts = impactsOf(strike.kind)
    for (const delay of impacts)
      moves.push(
        el.animate(
          [
            { transform: 'translateY(0)' },
            { transform: `translateY(${-rise}px)`, offset: 0.4 },
            { transform: 'translateY(0)' },
          ],
          { duration: 420, delay, easing: 'ease-out', id: 'strike-react' },
        ),
      )
    jumping.value = true
    clearTimeout(landing)
    landing = setTimeout(() => (jumping.value = false), impacts.at(-1)! + 420)
  },
)

/** A life lost while the table is watched: never one found on opening it. */
const sound = useSound()
watch(
  () => props.lives,
  (now, before) => {
    if (now >= before) return
    sound.cue('life')
    const el = body.value
    if (!el || reduced()) return
    moves.push(
      el.animate([{ opacity: 1 }, { opacity: 0.15 }, { opacity: 1 }], {
        duration: 260,
        iterations: 4,
        easing: 'steps(2)',
      }),
    )
  },
)
onBeforeUnmount(() => {
  clearTimeout(landing)
  for (const a of moves) a.cancel()
})
</script>

<template>
  <div class="flex flex-col items-center" :style="{ width: `${width}px`, gap: `${scale * 2}px` }">
    <div class="flex" :style="{ gap: `${scale}px` }">
      <PixelArt
        v-for="i in MAX_LIVES"
        :key="i"
        :sprite="HEART"
        :scale="scale"
        :style="{ opacity: i <= lives ? 1 : 0.22 }"
        :glow="i <= lives ? '#ff3b5c' : undefined"
      />
    </div>
    <div ref="body">
      <PixelArt :sprite="MONSTER[pose]" :scale="scale" glow="#36e6ff" />
    </div>
  </div>
</template>
