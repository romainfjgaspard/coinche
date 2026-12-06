<script setup lang="ts">
/**
 * What lies on the Jungle's table (docs/DECOR.md): the sunlight through the leaves on the
 * cloth; a coconut in front of each player, its milk going down at every deal; the score
 * painted on a sign; on a PC, the parrot perched on the rail's top right corner, a fruit or
 * a flower on each other corner; the great leaves leaning in from the edges of the screen. Each
 * object on the cloth stands in a free place of the table (`scene.spots`), shrunk to fit
 * it, or is left out when the place is too small for it; the parrot and the fruits sit
 * across the rail's corners, where nothing of the game goes; the leaves in the margins,
 * free places at the edges of the screen. The levels change with
 * the deal and its count only, never while a card is played.
 *
 * The table reacts to the game (`coconutOf`): the taker who falls empties their coconut at
 * once; at the end of the game the parrot lands on a winner's coconut and fresh coconuts
 * are brought to the losers. When the coinche strikes the table, the parrot flies up with
 * a beat of its wings and comes back crying, and the coconuts hop. Without motion
 * (`prefers-reduced-motion`), nothing sways, drifts nor flies.
 */
import { computed } from 'vue'
import { coconutOf, leafLayout, parrotLandings } from '../../jungle'
import { type AmbianceScene, type Box, type Seat, fitIn } from '../../tableScene'
import { JUNGLE_PICTURES, asset } from '../../pictures'
import type { Strike } from '../../../stores/strike'
import Coconut from './Coconut.vue'
import Dapples from './Dapples.vue'
import Leaf from './Leaf.vue'
import Parrot from './Parrot.vue'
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
/** The parrot, two thirds as wide as it is high, and a fruit, at the phone's scale. */
const PARROT = 50
const FRUIT = 36
/**
 * The fruits across the rail's corners, but the top right one, where the parrot perches:
 * each one's corner, its picture, its size against a fruit's, its turn, and whether it lies
 * on a bottom corner (`low`).
 */
const CORNER_FRUITS = [
  { corner: 'top-left', file: JUNGLE_PICTURES.mango, size: 1.1, turn: -28, low: false },
  { corner: 'bottom-left', file: JUNGLE_PICTURES.hibiscus, size: 1.15, turn: 12, low: true },
  { corner: 'bottom-right', file: JUNGLE_PICTURES.lime, size: 1, turn: 8, low: true },
] as const
/** A corner of the cloth, as a position: the piece centred on the rail's corner. */
const CORNER_AT: Record<(typeof CORNER_FRUITS)[number]['corner'], Record<string, string>> = {
  'top-left': { left: '0', top: '0', transform: 'translate(-60%, -60%)' },
  'bottom-left': { left: '0', bottom: '0', transform: 'translate(-60%, 60%)' },
  'bottom-right': { right: '0', bottom: '0', transform: 'translate(60%, 60%)' },
}
/**
 * On a PC only: a phone's table reaches the edges of the screen, its corners under the
 * header. The bottom ones wait for the bidding's end: on a small screen, its panel would
 * hide half of them.
 */
const fruits = computed(() =>
  (pc.value ? CORNER_FRUITS : [])
    .filter((f) => !(f.low && facts.value.phase === 'bidding'))
    .map((f) => ({
      ...f,
      style: { ...CORNER_AT[f.corner], width: px(FRUIT * f.size * scale.value) },
    })),
)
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
  return pc.value ? { box: null, width: PARROT * scale.value, landed: false } : null
})
/** The parrot on the rail's top right corner: its perch on the rail, its body over the room. */
const perched = computed(() => ({
  right: '0',
  top: '0',
  transform: 'translate(45%, -88%)',
}))
/** The leaves, in the room's corners: as long as a third of the PC's height. */
const leaves = computed(() => leafLayout(spots.value.margins, 380 * unit.value))

/** The light through the leaves: a soft touch, under the cards. */
const DAPPLE_STRENGTH = 0.5
</script>

<template>
  <div class="absolute inset-0 rounded-[inherit]">
    <Dapples :strength="DAPPLE_STRENGTH" />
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
    <img
      v-for="f in fruits"
      :key="f.corner"
      :data-ambiance-object="`fruit ${f.corner}`"
      :src="asset(f.file)"
      alt=""
      aria-hidden="true"
      class="absolute h-auto drop-shadow-[0_3px_3px_rgba(0,0,0,.45)]"
      :style="{ ...f.style, rotate: `${f.turn}deg` }"
      draggable="false"
    />
    <div
      v-if="parrot"
      class="absolute flex justify-center"
      :class="parrot.landed ? 'items-center' : 'items-end'"
      :style="parrot.box ? at(parrot.box) : perched"
    >
      <Parrot
        data-ambiance-object="perroquet"
        :width="parrot.width"
        :strike="parrot.landed ? null : strike"
      />
    </div>
    <Leaf v-for="(l, i) in leaves" :key="`${l.margin.from} ${i}`" :place="l" :index="i" />
  </div>
</template>
