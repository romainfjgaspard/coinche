<script setup lang="ts">
/**
 * The score under the Arcade's glass (docs/DECOR.md), in the pixel font, as at the top
 * of an arcade screen: "NOUS 0340", "EUX 0260" in their colours (each player at the
 * enculette); the figures roll up when the score rises. The combo of a coinche, "×2" or
 * "×4 COMBO", lights up while it strikes; "INSERT COIN" blinks a moment when a deal
 * starts; at the end of the game, "HIGH SCORE", the winners' initials and
 * their score. Without motion (`prefers-reduced-motion`), the figures change at once and
 * nothing blinks.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { newDealSeen, rollScore, scoreText } from '../../arcade'
import { type Sprite, pixelText, spriteSize } from '../../pixels'
import type { Side } from '../../tableScene'
import PixelArt from './PixelArt.vue'

const props = defineProps<{
  sides: Side[]
  width: number
  dealNumber: number
  /** The sides that won the game, once it is over. */
  winners: number[]
  /** The combo lit while the coinche strikes the table. */
  combo?: string | null
}>()

/** The screen's width in pixels of the font: that of its widest fixed line. */
const COLUMNS = Math.max(...['HIGH SCORE', 'INSERT COIN', '×4 COMBO'].map((t) => spriteSize(pixelText(t)).w))
const scale = computed(() => props.width / COLUMNS)
const INK: Record<Side['tone'], { key: string; colour: string }> = {
  us: { key: 'g', colour: '#d9a441' },
  them: { key: 'b', colour: '#7fa8c9' },
  player: { key: 'w', colour: '#f5f3ff' },
}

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

interface Line {
  sprite: Sprite
  colour: string
  blink?: boolean
}
const lines = computed<Line[]>(() => {
  const winner = props.winners[0]
  if (winner !== undefined) {
    const side = props.sides[winner]
    const ink = INK[side.tone]
    return [
      { sprite: pixelText('HIGH SCORE', 'p'), colour: '#ff4fd8' },
      { sprite: pixelText(side.initials, ink.key), colour: ink.colour },
      { sprite: pixelText(scoreText(side.score), ink.key), colour: ink.colour },
    ]
  }
  if (props.combo) return [{ sprite: pixelText(props.combo, 'p'), colour: '#ff4fd8' }]
  if (coin.value) return [{ sprite: pixelText('INSERT COIN', 'c'), colour: '#36e6ff', blink: true }]
  return props.sides.map((side, i) => {
    const ink = INK[side.tone]
    return {
      sprite: pixelText(`${labels.value[i]} ${scoreText(shown.value[i])}`, ink.key),
      colour: ink.colour,
    }
  })
})
</script>

<template>
  <div
    class="flex flex-col items-center justify-center"
    :style="{ width: `${width}px`, height: `${Math.round(width * 0.5)}px`, gap: `${scale * 2}px` }"
  >
    <PixelArt
      v-for="(line, i) in lines"
      :key="`${lines.length}-${i}`"
      :class="{ 'arcade-blink': line.blink }"
      :sprite="line.sprite"
      :scale="Math.min(scale, (width * 0.5) / (lines.length * 7))"
      :glow="line.colour"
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
