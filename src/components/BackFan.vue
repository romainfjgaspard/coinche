<script setup lang="ts">
/**
 * Another player's hand, as a fan of the decor's backs (docs/DECOR.md): upright across
 * the top for my partner, lying along the side for an opponent. The fan keeps a slot per
 * card of a whole hand: a card played empties a slot at one end, the others never move.
 * The table places the box of the whole hand (positioned, `absolute`); the edge of the
 * screen or the header cuts it.
 */
import { computed } from 'vue'
import { fanLength, fanSlots } from '../decor/handsPiles'
import CardBack from './CardBack.vue'

const props = withDefaults(
  defineProps<{
    remaining: number
    /** The width of a card, upright. */
    width: number
    step: number
    seat: 'top' | 'left' | 'right'
    total?: number
  }>(),
  { total: 8 },
)

const height = computed(() => Math.round(props.width * 1.44))
const length = computed(() => fanLength(props.width, props.step, props.total))
const box = computed(() =>
  props.seat === 'top'
    ? { width: `${length.value}px`, height: `${height.value}px` }
    : { width: `${height.value}px`, height: `${length.value}px` },
)
const slots = computed(() => fanSlots(props.remaining, props.total))
const at = (slot: number) =>
  props.seat === 'top'
    ? { left: `${slot * props.step}px`, top: '0' }
    : { left: '0', top: `${slot * props.step}px` }
</script>

<template>
  <div class="pointer-events-none" :style="box">
    <CardBack
      v-for="slot in slots"
      :key="slot"
      class="absolute"
      :width="width"
      :seat="seat === 'top' ? undefined : seat"
      :style="at(slot)"
    />
  </div>
</template>
