<script setup lang="ts">
/**
 * La table sur grand écran. Le tapis est plat et laisse les mains **autour** de lui :
 * la mienne en bas, coupée par le bord de l'écran comme tenue en main, celle du
 * partenaire au-dessus, celles des adversaires sur les côtés. Sur le tapis : le pli au
 * centre, le contrat en haut à gauche, le dernier pli et les plis gagnés en bas à droite.
 *
 * Toute la géométrie vient de `useTableLayout` ; les blocs de texte sont dessinés pour
 * du 1920×1080 et mis à l'échelle par `zoom`, posé sur un conteneur intérieur pour
 * ne jamais fausser les positions.
 */
import { computed, ref } from 'vue'
import { READING_PIXEL, usePixelUi, zoomed } from '../composables/pixelUi'
import PlayingCard from './PlayingCard.vue'
import CardBack from './CardBack.vue'
import PlayerChip from './PlayerChip.vue'
import QuitGame from './QuitGame.vue'
import DecorButton from './DecorButton.vue'
import CoincheButton from './CoincheButton.vue'
import BiddingHistory from './BiddingHistory.vue'
import LastTrickCross from './LastTrickCross.vue'
import BackFan from './BackFan.vue'
import TrickPile from './TrickPile.vue'

import { nameOf } from '../stores/roster'
import type { Card } from '../game/cards'
import { type Spot, useTableState } from '../composables/useTableState'
import { useTableLayout } from '../composables/useTableLayout'
import { type PileTop, type Vector, useTrickMotion } from '../composables/useTrickMotion'
import SuitBadge from './SuitBadge.vue'
import TableSurface from './TableSurface.vue'
import { useDecor } from '../stores/decor'
import { useStrike } from '../stores/strike'
import { useCoincheStrikes } from '../composables/useCoincheStrikes'
import { type AmbianceScene, type Box, roomMargins } from '../decor/tableScene'
import { fanLength, pileCardAt, pileExtent, pileTilt } from '../decor/handsPiles'

const emit = defineEmits<{ stats: []; rules: [] }>()

const {
  session,
  me,
  around,
  remaining,
  contract,
  contractLabel,
  trickAt,
  trickOrder,
  trickWinnerCard,
  turnSpot,
  isTrump,
  canPlay,
  starsOf,
  isActive,
  lastBid,
  beloteOf,
  ambianceFacts,
  spotOf,
  piles,
  lastPileSpot,
} = useTableState()
const L = useTableLayout()
/**
 * At the Arcade, its wide letters: coinching keeps clear of « à toi de parler », longer
 * beside my name.
 */
const pixel = usePixelUi()
/**
 * The bids' history, before the zoom: 300 wide, at the Arcade too, whose history is on the
 * reading pixel (`READING_PIXEL`).
 */
const HISTORY_WIDTH = 300
/**
 * At the Arcade, the history keeps above the left player's place, its bids scrolling past
 * that, the last ones in view: in pixels before the zoom.
 */
const historyHeight = computed(() => {
  if (!pixel.value) return undefined
  const l = L.value
  const fh = l.felt.h - 2 * l.rim
  return Math.floor((fh / 2 + 30 * l.u - 10 * l.u - 24 * l.u) / l.t)
})
const decor = useDecor()
/** The coinche strikes the table when one arrives (docs/DECOR.md). */
const strike = useStrike()
useCoincheStrikes(spotOf)
/** How far the blocks near the corners stand in, on a table whose corners are rounder. */
const inset = computed(() => Math.round((decor.kit?.table?.blockInset ?? 0) * L.value.u))

const px = (n: number) => `${n}px`

