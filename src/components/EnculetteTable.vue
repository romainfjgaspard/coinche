<script setup lang="ts">
/**
 * La table de l'enculette, dans le style de la table de la coinche (`GameTable`,
 * `GameTablePc`) : le tapis, les deux autres de part et d'autre avec leurs cartes de dos,
 * ma main coupée par le bas de l'écran. Le pli se pose en triangle, chaque carte devant
 * celui qui l'a jouée ; une fois complet, il reste un instant sur le tapis, puis part vers
 * celui qui le ramasse. Le dernier pli en vignette, les plis de chacun dans un coin.
 *
 * Deux géométries, comme la coinche : téléphone (une colonne, tapis bord à bord) et grand
 * écran (`useTableLayout` : le tapis au centre, les mains autour).
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { usePixelUi, zoomed } from '../composables/pixelUi'
import { type Card, isTrump, suitOf, value } from '../game/cards'
import { TRICK_VISIBLE_MS } from '../game/display'
import type { PlayerId } from '../game/players'
import type { Trick } from '../enculette/engine'
import { nameOf } from '../stores/roster'
import { useEnculette } from '../stores/enculette'
import { useLargeScreen } from '../composables/useLargeScreen'
import { useTableLayout } from '../composables/useTableLayout'
import { GATHER_MS, type PileTop, useTrickMotion } from '../composables/useTrickMotion'
import PlayingCard from './PlayingCard.vue'
import CardBack from './CardBack.vue'
import BackFan from './BackFan.vue'
import TrickPile from './TrickPile.vue'
import PlayerChip from './PlayerChip.vue'
import SuitBadge from './SuitBadge.vue'
import ModalDialog from './ModalDialog.vue'
import TableSurface from './TableSurface.vue'
import DecorButton from './DecorButton.vue'
import { useDecor } from '../stores/decor'
import {
  type AmbianceScene,
  type Box,
  type TablePhase,
  enculetteFacts,
  roomMargins,
} from '../decor/tableScene'
import { fanLength, pileCardAt, pileExtent, pileTilt } from '../decor/handsPiles'
import { trickPiles } from '../game/trickPiles'

const emit = defineEmits<{ quit: []; sheet: [] }>()
const enc = useEnculette()
const large = useLargeScreen()
const L = useTableLayout()
/**
 * At the Arcade on a phone, its wide letters leave the header room for the deal and the
 * three totals only: the names go, the felt's scoreboard writes them beside the totals.
 */
const pixel = usePixelUi()
const narrow = computed(() => pixel.value && !large.value)
const px = (n: number) => `${Math.round(n)}px`

type Spot = 'me' | 'left' | 'right'
interface Vector {
  x: number
  y: number
}
const SPOTS: Spot[] = ['left', 'right', 'me']
const DEV = import.meta.env.DEV

const g = computed(() => enc.game!)
const me = computed(() => enc.playerId!)
const around = computed(() => ({ left: enc.others[0], right: enc.others[1] }))
const spotOf = (p: PlayerId): Spot => (p === me.value ? 'me' : p === around.value.left ? 'left' : 'right')
const playerAt = (s: Spot): PlayerId => (s === 'me' ? me.value : around.value[s])
const trump = computed(() => enc.deal?.trump ?? null)

// --- Le pli tenu sur le tapis, le temps de voir qui l'emporte, comme à la coinche.
const held = ref<Trick | null>(null)
let heldTimer: ReturnType<typeof setTimeout> | undefined
watch(
  () => `${g.value?.dealNumber}:${enc.deal?.completed.length ?? 0}`,
  (now, before) => {
    clearTimeout(heldTimer)
    const [dn, n] = now.split(':').map(Number)
    const [bdn, bn] = (before ?? '0:0').split(':').map(Number)
    const last = enc.deal?.completed.at(-1)
    if (dn === bdn && n > bn && last) {
      held.value = last
      heldTimer = setTimeout(() => (held.value = null), TRICK_VISIBLE_MS)
    } else held.value = null
  },
)
onBeforeUnmount(() => clearTimeout(heldTimer))

