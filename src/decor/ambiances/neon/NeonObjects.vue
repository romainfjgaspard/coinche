<script setup lang="ts">
/**
 * What lies on the Arcade's table (docs/DECOR.md): under the glass, the attract screen's
 * stars and the score; a pile of arcade coins in front of each player, one spent at every
 * deal; the monster and its lives. Each object stands in a free place of the table
 * (`scene.spots`), shrunk to fit it, or is left out when the place is too small for it;
 * the coins and the lives change with the deal and its count only, never while a card is
 * played.
 *
 * When the coinche strikes the table, the neon flashes around the glass, the monster
 * jumps, and the combo lights up on the score's screen: "×2", "×4 COMBO" at a surcoinche.
 * At the end of the game, sparks rise over the winners' coins. Without motion
 * (`prefers-reduced-motion`), nothing flashes nor jumps; the combo still shows.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { COINS_AT_START, coinsLeft, comboOf, livesLeft } from '../../arcade'
import { coinPile } from '../../arcadeArt'
import { impactsOf } from '../../strike'
import { type AmbianceScene, type Box, type Seat, fitIn } from '../../tableScene'
import type { Strike } from '../../../stores/strike'
import CoinPile from './CoinPile.vue'
import Monster from './Monster.vue'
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

/** The side of a seat: me and my partner against the two on my sides; each player at the enculette. */
const sideOf = (seat: Seat) =>
  facts.value.players === 3
    ? facts.value.sides.findIndex((s) => s.seat === seat)
    : seat === 'me' || seat === 'top'
      ? 0
      : 1
/** The box of a pile of tokens, as high for its width as a whole game's pile. */
const PILE = coinPile(COINS_AT_START)
const coins = computed(() =>
  facts.value.seats.flatMap((player) => {
    const fit = sized(spots.value.seats[player.seat], 27, 15, 1, PILE.h / PILE.w)
    return fit
      ? [{ seat: player.seat, ...fit, sparks: facts.value.winners.includes(sideOf(player.seat)) }]
      : []
  }),
)
const count = computed(() => coinsLeft(facts.value.dealNumber))
/** The score's screen, half as high as it is wide. */
const screen = computed(() => sized(spots.value.board, 118, 70, 1, 0.5))
/** The monster under its three hearts: 17 pixels wide, 19 high. */
const monster = computed(() => sized(spots.value.free[0], 52, 28, 1, 19 / 17))
const lives = computed(() => livesLeft(facts.value.falls))

/** The combo lit on the screen while the coinche strikes. */
const combo = ref<string | null>(null)
let comboTimer: ReturnType<typeof setTimeout> | undefined

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const flash = ref<HTMLElement | null>(null)
const flashes: Animation[] = []
watch(
  () => props.strike,
  (strike) => {
    if (!strike) return
    combo.value = comboOf(strike.kind === 'surcoinche' ? 4 : 2)
    clearTimeout(comboTimer)
    comboTimer = setTimeout(() => (combo.value = null), impactsOf(strike.kind).at(-1)! + 1300)
    const el = flash.value
    if (!el || reduced()) return
    for (const a of flashes.splice(0)) a.cancel()
    for (const delay of impactsOf(strike.kind))
      flashes.push(
        el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 0 }], {
          duration: 520,
          delay,
          easing: 'ease-out',
          id: 'strike-react',
        }),
      )
  },
)
onBeforeUnmount(() => {
  clearTimeout(comboTimer)
  for (const a of flashes) a.cancel()
})
</script>

<template>
  <div class="absolute inset-0 rounded-[inherit]">
    <StarField :pixel="pc ? Math.max(1, 1.6 * unit) : 1.5" />
    <div
      ref="flash"
      class="absolute inset-0 rounded-[inherit] opacity-0 shadow-[inset_0_0_22px_6px_rgba(255,79,216,.75)]"
    ></div>
    <div
      v-for="c in coins"
      :key="c.seat"
      class="absolute flex items-center justify-center"
      :style="at(c.box)"
    >
      <CoinPile
        :data-ambiance-object="`jetons ${c.seat}`"
        :count="count"
        :width="c.size"
        :sparks="c.sparks"
      />
    </div>
    <div v-if="screen" class="absolute flex items-center justify-center" :style="at(screen.box)">
      <ScoreScreen
        data-ambiance-object="score"
        :sides="facts.sides"
        :width="screen.size"
        :deal-number="facts.dealNumber"
        :winners="facts.winners"
        :combo="combo"
      />
    </div>
    <div v-if="monster" class="absolute flex items-center justify-center" :style="at(monster.box)">
      <Monster data-ambiance-object="monstre" :lives="lives" :width="monster.size" :strike="strike" />
    </div>
  </div>
</template>