/** Le pli : le centre de chaque carte, en croix autour du centre du tapis. */
const trickCenters = computed<Record<Spot, Vector>>(() => {
  const h = Math.round(L.value.trickW * 1.44)
  const cx = L.value.felt.x + L.value.felt.w / 2
  const cy = L.value.felt.y + L.value.felt.h / 2
  const dy = Math.round(h * 0.54)
  const dx = Math.round(L.value.trickW * 1.06)
  return {
    top: { x: cx, y: cy - dy },
    me: { x: cx, y: cy + dy },
    left: { x: cx - dx, y: cy },
    right: { x: cx + dx, y: cy },
  }
})
const trickPos = computed(() => {
  const w = L.value.trickW
  const h = Math.round(w * 1.44)
  const at = ({ x, y }: Vector) => ({ left: px(Math.round(x - w / 2)), top: px(Math.round(y - h / 2)) })
  const c = trickCenters.value
  return { top: at(c.top), me: at(c.me), left: at(c.left), right: at(c.right) } satisfies Record<
    Spot,
    { left: string; top: string }
  >
})
const spots: Spot[] = ['top', 'left', 'right', 'me']
const DEV = import.meta.env.DEV

/**
 * The other players' hands (docs/DECOR.md): fans of backs, my partner's across the top, cut
 * by the header, the opponents' lying along the sides, cut by the edge of the screen; each
 * name under its hand. A whole hand's box, always the same: a card played empties a slot.
 */
const fanLong = computed(() => fanLength(L.value.fanW, L.value.fanStep, 8))
const partnerFan = computed(() => ({
  left: px(Math.round(L.value.width / 2 - fanLong.value / 2)),
  top: px(L.value.header + L.value.fanVisible - L.value.fanH),
}))
/** An opponent's hand and name, together, centred on the felt's height. */
const sideFanTop = computed(() =>
  Math.round(L.value.felt.y + L.value.felt.h / 2 - (fanLong.value + Math.round(48 * L.value.u)) / 2),
)
const sideFan = (side: 'left' | 'right') => ({
  [side]: px(L.value.fanVisible - L.value.fanH),
  top: px(sideFanTop.value),
})

/** D'où vient chaque carte : de la main de son joueur, autour du tapis. */
const origins = computed<Record<Spot, Vector>>(() => {
  const c = trickCenters.value
  const l = L.value
  const sideY = sideFanTop.value + fanLong.value / 2
  return {
    me: { x: 0, y: l.height - l.handVisible / 2 - c.me.y },
    top: { x: 0, y: l.header + l.fanVisible / 2 - c.top.y },
    left: { x: l.fanVisible / 2 - c.left.x, y: sideY - c.left.y },
    right: { x: l.width - l.fanVisible / 2 - c.right.x, y: sideY - c.right.y },
  }
})

/**
 * The piles of tricks gathered (docs/DECOR.md), face down, one per team at a fixed place,
 * facing each other across the trick: ours right of my card, at the foot of the felt;
 * theirs left of the left opponent's card, in its upper half. A box each, always the
 * same, that holds a whole deal's tricks: a pile grows inside it.
 */
type PileSpot = 'me' | 'left'
const PILE_SPOTS: readonly PileSpot[] = ['me', 'left']
const isPileSpot = (s: Spot): s is PileSpot => (PILE_SPOTS as readonly Spot[]).includes(s)
const pileCardW = computed(() => Math.round(64 * L.value.u))
const pileStep = computed(() => ({ x: Math.round(5 * L.value.u), y: -Math.round(4 * L.value.u) }))
const pileBox = computed(() =>
  pileExtent({ w: pileCardW.value, h: Math.round(pileCardW.value * 1.44) }, pileStep.value, 8),
)
/**
 * How far the piles stand in from the felt's top and bottom: inside the printed line (the
 * seam at least), with room to spare.
 */