const shown = computed(() => {
  const current = enc.deal?.current ?? []
  if (current.length) return { plays: current, winner: null as PlayerId | null }
  if (held.value) return { plays: held.value.plays, winner: held.value.winner }
  return { plays: [], winner: null as PlayerId | null }
})
const trickAt = computed(() => {
  const m: Partial<Record<Spot, Card>> = {}
  for (const p of shown.value.plays) m[spotOf(p.player)] = p.card
  return m
})
const trickOrder = computed(() => {
  const m: Partial<Record<Spot, number>> = {}
  shown.value.plays.forEach((p, i) => (m[spotOf(p.player)] = i))
  return m
})
const winnerCard = computed(
  () => shown.value.plays.find((p) => p.player === shown.value.winner)?.card ?? null,
)
/** La place où l'on attend une carte. */
const turnSpot = computed<Spot | null>(() => {
  if (g.value.phase !== 'playing' || held.value || !enc.turn) return null
  const s = spotOf(enc.turn)
  return trickAt.value[s] ? null : s
})
/** Les plis ramassés : celui encore sur le tapis ne compte qu'une fois parti. */
const taken = computed(() => {
  const all = enc.deal?.completed ?? []
  return held.value && !enc.deal?.current.length ? all.slice(0, -1) : all
})
const lastTrick = computed(() => taken.value.at(-1) ?? null)
const tricksOf = (p: PlayerId): number => taken.value.filter((t) => t.winner === p).length
const remaining = (p: PlayerId): number => {
  const d = enc.deal
  if (!d || g.value.phase !== 'playing') return 0
  return 8 - [...d.completed.flatMap((t) => t.plays), ...d.current].filter((x) => x.player === p).length
}
/** Le décompte attend que le dernier pli soit ramassé : on voit qui l'emporte. */
const settled = ref(true)
let settleTimer: ReturnType<typeof setTimeout> | undefined
watch(held, (now, before) => {
  clearTimeout(settleTimer)
  if (now) settled.value = false
  else if (before) settleTimer = setTimeout(() => (settled.value = true), GATHER_MS + 150)
})
onBeforeUnmount(() => clearTimeout(settleTimer))
defineExpose({ settled })

// --- Géométrie : téléphone

/** Dos des cartes des autres : à moitié sortis de l'écran, comme tenus hors champ. */
const BACK = 30
const BACK_H = Math.round(BACK * 1.44)
const width = computed(() => Math.min(L.value.width, 448))
const handCardWidth = computed(() => Math.min(132, Math.round(width.value * 0.33)))
const visibleMain = computed(() => Math.round(handCardWidth.value * 1.44 * 0.58))
const TRICK_TOP = 96
const trickFloor = computed(() => visibleMain.value + 50)
/** Le triangle : deux cartes en haut (les deux autres), la mienne en bas, au milieu. */
const RISE = 1.85
const cardWidth = computed(() => {
  const free = L.value.height - TRICK_TOP - trickFloor.value
  return Math.round(Math.max(56, Math.min(124, free / (1.44 * RISE), (width.value - 70) / 2.35)))
})
const cardHeight = computed(() => Math.round(cardWidth.value * 1.44))
const phoneBox = computed(() => {
  const w = Math.round(cardWidth.value * 2.35)
  const h = Math.round(cardHeight.value * RISE)
  const free = L.value.height - TRICK_TOP - trickFloor.value
  return {
    w,
    h,
    top: TRICK_TOP + Math.max(0, Math.round((free - h) / 2)),
    left: Math.round((width.value - w) / 2),
  }
})
const middle = computed(() => phoneBox.value.top + cardHeight.value / 2)
function backsLength(n: number): number {
  return BACK + Math.max(0, n - 1) * 12
}

// --- Le pli : le centre de chaque carte, et d'où elle vient, dans le repère de l'écran.

const centers = computed<Record<Spot, Vector>>(() => {
  if (large.value) {
    const h = Math.round(L.value.trickW * 1.44)
    const cx = L.value.felt.x + L.value.felt.w / 2
    const cy = L.value.felt.y + L.value.felt.h / 2
    const dx = Math.round(L.value.trickW * 0.78)
    const dy = Math.round(h * 0.36)
    return { left: { x: cx - dx, y: cy - dy }, right: { x: cx + dx, y: cy - dy }, me: { x: cx, y: cy + dy } }
  }
  const b = phoneBox.value
  const offset = Math.round((L.value.width - width.value) / 2)
  const cw = cardWidth.value
  const ch = cardHeight.value
  return {
    left: { x: offset + b.left + cw / 2, y: b.top + ch / 2 },
    right: { x: offset + b.left + b.w - cw / 2, y: b.top + ch / 2 },
    me: { x: offset + b.left + b.w / 2, y: b.top + b.h - ch / 2 },
  }
})
const trickW = computed(() => (large.value ? L.value.trickW : cardWidth.value))
const trickStyle = (s: Spot) => ({
  left: px(centers.value[s].x - trickW.value / 2),
  top: px(centers.value[s].y - (trickW.value * 1.44) / 2),
  zIndex: 10 + (trickOrder.value[s] ?? 0),
})
/**
 * On a large screen, the others' hands as fans of backs lying along the sides, cut by the
 * edge of the screen, as at the coinche (docs/DECOR.md); their name under them.
 */
