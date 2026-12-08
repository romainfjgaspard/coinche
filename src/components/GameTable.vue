<script setup lang="ts">
/**
 * La table vue par le joueur : lui en bas, son partenaire en face,
 * les adversaires sur les côtés. Le tapis et les cartes suivent la maquette.
 */
import { computed, ref } from 'vue'
import PlayingCard from './PlayingCard.vue'
import type { Card } from '../game/cards'
import CardBack from './CardBack.vue'
import PlayerChip from './PlayerChip.vue'
import QuitGame from './QuitGame.vue'
import BiddingHistory from './BiddingHistory.vue'
import LastTrickCross from './LastTrickCross.vue'
import TrickPile from './TrickPile.vue'
import { useTableState } from '../composables/useTableState'
import { useTableLayout } from '../composables/useTableLayout'
import { usePixelUi } from '../composables/pixelUi'
import { type PileTop, type Vector, useTrickMotion } from '../composables/useTrickMotion'
import type { Spot } from '../composables/useTableState'
import { nameOf } from '../stores/roster'
import SuitBadge from './SuitBadge.vue'
import ModalDialog from './ModalDialog.vue'
import DecorButton from './DecorButton.vue'
import TableSurface from './TableSurface.vue'
import { useDecor } from '../stores/decor'
import { useStrike } from '../stores/strike'
import { useCoincheStrikes } from '../composables/useCoincheStrikes'
import type { AmbianceScene, Box } from '../decor/tableScene'
import { pileCardAt, pileExtent, pileTilt } from '../decor/handsPiles'

const emit = defineEmits<{ stats: []; rules: [] }>()
/** The header's score, smaller past 1000, and in a wider title font (`--ambiance-font-width`). */
const scoreSize = computed(() =>
  Math.max(...(session.game?.scores ?? [0, 0])) >= 1000
    ? 'text-[length:calc(25px/var(--ambiance-font-width))]'
    : 'text-[length:calc(30px/var(--ambiance-font-width))]',
)
/** Toucher le contrat rouvre l'historique complet des enchères de la donne. */
const bidsVisible = ref(false)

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
  lastBid,
  beloteOf,
  ambianceFacts,
  spotOf,
  piles,
  lastPileSpot,
} = useTableState()
const decor = useDecor()
/** The coinche strikes the table when one arrives (docs/DECOR.md). */
const strike = useStrike()
useCoincheStrikes(spotOf)

/** Dos des cartes des autres joueurs : à moitié sortis de l'écran, comme tenus hors champ. */
const BACK = 30
const BACK_H = Math.round(BACK * 1.44)

/**
 * Ma main, comme sur PC : de grandes cartes, coupées par le bas de l'écran comme
 * tenues en main. On n'en voit que le haut, où sont les index ; les petites cartes
 * entières d'avant se lisaient mal. Près d'un tiers de la largeur par carte, et le pas se
 * resserre pour que les huit tiennent.
 */
const L = useTableLayout()
/** At the Arcade, its wide letters: the header writes the deal as at 359 px, « D5 · 1000 ». */
const pixel = usePixelUi()
/** The deal and the game played, written whole: the tooltip of a line cut short. */
const dealLine = computed(
  () =>
    `Donne ${session.game?.dealNumber ?? 0} · ${session.game?.target ?? 1000}${session.game?.blitz ? ' · blitz' : ''}`,
)
/**
 * La largeur de la colonne, pas celle de la fenêtre : entre 448 et 1024 px (tablette,
 * téléphone en paysage), la table reste dans sa colonne `max-w-md`, et les dernières
 * cartes, placées sur toute la fenêtre, sortaient de l'écran.
 */
const width = computed(() => Math.min(L.value.width, 448))
const handCardWidth = computed(() => Math.min(132, Math.round(width.value * 0.33)))
const visibleMain = computed(() => Math.round(handCardWidth.value * 1.44 * 0.58))
const hand = computed(() => {
  const n = session.sortedHand.length
  const step = Math.min(
    handCardWidth.value - 10,
    (width.value - 16 - handCardWidth.value) / Math.max(1, n - 1),
  )
  const total = handCardWidth.value + Math.max(0, n - 1) * step
  const x0 = Math.round(width.value / 2 - total / 2)
  return { step, cards: session.sortedHand.map((card, i) => ({ card, left: Math.round(x0 + i * step) })) }
})
/**
 * Roi et Dame d'atout sont voisins dans la main triée : leurs deux boutons « Belote »
 * se chevauchaient. Celui de gauche monte d'un cran.
 */
