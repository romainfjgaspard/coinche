<script setup lang="ts">
/**
 * The surface of the table, the one place that draws it (docs/DECOR.md): the felt, its
 * rim and its stitching, and above it the layer of the ambiance's objects, under the
 * cards. It is drawn first in its table, so that everything laid afterwards (cards,
 * names, buttons) stays above it.
 *
 * Four shapes: `phone`, the felt edge to edge under the header; `pc`, a flat felt with a
 * rounded wooden rim, placed by `useTableLayout`; `lobby`, the small table of the lobby;
 * `swatch`, a piece of felt filling its box (a thumbnail of the catalogue).
 *
 * Its colours are the ambiance's (`--ambiance-*` in `style.css`); the felt is the decor's,
 * or the one given, drawn as `feltLooks.ts` says (its cloth through `--felt-cloth`). An
 * ambiance without a felt lays its own surface, and may reshape the PC table (the casino's
 * rounded table, its printed line); its objects stand in the free places of the table's
 * layout, given by the table with the facts of the game (`scene`).
 *
 * When the coinche strikes (`strike`), the surface alone jolts, the objects on it with it:
 * a transformation of this layer, never a change of layout, so that the hand, the buttons,
 * the bidding panel and the header stay exactly where they are. The fist and the stamp are
 * drawn over the objects (`CoincheStrike`), and the objects react in their own way.
 * Without motion (`prefers-reduced-motion`), nothing jolts.
 */
import { computed, ref, watch } from 'vue'
import type { FeltId } from '../decor/catalog'
import { FELT_LOOKS, type FeltLook, type Orientation } from '../decor/feltLooks'
import type { AmbianceScene } from '../decor/tableScene'
import { approachFrom, fistImpact, impactsOf } from '../decor/strike'
import { useTableLayout } from '../composables/useTableLayout'
import { useDecor } from '../stores/decor'
import type { Strike } from '../stores/strike'
import BarMatPrint from './BarMatPrint.vue'
import CoincheStrike from './CoincheStrike.vue'
import FootballPitch from './FootballPitch.vue'

const props = defineProps<{
  shape: 'phone' | 'pc' | 'lobby' | 'swatch'
  felt?: FeltId
  /** What the ambiance's objects stand on and show; absent, no object (the lobby, a thumbnail). */
  scene?: AmbianceScene
  /** The coinche striking the table, while it plays. */
  strike?: Strike | null
}>()

const L = useTableLayout()
const decor = useDecor()
const px = (n: number) => `${Math.round(n)}px`

const kit = computed(() => decor.kit)
/** An ambiance that is its own surface lays it; the green until its kit is loaded or drawn. */
const look = computed<FeltLook>(() => {
  const felt = props.felt ?? decor.shown.felt
  if (felt) return FELT_LOOKS[felt]
  return kit.value?.surface ?? FELT_LOOKS.green
})
/** The PC table's shape: the ambiance's, or today's rounded rectangle. */
const table = computed(() => (props.felt ? undefined : kit.value?.table))
const corner = computed(() => (table.value?.corner ?? 44) * L.value.u)
const orientation = computed<Orientation>(() => (props.shape === 'phone' ? 'portrait' : 'landscape'))

/** The print of a bar mat, its suits sized for the shape. */
const bar = computed(() => (look.value.markings?.kind === 'bar' ? look.value.markings.ink : null))
const suitSize = computed(() =>
  props.shape === 'phone' ? 20 : props.shape === 'pc' ? Math.round(20 * L.value.u) : 11,
)
/**
 * On the PC, the border of a bar mat runs between the edge and the blocks laid near the
 * corners of the felt (22 to 28 × u in from its edge), rounded like the felt.
 */
const pcEdge = computed(() => ({
  outer: 7 * L.value.u,
  inner: 14 * L.value.u,
  radius: corner.value - L.value.rim,
}))

const cloth = computed(() => ({
  '--felt-cloth': look.value.cloth,
  backgroundColor: 'var(--felt-cloth)',
  backgroundImage: look.value.layers(orientation.value),
  backgroundSize: look.value.sizes?.(orientation.value),
  backgroundRepeat: look.value.repeat,
  backgroundPosition: look.value.position,
}))

/** The layer that jolts: the phone's or the PC's surface. */
const layer = ref<HTMLElement | null>(null)
const jolts: Animation[] = []

/**
 * The table jumps at each impact, pushed away from the fist: it swells a little (never
 * shrinks, so that no edge uncovers what is under it) and settles; harder at a surcoinche.
 */
