<script setup lang="ts">
/**
 * A French playing card: indices in the four corners, pips laid out by rank, a picture for
 * the court cards. In a pictured deck (docs/DECOR.md), every card is its picture; in the
 * Arcade deck, its pixels, whose stepped corners no paper or rounded shadow hides: a
 * trump's band, the winner's ring and the veil are laid in its pixels too (`arcadeMarks`).
 * Every size derives from `width`, to serve the hand as well as the trick or the last
 * trick's thumbnails.
 */
import { computed, provide } from 'vue'
import { type Card, rankOf, suitOf } from '../game/cards'
import { RANK_LABEL, cardLabel, courtCrop, courtImage, isRed, pipLayout } from '../game/display'
import type { DeckId } from '../decor/catalog'
import { DECK_PAPER, deckImage } from '../decor/decks'
import { CARD_SIZE, MINI_SIZE, arcadeMarks } from '../decor/arcadeDeck'
import { useDecor } from '../stores/decor'
import { PIXEL_UI } from '../composables/pixelUi'
import SuitIcon from './SuitIcon.vue'

const props = withDefaults(
  defineProps<{
    card: Card
    width?: number
    /** A card that cannot be played for now */
    dimmed?: boolean
    /** A trump, set apart */
    trump?: boolean
    /** The card winning a trick */
    winner?: boolean
    clickable?: boolean
    /** The deck drawn; absent, the table's (a thumbnail of the decor panel gives its own). */
    deck?: DeckId
  }>(),
  { width: 54, dimmed: false, trump: false, winner: false, clickable: false, deck: undefined },
)

const emit = defineEmits<{ select: [card: Card] }>()

/** A card is drawn in its deck, never in the game screen's look (`SuitIcon`). */
provide(PIXEL_UI, false)

const rank = computed(() => rankOf(props.card))
const suit = computed(() => suitOf(props.card))
const ink = computed(() => (isRed(suit.value) ? '#c0392b' : '#1f2937'))
const decor = useDecor()
const deck = computed(() => props.deck ?? decor.shown.deck)
const image = computed(() => courtImage(props.card))
const crop = computed(() => courtCrop(props.card))
const pips = computed(() => pipLayout(rank.value))
/**
 * As a thumbnail (the last trick on a phone), the four indices and the pips no longer fit:
 * their minimum sizes overflowed and the card became unreadable. A mini card is enough, as
 * in the apps: the rank large, a single suit sign.
 */
const mini = computed(() => props.width < 44)
/**
 * The picture of a pictured deck, or the pixels of the Arcade deck. As a thumbnail, small
 * indices would not read: a pip card goes back to the mini card, on the deck's paper, or
 * to the Arcade's own thumbnail; a court card keeps its picture, as in the Classic deck.
 */
const deckPicture = computed(() => deckImage(deck.value, props.card, mini.value))
const paper = computed(() => DECK_PAPER[deck.value] ?? '#ffffff')
const arcade = computed(() => deck.value === 'arcade')

/** On an Arcade card, its grid (that of its thumbnail for a small pip card) and its marks. */
const grid = computed(() => (mini.value && !image.value ? MINI_SIZE : CARD_SIZE))
const marks = computed(() =>
  arcade.value
    ? arcadeMarks(
        { trump: props.trump, winner: props.winner, dimmed: props.dimmed },
        props.width,
        grid.value === MINI_SIZE,
      )
    : [],
)
/** The marks' box, three pixels of the grid beyond the card all round, for the winner's ring. */
const MARGIN = 3
const marksBox = computed(() => {
  const { w, h } = grid.value
  const cell = { x: props.width / w, y: Math.round(props.width * 1.44) / h }
  return {
    viewBox: `${-MARGIN} ${-MARGIN} ${w + 2 * MARGIN} ${h + 2 * MARGIN}`,
    style: {
      left: `${-MARGIN * cell.x}px`,
      top: `${-MARGIN * cell.y}px`,
      width: `${(w + 2 * MARGIN) * cell.x}px`,
      height: `${(h + 2 * MARGIN) * cell.y}px`,
    },
  }
})

const s = computed(() => {
  const w = props.width
  // The central pips clearly outsize the index's, and keep the same size from 7 to 10, as
  // in a real deck: only the ace carries a large sign. 0.18 is the largest that fits the
  // 10, whose middle pips nearly touch the side ones.
  return {
    width: `${w}px`,
    height: `${Math.round(w * 1.44)}px`,
    radius: `${Math.max(3, Math.round(w * 0.08))}px`,
    pad: `${Math.max(2, Math.round(w * 0.04))}px`,
    rankSize: `${Math.max(8, Math.round(w * 0.18))}px`,
    // The paths fill their box, where a font character left room around it: for the same
    // footprint, they are a little smaller.
    indexPip: `${Math.max(5, Math.round(w * 0.1))}px`,
    inset: `${Math.round(w * 0.22)}px`,
    bigPip: `${Math.round(w * 0.36)}px`,
    smallPip: `${Math.round(w * 0.18)}px`,
    band: `${Math.max(2, Math.round(w * 0.03))}px`,
    // An Arcade card's shadow follows its stepped outline.
    dropShadow: `drop-shadow(0 ${Math.max(1, Math.round(w * 0.03))}px ${Math.max(1, Math.round(w * 0.04))}px rgba(0,0,0,.45))`,
    // The winner's halo follows the card's size: a fixed one overflowed the thumbnails.
    shadow: props.winner
      ? `0 0 0 ${Math.max(2, Math.round(w * 0.025))}px #d9a441, 0 0 ${Math.round(w * 0.15)}px ${Math.round(w * 0.03)}px rgba(217,164,65,.55)`
      : `0 0 0 1px rgba(0,0,0,.25), 0 ${Math.max(1, Math.round(w * 0.03))}px ${Math.max(3, Math.round(w * 0.08))}px rgba(0,0,0,.45)`,
  }
})
</script>