const lineMargin = computed(() => Math.round((Math.max(decor.kit?.table?.line ?? 0, 12) + 16) * L.value.u))
/** The last trick and the tricks' count, at the bottom right of the felt: their size before the zoom. */
const LAST_BLOCK = { w: 368, h: 298 }
const lastBlock = computed(() => {
  const l = L.value
  const size = LAST_BLOCK
  const right = l.felt.x + l.felt.w - l.rim - Math.round(28 * l.u) - inset.value
  const bottom = l.felt.y + l.felt.h - l.rim - Math.round(22 * l.u)
  return { left: right - size.w * l.t, top: bottom - size.h * l.t }
})
/** The right of the bidding history and of what keeps clear of it, in the felt's frame. */
const historyRight = computed(() => {
  const l = L.value
  return Math.round(28 * l.u + inset.value + HISTORY_WIDTH * l.t + 10 * l.u)
})
const pileAt = computed<Record<PileSpot, Vector>>(() => {
  const l = L.value
  const c = trickCenters.value
  const b = pileBox.value
  const half = { w: l.trickW / 2, h: Math.round(l.trickW * 1.44) / 2 }
  const gap = Math.round(36 * l.u)
  /** The least room between a pile and what it squeezes in between, on a small screen. */
  const tight = Math.round(4 * l.u)
  const top = l.felt.y + l.rim + lineMargin.value
  const bottom = l.felt.y + l.felt.h - l.rim - lineMargin.value
  const last = lastBlock.value
  /**
   * Theirs right of the bidding history, which stands there while the bidding lasts: left
   * of the left opponent's card, in its upper half; on a rounder table, whose blocks stand
   * further in, there is no room for it there, and it lies over that card.
   */
  const theirPile = (): Vector => {
    const x = Math.max(l.felt.x + l.rim + historyRight.value, c.left.x - half.w - gap - b.w)
    return x + b.w <= c.left.x - half.w - tight
      ? { x, y: Math.max(top, c.left.y - Math.round(24 * l.u) - b.h) }
      : { x, y: c.left.y - half.h - tight - b.h }
  }
  return {
    me: {
      x: Math.max(c.me.x + half.w + tight, Math.min(c.me.x + half.w + gap, last.left - tight - b.w)),
      y: bottom - b.h,
    },
    left: theirPile(),
  }
})
const pileShown = computed(() =>
  piles.value.map((p) => ({ ...p, count: p.count - (motion.landing.value === p.spot ? 1 : 0) })),
)
const pileOf = (spot: Spot) => pileShown.value.find((p) => p.spot === spot)
/** The top of the pile a gathered trick goes to, in the frame of the screen. */
function gatherTo(): PileTop | null {
  const spot = lastPileSpot()
  const pile = piles.value.find((p) => p.spot === spot)
  if (!spot || !pile || !isPileSpot(spot)) return null
  const at = pileCardAt(pileStep.value, 8, pile.count - 1)
  const box = pileAt.value[spot]
  return {
    spot,
    center: {
      x: box.x + at.x + pileCardW.value / 2,
      y: box.y + at.y + Math.round(pileCardW.value * 1.44) / 2,
    },
    scale: pileCardW.value / L.value.trickW,
    tilt: pileTilt(pile.count - 1),
  }
}
const motion = useTrickMotion({ origins, centers: trickCenters, gatherTo })

/** Ma main en éventail, centrée, coupée par le bas de l'écran. */
const hand = computed(() => {
  const n = session.sortedHand.length
  const total = L.value.cardW + Math.max(0, n - 1) * L.value.handStep
  const x0 = Math.round(L.value.width / 2 - total / 2)
  return session.sortedHand.map((card, i) => ({ card, left: x0 + i * L.value.handStep }))
})
const hovered = ref<Card | null>(null)
/** En cours de jeu, l'historique des enchères se rouvre d'un clic sur le contrat. */
const bidsVisible = ref(false)
/** La carte survolée se soulève en entier, et passe devant ses voisines. */
const lift = computed(() => L.value.cardH - L.value.handVisible + Math.round(10 * L.value.u))

/**
 * The free places of the felt for the ambiance's objects (docs/DECOR.md), inside its rim,
 * the same in every ambiance: the score's frame at the top right, facing the contract;
 * each player's object at the edge of the felt, in front of their name; the stake against
 * the contract; each side's stacks by its pile of tricks; one more place, by the score's
 * frame. All clear of the trick's cross, the piles, the contract and the bidding's history
 * (top left), the last trick and the tricks' count (bottom right). The bidding panel, in
 * the middle from the top, hides my partner's object whole while it is open.
 */