const fanLong = computed(() => fanLength(L.value.fanW, L.value.fanStep, 8))
const sideFanTop = computed(() =>
  Math.round(L.value.felt.y + L.value.felt.h / 2 - (fanLong.value + Math.round(70 * L.value.u)) / 2),
)

/** De chaque carte posée vers la main de son joueur. */
const origins = computed<Record<Spot, Vector>>(() => {
  const c = centers.value
  if (large.value) {
    const l = L.value
    const sideY = sideFanTop.value + fanLong.value / 2
    return {
      me: { x: 0, y: l.height - l.handVisible / 2 - c.me.y },
      left: { x: l.fanVisible / 2 - c.left.x, y: sideY - c.left.y },
      right: { x: l.width - l.fanVisible / 2 - c.right.x, y: sideY - c.right.y },
    }
  }
  return {
    me: { x: 0, y: L.value.height - visibleMain.value / 2 - c.me.y },
    left: { x: -10 - c.left.x, y: 0 },
    right: { x: L.value.width + 10 - c.right.x, y: 0 },
  }
})

/**
 * The piles of tricks gathered (docs/DECOR.md), face down, one per player, in front of
 * them: on a phone, the others' under their card of the trick, at the edge of the screen,
 * and mine on the right, over my name; on a
 * large screen, each by its player's card of the trick. A box per seat, always the same,
 * that holds a whole deal's tricks.
 */
const pileCardW = computed(() => (large.value ? Math.round(64 * L.value.u) : 24))
const pileStep = computed(() =>
  large.value ? { x: Math.round(5 * L.value.u), y: -Math.round(4 * L.value.u) } : { x: 3, y: -3 },
)
const pileCardH = computed(() => Math.round(pileCardW.value * 1.44))
const pileBox = computed(() => pileExtent({ w: pileCardW.value, h: pileCardH.value }, pileStep.value, 8))
/** How far my pile stands in from the felt's bottom: inside the printed line (the seam at least). */
const lineMargin = computed(() => Math.round((Math.max(decor.kit?.table?.line ?? 0, 12) + 16) * L.value.u))
const pileAt = computed<Record<Spot, Vector>>(() => {
  const b = pileBox.value
  const c = centers.value
  if (large.value) {
    const l = L.value
    const half = { w: l.trickW / 2, h: Math.round(l.trickW * 1.44) / 2 }
    const gap = Math.round(36 * l.u)
    return {
      me: { x: c.me.x + half.w + gap, y: l.felt.y + l.felt.h - l.rim - lineMargin.value - b.h },
      left: { x: c.left.x - half.w - gap - b.w, y: c.left.y - b.h / 2 },
      right: { x: c.right.x + half.w + gap, y: c.right.y - b.h / 2 },
    }
  }
  const offset = Math.round((L.value.width - width.value) / 2)
  const belowSides = phoneBox.value.top + cardHeight.value + 6
  return {
    me: { x: offset + width.value - 12 - b.w, y: L.value.height - visibleMain.value - 72 - b.h },
    left: { x: offset + 8, y: belowSides },
    right: { x: offset + width.value - 8 - b.w, y: belowSides },
  }
})
const piles = computed(() =>
  trickPiles(
    taken.value.map((t) => t.winner),
    (p) => p,
  ).map((p) => ({ spot: spotOf(p.owner), count: p.count })),
)
const pileCount = (s: Spot) =>
  (piles.value.find((p) => p.spot === s)?.count ?? 0) - (motion.landing.value === s ? 1 : 0)
