<script setup lang="ts">
/**
 * A monster of the Arcade (docs/DECOR.md) and its lives, three hearts over its head, in
 * the colour of its side: it jumps when the coinche strikes the table, twice at a
 * surcoinche, and hops when its side wins a trick (`hops` grows by one); it loses a life
 * when its side falls, blinking, and is knocked out once it has none left, until the next
 * game. Every move goes by whole pixels of the grid. Without motion
 * (`prefers-reduced-motion`), it stays still; the life still goes.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { MAX_LIVES, hopFrames } from '../../arcade'
import { HEART, MONSTER, type MonsterPose, type MonsterSize } from '../../arcadeArt'
import { impactsOf } from '../../strike'
import type { Strike } from '../../../stores/strike'
import PixelArt from './PixelArt.vue'

const props = withDefaults(
  defineProps<{
    lives: number
    pixel: number
    size: MonsterSize
    ink: Readonly<Record<string, string>>
    strike?: Strike | null
    /** The tricks its side has won while the table is watched: one hop for each. */
    hops?: number
  }>(),
  { strike: null, hops: 0 },
)

const jumping = ref(false)
const pose = computed<MonsterPose>(() => (jumping.value ? 'jump' : props.lives === 0 ? 'ko' : 'idle'))

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const body = ref<HTMLElement | null>(null)
const moves: Animation[] = []
let landing: ReturnType<typeof setTimeout> | undefined

function jump(heights: readonly number[], delays: readonly number[], id?: string) {
  const el = body.value
  if (!el || reduced()) return
  for (const a of moves.splice(0)) a.cancel()
  delays.forEach((delay, i) =>
    moves.push(el.animate(hopFrames(heights[i], props.pixel), { duration: 420, delay, id })),
  )
  jumping.value = true
  clearTimeout(landing)
  landing = setTimeout(() => (jumping.value = false), delays.at(-1)! + 420)
}

watch(
  () => props.strike,
  (strike) => {
    if (!strike) return
    const impacts = impactsOf(strike.kind)
    jump(
      impacts.map(() => (strike.kind === 'surcoinche' ? 7 : 5)),
      impacts,
      'strike-react',
    )
  },
)
watch(
  () => props.hops,
  (now, before) => {
    if (now > before) jump([4], [0])
  },
)
watch(
  () => props.lives,
  (now, before) => {
    const el = body.value
    if (now >= before || !el || reduced()) return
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
  <div class="flex flex-col items-center" :style="{ gap: `${pixel}px` }">
    <div class="flex">
      <PixelArt
        v-for="i in MAX_LIVES"
        :key="i"
        :sprite="HEART"
        :pixel="pixel"
        :style="{ opacity: i <= lives ? 1 : 0.22 }"
      />
    </div>
    <div ref="body">
      <PixelArt :sprite="MONSTER[size][pose]" :pixel="pixel" :ink="ink" />
    </div>
  </div>
</template>