const ambianceScene = computed<AmbianceScene>(() => {
  const l = L.value
  const u = l.u
  const fw = l.felt.w - 2 * l.rim
  const fh = l.felt.h - 2 * l.rim
  const tw = l.trickW
  const cx = fw / 2
  const cy = fh / 2
  const edge = 28 * u + inset.value
  const box = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h })
  /** Under the contract (and the bidding history, as tall as four rounds of bids). */
  const underContract = 24 * u + 300 * l.t
  /** Right of the bidding history (`HISTORY_WIDTH`, at the scale of the blocks). */
  const afterHistory = historyRight.value
  const glass = { w: 72 * u, h: 115 * u }
  const companion = { w: 84 * u, h: 110 * u }
  const gap = 10 * u
  /** The piles of tricks and the last trick's block, in the felt's frame. */
  const pile = (spot: PileSpot) =>
    box(
      pileAt.value[spot].x - l.felt.x - l.rim,
      pileAt.value[spot].y - l.felt.y - l.rim,
      pileBox.value.w,
      pileBox.value.h,
    )
  const ourPile = pile('me')
  const theirPile = pile('left')
  const last = { x: lastBlock.value.left - l.felt.x - l.rim, y: lastBlock.value.top - l.felt.y - l.rim }
  /** The score's frame: one place and one size for the slate, the sign and the screen. */
  const board = box(fw - edge - 240 * u, 20 * u, 240 * u, 140 * u)
  /**
   * The bidding panel at its smallest (`BiddingPanel`: 480 wide, at the blocks' scale and a
   * little more, 22 from the felt's top; as short as the answer to a coinche): an object in
   * front of my partner lies wholly under it, or the panel would hide half of it.
   */
  const panelZoom = l.t * 1.15
  const panel = { left: cx - 240 * panelZoom, top: 22 * u, h: 160 * panelZoom }
  /** Left of a card of the trick's cross. */
  const besideCard = cx - tw / 2 - 14 * u - glass.w
  const seats = {
    // Left of my card, and of the bidding panel, which may reach the felt's foot.
    me: box(Math.min(besideCard, panel.left - gap - glass.w), fh - glass.h - 8 * u, glass.w, glass.h),
    top: box(
      Math.max(besideCard, panel.left + 4 * u),
      panel.top + 4 * u,
      glass.w,
      Math.min(glass.h, panel.h - 8 * u),
    ),
    left: box(16 * u, cy + 30 * u, glass.w, glass.h),
    // Between the score's frame and the last trick, as high as they leave it.
    right: box(
      fw - 16 * u - glass.w,
      board.y + board.h + gap,
      glass.w,
      Math.max(0, last.y - gap - board.y - board.h - gap),
    ),
  }
  /** Beside each place, towards the middle of the table (the Arcade's monsters). */
  const beside = {
    me: box(seats.me.x - gap - companion.w, fh - companion.h - 8 * u, companion.w, companion.h),
    top: box(
      Math.max(afterHistory, panel.left + 4 * u, seats.top.x - gap - companion.w),
      panel.top + 4 * u,
      Math.max(0, Math.min(companion.w, seats.top.x - gap - Math.max(afterHistory, panel.left + 4 * u))),
      Math.min(companion.h, panel.h - 8 * u),
    ),
    left: box(seats.left.x + seats.left.w + gap, seats.left.y, companion.w, companion.h),
    right: box(seats.right.x - gap - companion.w, seats.right.y, companion.w, seats.right.h),
  }
  /**
   * The Poker's score, its two sides' stacks, at the score's frame, ours above: taller than
   * the frame, down to the last trick (Romain, 08/12/2026: as big as the stacks were), the
   * Poker laying no other object there; the stake under the contract.
   */
  const scoreH = Math.min(200 * u, last.y - gap - board.y)
  const ours = box(board.x, board.y, board.w, scoreH / 2)
  const theirs = box(board.x, board.y + scoreH / 2, board.w, scoreH / 2)
  /** By the score's frame, on its left: the ashtray. */
  const byBoard = box(board.x - gap - 130 * u, 20 * u, 130 * u, 120 * u)
  return {
    facts: ambianceFacts.value,
    spots: {
      unit: u,
      sides: [ours, theirs],
      pot: box(edge, underContract, Math.max(0, theirPile.x - gap - edge), fh - 24 * u - underContract),
      board,
      free: [byBoard],
      margins: roomMargins(l, sideFanTop.value),
      seats,
      beside,
      piles: { me: ourPile, left: theirPile },
    },
  }
})