function beloteLift(card: Card): number {
  const withBelote = session.sortedHand.filter((x) => session.beloteCards.includes(x))
  return 30 * (withBelote.length - 1 - withBelote.indexOf(card))
}

/**
 * La table épurée, à la manière des applis de cartes : le tapis bord à bord, les mains
 * des autres à moitié hors de l'écran, le dernier pli en vignette dans un coin. Toute la
 * place va au pli en cours — le rebord de bois, les dos entiers et le dernier pli en grand
 * en prenaient la moitié.
 */
/** Le haut de la zone du pli : sous la pastille de mon partenaire. */
const TRICK_TOP = 122
/** Le bas de la zone du pli : juste au-dessus de ma pastille. */
const trickFloor = computed(() => visibleMain.value + 50)

/** Les cartes de côté mordent à peine sur celles du haut et du bas : les index restent lisibles. */
const SIDE_OVERLAP = 0.05
/** Les cartes du haut et du bas, l'une au-dessus de l'autre, se chevauchent à peine. */
const STACK = 1.92
/** La vignette du dernier pli (libellé et croix de cartes de 34 px), posée au-dessus de ma pastille. */
const LAST_TRICK_H = 128
const LAST_TRICK_GAP = 46
/** Aussi grandes que le permettent la largeur de l'écran et la hauteur libre. */
const cardWidth = computed(() => {
  const free = L.value.height - TRICK_TOP - trickFloor.value
  const byHeight = free / (1.44 * STACK)
  const byWidth = (width.value - 20) / (3 - 2 * SIDE_OVERLAP)
  // La carte de gauche s'arrête au-dessus de la vignette du dernier pli, le pli remonté
  // au plus haut (`trickBox`) : sur un petit écran (iPhone SE), elle la recouvrait.
  const byLastTrick = (lastTrickTop.value - 4 - TRICK_TOP) / ((1.44 * (STACK + 1)) / 2)
  return Math.round(Math.max(54, Math.min(132, byHeight, byWidth, byLastTrick)))
})
/** Le haut de la vignette du dernier pli. */
const lastTrickTop = computed(() => L.value.height - visibleMain.value - LAST_TRICK_GAP - LAST_TRICK_H)
const cardHeight = computed(() => Math.round(cardWidth.value * 1.44))
const trickBox = computed(() => {
  const w = Math.round(cardWidth.value * (3 - 2 * SIDE_OVERLAP))
  const h = Math.round(cardHeight.value * STACK)
  // Centré dans la hauteur libre, entre mon partenaire et ma pastille.
  const free = L.value.height - TRICK_TOP - trickFloor.value
  // … mais remonté s'il le faut, pour que la carte de gauche ne couvre pas le dernier pli.
  const highest = lastTrickTop.value - 4 - h / 2 - cardHeight.value / 2 - TRICK_TOP
  const top = TRICK_TOP + Math.max(0, Math.round(Math.min((free - h) / 2, highest)))
  return { w, h, top, left: Math.round(width.value / 2 - w / 2) }
})
const currentTrick = computed(() => ({
  width: `${trickBox.value.w}px`,
  height: `${trickBox.value.h}px`,
  top: `${trickBox.value.top}px`,
}))
/** Le milieu vertical du pli, où se tiennent les mains des adversaires. */
const middle = computed(() => trickBox.value.top + trickBox.value.h / 2)
/** Le nom des adversaires, au-dessus de leur main, sans mordre sur la carte de côté. */
const sideChipTop = computed(() =>
  Math.round(Math.min(middle.value - backsLength(8) / 2, middle.value - cardHeight.value / 2) - 40),
)
/** Hauteur d'une main de côté : les dos se recouvrent, on n'en voit qu'une bande. */
function backsLength(n: number): number {
  return BACK + Math.max(0, n - 1) * 12
}

