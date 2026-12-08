<script setup lang="ts">
/**
 * The score under the Arcade's glass (docs/DECOR.md), in the app's pixel font on the grid,
 * as at the top of an arcade screen: "NOUS 0340", "EUX 0260" in their colours (each
 * player at the enculette), each line in its glow of darker pixels; the figures roll up
 * when the score rises. The combo of a coinche, "×2" or "×4 COMBO", lights up while it
 * strikes; "INSERT COIN" blinks a moment when a deal starts; at the end of the game,
 * "HIGH SCORE", the winners' initials and their score. `large`, the letters have twice
 * the pixels (Scale2x), never pixels twice as big; the glows of two lines share a row.
 * Its box never changes with what it shows. Without motion (`prefers-reduced-motion`), the figures change at once and
 * nothing blinks.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { newDealSeen, rollScore, scoreText } from '../../arcade'
import { scoreLine, scoreScreenSize } from '../../arcadeArt'
import type { Side } from '../../tableScene'
import PixelArt from './PixelArt.vue'

const props = defineProps<{
  sides: Side[]
  pixel: number
  large: boolean
  dealNumber: number
  /** The sides that won the game, once it is over. */
  winners: number[]
  /** The combo lit while the coinche strikes the table. */
  combo?: string | null
}>()

const box = computed(() => scoreScreenSize(props.large))
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** The scores shown, rolling towards the sides' when they rise. */
const shown = ref(props.sides.map((s) => s.score))
let frame = 0
watch(
  () => props.sides.map((s) => s.score),
  (to) => {
    cancelAnimationFrame(frame)
    const from = [...shown.value]
    if (reduced() || to.length !== from.length) {
      shown.value = to
      return
    }
    const start = performance.now()
    const step = (now: number) => {
      const t = (now - start) / 900
      shown.value = to.map((score, i) => rollScore(from[i], score, t))
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  },
)

/** "INSERT COIN", a moment when a deal starts under the eyes of the player. */
const coin = ref(false)
let coinTimer: ReturnType<typeof setTimeout> | undefined
watch(
  () => props.dealNumber,
  (now, before) => {
    if (!newDealSeen(before ?? null, now)) return
    coin.value = true
    clearTimeout(coinTimer)
    coinTimer = setTimeout(() => (coin.value = false), 2200)
  },
)
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  clearTimeout(coinTimer)
})

/** The label of each side, padded so that the figures line up. */
const labels = computed(() => {
  const names = props.sides.map((s) => (s.tone === 'player' ? s.initials : s.label.toUpperCase()))
  const longest = Math.max(...names.map((n) => n.length))
  return names.map((n) => n.padEnd(longest, ' '))
})

const lines = computed(() => {
  const line = (text: string, tone: Parameters<typeof scoreLine>[1], blink = false) => ({
    ...scoreLine(text, tone, props.large),
    blink,
  })
  const winner = props.winners[0]
  if (winner !== undefined) {
    const side = props.sides[winner]
    return [
      line('HIGH SCORE', 'pink'),
      line(side.initials, side.tone),
      line(scoreText(side.score), side.tone),
    ]
  }
  if (props.combo) return [line(props.combo, 'pink')]
  if (coin.value) return [line('INSERT COIN', 'cyan', true)]
  return props.sides.map((side, i) => line(`${labels.value[i]} ${scoreText(shown.value[i])}`, side.tone))
})
</script>

<template>
  <div
    class="flex flex-col items-center justify-center"
    :style="{ width: `${box.w * pixel}px`, height: `${box.h * pixel}px` }"
  >
    <PixelArt
      v-for="(line, i) in lines"
      :key="`${lines.length}-${i}`"
      :class="{ 'arcade-blink': line.blink }"
      :style="{ marginTop: i ? `${-pixel}px` : 0 }"
      :sprite="line.sprite"
      :ink="line.ink"
      :pixel="pixel"
    />
  </div>
</template>

<style scoped>
.arcade-blink {
  animation: arcade-blink 0.55s steps(1) infinite;
}
@keyframes arcade-blink {
  0% {
    opacity: 1;
  }
  50% {
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .arcade-blink {
    animation: none;
  }
}
</style>
