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
import PlayingCard from './PlayingCard.vue'
import CardBack from './CardBack.vue'
import PlayerChip from './PlayerChip.vue'
import QuitGame from './QuitGame.vue'
import DecorButton from './DecorButton.vue'
import CoincheButton from './CoincheButton.vue'
import BiddingHistory from './BiddingHistory.vue'
import LastTrickCross from './LastTrickCross.vue'

import { nameOf } from '../stores/roster'
import type { Card } from '../game/cards'
import { type Spot, useTableState } from '../composables/useTableState'
import { useTableLayout } from '../composables/useTableLayout'
import { type Vector, useTrickMotion } from '../composables/useTrickMotion'
import SuitBadge from './SuitBadge.vue'
import TableSurface from './TableSurface.vue'
import { useDecor } from '../stores/decor'
import { useStrike } from '../stores/strike'
import { useCoincheStrikes } from '../composables/useCoincheStrikes'
import type { AmbianceScene, Box } from '../decor/tableScene'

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
} = useTableState()
const L = useTableLayout()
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

/** D'où vient chaque carte : de la main de son joueur, autour du tapis. */
const origins = computed<Record<Spot, Vector>>(() => {
  const c = trickCenters.value
  const l = L.value
  return {
    me: { x: 0, y: l.height - l.handVisible / 2 - c.me.y },
    top: { x: 0, y: l.partnerY + Math.round(l.backW * 0.72) - c.top.y },
    left: { x: l.sideX - c.left.x, y: 0 },
    right: { x: l.width - l.sideX - c.right.x, y: 0 },
  }
})
const motion = useTrickMotion(origins, trickCenters)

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
 * The free places of the felt for the ambiance's objects (docs/DECOR.md), inside its rim:
 * around the trick's cross, clear of the contract (top left), the last trick and the
 * tricks won (bottom right), the bidding panel in the middle, and a place in front of each
 * player.
 */