/** Le centre de chaque carte du pli, dans le cadre du pli. */
const trickCenters = computed<Record<Spot, Vector>>(() => {
  const { w, h } = trickBox.value
  const cw = cardWidth.value
  const ch = cardHeight.value
  return {
    top: { x: w / 2, y: ch / 2 },
    me: { x: w / 2, y: h - ch / 2 },
    left: { x: cw / 2, y: h / 2 },
    right: { x: w - cw / 2, y: h / 2 },
  }
})
const trickStyle = (spot: Spot) => {
  const c = trickCenters.value[spot]
  return {
    left: `${Math.round(c.x - cardWidth.value / 2)}px`,
    top: `${Math.round(c.y - cardHeight.value / 2)}px`,
    zIndex: 10 + (trickOrder.value[spot] ?? 0),
  }
}
/** D'où vient chaque carte : la main de son joueur, dans le même repère que le pli. */
const origins = computed<Record<Spot, Vector>>(() => {
  const { left, top } = trickBox.value
  const c = trickCenters.value
  return {
    me: { x: 0, y: L.value.height - visibleMain.value / 2 - (top + c.me.y) },
    top: { x: 0, y: 40 - (top + c.top.y) },
    left: { x: -10 - (left + c.left.x), y: 0 },
    right: { x: width.value + 10 - (left + c.right.x), y: 0 },
  }
})
const spots: Spot[] = ['top', 'left', 'right', 'me']

/**
 * The piles of tricks gathered (docs/DECOR.md), face down, one per team at a fixed place:
 * ours on the right, over the tricks' count; theirs over the left opponent's name. A box
 * each, always the same, that holds a whole deal's tricks: a pile grows inside it.
 */
type PileSpot = 'me' | 'left'
const PILE_SPOTS: readonly PileSpot[] = ['me', 'left']
const isPileSpot = (s: Spot): s is PileSpot => (PILE_SPOTS as readonly Spot[]).includes(s)
const PILE_CARD = 24
const PILE_STEP = { x: 3, y: -3 }
const pileCard = { w: PILE_CARD, h: Math.round(PILE_CARD * 1.44) }
const pileBox = pileExtent(pileCard, PILE_STEP, 8)
/** The tricks' count, over my name: its height. */
const COUNT_H = 46
/** Under the contract, on the right of the header. */
const UNDER_CONTRACT = 102
const pileAt = computed<Record<PileSpot, Vector>>(() => {
  const W = width.value
  return {
    me: { x: W - 12 - pileBox.w, y: L.value.height - visibleMain.value - 50 - COUNT_H - 4 - pileBox.h },
    left: { x: 8, y: Math.max(UNDER_CONTRACT, sideChipTop.value - 6 - pileBox.h) },
  }
})
const pileShown = computed(() =>
  piles.value.map((p) => ({ ...p, count: p.count - (motion.landing.value === p.spot ? 1 : 0) })),
)
/** The top of the pile a gathered trick goes to, in the trick's frame. */
function gatherTo(): PileTop | null {
  const spot = lastPileSpot()
  const pile = piles.value.find((p) => p.spot === spot)
  if (!spot || !pile || !isPileSpot(spot)) return null
  const at = pileCardAt(PILE_STEP, 8, pile.count - 1)
  const box = pileAt.value[spot]
  return {
    spot,
    center: {
      x: box.x + at.x + pileCard.w / 2 - trickBox.value.left,
      y: box.y + at.y + pileCard.h / 2 - trickBox.value.top,
    },
    scale: PILE_CARD / cardWidth.value,
    tilt: pileTilt(pile.count - 1),
  }
}
const motion = useTrickMotion({ origins, centers: trickCenters, gatherTo })
const DEV = import.meta.env.DEV

/**
 * The free places of the felt for the ambiance's objects (docs/DECOR.md), in the felt's
 * frame (it starts under the header), the same in every ambiance: the score's frame at
 * the top left, facing the contract; each player's object by their name (my partner's
 * right of theirs, under the contract; the side ones over theirs, the trick's cards
 * starting right under them; mine over my name, under my card of the trick); the
 * stake under the contract; each side's stacks over its pile; a tuft of leaves at each
 * side's edge. Nothing more: a small screen keeps only these. A glass stands as big as on the PC wherever it fits.
 */