/** The top of the pile of whoever took the trick just gathered. */
function gatherTo(): PileTop | null {
  const last = taken.value.at(-1)
  if (!last) return null
  const spot = spotOf(last.winner)
  const count = piles.value.find((p) => p.spot === spot)?.count ?? 1
  const at = pileCardAt(pileStep.value, 8, count - 1)
  const box = pileAt.value[spot]
  return {
    spot,
    center: { x: box.x + at.x + pileCardW.value / 2, y: box.y + at.y + pileCardH.value / 2 },
    scale: pileCardW.value / trickW.value,
    tilt: pileTilt(count - 1),
  }
}
const motion = useTrickMotion({ origins, centers, gatherTo })

// --- Ma main

const hand = computed(() => {
  const n = enc.sortedHand.length
  if (large.value) {
    const total = L.value.cardW + Math.max(0, n - 1) * L.value.handStep
    const x0 = Math.round(L.value.width / 2 - total / 2)
    return enc.sortedHand.map((card, i) => ({ card, left: x0 + i * L.value.handStep }))
  }
  const step = Math.min(
    handCardWidth.value - 10,
    (width.value - 16 - handCardWidth.value) / Math.max(1, n - 1),
  )
  const total = handCardWidth.value + Math.max(0, n - 1) * step
  const offset = Math.round((L.value.width - width.value) / 2)
  const x0 = offset + Math.round(width.value / 2 - total / 2)
  return enc.sortedHand.map((card, i) => ({ card, left: Math.round(x0 + i * step) }))
})
const canPlay = (c: Card): boolean => enc.playableCards.has(c) && !enc.busy && !held.value
const hovered = ref<Card | null>(null)
const lift = computed(() => L.value.cardH - L.value.handVisible + Math.round(10 * L.value.u))
/** Je ne peux pas fournir, et aucun atout n'est encore fixé : ma carte va le choisir. */
const choosingTrump = computed(() => {
  const d = enc.deal
  if (!enc.myTurn || !d || d.trump || d.current.length === 0) return false
  const lead = suitOf(d.current[0].card)
  return !enc.hand.some((c) => suitOf(c) === lead)
})
const lastTrickOpen = ref(false)
const order = computed<PlayerId[]>(() => [me.value, around.value.left, around.value.right])
/** Le dernier pli en vignette : la carte de chacun à sa place, comme sur le tapis. */
const miniAt = (t: Trick, s: Spot): Card | null => t.plays.find((p) => spotOf(p.player) === s)?.card ?? null

// --- The ambiance's objects (docs/DECOR.md)

const decor = useDecor()
/** How far the blocks near the corners stand in, on a table whose corners are rounder. */
const inset = computed(() => (large.value ? Math.round((decor.kit?.table?.blockInset ?? 0) * L.value.u) : 0))
/** The side players' names, on a phone: their top. */
/**
 * On a phone, the top of the other two's name and count of tricks; at the Arcade higher, its
 * taller letters clear of the trick's cards.
 */
const sideChipTop = computed(
  () => Math.min(middle.value - backsLength(8) / 2, phoneBox.value.top) - 44 - (narrow.value ? 16 : 0),
)
/**
 * The free places of the felt for the objects: each player's score (me, left, right), a
 * slate, an ashtray, a glass in front of each player; clear of the trick's triangle, the
 * trump (top right), the last trick (bottom left) and the names. Places of different
 * kinds may overlap: an ambiance lays its objects in places that do not.
 */
