<script setup lang="ts">
/**
 * What lies on the foyer's table (docs/DECOR.md): a demi in front of each player, going
 * down at every deal; the ashtray filling up, its thread of smoke; the score in chalk on
 * a slate. Each object stands in a free place of the table (`scene.spots`), shrunk to fit
 * it, or is left out when the place is too small for it; the levels change with the deal
 * only, never while a card is played.
 */
import { computed } from 'vue'
import { beerLevel, buttCount } from '../../foyer'
import { type AmbianceScene, type Box, fitIn } from '../../tableScene'
import Ashtray from './Ashtray.vue'
import Beer from './Beer.vue'
import Slate from './Slate.vue'

const props = defineProps<{ shape: 'phone' | 'pc' | 'lobby' | 'swatch'; scene: AmbianceScene }>()

const facts = computed(() => props.scene.facts)
const spots = computed(() => props.scene.spots)
const pc = computed(() => props.shape === 'pc')
const unit = computed(() => spots.value.unit)
const px = (n: number) => `${Math.round(n)}px`
const at = (b: Box) => ({ left: px(b.x), top: px(b.y), width: px(b.w), height: px(b.h) })

/** Each object's size at the phone's scale (1) and the least it may shrink to. */
const scale = computed(() => (pc.value ? 1.9 * unit.value : 1))
const sized = (b: Box | null | undefined, wished: number, least: number, width: number, height: number) => {
  if (!b) return null
  const size = fitIn(b, { wished: wished * scale.value, least: least * scale.value, width, height })
  return size === null ? null : { box: b, size }
}

const beers = computed(() =>
  facts.value.seats.flatMap(({ seat, index }) => {
    const fit = sized(spots.value.seats[seat], 24, 18, 1, 1.6)
    return fit ? [{ seat, ...fit, level: beerLevel(facts.value.dealNumber, index) }] : []
  }),
)
const slate = computed(() => sized(spots.value.board, 118, 84, 1, (20 + facts.value.sides.length * 26) / 120))
const ashtray = computed(() => sized(spots.value.free[0], 84, 60, 1, 1.2))
</script>

<template>
  <div class="absolute inset-0">
    <div
      v-for="b in beers"
      :key="b.seat"
      class="absolute flex items-center justify-center"
      :style="at(b.box)"
    >
      <Beer :data-ambiance-object="`demi ${b.seat}`" :level="b.level" :size="b.size" />
    </div>
    <div v-if="slate" class="absolute flex items-center justify-center" :style="at(slate.box)">
      <Slate data-ambiance-object="ardoise" :sides="facts.sides" :size="slate.size" />
    </div>
    <div v-if="ashtray" class="absolute flex items-center justify-center" :style="at(ashtray.box)">
      <Ashtray data-ambiance-object="cendrier" :count="buttCount(facts.dealNumber)" :size="ashtray.size" />
    </div>
  </div>
</template>
