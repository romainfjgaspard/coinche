<script setup lang="ts">
/**
 * What lies on the poker table (docs/DECOR.md): the score of each side in stacks of
 * chips, and the stake of the deal as a pot, laid next to the contract when it falls,
 * laid again at the coinche and twice again at the surcoinche. Once the deal is counted,
 * the pot slides to the side that scored it, and the stacks take their new total.
 *
 * Each object stands in a free place of the table (`scene.spots`), shrunk to fit it, or is
 * left out when the place is too small for it; nothing moves while a card is played.
 * When the coinche strikes the table, the chips jump, the higher ones higher; twice at a
 * surcoinche. Without motion (`prefers-reduced-motion`), the pot leaves without sliding and
 * the chips stay still.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { potPiles } from '../../poker'
import { impactsOf } from '../../strike'
import { type AmbianceScene, type Box, type TableFacts, fitIn } from '../../tableScene'
import type { Strike } from '../../../stores/strike'
import ChipPile from './ChipPile.vue'
import ChipStacks from './ChipStacks.vue'

const props = defineProps<{
  shape: 'phone' | 'pc' | 'lobby' | 'swatch'
  scene: AmbianceScene
  strike?: Strike | null
}>()

const facts = computed(() => props.scene.facts)
const spots = computed(() => props.scene.spots)
const pc = computed(() => props.shape === 'pc')
const wished = computed(() => (pc.value ? 46 * spots.value.unit : 26))
const least = computed(() => (pc.value ? 28 * spots.value.unit : 16))
/**
 * The size of a chip in a place: stacks or a pot are at most about four chips wide, and
 * a figure and a pile of five chips high.
 */
const chipIn = (b: Box | null | undefined) =>
  b ? fitIn(b, { wished: wished.value, least: least.value, width: 4.5, height: 1.9 }) : null
const px = (n: number) => `${Math.round(n)}px`
const at = (b: Box) => ({ left: px(b.x), top: px(b.y), width: px(b.w), height: px(b.h) })

/** Where each side's stacks stand, all at the size of the smallest place. */
const sideChip = computed(() => {
  const sizes = facts.value.sides.map((_, i) => chipIn(spots.value.sides[i]))
  return sizes.some((c) => c === null) ? null : Math.round(Math.min(...(sizes as number[])))
})
const sides = computed(() =>
  sideChip.value === null
    ? []
    : facts.value.sides.map((side, i) => ({ side, box: spots.value.sides[i]!, i })),
)
const potChip = computed(() => {
  const c = chipIn(spots.value.pot)
  return c === null ? null : Math.round(c)
})

/** The pot slides once the deal is counted; until it lands, the stacks keep their totals. */
const sliding = ref(false)
const heldScores = ref<number[] | null>(null)
const scoreOf = (i: number) => heldScores.value?.[i] ?? facts.value.sides[i].score
const potEl = ref<HTMLElement | null>(null)
let slide: Animation | null = null

const stake = computed(() => facts.value.stake)
const potShown = computed(
  () => stake.value && spots.value.pot && potChip.value && (facts.value.dealWinner === null || sliding.value),
)
const piles = computed(() => (stake.value ? potPiles(stake.value.value, stake.value.multiplier) : []))
/** The chips laid again at the coinche and the surcoinche drop after the first ones. */
const dropDelay = (i: number) => {
  const m = stake.value?.multiplier ?? 1
  return m > 1 && i >= m / 2 ? `${300 + (i - m / 2) * 160}ms` : '0ms'
}

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** The scores before the deal was counted, held on the stacks while the pot slides. */
let lastScores = facts.value.sides.map((s) => s.score)
watch(facts, (now) => {
  if (now.dealWinner === null) lastScores = now.sides.map((s) => s.score)
})
/** The deal whose pot has already left: the facts may be counted again, the pot goes once. */
let gone = facts.value.dealWinner === null ? -1 : facts.value.dealNumber

