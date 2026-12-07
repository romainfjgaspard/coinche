<script setup lang="ts">
/**
 * The parrot (docs/DECOR.md), perched on the rail or a coconut: two pictures framed alike,
 * without a perch, at rest and crying, wings open (`pictures.ts`), laid one on the other.
 * When the coinche strikes the table, it flies up with a beat of its wings and comes back
 * to where it stood, crying (its
 * cry is in the strike's sound); twice at a surcoinche. Without motion
 * (`prefers-reduced-motion`), it stays at rest.
 *
 * Its pictures are two thirds as wide as they are high, `width` wide; its box is the bird
 * at rest, half as wide, its pictures overflowing it when the wings open. It shows only
 * when both pictures are there (the kit waits for them).
 */
import { onBeforeUnmount, ref, watch } from 'vue'
import { JUNGLE_PICTURES, asset } from '../../pictures'
import { impactsOf } from '../../strike'
import type { Strike } from '../../../stores/strike'

const props = withDefaults(defineProps<{ width: number; strike?: Strike | null }>(), { strike: null })

const rest = asset(JUNGLE_PICTURES.parrotRest)
const wings = asset(JUNGLE_PICTURES.parrotWings)

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const bird = ref<HTMLElement | null>(null)
const open = ref<HTMLElement | null>(null)
const closed = ref<HTMLElement | null>(null)
const running: Animation[] = []

/** Up with a beat of its wings, and back, crying: the open wings while it flies. */
watch(
  () => props.strike,
  (strike) => {
    if (!strike || reduced() || !bird.value || !open.value || !closed.value) return
    for (const a of running.splice(0)) a.cancel()
    const strong = strike.kind === 'surcoinche'
    const options = { duration: 1000, easing: 'ease-in-out', id: 'strike-react' }
    for (const ms of impactsOf(strike.kind)) {
      const delay = ms + 60
      running.push(
        bird.value.animate(
          [
            { transform: 'translateY(0)' },
            { transform: `translateY(${strong ? -34 : -26}%) rotate(-4deg)`, offset: 0.35 },
            { transform: 'translateY(-6%) rotate(2deg)', offset: 0.75 },
            { transform: 'translateY(0)' },
          ],
          { ...options, delay },
        ),
        open.value.animate([{ opacity: 1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], {
          ...options,
          delay,
          fill: 'backwards',
        }),
        closed.value.animate([{ opacity: 0 }, { opacity: 0, offset: 0.85 }, { opacity: 1 }], {
          ...options,
          delay,
        }),
      )
    }
  },
)
onBeforeUnmount(() => running.forEach((a) => a.cancel()))
</script>

<template>
  <div class="relative" :style="{ width: `${width / 2}px`, height: `${width * 1.5}px` }" aria-hidden="true">
    <div
      ref="bird"
      class="absolute inset-y-0 origin-bottom drop-shadow-[0_4px_4px_rgba(0,0,0,.4)]"
      :style="{ left: `${-width / 4}px`, width: `${width}px` }"
    >
      <img ref="closed" :src="rest" alt="" class="absolute inset-0 size-full" draggable="false" />
      <img ref="open" :src="wings" alt="" class="absolute inset-0 size-full opacity-0" draggable="false" />
    </div>
  </div>
</template>
