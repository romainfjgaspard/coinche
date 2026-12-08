<script setup lang="ts">
/**
 * What lies on the Arcade's table (docs/DECOR.md), all on one grid of pixels whose size
 * follows the screen (`arcadePixel`), starting at the glass's top left corner like the
 * frame's: under the glass, the attract screen's stars and planets, and the score; on the
 * PC, a coin slot in front of each player with its credits, one spent at every deal, and
 * a monster beside it in the colour of its side, with its lives; on the phone, mine only,
 * side by side in the free column under the piles, inside the neon. The points of a trick rise over the pile it lands on.
 * Each object stands in a free place of the table (`scene.spots`), on the grid, at its
 * size or a smaller one, or is left out; nothing here changes while a card is played.
 *
 * When the coinche strikes the table, the monsters jump and the combo lights up on the
 * score's screen: "×2", "×4 COMBO" at a surcoinche. A monster hops when its side wins a
 * trick and loses a life, with its little sound, when its side falls. At the end of the
 * game, sparks rise over the winners' slots. Without motion (`prefers-reduced-motion`),
 * nothing jumps, turns nor rises; the combo still shows.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  MAX_LIVES,
  arcadePixel,
  coinText,
  coinsLeft,
  comboOf,
  gatherSeen,
  insideFrame,
  livesLeft,
  pairOnGrid,
  placeOnGrid,
} from '../../arcade'
import { HEART, MONSTER, type MonsterSize, monsterInk, scoreScreenSize, slotLayout } from '../../arcadeArt'
import { spriteSize } from '../../pixels'
import { impactsOf } from '../../strike'
import { type AmbianceScene, type Box, sideOfSeat } from '../../tableScene'
import type { Strike } from '../../../stores/strike'
import { GATHER_MS } from '../../../composables/useTrickMotion'
import { useSound } from '../../../stores/sound'
import CoinSlot from './CoinSlot.vue'
import Monster from './Monster.vue'
import PointsRise from './PointsRise.vue'
import ScoreScreen from './ScoreScreen.vue'
import StarField from './StarField.vue'

const props = defineProps<{
  shape: 'phone' | 'pc' | 'lobby' | 'swatch'
  scene: AmbianceScene
  strike?: Strike | null
}>()

const facts = computed(() => props.scene.facts)
const spots = computed(() => props.scene.spots)
const pc = computed(() => props.shape === 'pc')
const pixel = computed(() => arcadePixel(props.shape, spots.value.unit))
const at = (p: { x: number; y: number }) => ({ left: `${p.x}px`, top: `${p.y}px` })

/** A monster and its hearts, in pixels of the grid, at each size. */
const monsterBox = (size: MonsterSize) => {
  const body = spriteSize(MONSTER[size].idle)
  const hearts = spriteSize(HEART)
  return { w: Math.max(body.w, MAX_LIVES * hearts.w), h: hearts.h + 1 + body.h }
}
/** A monster in a place: its large size, or its small one, or none. */
const monsterIn = (box: Box | undefined) => {
  if (!box) return null
  for (const size of ['large', 'small'] as const) {
    const m = monsterBox(size)
    const place = placeOnGrid(box, m.w, m.h, pixel.value)
    if (place) return { size, place }
  }
  return null
}

const coins = computed(() => coinsLeft(facts.value.dealNumber))
const SLOT_BOX = slotLayout(coinText(10))

/** The glass the objects lie on, measured: on the phone, its neon runs along its edges. */
const root = ref<HTMLElement | null>(null)
const glass = ref({ w: 0, h: 0 })
let observer: ResizeObserver | null = null
onMounted(() => {
  if (!root.value) return
  observer = new ResizeObserver(() => {
    if (root.value) glass.value = { w: root.value.clientWidth, h: root.value.clientHeight }
  })
  observer.observe(root.value)
})
/** On the phone, the inside of the neon frame and its glow, from the glass's edges. */
const PHONE_INSET = 20

/**
 * On the phone, my monster and my coin slot side by side, in the free column under the
 * piles (the place of the stake, which the Arcade does not lay; at the enculette, the
 * roomiest free place), the monster at its large size or its small one; null where they
 * do not fit.
 */
const phonePair = computed(() => {
  const place = spots.value.pot ?? spots.value.free[0]
  if (pc.value || !place || !glass.value.w) return null
  const room = insideFrame(place, glass.value, PHONE_INSET)
  for (const size of ['large', 'small'] as const) {
    const pair = pairOnGrid(room, monsterBox(size), SLOT_BOX, 2, pixel.value)
    if (pair) return { size, monster: pair.first, slot: pair.second }
  }
  return null
})