const ambianceScene = computed<AmbianceScene>(() => {
  const l = L.value
  const u = l.u
  const fw = l.felt.w - 2 * l.rim
  const fh = l.felt.h - 2 * l.rim
  const tw = l.trickW
  const th = Math.round(tw * 1.44)
  const cx = fw / 2
  const cy = fh / 2
  const crossLeft = cx - Math.round(tw * 1.06) - tw / 2
  const crossRight = cx + Math.round(tw * 1.06) + tw / 2
  const edge = 28 * u + inset.value
  const box = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h })
  const column = crossLeft - 20 * u - edge
  /** Under the contract (and the bidding history, as tall as four rounds of bids). */
  const underContract = 24 * u + 300 * l.t
  const lower = fh * 0.66
  /** The bidding panel lies over the middle of the felt, from its top. */
  const panelLeft = cx - 290 * l.t
  const glass = { w: 72 * u, h: 115 * u }
  const topRight = box(crossRight + 20 * u, 24 * u, fw - edge - crossRight - 20 * u, 200 * u)
  /** My glass, at the foot of the felt, clear of the bidding panel too. */
  const mine = box(panelLeft - 10 * u - glass.w, fh - glass.h - 8 * u, glass.w, glass.h)
  const bottomLeft = box(edge, lower, Math.min(column, mine.x - 10 * u - edge), fh - 24 * u - lower)
  /** My side's stacks, at the foot of that corner: the pot takes what is left above them. */
  const stacksTop = fh - 24 * u - 130 * u
  const myStacks = box(edge, stacksTop, bottomLeft.w, 130 * u)
  return {
    facts: ambianceFacts.value,
    spots: {
      unit: u,
      sides: [myStacks, topRight],
      pot: box(edge, underContract, column, stacksTop - underContract),
      board: topRight,
      free: [bottomLeft],
      seats: {
        me: mine,
        // Between the bidding history and the bidding panel, where a taller glass would touch
        // the history on a small screen: the glass across the table stands a little smaller.
        top: box(panelLeft - 70 * u, 2 * u, 60 * u, 88 * u),
        left: box(16 * u, cy + 30 * u, glass.w, glass.h),
        // Standing where a smaller glass stood: it grows upwards, clear of the tricks' count.
        right: box(fw - 16 * u - glass.w, cy + 46 * u - th / 2 - glass.h, glass.w, glass.h),
      },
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
    <header class="absolute inset-x-0 top-0 bg-felt-dark" :style="{ height: px(L.header) }">
      <div class="flex h-16 items-center gap-3 px-8" :style="{ zoom: L.t }">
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
      <div :style="{ zoom: L.t }">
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
      <div class="flex items-start gap-7" :style="{ zoom: L.t }">
        <!-- Largeur fixe : le bloc ne doit pas bouger quand arrive le premier pli -->
        <div class="w-[256px]">
          <p class="mb-2.5 text-sm font-semibold tracking-widest text-sage">DERNIER PLI</p>
          <!-- En croix : chaque carte à la place de celui qui l'a jouée -->
          <LastTrickCross v-if="session.lastTrick" :trick="session.lastTrick" :width="80" />
          <p v-else class="flex h-[238px] items-center text-base text-sage">aucun pli joué</p>
          <p class="mt-1.5 h-6 text-base text-mist">
            <template v-if="session.lastTrick">
              pris par <span class="font-semibold text-gold">{{ nameOf(session.lastTrick.winner) }}</span>
            </template>
          </p>
        </div>
        <div>
          <p class="mb-1.5 text-sm font-semibold tracking-widest text-sage">PLIS</p>
          <div v-for="t in teams" :key="t.label" class="flex h-10 items-center gap-3">
            <span class="w-12 text-base font-semibold" :class="t.color">{{ t.label }}</span>
            <span class="w-6 text-right font-display text-3xl leading-none tabular-nums" :class="t.color">{{
              t.count
            }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Partenaire, au-dessus du tapis -->
    <div
      class="absolute flex -translate-x-1/2 flex-col items-center"
      :style="{ left: '50%', top: px(L.partnerY), gap: px(Math.round(14 * L.u)) }"
    >
      <div class="flex">
        <CardBack
          v-for="i in remaining(around.top)"
          :key="i"
          :width="L.backW"
          :style="{ marginLeft: i === 1 ? '0' : px(L.backStep - L.backW) }"
        />
      </div>
      <div :style="{ zoom: L.t * 1.35 }">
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

    <!-- Adversaires, de part et d'autre du tapis -->
    <div
      v-for="side in ['left', 'right'] as const"
      :key="side"
      class="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
      :style="{
        left: px(side === 'left' ? L.sideX : L.width - L.sideX),
        top: px(L.felt.y + L.felt.h / 2),
        gap: px(Math.round(14 * L.u)),
      }"
    >
      <div class="flex flex-col">
        <CardBack
          v-for="i in remaining(around[side])"
          :key="i"
          :width="L.backW"
          :seat="side"
          :style="{ marginTop: i === 1 ? '0' : px(L.backStep - L.backW) }"
        />
      </div>
      <div :style="{ zoom: L.t * 1.35 }">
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
          class="absolute"
          :style="{ ...trickPos[spot], zIndex: 10 + (trickOrder[spot] ?? 0) }"
        >
          <PlayingCard :card="trickAt[spot]!" :width="L.trickW" :winner="trickAt[spot] === trickWinnerCard" />
        </div>
      </Transition>
    </template>

    <!-- Moi, entre le tapis et ma main -->
    <div
      class="absolute flex -translate-x-1/2 -translate-y-1/2 items-center"
      :style="{ left: '50%', top: px(L.meY) }"
    >
      <div class="flex items-center gap-3" :style="{ zoom: L.t * 1.35 }">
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
      <div class="w-[300px]" :style="{ zoom: L.t }">
        <BiddingHistory />
      </div>
    </div>

    <!-- Coincher, hors du panneau d'enchères : toujours sous la main, sans attendre son tour -->
    <div
      class="absolute z-40 -translate-y-1/2"
      :style="{ left: `calc(50% + ${Math.round(190 * L.t)}px)`, top: px(L.meY) }"
    >
      <!-- Le zoom sur un conteneur intérieur : posé sur le bloc positionné, il décalait aussi sa place -->
      <div :style="{ zoom: L.t * 1.1 }">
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
            :style="{ zoom: L.t }"
            >{{ session.beloteLabel }}</span
          >
        </button>
      </div>
    </div>
  </div>
</template>
