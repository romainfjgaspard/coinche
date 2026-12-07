<script setup lang="ts">
/**
 * The backs of the catalogue that are a picture (docs/DECOR.md): the backs made with
 * ChatGPT, `public/decor/backs/` (`pictures.ts`), already cut to the card, the table's name
 * written in the cartouche of its own; and four whole pictures (two portraits, a poster
 * and the Présidentiel deck's Marianne, `public/portraits/`), cut to the card; the Arcade's
 * neon back, drawn by the app in its pixels (`arcadeArt.ts`), inline and crisp: a picture
 * scaled down would blur them. Laid on a 100 × 144 card, scaled to the size of the back. In another player's hand, turned its top
 * towards the centre: a quarter at a side seat, half a turn at my partner's.
 */
import { computed } from 'vue'
import type { DrawnBackId } from '../decor/catalog'
import { BACK_SIZE, arcadeBackRects } from '../decor/arcadeArt'
import { BACK_PICTURES, asset } from '../decor/pictures'
import { type BackSeat, backTurn, lies } from '../decor/backTurn'

type Art = Exclude<DrawnBackId, 'matching' | 'red-lattice' | 'blue-lattice'>

const props = defineProps<{ art: Art; seat?: BackSeat; nameLines?: string[] | null }>()

const W = 100
const H = 144
const CX = W / 2
const CY = H / 2
const f1 = (x: number) => Math.round(x * 10) / 10

/** The Arcade back's pixels, computed once. */
const ARCADE_PIXELS = arcadeBackRects()
/** Each other back's picture: a retouched back, or a whole picture cut to the card. */
const PICTURES: Readonly<Record<Exclude<Art, 'arcade'>, string>> = {
  ...BACK_PICTURES,
  glucksmann: 'portraits/glucksmann-card.webp',
  melenchon: 'portraits/melenchon-card.webp',
  antifascisti: 'portraits/antifascisti-card.webp',
  marianne: 'portraits/marianne-card.webp',
}
const picture = computed(() => (props.art === 'arcade' ? null : asset(PICTURES[props.art])))
/** A retouched back is already cut to the card; a whole picture is cut here. */
const retouched = computed(() => props.art in BACK_PICTURES)

/**
 * The table's name in the cartouche of the pictured back: once, in the middle, as large as
 * its longest line allows within the cartouche (72 × 26 units on the card).
 */
const cartouche = computed(() => {
  const lines = props.nameLines ?? []
  const size = [19, 12, 8.6][lines.length - 1] ?? 8.6
  const step = size * 1.05
  return lines.map((text, i) => ({
    key: i,
    text,
    size,
    y: f1(CY + (i - (lines.length - 1) / 2) * step + size * 0.36),
    length: text.length * size * 0.66 > 66 ? 66 : undefined,
  }))
})

const viewBox = computed(() => (lies(props.seat) ? `0 0 ${H} ${W}` : `0 0 ${W} ${H}`))
const turn = computed(() => (props.seat ? backTurn(props.seat, W, H) : undefined))
</script>

<template>
  <svg class="block h-full w-full" :viewBox="viewBox" preserveAspectRatio="none" aria-hidden="true">
    <g :transform="turn">
      <svg
        v-if="art === 'arcade'"
        :width="W"
        :height="H"
        :viewBox="`0 0 ${BACK_SIZE.w} ${BACK_SIZE.h}`"
        preserveAspectRatio="none"
        shape-rendering="crispEdges"
      >
        <rect
          v-for="(r, i) in ARCADE_PIXELS"
          :key="i"
          :x="r.x"
          :y="r.y"
          :width="r.w"
          :height="r.h"
          :fill="r.fill"
          :opacity="r.opacity === 1 ? undefined : r.opacity"
        />
      </svg>
      <image
        v-else
        :href="picture!"
        :width="W"
        :height="H"
        :preserveAspectRatio="retouched ? 'none' : 'xMidYMid slice'"
      />
      <!-- Au nom de la table: the name in gold in the cartouche -->
      <template v-if="art === 'table-name'">
        <text
          v-for="line in cartouche"
          :key="line.key"
          class="font-display"
          :x="CX"
          :y="line.y"
          text-anchor="middle"
          :font-size="line.size"
          :textLength="line.length"
          :lengthAdjust="line.length ? 'spacingAndGlyphs' : undefined"
          fill="#ecc96e"
        >
          {{ line.text }}
        </text>
      </template>
    </g>
  </svg>
</template>
