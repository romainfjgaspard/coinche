<script setup lang="ts">
/**
 * The surface of the table, the one place that draws it (docs/DECOR.md): the felt, the
 * edge around it and its stitching, and above it the layer of the ambiance's objects,
 * under the cards. It is drawn first in its table, so that everything laid afterwards
 * (cards, names, buttons) stays above it.
 *
 * Five shapes: `phone`, the felt edge to edge under the header, framed by a thin rail;
 * `pc`, a flat felt in its rail, placed by `useTableLayout`; `lobby`, the small table of the
 * lobby; `swatch`, a piece of felt filling its box (a thumbnail of the felts); `corner`, a
 * corner of the table with its edge (a thumbnail of the edges).
 *
 * Its colours are the ambiance's (`--ambiance-*` in `style.css`); the felt is the decor's,
 * or the one given, drawn as `feltLooks.ts` says (its cloth through `--felt-cloth`); the
 * edge is the decor's, or the one given, drawn by `TableEdge` in the rail's thickness
 * (`--rim`). The rail never moves the felt: the cloth, its prints and everything laid on
 * it keep their place whatever the edge, and without one (`none`) the cloth runs to the
 * table's end. An ambiance without a felt lays its own surface in today's plain rim, and
 * may reshape the PC table (the casino's rounded table, its printed line, its padded rail,
 * thicker than the others, over the cloth's border but clear of the line); its objects
 * stand in the free places of the table's layout, given by the table with the facts of
 * the game (`scene`).
 *
 * When the coinche strikes (`strike`), the surface alone jolts, the objects on it with it:
 * a transformation of this layer, never a change of layout, so that the hand, the buttons,
 * the bidding panel and the header stay exactly where they are. The fist and the stamp are
 * drawn over the objects (`CoincheStrike`), and the objects react in their own way.
 * Without motion (`prefers-reduced-motion`), nothing jolts.
 */
import { computed, ref, watch } from 'vue'
import { pcRail } from '../decor/ambiances/kit'
import type { EdgeId, FeltId, ShownEdgeId } from '../decor/catalog'
import { type DrawnEdgeId, phoneFeltCorner } from '../decor/edgeLooks'
import { FELT_LOOKS, type FeltLook, type Orientation } from '../decor/feltLooks'
import { asset } from '../decor/pictures'
import type { AmbianceScene } from '../decor/tableScene'
import { approachFrom, fistImpact, impactsOf } from '../decor/strike'
import { useTableLayout } from '../composables/useTableLayout'
import { useDecor } from '../stores/decor'
import type { Strike } from '../stores/strike'
import BarMatPrint from './BarMatPrint.vue'
import CoincheStrike from './CoincheStrike.vue'
import TableEdge from './TableEdge.vue'

