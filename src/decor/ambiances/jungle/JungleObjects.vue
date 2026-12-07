<script setup lang="ts">
/**
 * What lies on the Jungle's table (docs/DECOR.md): the sunlight through the leaves on the
 * cloth; a coconut in front of each player, its milk going down at every deal; the score
 * painted on a sign; on a PC, fruits and a flower on the rail, near its corners, and the
 * parrot perched on it; the great leaves leaning in from the edges of the screen, behind all. Each object on the cloth stands in a free
 * place of the table (`scene.spots`), shrunk to fit it, or is left out when the place is
 * too small for it; the fruits lie on the rail, where nothing of the game goes; the leaves
 * in the margins, free places at the edges of the screen. The levels change with the deal
 * and its count only, never while a card is played.
 *
 * The table reacts to the game (`coconutOf`): the taker who falls empties their coconut at
 * once; at the end of the game the parrot lands on a winner's coconut and fresh coconuts
 * are brought to the losers. When the coinche strikes the table, the coconuts hop and the
 * parrot flies up from the rail, wings open, crying. Without motion
 * (`prefers-reduced-motion`), nothing sways, drifts nor flies.
 */
import { computed } from 'vue'
import { JUNGLE_TABLE, LEAF_RHYTHM, coconutOf, leafLayout, parrotLandings, parrotPerch } from '../../jungle'
import { pcRail } from '../kit'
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
/** A fruit's width, at the phone's scale. */
const FRUIT = 36
/**
 * The fruits on the rail, each a little off a corner, along a side, as on ChatGPT's style
 * board: the corner it is near, its picture, its size against a fruit's, its turn, and
 * whether it lies on the bottom of the table (`low`).
 */
const CORNER_FRUITS = [
  { corner: 'top-left', file: JUNGLE_PICTURES.mango, size: 1.1, turn: -28, low: false },
  { corner: 'bottom-left', file: JUNGLE_PICTURES.hibiscus, size: 1.15, turn: 12, low: true },
  { corner: 'bottom-right', file: JUNGLE_PICTURES.lime, size: 1, turn: 8, low: true },
] as const
/**
 * Where each fruit lies, in the cloth's frame: on the left rail below the top corner and
 * above the bottom one, on the bottom rail left of its right corner; over the rail and the
 * room, clear of the cloth, where the bidding's history and the contract lie.
 */
const NEAR_CORNER: Record<(typeof CORNER_FRUITS)[number]['corner'], Record<string, string>> = {
  'top-left': { left: '0', top: '13%', transform: 'translate(-80%, -50%)' },
  'bottom-left': { left: '0', bottom: '10%', transform: 'translate(-58%, 50%)' },
  'bottom-right': { right: '5%', bottom: '0', transform: 'translate(50%, 58%)' },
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
      style: { ...NEAR_CORNER[f.corner], width: px(FRUIT * f.size * scale.value) },
    })),
)
/**
 * The parrot: on a PC, perched on the right cane while the game goes on, under the knot of
 * the top right corner (`parrotPerch`); at the end of the game, it lands on a winner's
 * coconut, mine first, centred on it, a little lower than it, so that it stands within the
 * coconut's own square. A phone's rail runs along the edges of the screen, its corners
 * under the header and my hand: no room there, it comes only at the end of the game.
 */
const parrot = computed(() => {
  const landing = parrotLandings(facts.value)
    .map((seat) => cocos.value.find((c) => c.seat === seat))
    .find((c) => !!c)
  if (landing) {
    const width = (landing.size / 1.5) * 0.92
    return { style: at(landing.box), width }
  }
  if (!pc.value || facts.value.phase === 'finished') return null
  const u = unit.value
  const under = spots.value.seats.right
  const p = parrotPerch(16 * u, pcRail(16 * u, u, JUNGLE_TABLE), 128 * u, under ? under.y - 6 * u : Infinity)
  return {
    style: { right: px(p.right), top: px(p.top), width: px(p.width), height: px(p.height) },
    width: p.width,
  }
})
/** The leaves along the room's edges: the longest a third of the PC's height. */
const leaves = computed(() =>
  leafLayout(spots.value.margins, 380 * unit.value, { ...LEAF_RHYTHM, step: LEAF_RHYTHM.step * unit.value }),
)

/** The light through the leaves: a soft touch, under the cards. */
const DAPPLE_STRENGTH = 0.5
</script>

<template>
  <div class="absolute inset-0 rounded-[inherit]">
    <Dapples :strength="DAPPLE_STRENGTH" />
    <Leaf v-for="(l, i) in leaves" :key="`${l.margin.from} ${i}`" :place="l" :index="i" />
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
    <div v-if="parrot" class="absolute flex items-center justify-center" :style="parrot.style">
      <Parrot data-ambiance-object="perroquet" :width="parrot.width" :strike="strike" />
    </div>
  </div>
</template>