watch(
  () => props.strike,
  (strike) => {
    const el = layer.value
    if (!strike || !el || !props.scene || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
      return
    for (const a of jolts.splice(0)) a.cancel()
    const surface = { w: el.clientWidth, h: el.clientHeight }
    const from = approachFrom(fistImpact(props.scene.spots, strike.seat, surface, 0), surface)
    const strong = strike.kind === 'surcoinche'
    /**
     * The phone's surface runs from edge to edge: its swell leaves `push` pixels each side
     * to move in. The PC's felt stands in the room, free to move.
     */
    const pc = props.shape === 'pc'
    const push = pc ? 4 * L.value.u : 2
    const swell = (pc ? 0 : (2 * push + 1) / surface.w) + (strong ? 0.009 : 0.005)
    const frame = (k: number, s: number, offset: number) => ({
      transform: `translate(${-from.x * push * k}px, ${-from.y * push * k}px) scale(${1 + swell * s})`,
      offset,
    })
    for (const delay of impactsOf(strike.kind)) {
      jolts.push(
        el.animate(
          [frame(0, 0, 0), frame(1, 1, 0.14), frame(-0.4, 0.45, 0.4), frame(0.15, 0.15, 0.7), frame(0, 0, 1)],
          { duration: strong ? 460 : 400, delay, easing: 'ease-out', id: 'strike-jolt' },
        ),
      )
    }
  },
)

const pcFelt = computed(() =>
  props.shape === 'pc'
    ? {
        ...cloth.value,
        left: px(L.value.felt.x),
        top: px(L.value.felt.y),
        width: px(L.value.felt.w),
        height: px(L.value.felt.h),
        borderRadius: px(corner.value),
        border: `${L.value.rim}px solid var(--color-rim)`,
      }
    : {},
)
</script>

<template>
  <!-- Edge to edge under the header -->
  <div
    v-if="shape === 'phone'"
    ref="layer"
    data-table-surface
    class="absolute inset-x-0 top-14 bottom-0 shadow-[inset_0_26px_64px_rgba(0,0,0,.3)]"
    :style="cloth"
  >
    <FootballPitch v-if="look.markings?.kind === 'pitch'" :orientation="orientation" />
    <BarMatPrint v-else-if="bar" :orientation="orientation" :ink="bar" :suit-size="suitSize" />
    <div
      v-if="table && !bar"
      class="pointer-events-none absolute border-2 border-(--ambiance-stitch)"
      :style="{ inset: '12px 9px', borderRadius: '46% / 20%' }"
    ></div>
    <div data-testid="ambiance-objects" class="pointer-events-none absolute inset-0">
      <component :is="kit.Objects" v-if="kit && scene" :shape="shape" :scene="scene" :strike="strike" />
    </div>
    <CoincheStrike
      v-if="strike && scene"
      :key="strike.id"
      :strike="strike"
      :spots="scene.spots"
      shape="phone"
    />
  </div>
  <!-- A flat felt, its wooden rim, its gold edging and stitching -->
  <div
    v-else-if="shape === 'pc'"
    ref="layer"
    data-table-surface
    data-table-felt
    class="absolute shadow-[inset_0_0_0_3px_var(--ambiance-felt-edge),inset_0_26px_64px_rgba(0,0,0,.3),0_22px_54px_rgba(0,0,0,.55)]"
    :style="pcFelt"
  >
    <!-- A printed mat has its own border, in place of the stitching; a reshaped table, its line -->
    <div
      v-if="table && !bar"
      data-table-line
      class="absolute border-2 border-(--ambiance-stitch)"
      :style="{ inset: px(table.line * L.u), borderRadius: px(corner - L.rim - table.line * L.u) }"
    ></div>
    <div
      v-else-if="!bar"
      data-table-line
      class="absolute border border-dashed border-(--ambiance-stitch)"
      :style="{ inset: px(12 * L.u), borderRadius: px(30 * L.u) }"
    ></div>
    <FootballPitch v-if="look.markings?.kind === 'pitch'" :orientation="orientation" />
    <BarMatPrint v-else-if="bar" :orientation="orientation" :ink="bar" :suit-size="suitSize" :edge="pcEdge" />
    <div data-testid="ambiance-objects" class="pointer-events-none absolute inset-0">
      <component :is="kit.Objects" v-if="kit && scene" :shape="shape" :scene="scene" :strike="strike" />
    </div>
    <CoincheStrike v-if="strike && scene" :key="strike.id" :strike="strike" :spots="scene.spots" shape="pc" />
  </div>
  <!-- The lobby's small table, with its rim -->
  <div
    v-else-if="shape === 'lobby'"
    class="absolute inset-x-[24%] inset-y-[26%] rounded-[40%] border-[7px] border-rim shadow-[inset_0_0_0_2px_var(--ambiance-felt-edge),0_10px_24px_rgba(0,0,0,.45)]"
    :style="cloth"
  >
    <FootballPitch v-if="look.markings?.kind === 'pitch'" :orientation="orientation" small />
    <BarMatPrint v-else-if="bar" :orientation="orientation" :ink="bar" :suit-size="suitSize" />
    <div data-testid="ambiance-objects" class="pointer-events-none absolute inset-0"></div>
  </div>
  <!-- A piece of felt filling its box -->
  <div v-else class="absolute inset-0 rounded-xl shadow-[inset_0_10px_30px_rgba(0,0,0,.3)]" :style="cloth">
    <FootballPitch v-if="look.markings?.kind === 'pitch'" :orientation="orientation" small />
    <BarMatPrint v-else-if="bar" :orientation="orientation" :ink="bar" :suit-size="suitSize" />
  </div>
</template>