const HEADER = 56
/** A tuft of leaves at the edge of the phone: how far it bites into the felt, how high it is. */
const TUFT = { w: 44, h: 80 }
const ambianceScene = computed<AmbianceScene>(() => {
  const W = width.value
  const box = (x: number, y: number, w: number, h: number): Box => ({ x, y: y - HEADER, w, h })
  /** The column left of the trick's top and bottom cards. */
  const leftColRight = W / 2 - cardWidth.value / 2 - 6
  const piled = pileAt.value
  const namesTop = sideChipTop.value - 4
  /** Under the right opponent's card of the trick, and over our pile. */
  const sideCardsBottom = trickBox.value.top + trickCenters.value.right.y + cardHeight.value / 2 + 6
  const ourPileTop = piled.me.y - 6
  /** Under my card of the trick, and over my name, whose line starts at the foot of the tricks' count. */
  const myCardBottom = trickBox.value.top + trickCenters.value.me.y + cardHeight.value / 2 + 4
  const nameTop = L.value.height - visibleMain.value - 50 - 2
  /** A glass, 36 px wide on its coaster, 58 high. */
  const glass = { w: 44, h: 60 }
  /**
   * My partner's name, at the middle of the top: their object right of it and of their
   * word (« Coinche »), under the contract.
   */
  const partnerRight = W / 2 + 60
  const sideGlassTop = Math.max(UNDER_CONTRACT, namesTop - glass.h)
  const sideGlassH = Math.min(glass.h, namesTop - sideGlassTop)
  const board = box(6, 62, leftColRight - 6, piled.left.y - 6 - 62)
  return {
    facts: ambianceFacts.value,
    spots: {
      unit: 1,
      // The Poker's score, its two sides' stacks, in the score's frame, ours above.
      sides: [
        { ...board, h: board.h / 2 },
        { ...board, y: board.y + board.h / 2, h: board.h / 2 },
      ],
      // Under the contract, where my partner's object stands in the other ambiances.
      pot: box(partnerRight, UNDER_CONTRACT, W - 6 - partnerRight, sideGlassTop - 6 - UNDER_CONTRACT),
      board,
      free: [],
      // A tuft of leaves on each side, at mid-height, between the side opponents' card of the
      // trick and the last trick: entering from the edge, it bites a finger into the felt.
      margins: [
        {
          box: box(0, sideCardsBottom, TUFT.w, Math.min(TUFT.h, lastTrickTop.value - 4 - sideCardsBottom)),
          from: 'left',
        },
        {
          box: box(W - TUFT.w, sideCardsBottom, TUFT.w, Math.min(TUFT.h, ourPileTop - sideCardsBottom)),
          from: 'right',
        },
      ],
      beside: {},
      piles: {
        me: box(piled.me.x, piled.me.y, pileBox.w, pileBox.h),
        left: box(piled.left.x, piled.left.y, pileBox.w, pileBox.h),
      },
      seats: {
        top: box(partnerRight, UNDER_CONTRACT, glass.w, glass.h),
        left: box(
          8 + pileBox.w + 6,
          sideGlassTop,
          Math.min(glass.w, leftColRight - 14 - pileBox.w),
          sideGlassH,
        ),
        right: box(W - 6 - glass.w, sideGlassTop, glass.w, sideGlassH),
        // Over my name, under my card of the trick, between the last trick and our pile.
        me: box(leftColRight + 6, myCardBottom, piled.me.x - 6 - leftColRight - 6, nameTop - myCardBottom),
      },
    },
  }
})

/** Le dernier pli, en vignette ; une touche l'agrandit. */
const lastTrickOpen = ref(false)
const playing = computed(() => session.game?.phase !== 'bidding')
</script>