/** The trick last gathered in the deal, and what it is worth at the trump known so far. */
const lastGathered = computed(() => {
  const last = taken.value.at(-1)
  if (!last) return null
  const count = taken.value.length
  const points = last.plays.reduce((sum, p) => sum + value(p.card, trump.value), 0) + (count === 8 ? 10 : 0)
  return { count, winner: last.winner, points }
})
const ambianceScene = computed<AmbianceScene>(() => {
  const g = enc.game!
  const facts = enculetteFacts({
    phase: (g.phase === 'cancelled' ? 'finished' : g.phase) as TablePhase,
    dealNumber: g.dealNumber,
    seating: (g.seating ?? [me.value, ...enc.others]) as [PlayerId, PlayerId, PlayerId],
    me: me.value,
    totals: g.totals,
    names: Object.fromEntries([me.value, ...enc.others].map((p) => [p, p === me.value ? 'toi' : nameOf(p)])),
    winners: g.winners,
    gathered: lastGathered.value,
  })
  const box = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h })
  if (large.value) {
    const l = L.value
    const u = l.u
    const fw = l.felt.w - 2 * l.rim
    const fh = l.felt.h - 2 * l.rim
    const tw = l.trickW
    const cx = fw / 2
    const cy = fh / 2
    const edge = 28 * u + inset.value
    const corner = { w: 360 * u, h: 190 * u }
    const glass = { w: 72 * u, h: 115 * u }
    const bottomRight = box(fw - edge - corner.w, fh - 24 * u - corner.h, corner.w, corner.h)
    const topLeft = box(edge, 24 * u, corner.w, corner.h)
    const seats = {
      me: box(cx - tw / 2 - 24 * u - glass.w, fh - glass.h - 8 * u, glass.w, glass.h),
      left: box(16 * u, cy - glass.h / 2, glass.w, glass.h),
      right: box(fw - 16 * u - glass.w, cy - glass.h / 2, glass.w, glass.h),
    }
    /** Beside each place, towards the middle of the table. */
    const companion = { w: 84 * u, h: 110 * u }
    const pile = (s: Spot) => ({
      x: pileAt.value[s].x - l.felt.x - l.rim,
      y: pileAt.value[s].y - l.felt.y - l.rim,
    })
    return {
      facts,
      spots: {
        unit: u,
        sides: [bottomRight, topLeft, box(fw - edge - corner.w, 110 * u, corner.w, corner.h)],
        pot: null,
        board: bottomRight,
        free: [topLeft],
        margins: roomMargins(l, sideFanTop.value),
        seats,
        beside: {
          me: box(seats.me.x - 10 * u - companion.w, fh - companion.h - 28 * u, companion.w, companion.h),
          left: box(seats.left.x + seats.left.w + 10 * u, seats.left.y, companion.w, companion.h),
          right: box(seats.right.x - 10 * u - companion.w, seats.right.y, companion.w, companion.h),
        },
        piles: Object.fromEntries(
          SPOTS.map((s) => [s, box(pile(s).x, pile(s).y, pileBox.value.w, pileBox.value.h)]),
        ),
      },
    }
  }
  const HEADER = 56
  const W = width.value
  const at = (x: number, y: number, w: number, h: number) => box(x, y - HEADER, w, h)
  const b = phoneBox.value
  const chips = sideChipTop.value
  /** A glass, half as big again as it used to be, as on the PC: 36 px wide on its coaster. */
  const glass = { w: 44, h: 60 }
  /** The piles of tricks, in the felt's frame: the objects keep clear of them. */
  const piled = pileAt.value
  const pileTop = (s: Spot) => piled[s].y
  const myCard = {
    left: b.left + b.w / 2 - cardWidth.value / 2,
    right: b.left + b.w / 2 + cardWidth.value / 2,
  }
  /** Under the right opponent's card, their pile, then mine further down: the corner between them. */
  const belowRightPile = piled.right.y + pileBox.value.h + 6
  const aboveMe = Math.min(L.value.height - visibleMain.value - 56, pileTop('me') - 6)
  const lowerRight = at(myCard.right + 6, belowRightPile, W - myCard.right - 12, aboveMe - belowRightPile)
  return {
    facts,
    spots: {
      unit: 1,
      sides: [lowerRight, at(6, 64, W / 2 - 60, chips - 72), at(W / 2 + 54, 98, W / 2 - 60, chips - 106)],
      pot: null,
      // At the Arcade, narrower: the trump's badge, in its wide letters, reaches further left.
      board: at(W / 2 - 62, 64, narrow.value ? 100 : 124, b.top - 72),
      // Nothing more on a phone: a small screen keeps only the score, the players' objects
      // and the piles.
      free: [],
      // A phone leaves no margin worth leaning anything in from.
      margins: [],
      beside: {},
      piles: Object.fromEntries(
        SPOTS.map((s) => [s, at(piled[s].x, piled[s].y, pileBox.value.w, pileBox.value.h)]),
      ),
      seats: {
        left: at(6, chips - glass.h - 4, glass.w, glass.h),
        right: at(
          W - 6 - glass.w,
          Math.max(102, chips - glass.h - 4),
          glass.w,
          Math.min(glass.h, chips - 4 - 102),
        ),
        // Right of my card, under the right player's pile.
        me: lowerRight,
      },
    },
  }
})
</script>

