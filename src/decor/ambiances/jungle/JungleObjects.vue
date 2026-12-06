<script setup lang="ts">
/**
 * What lies on the Jungle's table (docs/DECOR.md): the sunlight through the leaves on the
 * cloth; a coconut in front of each player, its milk going down at every deal; the score
 * painted on a sign; the parrot on its perch; a few fruits; the great leaves leaning in
 * from the edges of the screen. Each object stands in a free place of the table
 * (`scene.spots`), shrunk to fit it, or is left out when the place is too small for it; the
 * leaves in the margins, free places at the edges of the screen. The levels change with
 * the deal and its count only, never while a card is played.
 *
 * The table reacts to the game (`coconutOf`): the taker who falls empties their coconut at
 * once; at the end of the game the parrot lands on a winner's coconut and fresh coconuts
 * are brought to the losers. When the coinche strikes the table, the parrot flies up with
 * a beat of its wings and comes back crying, and the coconuts hop. Now and then, the same
 * moment on every screen, a shower falls (`showerAt`): drops on the leaves and the rail,
 * never on a card, the sun gone a while, the rain heard with the room. Without motion
 * (`prefers-reduced-motion`), nothing sways, drifts nor falls.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { coconutOf, leafLayout, nextWeatherChange, parrotLandings, showerAt } from '../../jungle'
import { type AmbianceScene, type Box, type Seat, firstClear, fitIn } from '../../tableScene'
import type { Strike } from '../../../stores/strike'
import { useWeather } from '../../../stores/weather'
import Coconut from './Coconut.vue'
import Dapples from './Dapples.vue'
import Fruits from './Fruits.vue'
import Leaf from './Leaf.vue'
import Parrot from './Parrot.vue'
import RailRain from './RailRain.vue'
import Sign from './Sign.vue'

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

/** Each object's size at the phone's scale (1), as the Foyer's, and the least it may shrink to. */
const scale = computed(() => (pc.value ? 1.9 * unit.value : 1))
const sized = (b: Box | null | undefined, wished: number, least: number, width: number, height: number) => {
  if (!b) return null
  const size = fitIn(b, { wished: wished * scale.value, least: least * scale.value, width, height })
  return size === null ? null : { box: b, size }
}

/** Going round the table from the one who struck: the nearest coconut hops first. */
const AROUND: readonly Seat[] = ['me', 'left', 'top', 'right']
const rippleDelay = (seat: Seat) => {
  const from = props.strike ? AROUND.indexOf(props.strike.seat) : 0
  const steps = (AROUND.indexOf(seat) - from + 4) % 4
  return Math.min(steps, 4 - steps) * 70
}

/** A coconut and its straw stand in a square box. */
const cocos = computed(() =>
  facts.value.seats.flatMap((player) => {
    const fit = sized(spots.value.seats[player.seat], 40, 22, 1, 1)
    return fit ? [{ seat: player.seat, ...fit, ...coconutOf(facts.value, player) }] : []
  }),
)
/** The sign's picture, 120 × 62. */
const sign = computed(() => sized(spots.value.board, 118, 84, 1, 62 / 120))
/** The parrot on its perch, two thirds as wide as it is high. */
const perch = computed(() => sized(spots.value.free[0], 46, 26, 1, 1.5))
/**
 * At the end of the game, the parrot lands on a winner's coconut, mine first: centred on
 * it, a little lower than it, so that it stands within the coconut's own square.
 */
const parrot = computed(() => {
  const landing = parrotLandings(facts.value)
    .map((seat) => cocos.value.find((c) => c.seat === seat))
    .find((c) => !!c)
  if (landing) {
    const width = (landing.size / 1.5) * 0.92
    return { box: landing.box, width, landed: true }
  }
  return perch.value ? { box: perch.value.box, width: perch.value.size, landed: false } : null
})
/** The fruits, where nothing else stands: next to the contract, or by a side's score. */
const fruits = computed(() => {
  const taken = [...cocos.value.map((c) => c.box), sign.value?.box, perch.value?.box].filter(
    (b): b is Box => !!b,
  )
  return sized(firstClear([spots.value.pot, ...spots.value.sides], taken), 66, 44, 1, 0.6)
})
/** The leaves: as long as a third of the PC's height, or of the phone's width. */
const leaves = computed(() => leafLayout(spots.value.margins, pc.value ? 380 * unit.value : 150))
/** The rail around the cloth: outside the layer on the PC, inside it on the phone. */
const rail = computed(() =>
  pc.value ? { rim: 16 * unit.value, inset: -16 * unit.value } : { rim: 12, inset: 0 },
)

/** The shower, by the clock, the same moment on every screen; the showcase decides alone. */
const weather = useWeather()
const now = ref(Date.now())
const raining = computed(() => weather.forced ?? showerAt(now.value).raining)
let tick: ReturnType<typeof setTimeout> | undefined
function follow(): void {
  now.value = Date.now()
  tick = setTimeout(follow, nextWeatherChange(now.value) + 50)
}
watch(raining, (r) => (weather.raining = r), { immediate: true })
onMounted(follow)
onBeforeUnmount(() => {
  clearTimeout(tick)
  weather.raining = false
})

/** The light through the leaves: a soft touch, under the cards. */
const DAPPLE_STRENGTH = 0.5
</script>

<template>
  <div class="absolute inset-0 rounded-[inherit]">
    <Dapples :raining="raining" :strength="DAPPLE_STRENGTH" />
    <RailRain v-if="raining" :rim="rail.rim" :inset="rail.inset" />
    <div
      v-for="c in cocos"
      :key="c.seat"
      class="absolute flex items-center justify-center"
      :style="at(c.box)"
    >
      <Coconut
        :data-ambiance-object="`coco ${c.seat}`"
        :level="c.level"
        :size="c.size"
        :pour="c.pour"
        :strike="strike"
        :delay="rippleDelay(c.seat)"
      />
    </div>
    <div v-if="sign" class="absolute flex items-center justify-center" :style="at(sign.box)">
      <Sign data-ambiance-object="pancarte" :sides="facts.sides" :size="sign.size" />
    </div>
    <div v-if="fruits" class="absolute flex items-center justify-center" :style="at(fruits.box)">
      <Fruits data-ambiance-object="fruits" :width="fruits.size" />
    </div>
    <div
      v-if="parrot"
      class="absolute flex justify-center"
      :class="parrot.landed ? 'items-center' : 'items-end'"
      :style="at(parrot.box)"
    >
      <Parrot
        data-ambiance-object="perroquet"
        :width="parrot.width"
        :strike="parrot.landed ? null : strike"
      />
    </div>
    <Leaf v-for="(l, i) in leaves" :key="l.margin.from" :place="l" :index="i" :raining="raining" />
  </div>
</template>
