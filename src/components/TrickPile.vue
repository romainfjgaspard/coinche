<script setup lang="ts">
/**
 * A pile of tricks gathered (docs/DECOR.md): a card back of the decor per trick, face
 * down, each a step from the one below and turned a little, so that the tricks are
 * counted at a glance. Its box holds a whole deal's tricks, whatever it shows: the table
 * places the box (positioned, `absolute`), the pile grows inside it and never moves. In
 * development, the box is marked with its seat for the decor's checks, even empty.
 */
import { computed } from 'vue'
import { type Step, pileCardAt, pileExtent, pileTilt } from '../decor/handsPiles'
import CardBack from './CardBack.vue'

const props = withDefaults(
  defineProps<{
    count: number
    /** The width of a card of the pile. */
    width: number
    step: Step
    /** The tricks the box must hold: a whole deal's. */
    most?: number
    /** Read out: whose tricks these are. */
    label: string
    /** The seat it lies in front of, as the table names it. */
    seat?: string
  }>(),
  { most: 8, seat: '' },
)

const DEV = import.meta.env.DEV
const card = computed(() => ({ w: props.width, h: Math.round(props.width * 1.44) }))
const box = computed(() => pileExtent(card.value, props.step, props.most))
const cards = computed(() =>
  Array.from({ length: Math.min(props.count, props.most) }, (_, i) => ({
    ...pileCardAt(props.step, props.most, i),
    tilt: pileTilt(i),
  })),
)
</script>

<template>
  <div
    class="pointer-events-none"
    :style="{ width: `${box.w}px`, height: `${box.h}px` }"
    :data-trick-pile="DEV ? seat : undefined"
    :role="count ? 'img' : undefined"
    :aria-label="count ? `${label} : ${count} pli${count > 1 ? 's' : ''}` : undefined"
  >
    <CardBack
      v-for="(c, i) in cards"
      :key="i"
      class="absolute"
      :width="width"
      :style="{ left: `${c.x}px`, top: `${c.y}px`, transform: `rotate(${c.tilt}deg)` }"
    />
  </div>
</template>