<template>
  <component
    :is="clickable ? 'button' : 'div'"
    :type="clickable ? 'button' : undefined"
    :aria-label="clickable ? `Jouer le ${cardLabel(card)}` : cardLabel(card)"
    class="relative block shrink-0 p-0 transition duration-150"
    :class="[clickable ? 'cursor-pointer' : '', arcade ? 'overflow-visible' : 'overflow-hidden']"
    :style="
      arcade
        ? { width: s.width, height: s.height }
        : {
            width: s.width,
            height: s.height,
            borderRadius: s.radius,
            boxShadow: s.shadow,
            backgroundColor: paper,
          }
    "
    data-card
    @click="clickable && emit('select', card)"
  >
    <!-- A pictured deck's card: the whole card, already cut to its proportions -->
    <img
      v-if="deckPicture"
      :src="deckPicture"
      alt=""
      decoding="sync"
      class="absolute inset-0 size-full max-w-none"
      :style="arcade ? { filter: s.dropShadow } : undefined"
      draggable="false"
    />
    <!--
      A Classic court card: the picture carries its own indices (top left, bottom right),
      none are added, two overlapping indices cut into the drawing. The picture draws its
      own card outline and an inner frame 7 to 10 units from the edge: the frame is kept,
      at the same margin on all four sides (courtCrop), and the outline goes, or two edges
      would show one inside the other. The SVGs stretch (preserveAspectRatio="none") to
      the card's proportions, a few percent off, unseen. Synchronous decoding (and the
      court cards preloaded at start): without it, a court card laid on the felt stayed
      blank for a moment.
    -->
    <img
      v-else-if="image"
      :src="image"
      alt=""
      decoding="sync"
      class="absolute max-w-none"
      :style="crop ?? undefined"
      draggable="false"
    />

    <template v-else-if="mini">
      <span
        class="absolute top-[4%] left-[8%] font-bold leading-none tracking-tighter"
        :style="{ fontSize: `${Math.round(width * 0.42)}px`, color: ink }"
        >{{ RANK_LABEL[rank] }}</span
      >
      <SuitIcon
        :suit="suit"
        class="absolute right-[10%] bottom-[8%]"
        :style="{
          width: `${Math.round(width * 0.55)}px`,
          height: `${Math.round(width * 0.55)}px`,
          color: ink,
        }"
      />
    </template>

    <template v-else>
      <!-- Indices in the four corners: upright at the top, turned at the bottom -->
      <span
        v-for="corner in [
          { v: 'top', h: 'left', flip: false },
          { v: 'top', h: 'right', flip: false },
          { v: 'bottom', h: 'left', flip: true },
          { v: 'bottom', h: 'right', flip: true },
        ]"
        :key="`${corner.v}${corner.h}`"
        class="absolute flex flex-col items-center leading-none"
        :style="{
          [corner.v]: s.pad,
          [corner.h]: s.pad,
          transform: corner.flip ? 'rotate(180deg)' : undefined,
        }"
      >
        <span class="block font-bold tracking-tight" :style="{ fontSize: s.rankSize, color: ink }">
          {{ RANK_LABEL[rank] }}
        </span>
        <SuitIcon
          :suit="suit"
          class="mt-[0.12em]"
          :style="{ width: s.indexPip, height: s.indexPip, color: ink }"
        />
      </span>

      <!-- Pips -->
      <span class="absolute" :style="{ left: s.inset, right: s.inset, top: '9%', bottom: '9%' }">
        <SuitIcon
          v-for="(pip, i) in pips"
          :key="i"
          :suit="suit"
          class="absolute"
          :style="{
            left: `${pip.x}%`,
            top: `${pip.y}%`,
            width: pip.wide ? s.bigPip : s.smallPip,
            height: pip.wide ? s.bigPip : s.smallPip,
            color: ink,
            transform: `translate(-50%, -50%) rotate(${pip.flipped ? 180 : 0}deg)`,
          }"
        />
      </span>
    </template>

    <!--
      Trump: a gold frame all around, inside the card. A mere band at the top looked like
      an unfinished border in the hand, cut at the bottom.
    -->
    <span
      v-if="trump && !arcade"
      class="pointer-events-none absolute inset-0"
      :style="{ borderRadius: s.radius, boxShadow: `inset 0 0 0 ${s.band} #d9a441` }"
    ></span>

    <!--
      A card that cannot be played: an opaque veil over it, the same on court and pip
      cards. Transparency let the next card show through.
    -->
    <span v-if="dimmed && !arcade" class="pointer-events-none absolute inset-0 bg-[#0c2a20]/60"></span>

    <!-- On an Arcade card, the same marks in its pixels, following its stepped corners -->
    <svg
      v-if="marks.length"
      data-card-marks
      class="pointer-events-none absolute overflow-visible"
      :style="marksBox.style"
      :viewBox="marksBox.viewBox"
      preserveAspectRatio="none"
      shape-rendering="crispEdges"
      aria-hidden="true"
    >
      <g v-for="(mark, i) in marks" :key="i" :fill="mark.fill" :opacity="mark.opacity">
        <rect v-for="(r, j) in mark.rects" :key="j" :x="r.x" :y="r.y" :width="r.w" :height="r.h" />
      </g>
    </svg>
  </component>
</template>