const props = defineProps<{
  shape: 'phone' | 'pc' | 'lobby' | 'swatch' | 'corner'
  felt?: FeltId
  /** The edge drawn by a corner thumbnail; the others draw the decor's. */
  edge?: EdgeId
  /** A corner thumbnail's rail thickness, in pixels (7 by default). */
  rim?: number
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
const feltId = computed(() => props.felt ?? decor.shown.felt)
const look = computed<FeltLook>(() => {
  if (feltId.value) return FELT_LOOKS[feltId.value]
  return kit.value?.surface ?? FELT_LOOKS.green
})
/** The PC table's shape: the ambiance's, or today's rounded rectangle. */
const table = computed(() => (props.felt ? undefined : kit.value?.table))
const corner = computed(() => (table.value?.corner ?? 44) * L.value.u)
/** The rounding of the felt inside the rail, none at a square table. */
const feltCorner = computed(() => Math.max(0, corner.value - L.value.rim))
/** The line printed by a reshaped table, or none: the stitching then. */
const line = computed(() => table.value?.line ?? null)
/**
 * A kit that draws its table's frame itself (the Arcade's pixel neon): the table keeps
 * its line's box, invisible, for the checks, and neither the rim's colour nor the felt's
 * edging; the frame covers the glass's corners.
 */
const frame = computed(() => (props.felt ? undefined : kit.value?.Frame))
/** The coinche's strike: the kit's own (the Arcade's pixels), or the fist and the stamp. */
const strikeView = computed(() => kit.value?.Strike ?? CoincheStrike)
const PHONE_LINE = { x: 9, y: 12 }
/**
 * The stitching, 12 in from the rail (or as far as a reshaped table says), rounded like the
 * felt (more softly than it by default).
 */
const stitch = computed(() => table.value?.stitch ?? 12)
const stitchCorner = computed(() =>
  table.value ? Math.max(0, feltCorner.value - stitch.value * L.value.u) : 30 * L.value.u,
)
const orientation = computed<Orientation>(() => (props.shape === 'phone' ? 'portrait' : 'landscape'))

/**
 * The edge around the felt: in an ambiance that is its own surface, its own rail (the
 * Jungle's bamboo), or null (its table keeps today's plain rim); `none`, the cloth to the
 * table's end.
 */
const edge = computed<ShownEdgeId | null>(() => props.edge ?? decor.shown.edge)
const rail = computed<DrawnEdgeId | null>(() => (edge.value && edge.value !== 'none' ? edge.value : null))
const bare = computed(() => edge.value === 'none')
/** The PC's rail: today's, or a padded table's, thicker (`pcRail`); none to pad without one. */
const pc = computed(() => pcRail(L.value.rim, L.value.u, rail.value ? table.value : undefined))
/** The phone's rail, thinner than the PC's, and the rounding of the felt inside it. */
const PHONE_RIM = 12
const phoneCorner = computed(() => phoneFeltCorner(rail.value))
const LOBBY_RIM = 7
/** A corner thumbnail: its rail, rounded like the PC table's (44 u outside a 16 u rail). */
const cornerRim = computed(() => props.rim ?? 7)
const cornerOuter = computed(() => `${Math.round(cornerRim.value * 2.75)}px`)
const cornerInner = computed(() => `${Math.round(cornerRim.value * 1.75)}px`)

/** The print of a bar mat, its suits sized for the shape. */
const bar = computed(() => (look.value.markings?.kind === 'bar' ? look.value.markings : null))
const suitSize = computed(() =>
  props.shape === 'phone' ? 20 : props.shape === 'pc' ? Math.round(20 * L.value.u) : 11,
)
/**
 * On the PC, the border of a bar mat runs between the edge and the blocks laid near the
 * corners of the felt (22 to 28 × u in from its edge), rounded like the felt; as far in
 * from a padded rail.
 */
const pcEdge = computed(() => ({
  outer: 7 * L.value.u + pc.value.inward,
  inner: 14 * L.value.u + pc.value.inward,
  radius: feltCorner.value,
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

/**
 * The PC table: its box and its rail's thickness are today's, whatever the edge, so that
 * the felt and the blocks laid near its corners never move; the rail is painted by
 * `TableEdge` over a transparent border, or the border keeps today's plain rim. A padded
 * rail (the Poker's) is painted beyond that border, out into the room and in over the
 * cloth, which it shrinks.
 */
const pcTable = computed(() =>
  props.shape === 'pc'
    ? {
        '--felt-cloth': look.value.cloth,
        '--rim': px(L.value.rim),
        left: px(L.value.felt.x),
        top: px(L.value.felt.y),
        width: px(L.value.felt.w),
        height: px(L.value.felt.h),
        borderRadius: px(corner.value),
        border: `${L.value.rim}px solid ${edge.value === null && !frame.value ? 'var(--color-rim)' : 'transparent'}`,
      }
    : {},
)
/** The PC's cloth fills the rail's inside, or the whole table without an edge. */
const pcCloth = computed(() => ({
  ...cloth.value,
  inset: px(bare.value ? -L.value.rim : pc.value.inward),
  borderRadius: frame.value
    ? '0'
    : px(bare.value ? corner.value : Math.max(0, feltCorner.value - pc.value.inward)),
}))

/**
 * The phone's cloth covers the surface; with a rail, a transparent border of the rail's
 * thickness keeps it inside, painted from the surface's corner as without one.
 */
const phoneCloth = computed(() => ({
  ...cloth.value,
  ...(rail.value
    ? {
        border: 'var(--rim) solid transparent',
        borderRadius: `calc(var(--rim) + ${phoneCorner.value}px)`,
        backgroundClip: 'padding-box',
        backgroundOrigin: 'border-box',
      }
    : {}),
}))

/** The lobby's cloth, inside its rail, rounded like today's felt; to the end without one. */
const lobbyCloth = computed(() => ({
  ...cloth.value,
  inset: bare.value ? `-${LOBBY_RIM}px` : '0',
  borderRadius: bare.value ? '40%' : `calc(40% - ${(LOBBY_RIM * 0.2).toFixed(1)}px)`,
}))
</script>

<template>
  <!-- Edge to edge under the header, framed by a thin rail -->
  <div
    v-if="shape === 'phone'"
    ref="layer"
    data-table-surface
    class="absolute inset-x-0 top-14 bottom-0"
    :style="{ '--felt-cloth': look.cloth, '--rim': `${PHONE_RIM}px` }"
  >
    <TableEdge
      v-if="rail"
      class="inset-0"
      :edge="rail"
      radius="0"
      :inner-radius="`${phoneCorner}px`"
      :miter="`calc(var(--rim) + ${phoneCorner}px)`"
      knots
    />
    <div class="absolute inset-0 shadow-[inset_0_26px_64px_rgba(0,0,0,.3)]" :style="phoneCloth"></div>
    <!-- What is printed on the cloth stays on it, inside the rail -->
    <div class="pointer-events-none absolute" :style="{ inset: rail ? 'var(--rim)' : '0' }">
      <BarMatPrint
        v-if="bar"
        :orientation="orientation"
        :ink="bar.ink"
        :suit-size="suitSize"
        :medallion="asset(bar.medallion)"
      />
      <!-- The casino's oval: where it was before the rail, or just inside it -->
      <div
        v-if="table && line !== null && !bar && !frame"
        class="pointer-events-none absolute border-2 border-(--ambiance-stitch)"
        :class="{ 'neon-breathe': table.breathes }"
        :style="{
          inset: rail ? '1px' : `${PHONE_LINE.y}px ${PHONE_LINE.x}px`,
          borderRadius: table.phoneRadius ?? '46% / 20%',
          ...table.lineStyle,
        }"
      ></div>
    </div>
    <div v-if="frame" class="pointer-events-none absolute inset-0">
      <component
        :is="frame"
        shape="phone"
        :unit="1"
        :width="L.width"
        :height="L.height - 56"
        :line="{ ...PHONE_LINE, radius: parseFloat(table?.phoneRadius ?? '18') }"
        :strike="strike"
      />
    </div>
    <div data-testid="ambiance-objects" class="pointer-events-none absolute inset-0">
      <component :is="kit.Objects" v-if="kit && scene" :shape="shape" :scene="scene" :strike="strike" />
    </div>
    <component
      :is="strikeView"
      v-if="strike && scene"
      :key="strike.id"
      :strike="strike"
      :spots="scene.spots"
      shape="phone"
    />
  </div>
  <!-- A flat felt in its rail, its gold edging and stitching -->
  <div
    v-else-if="shape === 'pc'"
    ref="layer"
    data-table-surface
    data-table-felt
    class="absolute shadow-[0_22px_54px_rgba(0,0,0,.55)]"
    :style="pcTable"
  >
    <TableEdge
      v-if="rail"
      :style="{ inset: px(-L.rim - pc.outward), '--rim': px(pc.thickness) }"
      :edge="rail"
      :radius="px(corner ? corner + pc.outward : 0)"
      :inner-radius="px(Math.max(0, feltCorner - pc.inward))"
      :miter="px(Math.max(corner ? corner + pc.outward : 0, pc.thickness))"
      :knots="!corner"
    />
    <div
      class="absolute"
      :class="
        frame
          ? 'shadow-[inset_0_26px_64px_rgba(0,0,0,.3)]'
          : 'shadow-[inset_0_0_0_3px_var(--ambiance-felt-edge),inset_0_26px_64px_rgba(0,0,0,.3)]'
      "
      :style="pcCloth"
    ></div>
    <component
      :is="frame"
      v-if="frame && table && line !== null"
      shape="pc"
      :unit="L.u"
      :width="L.felt.w - 2 * L.rim"
      :height="L.felt.h - 2 * L.rim"
      :line="{ x: line * L.u, y: line * L.u, radius: Math.max(0, feltCorner - line * L.u) }"
      :rim="{ width: L.rim, outer: corner, inner: feltCorner }"
      :strike="strike"
    />
    <!-- A printed mat has its own border, in place of the stitching; a reshaped table, its line -->
    <div
      v-if="table && line !== null && !bar"
      data-table-line
      class="absolute border-2"
      :class="[
        frame ? 'border-transparent' : 'border-(--ambiance-stitch)',
        { 'neon-breathe': table.breathes && !frame },
      ]"
      :style="{
        inset: px(line * L.u),
        borderRadius: px(Math.max(0, feltCorner - line * L.u)),
        ...(frame ? {} : table.lineStyle),
      }"
    ></div>
    <div
      v-else-if="!bar"
      data-table-line
      class="absolute border border-dashed border-(--ambiance-stitch)"
      :style="{ inset: px(stitch * L.u), borderRadius: px(stitchCorner) }"
    ></div>
    <BarMatPrint
      v-if="bar"
      :orientation="orientation"
      :ink="bar.ink"
      :suit-size="suitSize"
      :medallion="asset(bar.medallion)"
      :edge="pcEdge"
    />
    <div data-testid="ambiance-objects" class="pointer-events-none absolute inset-0">
      <component :is="kit.Objects" v-if="kit && scene" :shape="shape" :scene="scene" :strike="strike" />
    </div>
    <component
      :is="strikeView"
      v-if="strike && scene"
      :key="strike.id"
      :strike="strike"
      :spots="scene.spots"
      shape="pc"
    />
  </div>
  <!-- The lobby's small table, in its rail -->
  <div
    v-else-if="shape === 'lobby'"
    class="absolute inset-x-[24%] inset-y-[26%] rounded-[40%] border-[7px] shadow-[0_10px_24px_rgba(0,0,0,.45)]"
    :class="edge === null ? 'border-rim' : 'border-transparent'"
    :style="{ '--felt-cloth': look.cloth, '--rim': `${LOBBY_RIM}px` }"
  >
    <TableEdge
      v-if="rail"
      :style="{ inset: `-${LOBBY_RIM}px` }"
      :edge="rail"
      radius="40%"
      :inner-radius="`calc(40% - ${(LOBBY_RIM * 0.2).toFixed(1)}px)`"
      miter="30px"
    />
    <div class="absolute shadow-[inset_0_0_0_2px_var(--ambiance-felt-edge)]" :style="lobbyCloth"></div>
    <BarMatPrint
      v-if="bar"
      :orientation="orientation"
      :ink="bar.ink"
      :suit-size="suitSize"
      :medallion="asset(bar.medallion)"
    />
    <div data-testid="ambiance-objects" class="pointer-events-none absolute inset-0"></div>
  </div>
  <!-- A corner of the table and its edge, seen from above, in the room -->
  <div
    v-else-if="shape === 'corner'"
    class="absolute inset-0 overflow-hidden bg-table"
    :style="{ '--rim': `${cornerRim}px` }"
  >
    <div class="absolute top-[30%] right-[-60%] bottom-[-60%] left-[26%]">
      <TableEdge
        v-if="rail"
        class="inset-0"
        :edge="rail"
        :radius="cornerOuter"
        :inner-radius="cornerInner"
        :miter="cornerOuter"
      />
      <div
        class="absolute shadow-[inset_0_0_0_2px_var(--ambiance-felt-edge),inset_0_8px_16px_rgba(0,0,0,.3)]"
        :style="{
          ...cloth,
          inset: rail ? 'var(--rim)' : '0',
          borderRadius: rail ? cornerInner : cornerOuter,
        }"
      ></div>
    </div>
  </div>
  <!-- A piece of felt filling its box -->
  <div v-else class="absolute inset-0 rounded-xl shadow-[inset_0_10px_30px_rgba(0,0,0,.3)]" :style="cloth">
    <BarMatPrint
      v-if="bar"
      :orientation="orientation"
      :ink="bar.ink"
      :suit-size="suitSize"
      :medallion="asset(bar.medallion)"
    />
  </div>
</template>