watch(facts, (now: TableFacts) => {
  if (now.dealWinner === null || gone === now.dealNumber) return
  gone = now.dealNumber
  const pot = spots.value.pot
  const target = spots.value.sides[now.dealWinner]
  const el = potEl.value
  if (!pot || !target || !el || reduced()) return
  const dx = target.x + target.w / 2 - (pot.x + pot.w / 2)
  const dy = target.y + target.h / 2 - (pot.y + pot.h / 2)
  sliding.value = true
  heldScores.value = lastScores
  slide?.cancel()
  const current = el.animate(
    [
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.85}px, ${dy * 0.85}px) scale(.85)`, opacity: 1, offset: 0.8 },
      { transform: `translate(${dx}px, ${dy}px) scale(.6)`, opacity: 0 },
    ],
    { duration: 1100, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' },
  )
  slide = current
  const land = () => {
    if (slide !== current) return
    sliding.value = false
    heldScores.value = null
  }
  current.onfinish = land
  current.oncancel = land
})
onBeforeUnmount(() => slide?.cancel())

/** The chips jump at each impact of the fist, pile after pile, the higher chips higher. */
const root = ref<HTMLElement | null>(null)
const hops: Animation[] = []
watch(
  () => props.strike,
  (strike) => {
    const el = root.value
    if (!strike || !el || reduced()) return
    for (const a of hops.splice(0)) a.cancel()
    const strong = strike.kind === 'surcoinche' ? 1.45 : 1
    const piles = [...el.querySelectorAll('svg')]
    for (const delay of impactsOf(strike.kind)) {
      piles.forEach((pile, p) => {
        pile.querySelectorAll('[data-chip]').forEach((chip, k) => {
          /** In the units of the pile's drawing: a chip is 100 wide. */
          const rise = (16 + k * 6) * strong
          hops.push(
            chip.animate(
              [
                { transform: 'translateY(0)' },
                { transform: `translateY(${-rise}px)`, offset: 0.32 },
                { transform: 'translateY(0)', offset: 0.62 },
                { transform: `translateY(${-rise * 0.22}px)`, offset: 0.8 },
                { transform: 'translateY(0)' },
              ],
              { duration: 420, delay: delay + 10 + (p % 6) * 22, easing: 'ease-out', id: 'strike-react' },
            ),
          )
        })
      })
    }
  },
  { flush: 'post' },
)
onBeforeUnmount(() => hops.forEach((a) => a.cancel()))
</script>

<template>
  <div ref="root" class="absolute inset-0">
    <div
      v-for="s in sides"
      :key="s.side.label"
      class="absolute flex items-center justify-center"
      :style="at(s.box)"
    >
      <ChipStacks
        :data-ambiance-object="`stacks ${s.side.label}`"
        :side="s.side"
        :score="scoreOf(s.i)"
        :chip="sideChip!"
      />
    </div>

    <div v-if="potShown && spots.pot" class="absolute flex items-start justify-center" :style="at(spots.pot)">
      <div
        ref="potEl"
        data-ambiance-object="pot"
        class="flex flex-col items-center"
        :style="{ gap: px(potChip! * 0.12) }"
      >
        <span
          class="flex items-center font-display leading-none text-ivory tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,.6)]"
          :style="{ fontSize: px(potChip! * 0.7), gap: px(potChip! * 0.2) }"
        >
          {{ stake!.value }}
          <span
            v-if="stake!.multiplier > 1"
            class="rounded-full bg-red-card font-sans font-bold text-ivory"
            :style="{
              fontSize: px(potChip! * 0.4),
              padding: `${px(potChip! * 0.05)} ${px(potChip! * 0.22)}`,
            }"
            >×{{ stake!.multiplier }}</span
          >
        </span>
        <TransitionGroup
          tag="div"
          name="chip-drop"
          appear
          class="flex items-end"
          :style="{ gap: px(potChip! * 0.1) }"
        >
          <div v-for="(pile, i) in piles" :key="i" :style="{ transitionDelay: dropDelay(i) }">
            <ChipPile :chips="pile" :size="potChip!" />
          </div>
        </TransitionGroup>
      </div>
    </div>
  </div>
</template>

<style scoped>
.chip-drop-enter-active {
  transition:
    transform 0.45s cubic-bezier(0.3, 1.4, 0.5, 1),
    opacity 0.3s ease-out;
}
.chip-drop-enter-from {
  transform: translateY(-60%) scale(1.08);
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .chip-drop-enter-active {
    transition: opacity 0.3s ease-out;
  }
  .chip-drop-enter-from {
    transform: none;
  }
}
</style>