<template>
  <div class="relative h-full overflow-hidden bg-table text-ivory">
    <!-- The felt: edge to edge on a phone, with its rim and stitching on a large screen -->
    <TableSurface :shape="large ? 'pc' : 'phone'" :scene="decor.kit ? ambianceScene : undefined" />

    <!-- Bandeau : la donne, les trois totaux -->
    <header
      class="absolute inset-x-0 top-0 z-30 bg-felt-dark"
      :style="{ height: large ? px(L.header) : '56px' }"
    >
      <div
        class="flex h-14 items-center gap-1.5 px-2.5"
        :class="large ? 'h-16 gap-3 px-8' : ''"
        :style="large ? zoomed(L.t) : {}"
      >
        <button
          type="button"
          class="shrink-0 cursor-pointer rounded-lg border border-white/15 px-2.5 py-1.5 text-sm font-semibold text-mist"
          @click="emit('quit')"
        >
          Quitter
        </button>
        <div class="flex grow flex-col items-center">
          <span class="text-[10px] font-medium tracking-wider whitespace-nowrap text-sage lg:text-xs"
            ><template v-if="!narrow">ENCULETTE · </template>DONNE {{ g.dealNumber }} · {{ g.target }}</span
          >
          <!-- At the Arcade, a name's wide letters need a wider gap to its total -->
          <div class="flex items-baseline gap-2" :class="pixel ? 'lg:gap-6' : 'lg:gap-3'">
            <span
              v-for="p in order"
              :key="p"
              class="flex items-baseline"
              :class="pixel ? 'gap-2.5' : 'gap-1'"
            >
              <span v-if="!narrow" class="text-[11px] text-mist lg:text-sm">{{
                p === me ? 'toi' : nameOf(p)
              }}</span>
              <span
                class="font-display text-[length:calc(22px/var(--ambiance-font-width))] leading-none tabular-nums lg:text-3xl"
                :class="p === me ? 'text-gold' : 'text-ivory'"
                :title="p === me ? 'toi' : nameOf(p)"
                >{{ g.totals[p] ?? 0 }}</span
              >
            </span>
          </div>
        </div>
        <!-- The table's decor: the brush on a phone, the word on a large screen -->
        <DecorButton :look="large ? 'word' : 'icon'" />
        <button
          v-if="large"
          type="button"
          class="shrink-0 cursor-pointer rounded-lg border border-white/15 px-2.5 py-1.5 text-sm font-semibold text-mist"
          @click="emit('sheet')"
        >
          Scores
        </button>
        <!-- On a phone, the score sheet as an icon, as the coinche's stats: the brush took the room of a word -->
        <button
          v-else
          type="button"
          class="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 text-mist"
          aria-label="Scores"
          title="Feuille de scores"
          @click="emit('sheet')"
        >
          <svg
            viewBox="0 0 16 16"
            class="size-4"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            aria-hidden="true"
          >
            <rect x="3" y="1.8" width="10" height="12.4" rx="1.4" />
            <path d="M5.6 5.5h4.8M5.6 8h4.8M5.6 10.5h3" stroke-linecap="round" />
          </svg>
        </button>
      </div>
    </header>

    <!-- L'atout, en haut à droite : fixé par la première coupe -->
    <div
      class="absolute z-20 flex items-center gap-1.5 rounded-full border bg-felt-dark/85 py-0.5 pr-3 pl-0.5"
      :class="trump ? 'border-gold/50' : 'border-white/15 pl-3'"
      :style="
        large
          ? {
              right: px((L.width - L.felt.x - L.felt.w + L.rim + 28 * L.u + inset) / (L.t * 1.3)),
              top: px((L.felt.y + L.rim + 24 * L.u) / (L.t * 1.3)),
              ...zoomed(L.t * 1.3),
            }
          : { right: '8px', top: '62px' }
      "
    >
      <SuitBadge v-if="trump" :suit="trump" :size="30" />
      <span class="text-[15px] font-bold" :class="trump ? 'text-gold' : 'text-mist'">{{
        trump ? 'Atout' : 'Sans atout'
      }}</span>
    </div>

    <!-- Les deux autres : leurs cartes de dos, leur nom -->
    <template v-for="side in ['left', 'right'] as const" :key="side">
      <template v-if="!large">
        <div
          class="absolute flex flex-col"
          :style="{
            [side]: px(-BACK_H / 2),
            top: px(middle - backsLength(remaining(around[side])) / 2),
          }"
        >
          <CardBack
            v-for="i in remaining(around[side])"
            :key="i"
            :width="BACK"
            :seat="side"
            :style="{ marginTop: i === 1 ? '0' : `${12 - BACK}px` }"
          />
        </div>
        <div
          class="absolute z-10 flex flex-col gap-0.5"
          :class="side === 'left' ? 'items-start' : 'items-end'"
          :style="{ [side]: '6px', top: px(sideChipTop) }"
        >
          <PlayerChip
            :player="around[side]"
            :dealer="g.dealer === around[side]"
            :active="enc.turn === around[side]"
          />
          <span class="px-1 text-[11px] text-sage"
            >{{ tricksOf(around[side]) }} pli{{ tricksOf(around[side]) > 1 ? 's' : '' }}</span
          >
        </div>
      </template>
      <template v-else>
        <BackFan
          class="absolute"
          :style="{ [side]: px(L.fanVisible - L.fanH), top: px(sideFanTop) }"
          :seat="side"
          :remaining="remaining(around[side])"
          :width="L.fanW"
          :step="L.fanStep"
        />
        <div
          class="absolute -translate-x-1/2"
          :style="{
            left: px(side === 'left' ? L.sideX : L.width - L.sideX),
            top: px(sideFanTop + fanLong + 14 * L.u),
          }"
        >
          <div class="flex flex-col items-center gap-1" :style="zoomed(L.t * 1.35)">
            <PlayerChip
              :player="around[side]"
              :dealer="g.dealer === around[side]"
              :active="enc.turn === around[side]"
              large
            />
            <span class="text-xs text-sage"
              >{{ tricksOf(around[side]) }} pli{{ tricksOf(around[side]) > 1 ? 's' : '' }}</span
            >
          </div>
        </div>
      </template>
    </template>

    <!-- La place où l'on attend une carte -->
    <span
      v-if="turnSpot"
      class="absolute rounded-lg border-2 border-dashed bg-black/10"
      :class="turnSpot === 'me' ? 'border-gold/70' : 'border-ivory/35'"
      :style="{ ...trickStyle(turnSpot), zIndex: 1, width: px(trickW), height: px(trickW * 1.44) }"
    ></span>
    <!-- Where each card of the trick lands, marked in development for the decor's checks -->
    <template v-if="DEV">
      <span
        v-for="s in SPOTS"
        :key="`spot-${s}`"
        data-trick-spot
        class="invisible absolute"
        :style="{ ...trickStyle(s), width: px(trickW), height: px(trickW * 1.44) }"
      ></span>
    </template>
    <!-- Le pli : chaque carte arrive de son joueur, le pli part vers qui le ramasse -->
    <template v-for="s in SPOTS" :key="s">
      <Transition
        :css="false"
        @enter="(el, done) => motion.enter(s)(el, done)"
        @leave="(el, done) => motion.leave(s)(el, done)"
      >
        <div v-if="trickAt[s]" :key="trickAt[s]" class="absolute transform-3d" :style="trickStyle(s)">
          <PlayingCard
            class="backface-hidden"
            :card="trickAt[s]!"
            :width="trickW"
            :trump="isTrump(trickAt[s]!, trump)"
            :winner="trickAt[s] === winnerCard"
          />
          <!-- Its back, the other face: a gathered trick turns over on its way to its pile -->
          <CardBack v-if="winnerCard" class="absolute inset-0 rotate-y-180 backface-hidden" :width="trickW" />
        </div>
      </Transition>
    </template>

    <!-- The piles of tricks gathered, face down, one per player -->
    <TrickPile
      v-for="s in SPOTS"
      :key="`pile-${s}`"
      :seat="s"
      class="absolute"
      :style="{ left: px(pileAt[s].x), top: px(pileAt[s].y) }"
      :count="pileCount(s)"
      :width="pileCardW"
      :step="pileStep"
      :label="s === 'me' ? 'Tes plis' : `Plis de ${nameOf(playerAt(s))}`"
    />

    <!-- Le dernier pli en vignette : une touche l'agrandit -->
    <button
      v-if="lastTrick"
      type="button"
      class="absolute z-20 flex cursor-pointer flex-col items-start gap-1 rounded-lg p-1 transition active:bg-white/10"
      :style="
        large
          ? {
              left: px(L.felt.x + L.rim + 28 * L.u + inset),
              bottom: px(L.height - L.felt.y - L.felt.h + L.rim + 22 * L.u),
              ...zoomed(L.t * 1.3),
            }
          : { left: '8px', bottom: px(visibleMain + 46) }
      "
      aria-label="Voir le dernier pli"
      @click="lastTrickOpen = true"
    >
      <span class="text-[11px] tracking-widest text-sage">DERNIER PLI</span>
      <span class="relative block h-[76px] w-[78px]">
        <span
          v-for="s in SPOTS"
          :key="s"
          class="absolute"
          :class="{
            'top-0 left-0': s === 'left',
            'top-0 right-0': s === 'right',
            'bottom-0 left-[22px]': s === 'me',
          }"
        >
          <PlayingCard
            v-if="miniAt(lastTrick, s)"
            :card="miniAt(lastTrick, s)!"
            :width="34"
            :winner="lastTrick.winner === playerAt(s)"
          />
        </span>
      </span>
    </button>
    <ModalDialog v-if="lastTrickOpen && lastTrick" title="Dernier pli" @close="lastTrickOpen = false">
      <div class="flex flex-col items-center gap-3">
        <div class="flex items-end gap-2">
          <div v-for="s in SPOTS" :key="s" class="flex flex-col items-center gap-1">
            <PlayingCard
              v-if="miniAt(lastTrick, s)"
              :card="miniAt(lastTrick, s)!"
              :width="68"
              :winner="lastTrick.winner === playerAt(s)"
            />
            <span class="text-xs text-sage">{{ s === 'me' ? 'toi' : nameOf(playerAt(s)) }}</span>
          </div>
        </div>
        <p class="text-sm text-mist">
          pris par
          <span class="font-semibold text-gold">{{
            lastTrick.winner === me ? 'toi' : nameOf(lastTrick.winner)
          }}</span>
        </p>
      </div>
    </ModalDialog>

    <!-- Moi, entre le tapis et ma main -->
    <div
      class="absolute z-10 flex items-center justify-center gap-2"
      :class="large ? '-translate-x-1/2 -translate-y-1/2' : 'inset-x-0 px-3'"
      :style="large ? { left: '50%', top: px(L.meY) } : { bottom: px(visibleMain + 10) }"
    >
      <div class="flex items-center gap-2" :style="large ? zoomed(L.t * 1.35) : {}">
        <PlayerChip :player="me" :dealer="g.dealer === me" :active="enc.myTurn" :large="large" me />
        <span class="text-[12px] whitespace-nowrap text-sage"
          >{{ tricksOf(me) }} pli{{ tricksOf(me) > 1 ? 's' : '' }}</span
        >
        <span v-if="enc.myTurn && !held" class="text-[15px] font-semibold text-gold lg:text-sm"
          >à toi de jouer</span
        >
      </div>
    </div>
    <p
      v-if="choosingTrump && !held"
      class="absolute inset-x-0 z-20 px-4 text-center text-[13px] font-semibold text-gold"
      :style="{ bottom: large ? px(L.height - L.meY + 34 * L.t) : px(visibleMain + 46) }"
    >
      Tu ne peux pas fournir : la couleur que tu poses devient l’atout.
    </p>

    <!-- Ma main, tenue en main : coupée par le bas de l'écran -->
    <div
      data-testid="main"
      class="absolute inset-x-0 bottom-0"
      :style="{ height: px(large ? L.handVisible : visibleMain) }"
    >
      <div
        v-for="c in hand"
        :key="c.card"
        class="absolute top-0 transition-transform duration-150"
        :style="{
          left: px(c.left),
          transform: large && hovered === c.card ? `translateY(-${lift}px)` : undefined,
          zIndex: large && hovered === c.card ? 30 : 1,
        }"
        @mouseenter="hovered = c.card"
        @mouseleave="hovered = null"
      >
        <PlayingCard
          :card="c.card"
          :width="large ? L.cardW : handCardWidth"
          :dimmed="enc.myTurn && !enc.playableCards.has(c.card)"
          :trump="isTrump(c.card, trump)"
          :clickable="canPlay(c.card)"
          @select="enc.play($event)"
        />
      </div>
    </div>
  </div>
</template>