/** The players who have a coin slot and a monster: all of them on the PC, me on the phone. */
const players = computed(() =>
  facts.value.seats
    .filter(({ seat }) => pc.value || seat === 'me')
    .map(({ seat }, i) => {
      const side = sideOfSeat(facts.value, seat)
      const tone = facts.value.sides[side]?.tone ?? 'us'
      const place = spots.value.seats[seat]
      const pair = phonePair.value
      return {
        seat,
        side,
        phase: i * 0.27,
        ink: monsterInk(tone, side),
        slot: pc.value
          ? place && placeOnGrid(place, SLOT_BOX.w, SLOT_BOX.h, pixel.value)
          : (pair?.slot ?? null),
        monster: pc.value
          ? monsterIn(spots.value.beside[seat])
          : pair && { size: pair.size, place: pair.monster },
        sparks: facts.value.winners.includes(side),
      }
    }),
)

/**
 * The score's screen: in the board, clear of the monster beside the right player on the
 * PC, inside the neon on the phone; its letters with twice the pixels where they fit.
 */
const screen = computed(() => {
  const board = spots.value.board
  if (!board) return null
  const right = pc.value ? spots.value.beside.right : undefined
  const room = pc.value
    ? right && right.x < board.x + board.w && right.y < board.y + board.h && board.y < right.y + right.h
      ? { ...board, w: Math.max(0, right.x - 10 * spots.value.unit - board.x) }
      : board
    : insideFrame(board, glass.value, PHONE_INSET)
  for (const large of pc.value ? [true, false] : [false]) {
    const size = scoreScreenSize(large)
    const place = placeOnGrid(room, size.w, size.h, pixel.value)
    if (place) return { large, place }
  }
  return null
})

/** The combo lit on the screen while the coinche strikes. */
const combo = ref<string | null>(null)
let comboTimer: ReturnType<typeof setTimeout> | undefined
watch(
  () => props.strike,
  (strike) => {
    if (!strike) return
    combo.value = comboOf(strike.kind === 'surcoinche' ? 4 : 2)
    clearTimeout(comboTimer)
    comboTimer = setTimeout(() => (combo.value = null), impactsOf(strike.kind).at(-1)! + 1300)
  },
)

/** The tricks each side has won while the table is watched: its monsters hop at each. */
const hops = ref<number[]>([])
let hopTimer: ReturnType<typeof setTimeout> | undefined
watch(
  () => facts.value.gathered,
  (now, before) => {
    if (!now || !gatherSeen(before ?? null, now)) return
    // As the trick lands on its pile.
    hopTimer = setTimeout(() => {
      const next = [...hops.value]
      next[now.side] = (next[now.side] ?? 0) + 1
      hops.value = next
    }, GATHER_MS)
  },
)

/** A life lost while the table is watched, once for the sides that fell: never one found on opening it. */
const sound = useSound()
watch(
  () => facts.value.falls,
  (now, before) => {
    if (now.some((n, i) => n > (before[i] ?? n))) sound.cue('life')
  },
)
onBeforeUnmount(() => {
  clearTimeout(comboTimer)
  clearTimeout(hopTimer)
  observer?.disconnect()
})
</script>

<template>
  <div ref="root" class="absolute inset-0 rounded-[inherit]">
    <StarField :pixel="pixel" :shape="shape" />
    <div v-if="screen" class="absolute" :style="at(screen.place)">
      <ScoreScreen
        data-ambiance-object="score"
        :sides="facts.sides"
        :pixel="pixel"
        :large="screen.large"
        :deal-number="facts.dealNumber"
        :winners="facts.winners"
        :combo="combo"
      />
    </div>
    <template v-for="p in players" :key="p.seat">
      <div v-if="p.slot" class="absolute" :style="at(p.slot)">
        <CoinSlot
          :data-ambiance-object="`monnayeur ${p.seat}`"
          :coins="coins"
          :pixel="pixel"
          :phase="p.phase"
          :sparks="p.sparks"
        />
      </div>
      <div v-if="p.monster" class="absolute" :style="at(p.monster.place)">
        <Monster
          :data-ambiance-object="`monstre ${p.seat}`"
          :lives="livesLeft(facts.falls[p.side] ?? 0)"
          :pixel="pixel"
          :size="p.monster.size"
          :ink="p.ink"
          :strike="strike"
          :hops="hops[p.side] ?? 0"
        />
      </div>
    </template>
    <PointsRise
      :pixel="pixel"
      :large="pc"
      :sides="facts.sides"
      :gathered="facts.gathered"
      :piles="spots.piles"
    />
  </div>
</template>