const teams = computed(() => [
  { label: 'Nous', count: session.trickCounts[session.myTeam], color: 'text-gold' },
  { label: 'Eux', count: session.trickCounts[session.myTeam === 0 ? 1 : 0], color: 'text-them' },
])
</script>

<template>
  <div class="relative h-full overflow-hidden bg-table text-ivory">
    <!-- Bandeau : donne, scores -->
    <!-- Over my partner's hand, which it cuts -->
    <header class="absolute inset-x-0 top-0 z-30 bg-felt-dark" :style="{ height: px(L.header) }">
      <div class="flex h-16 items-center gap-3 px-8" :style="zoomed(L.t)">
        <!-- La donne, et la partie jouée : en combien de points, en blitz ou non -->
        <span class="flex w-40 flex-col text-sm font-medium tracking-wider text-sage">
          <span>DONNE {{ session.game?.dealNumber ?? 0 }}</span>
          <span class="text-xs"
            >EN {{ session.game?.target ?? 1000
            }}<span v-if="session.game?.blitz" class="text-gold"> · BLITZ</span></span
          >
        </span>
        <div class="flex grow items-baseline justify-center gap-3">
          <span class="text-base font-semibold text-gold">Nous</span>
          <span class="font-display text-4xl leading-none">
            {{ session.game?.scores[session.myTeam] ?? 0 }}
          </span>
          <span class="text-base text-dusk">·</span>
          <span class="font-display text-4xl leading-none text-mist">
            {{ session.game?.scores[session.myTeam === 0 ? 1 : 0] ?? 0 }}
          </span>
          <span class="text-base font-semibold text-them">Eux</span>
        </div>
        <div class="flex w-40 justify-end gap-2">
          <QuitGame large />
          <button
            v-if="session.canPause && !session.pause"
            type="button"
            class="flex cursor-pointer items-center gap-2 rounded-lg border border-white/20 px-3.5 py-1.5 text-sm font-semibold text-mist transition hover:border-white/40 hover:bg-white/5"
            :disabled="session.busy"
            @click="session.togglePause()"
          >
            <svg viewBox="0 0 10 12" class="h-3 w-2.5" fill="currentColor" aria-hidden="true">
              <rect x="1" y="1" width="2.6" height="10" rx="0.8" />
              <rect x="6.4" y="1" width="2.6" height="10" rx="0.8" /></svg
            >Pause
          </button>
          <DecorButton look="word" />
          <button
            type="button"
            class="cursor-pointer rounded-lg border border-white/20 px-3.5 py-1.5 text-sm font-semibold text-mist transition hover:border-white/40 hover:bg-white/5"
            @click="emit('rules')"
          >
            Règles
          </button>
          <button
            type="button"
            class="cursor-pointer rounded-lg border border-white/20 px-3.5 py-1.5 text-sm font-semibold text-mist transition hover:border-white/40 hover:bg-white/5"
            @click="emit('stats')"
          >
            Stats
          </button>
        </div>
      </div>
    </header>

    <TableSurface
      shape="pc"
      :scene="decor.kit || strike.current ? ambianceScene : undefined"
      :strike="strike.current"
    />

    <!-- Contrat, en haut à gauche du tapis -->
    <div
      v-if="contract"
      class="absolute"
      :style="{
        left: px(L.felt.x + L.rim + Math.round(28 * L.u) + inset),
        top: px(L.felt.y + L.rim + Math.round(24 * L.u)),
      }"
    >
      <div :style="zoomed(L.t)">
        <p class="text-xs font-semibold tracking-widest text-sage">CONTRAT</p>
        <div class="mt-1.5 flex items-center gap-2.5">
          <span class="font-display text-4xl leading-none text-gold">{{ contractLabel }}</span>
          <!-- Le symbole sur fond ivoire, comme sur une carte : noir sur le tapis, il disparaissait -->
          <SuitBadge :suit="contract.declaration" :size="38" />
        </div>
        <p class="mt-1.5 text-base text-mist">
          par <span class="font-semibold text-ivory">{{ nameOf(contract.taker) }}</span>
        </p>
        <!-- Qui a dit quoi, et pas seulement qui a pris : l'historique complet de la donne -->
        <button
          v-if="session.game?.phase === 'playing'"
          type="button"
          class="mt-2 cursor-pointer text-sm text-sage underline underline-offset-4 transition hover:text-mist"
          :aria-expanded="bidsVisible"
          @click="bidsVisible = !bidsVisible"
        >
          {{ bidsVisible ? 'Masquer les enchères' : 'Voir les enchères' }}
        </button>
        <p
          v-if="contract.multiplier > 1"
          class="mt-2 inline-block rounded-full bg-red-card px-3 py-1 text-sm font-bold tracking-wide text-ivory"
        >
          {{ contract.multiplier === 4 ? 'SURCOINCHÉ ×4' : 'COINCHÉ ×2' }}
        </p>
        <!-- L'historique s'ouvre juste en dessous, là où l'on a cliqué -->
        <div v-if="session.game?.phase === 'playing' && bidsVisible" class="relative z-30 mt-3 w-[300px]">
          <BiddingHistory />
        </div>
      </div>
    </div>

    <!-- Dernier pli et plis de la donne, en bas à droite du tapis -->
    <div
      v-if="session.play"
      class="absolute"
      :style="{
        right: px(L.width - (L.felt.x + L.felt.w) + L.rim + Math.round(28 * L.u) + inset),
        bottom: px(L.height - (L.felt.y + L.felt.h) + L.rim + Math.round(22 * L.u)),
      }"
    >
      <div
        class="flex items-start"
        :class="pixel ? 'gap-4' : 'gap-7'"
        :style="{ ...zoomed(L.t), width: px(LAST_BLOCK.w), height: px(LAST_BLOCK.h) }"
      >
        <!-- Largeur fixe : le bloc ne doit pas bouger quand arrive le premier pli -->
        <div class="w-[256px]">
          <!-- At the Arcade, its taller lines close up to the cards: the block keeps its size -->
          <p class="text-sm font-semibold tracking-widest text-sage" :class="pixel ? '' : 'mb-2.5'">
            DERNIER PLI
          </p>
          <!-- En croix : chaque carte à la place de celui qui l'a jouée -->
          <LastTrickCross v-if="session.lastTrick" :trick="session.lastTrick" :width="80" />
          <p v-else class="flex h-[238px] items-center text-base text-sage">aucun pli joué</p>
          <p class="text-base text-mist" :class="pixel ? '' : 'mt-1.5 h-6'">
            <template v-if="session.lastTrick">
              pris par <span class="font-semibold text-gold">{{ nameOf(session.lastTrick.winner) }}</span>
            </template>
          </p>
        </div>
        <div>
          <p class="mb-1.5 text-sm font-semibold tracking-widest text-sage">PLIS</p>
          <div
            v-for="t in teams"
            :key="t.label"
            class="flex h-10 items-center"
            :class="pixel ? 'gap-2' : 'gap-3'"
          >
            <span class="text-base font-semibold" :class="[t.color, pixel ? 'w-16' : 'w-12']">{{
              t.label
            }}</span>
            <span class="w-6 text-right font-display text-3xl leading-none tabular-nums" :class="t.color">{{
              t.count
            }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- My partner, above the felt: their hand cut by the header, their name under it -->
    <BackFan
      class="absolute"
      :style="partnerFan"
      seat="top"
      :remaining="remaining(around.top)"
      :width="L.fanW"
      :step="L.fanStep"
    />
    <div class="absolute -translate-x-1/2" :style="{ left: '50%', top: px(L.partnerChipY) }">
      <div :style="zoomed(L.t * 1.35)">
        <PlayerChip
          :player="around.top"
          :dealer="session.game?.dealer === around.top"
          :active="isActive(around.top)"
          :stars="starsOf(around.top)"
          :belote="beloteOf(around.top)"
          :bid="lastBid.get(around.top)"
          large
          :thinking="session.toBid === around.top"
        />
      </div>
    </div>

    <!-- Adversaires, de part et d'autre du tapis : leur main coupée par le bord de l'écran, leur nom dessous -->
    <template v-for="side in ['left', 'right'] as const" :key="side">
      <BackFan
        class="absolute"
        :style="sideFan(side)"
        :seat="side"
        :remaining="remaining(around[side])"
        :width="L.fanW"
        :step="L.fanStep"
      />
      <div
        class="absolute -translate-x-1/2"
        :style="{
          left: px(side === 'left' ? L.sideX : L.width - L.sideX),
          top: px(sideFanTop + fanLong + Math.round(14 * L.u)),
        }"
      >
        <div :style="zoomed(L.t * 1.35)">
          <PlayerChip
            :player="around[side]"
            :dealer="session.game?.dealer === around[side]"
            :active="isActive(around[side])"
            :stars="starsOf(around[side])"
            :belote="beloteOf(around[side])"
            :bid="lastBid.get(around[side])"
            large
            :thinking="session.toBid === around[side]"
          />
        </div>
      </div>
    </template>

    <!-- The piles of tricks gathered, face down, round the trick's cross -->
    <TrickPile
      v-for="spot in PILE_SPOTS"
      :key="`pile-${spot}`"
      :seat="spot"
      class="absolute"
      :style="{ left: px(pileAt[spot].x), top: px(pileAt[spot].y) }"
      :count="pileOf(spot)?.count ?? 0"
      :width="pileCardW"
      :step="pileStep"
      :label="pileOf(spot)?.ours ? 'Nos plis' : 'Leurs plis'"
    />

    <!--
      La place où l'on attend une carte : la mienne, ou celle du joueur dont c'est le tour.
      Dessinée avant les cartes, pour rester dessous.
    -->
    <span
      v-if="turnSpot"
      class="absolute rounded-xl border-2 border-dashed bg-black/10"
      :class="turnSpot === 'me' ? 'border-gold/70' : 'border-ivory/35'"
      :style="{ ...trickPos[turnSpot], width: px(L.trickW), height: px(Math.round(L.trickW * 1.44)) }"
    ></span>

    <!-- Where each card of the trick lands, marked in development for the decor's checks -->
    <template v-if="DEV">
      <span
        v-for="spot in spots"
        :key="`spot-${spot}`"
        data-trick-spot
        class="invisible absolute"
        :style="{ ...trickPos[spot], width: px(L.trickW), height: px(Math.round(L.trickW * 1.44)) }"
      ></span>
    </template>
    <!-- Le pli : chaque carte arrive de son joueur, et le pli part vers qui le remporte -->
    <template v-for="spot in spots" :key="spot">
      <Transition
        :css="false"
        @enter="(el, done) => motion.enter(spot)(el, done)"
        @leave="(el, done) => motion.leave(spot)(el, done)"
      >
        <div
          v-if="trickAt[spot]"
          :key="trickAt[spot]"
          class="absolute transform-3d"
          :style="{ ...trickPos[spot], zIndex: 10 + (trickOrder[spot] ?? 0) }"
        >
          <PlayingCard
            class="backface-hidden"
            :card="trickAt[spot]!"
            :width="L.trickW"
            :winner="trickAt[spot] === trickWinnerCard"
          />
          <!-- Its back, the other face: a gathered trick turns over on its way to its pile -->
          <CardBack
            v-if="trickWinnerCard"
            class="absolute inset-0 rotate-y-180 backface-hidden"
            :width="L.trickW"
          />
        </div>
      </Transition>
    </template>

    <!-- Moi, entre le tapis et ma main -->
    <div
      class="absolute flex -translate-x-1/2 -translate-y-1/2 items-center"
      :style="{ left: '50%', top: px(L.meY) }"
    >
      <div class="flex items-center gap-3" :style="zoomed(L.t * 1.35)">
        <PlayerChip
          :player="me"
          :dealer="session.game?.dealer === me"
          :active="isActive(me)"
          :stars="starsOf(me)"
          :belote="beloteOf(me)"
          :bid="session.myBidTurn ? undefined : lastBid.get(me)"
          bid-beside
          large
          me
        />
        <span v-if="session.myPlayTurn" class="text-sm font-semibold text-gold">à toi de jouer</span>
        <span v-else-if="session.myBidTurn" class="text-sm font-semibold text-gold">à toi de parler</span>
      </div>
    </div>

    <!--
      L'historique des enchères, en haut à gauche du tapis : à la place où le contrat
      s'affichera, et d'où il se rouvre pendant le jeu.
    -->
    <div
      v-if="session.game?.phase === 'bidding'"
      class="absolute z-30"
      :style="{
        left: px(L.felt.x + L.rim + Math.round(28 * L.u) + inset),
        top: px(L.felt.y + L.rim + Math.round(24 * L.u)),
      }"
    >
      <div :style="{ ...zoomed(L.t, READING_PIXEL), width: px(HISTORY_WIDTH) }">
        <BiddingHistory :max-height="historyHeight" />
      </div>
    </div>

    <!-- Coincher, hors du panneau d'enchères : toujours sous la main, sans attendre son tour -->
    <div
      class="absolute z-40 -translate-y-1/2"
      :style="{ left: `calc(50% + ${Math.round((pixel ? 270 : 190) * L.t)}px)`, top: px(L.meY) }"
    >
      <!-- Le zoom sur un conteneur intérieur : posé sur le bloc positionné, il décalait aussi sa place -->
      <div :style="zoomed(L.t * 1.1)">
        <CoincheButton compact />
      </div>
    </div>

    <!-- Ma main, tenue en main : coupée par le bas de l'écran -->
    <div data-testid="main" class="absolute inset-x-0 bottom-0" :style="{ height: px(L.handVisible) }">
      <div
        v-for="c in hand"
        :key="c.card"
        class="absolute top-0 transition-transform duration-150"
        :style="{
          left: px(c.left),
          transform: hovered === c.card ? `translateY(-${lift}px)` : undefined,
          zIndex: hovered === c.card ? 30 : 1,
        }"
        @mouseenter="hovered = c.card"
        @mouseleave="hovered = null"
      >
        <PlayingCard
          :card="c.card"
          :width="L.cardW"
          :dimmed="session.myPlayTurn && !canPlay(c.card)"
          :trump="isTrump(c.card)"
          :clickable="canPlay(c.card)"
          @select="session.playTheCard($event)"
        />
        <!--
          BEL-2 : l'annonce est un geste volontaire. Sans ce clic, la belote est perdue.
          Le bouton reste dans la bande visible de la carte : en haut à droite, la carte
          suivante de l'éventail le recouvrait.
        -->
        <button
          v-if="canPlay(c.card) && session.beloteCards.includes(c.card)"
          type="button"
          :aria-label="`Jouer en annonçant : ${session.beloteLabel}`"
          :title="`Jouer en annonçant : ${session.beloteLabel}`"
          class="absolute left-0 flex cursor-pointer justify-center"
          :style="{ width: px(L.handStep), top: px(L.handVisible - Math.round(52 * L.t)) }"
          @click.stop="session.playTheCard(c.card, true)"
        >
          <span
            class="flex h-8 items-center rounded-full border-2 border-felt bg-gold px-3 text-sm font-bold text-felt shadow-md transition hover:brightness-110"
            :style="zoomed(L.t)"
            >{{ session.beloteLabel }}</span
          >
        </button>
      </div>
    </div>
  </div>
</template>
