<script setup lang="ts">
/**
 * What lies on the foyer's table (docs/DECOR.md): a demi in front of each player, going
 * down at every deal; the ashtray filling up, its thread of smoke; the score in chalk on
 * a slate. Each object stands in a free place of the table (`scene.spots`), shrunk to fit
 * it, or is left out when the place is too small for it; the levels change with the deal
 * and its count only, never while a card is played.
 *
 * The table reacts to the game (`glassOf`): the taker who falls downs their glass, the
 * losers of the game pay their round; and when the coinche strikes the table, the demis
 * run over, one after the other from the fist's side.
 */
import { computed } from 'vue'
import { buttCount, glassOf } from '../../foyer'
import { FOYER_PICTURES } from '../../pictures'
import { type AmbianceScene, type Box, fitIn } from '../../tableScene'
import type { Strike } from '../../../stores/strike'
import Ashtray from './Ashtray.vue'
import Beer from './Beer.vue'
import Slate from './Slate.vue'

const props = defineProps<{
  shape: 'phone' | 'pc' | 'lobby' | 'swatch'
  scene: AmbianceScene
  strike?: Strike | null
}>()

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

/** Going round the table from the one who struck: the nearest glass runs over first. */
const AROUND = ['me', 'left', 'top', 'right'] as const
const rippleDelay = (seat: (typeof AROUND)[number]) => {
  const from = props.strike ? AROUND.indexOf(props.strike.seat) : 0
  const steps = (AROUND.indexOf(seat) - from + 4) % 4
  return Math.min(steps, 4 - steps) * 70
}
/**
 * A demi and the ashtray, at the phone's scale: half as big again on the PC, whose table
 * has room for them; the ashtray about one and a half glasses wide, as in a café.
 */
const glassSize = computed(() => (pc.value ? 36 : 24))
const ashtraySize = computed(() => (pc.value ? 57 : 38))
const beers = computed(() =>
  facts.value.seats.flatMap((player) => {
    const fit = sized(spots.value.seats[player.seat], glassSize.value, 18, 1, 1.6)
    return fit ? [{ seat: player.seat, ...fit, ...glassOf(facts.value, player) }] : []
  }),
)
/** The slate's height for its width: the picture's, or the drawing's, a line per side. */
const slateRatio = computed(() =>
  FOYER_PICTURES.slate ? 81 / 120 : (20 + facts.value.sides.length * 26) / 120,
)
const slate = computed(() => sized(spots.value.board, 118, 84, 1, slateRatio.value))
const ashtray = computed(() => sized(spots.value.free[0], ashtraySize.value, 30, 1, 1.2))
</script>

<template>
  <div class="absolute inset-0">
    <div
      v-for="b in beers"
      :key="b.seat"
      class="absolute flex items-center justify-center"
      :style="at(b.box)"
    >
      <Beer
        :data-ambiance-object="`demi ${b.seat}`"
        :level="b.level"
        :size="b.size"
        :pour="b.pour"
        :strike="strike"
        :delay="rippleDelay(b.seat)"
      />
    </div>
    <div v-if="slate" class="absolute flex items-center justify-center" :style="at(slate.box)">
      <Slate data-ambiance-object="ardoise" :sides="facts.sides" :size="slate.size" />
    </div>
    <div v-if="ashtray" class="absolute flex items-center justify-center" :style="at(ashtray.box)">
      <Ashtray data-ambiance-object="cendrier" :count="buttCount(facts.dealNumber)" :size="ashtray.size" />
    </div>
  </div>
</template>