<template>
  <div class="relative h-full overflow-hidden bg-table text-ivory">
    <TableSurface
      shape="phone"
      :scene="decor.kit || strike.current ? ambianceScene : undefined"
      :strike="strike.current"
    />

    <!-- Bandeau : donne, scores -->
    <!-- Four round icons on the right, a notch closer: the header holds at 360 px -->
    <header class="absolute inset-x-0 top-0 z-30 flex h-14 items-center gap-1.5 bg-felt-dark px-3">
      <QuitGame />
      <!-- Le numéro de donne passe au-dessus des scores : à gauche, la place va à « Quitter » -->
      <div class="flex min-w-0 grow flex-col items-center">
        <!--
          La donne, et la partie jouée : en combien de points, en blitz ou non. Sur une ligne.
          In the Arcade's wide letters a blitz game's line is cut short, whole in its tooltip.
        -->
        <span
          class="text-[10px] font-medium whitespace-nowrap text-sage"
          :class="pixel ? 'max-w-full truncate' : ''"
          :title="pixel ? dealLine : undefined"
        >
          <span :class="pixel ? 'hidden' : 'max-[359px]:hidden'">DONNE </span
          ><span :class="pixel ? '' : 'min-[360px]:hidden'">D</span>{{ session.game?.dealNumber ?? 0 }} ·
          {{ session.game?.target ?? 1000 }}<span v-if="session.game?.blitz" class="text-gold"> · BLITZ</span>
        </span>
        <!--
        Les scores en grand, dans les couleurs des équipes (or pour nous, bleu pour eux) :
        les mots « Nous » et « Eux » prenaient la place, et à 1000 points les boutons
        de droite sortaient de l'écran. Un cran plus petits au-delà de 999.
      -->
        <div class="flex items-baseline justify-center gap-2">
          <span class="font-display leading-none text-gold" :class="scoreSize" title="Nous">
            {{ session.game?.scores[session.myTeam] ?? 0 }}
          </span>
          <span class="text-sm text-dusk">·</span>
          <span class="font-display leading-none text-them" :class="scoreSize" title="Eux">
            {{ session.game?.scores[session.myTeam === 0 ? 1 : 0] ?? 0 }}
          </span>
        </div>
      </div>
      <!-- La pause, en icône comme les règles : il n'y avait pas la place d'un mot de plus -->
      <button
        v-if="session.canPause && !session.pause"
        type="button"
        class="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 text-mist"
        aria-label="Mettre en pause"
        title="Mettre en pause"
        :disabled="session.busy"
        @click="session.togglePause()"
      >
        <svg viewBox="0 0 10 12" class="h-3 w-2.5" fill="currentColor" aria-hidden="true">
          <rect x="1" y="1" width="2.6" height="10" rx="0.8" />
          <rect x="6.4" y="1" width="2.6" height="10" rx="0.8" />
        </svg>
      </button>
      <!-- The table's decor, as a brush: one more word does not fit at 360 px -->
      <DecorButton look="icon" />
      <!-- Les règles en « ? » : à 360 px, un bouton de plus en toutes lettres ne tenait pas -->
      <button
        type="button"
        class="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 text-[15px] font-bold text-mist"
        aria-label="Les règles"
        title="Les règles"
        @click="emit('rules')"
      >
        ?
      </button>
      <!-- The stats as an icon too, since the decor's brush took the room of a word -->
      <button
        type="button"
        class="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 text-mist"
        aria-label="Stats"
        title="Les statistiques"
        @click="emit('stats')"
      >
        <svg viewBox="0 0 16 16" class="size-4" fill="currentColor" aria-hidden="true">
          <rect x="2" y="8.5" width="3" height="5.5" rx="0.8" />
          <rect x="6.5" y="2" width="3" height="12" rx="0.8" />
          <rect x="11" y="5.5" width="3" height="8.5" rx="0.8" />
        </svg>
      </button>
    </header>

    <!-- Contrat en cours, discret, en haut à droite : toucher rouvre l'historique des enchères -->
    <button
      v-if="contract"
      type="button"
      class="absolute top-[62px] right-2 z-20 flex max-w-[156px] cursor-pointer items-center gap-1.5 rounded-full border border-gold/50 bg-felt-dark/85 py-0.5 pr-3 pl-0.5"
      aria-label="Voir l'historique des enchères"
      @click="bidsVisible = true"
    >
      <SuitBadge :suit="contract.declaration" :size="30" />
      <span class="text-[17px] font-bold text-gold">{{ contractLabel }}</span>
      <span
        v-if="contract.multiplier > 1"
        class="rounded-full bg-red-card px-1.5 text-[10px] font-bold text-ivory"
        >×{{ contract.multiplier }}</span
      >
      <span class="truncate text-[13px] text-mist">{{ nameOf(contract.taker) }}</span>
    </button>

    <!-- L'historique des enchères, par-dessus la table, jusqu'à ce qu'on le ferme -->
    <ModalDialog v-if="bidsVisible && contract" @close="bidsVisible = false">
      <BiddingHistory />
    </ModalDialog>

    <!-- Partenaire, en face : ses cartes dépassent à peine sous le bandeau -->
    <div class="absolute inset-x-0 flex justify-center" :style="{ top: `${56 - Math.round(BACK_H / 2)}px` }">
      <CardBack
        v-for="i in remaining(around.top)"
        :key="i"
        :width="BACK"
        seat="top"
        :style="{ marginLeft: i === 1 ? '0' : '-16px' }"
      />
    </div>
    <div class="absolute inset-x-0 top-[80px] z-10 flex justify-center">
      <PlayerChip
        :player="around.top"
        :dealer="session.game?.dealer === around.top"
        :active="session.toPlay === around.top || session.toBid === around.top"
        :stars="starsOf(around.top)"
        :belote="beloteOf(around.top)"
        :bid="lastBid.get(around.top)"
      />
    </div>

    <!-- Adversaires : leurs cartes à moitié hors de l'écran, leur nom juste au-dessus -->
    <template v-for="side in ['left', 'right'] as const" :key="side">
      <div
        class="absolute flex flex-col"
        :style="{
          [side]: `${-Math.round(BACK_H / 2)}px`,
          top: `${Math.round(middle - backsLength(remaining(around[side])) / 2)}px`,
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
        class="absolute z-10 flex flex-col gap-1"
        :class="side === 'left' ? 'items-start' : 'items-end'"
        :style="{ [side]: '6px', top: `${sideChipTop}px` }"
      >
        <PlayerChip
          :player="around[side]"
          :dealer="session.game?.dealer === around[side]"
          :active="session.toPlay === around[side] || session.toBid === around[side]"
          :stars="starsOf(around[side])"
          :belote="beloteOf(around[side])"
          :bid="lastBid.get(around[side])"
        />
      </div>
    </template>

    <!-- Le pli en cours : chaque carte arrive de son joueur, le pli part vers qui le remporte -->
    <div class="absolute left-1/2 -translate-x-1/2" :style="currentTrick">
      <!-- Where each card of the trick lands, marked in development for the decor's checks -->
      <template v-if="DEV">
        <span
          v-for="spot in spots"
          :key="`spot-${spot}`"
          data-trick-spot
          class="invisible absolute"
          :style="{ ...trickStyle(spot), width: `${cardWidth}px`, height: `${cardHeight}px` }"
        ></span>
      </template>
      <!-- La place où l'on attend une carte : la mienne, ou celle du joueur dont c'est le tour -->
      <span
        v-if="turnSpot"
        class="absolute block rounded-lg border-2 border-dashed bg-black/10"
        :class="turnSpot === 'me' ? 'border-gold/70' : 'border-ivory/35'"
        :style="{ ...trickStyle(turnSpot), zIndex: 1, width: `${cardWidth}px`, height: `${cardHeight}px` }"
      ></span>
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
            :style="trickStyle(spot)"
          >
            <PlayingCard
              class="backface-hidden"
              :card="trickAt[spot]!"
              :width="cardWidth"
              :winner="trickAt[spot] === trickWinnerCard"
            />
            <!-- Its back, the other face: a gathered trick turns over on its way to its pile -->
            <CardBack
              v-if="trickWinnerCard"
              class="absolute inset-0 rotate-y-180 backface-hidden"
              :width="cardWidth"
            />
          </div>
        </Transition>
      </template>
    </div>

    <!-- The piles of tricks gathered, face down, in front of their first taker -->
    <TrickPile
      v-for="spot in PILE_SPOTS"
      :key="`pile-${spot}`"
      :seat="spot"
      class="absolute"
      :style="{ left: `${pileAt[spot].x}px`, top: `${pileAt[spot].y}px` }"
      :count="pileShown.find((p) => p.spot === spot)?.count ?? 0"
      :width="PILE_CARD"
      :step="PILE_STEP"
      :label="pileShown.find((p) => p.spot === spot)?.ours ? 'Nos plis' : 'Leurs plis'"
    />

    <!-- Le dernier pli en vignette, en bas à gauche : une touche l'agrandit -->
    <button
      v-if="playing && session.lastTrick"
      type="button"
      class="absolute left-2 z-20 flex cursor-pointer flex-col items-start gap-0.5 rounded-lg p-1 transition active:bg-white/10"
      :style="{ bottom: `${visibleMain + LAST_TRICK_GAP}px` }"
      aria-label="Voir le dernier pli"
      @click="lastTrickOpen = true"
    >
      <span class="text-[11px] tracking-widest text-sage">DERNIER PLI</span>
      <LastTrickCross :trick="session.lastTrick" :width="34" />
    </button>
    <ModalDialog v-if="lastTrickOpen && session.lastTrick" title="Dernier pli" @close="lastTrickOpen = false">
      <div class="flex flex-col items-center gap-3">
        <LastTrickCross :trick="session.lastTrick" :width="68" />
        <p class="text-sm text-mist">
          pris par <span class="font-semibold text-gold">{{ nameOf(session.lastTrick.winner) }}</span>
        </p>
      </div>
    </ModalDialog>

    <!-- Les plis de la donne, en bas à droite -->
    <div
      v-if="playing && session.play"
      class="absolute right-3 z-20 flex flex-col items-end gap-0.5"
      :style="{ bottom: `${visibleMain + 50}px` }"
    >
      <span class="text-[11px] tracking-widest text-sage">PLIS</span>
      <span class="flex items-baseline gap-1.5 font-display text-[26px] leading-none tabular-nums">
        <span class="text-gold" title="Nous">{{ session.trickCounts[session.myTeam] }}</span>
        <span class="text-xs text-dusk">·</span>
        <span class="text-them" title="Eux">{{ session.trickCounts[session.myTeam === 0 ? 1 : 0] }}</span>
      </span>
    </div>

    <!-- Moi, entre le tapis et ma main -->
    <div
      class="absolute inset-x-0 flex items-center justify-center gap-2"
      :style="{ bottom: `${visibleMain + 10}px` }"
    >
      <PlayerChip
        :player="me"
        :dealer="session.game?.dealer === me"
        :active="session.myPlayTurn"
        :stars="starsOf(me)"
        :belote="beloteOf(me)"
        :bid="lastBid.get(me)"
        bid-beside
        me
      />
      <span v-if="session.myPlayTurn" class="text-[15px] font-semibold text-gold">à toi de jouer</span>
    </div>

    <!-- Ma main, tenue en main : coupée par le bas de l'écran -->
    <div data-testid="main" class="absolute inset-x-0 bottom-0" :style="{ height: `${visibleMain}px` }">
      <div v-for="c in hand.cards" :key="c.card" class="absolute top-0" :style="{ left: `${c.left}px` }">
        <PlayingCard
          :card="c.card"
          :width="handCardWidth"
          :dimmed="session.myPlayTurn && !canPlay(c.card)"
          :trump="isTrump(c.card)"
          :clickable="canPlay(c.card)"
          @select="session.playTheCard($event)"
        />
        <!--
          BEL-2 : l'annonce est un geste volontaire. Sans ce clic, la belote est perdue.
          Le bouton reste dans la partie visible de la carte, comme sur PC.
        -->
        <button
          v-if="canPlay(c.card) && session.beloteCards.includes(c.card)"
          type="button"
          :aria-label="`Jouer en annonçant : ${session.beloteLabel}`"
          :title="`Jouer en annonçant : ${session.beloteLabel}`"
          class="absolute left-0 z-20 flex cursor-pointer justify-center"
          :style="{ width: `${hand.step}px`, top: `${visibleMain - 34 - beloteLift(c.card)}px` }"
          @click.stop="session.playTheCard(c.card, true)"
        >
          <span
            class="flex h-7 items-center rounded-full border-2 border-felt bg-gold px-2 text-xs font-bold whitespace-nowrap text-felt shadow-md"
            >{{ session.beloteLabel }}</span
          >
        </button>
      </div>
    </div>
  </div>
</template>
