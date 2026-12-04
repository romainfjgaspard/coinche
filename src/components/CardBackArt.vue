<script setup lang="ts">
/**
 * The backs of the catalogue drawn in SVG (docs/DECOR.md): the art deco rosette, the
 * table's name, and four pictures (two portraits, a poster and the Présidentiel deck's
 * Marianne, whole, `public/portraits/`); and the backs retouched with ChatGPT, pictures
 * of `public/decor/backs/` already cut to the card, the table's name written in the
 * cartouche of its own. Drawn on a 100 × 144 card, scaled to the size of
 * the back; bold shapes and thick lines, so that they still read on the phone's smallest
 * backs (30 px wide). The phone shows only half of the opponents' backs (the partner's under the
 * header, the others off the edge): the name is printed in each half, like a two-way
 * deck. Lying in a side seat's stack, turned a quarter, its top towards the centre.
 */
import { computed } from 'vue'
import type { DrawnBackId } from '../decor/catalog'
import { BACK_PICTURES, asset } from '../decor/pictures'
import { sideBackTurn, type SideSeat } from '../decor/sideBackTurn'

type Art =
  | 'art-deco'
  | 'table-name'
  | 'glucksmann'
  | 'melenchon'
  | 'antifascisti'
  | 'marianne'
  | Extract<DrawnBackId, 'red-lattice' | 'blue-lattice' | 'casino' | 'coaster'>

const props = defineProps<{ art: Art; seat?: SideSeat; nameLines?: string[] | null }>()

const W = 100
const H = 144
const CX = W / 2
const CY = H / 2
const GOLD = '#d4ad55'
const f1 = (x: number) => Math.round(x * 10) / 10

/** The rosette's rays: twelve gold blades around the middle. */
const rays = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI) / 6
  const at = (angle: number, r: number) => `${f1(CX + r * Math.cos(angle))},${f1(CY + r * Math.sin(angle))}`
  return `${at(a - 0.2, 12)} ${at(a, 30)} ${at(a + 0.2, 12)}`
})

/** The middle of each half of the card, where the two-way motifs sit. */
const HALVES = [H / 4 + 4, (3 * H) / 4 - 4]

/** The table's name, as large as its longest line allows, once in each half. */
const name = computed(() => {
  const lines = props.nameLines ?? []
  const size = [25, 17, 13][lines.length - 1] ?? 13
  const step = size * 1.08
  return HALVES.flatMap((middle, half) =>
    lines.map((text, i) => ({
      key: `${half}-${i}`,
      text,
      size,
      y: f1(middle + (i - (lines.length - 1) / 2) * step + size * 0.36),
      length: text.length * size * 0.66 > 82 ? 82 : undefined,
    })),
  )
})

/**
 * The backs that are a picture: a photo or a poster, or a back retouched with ChatGPT
 * (`pictures.ts`), cut to the proportions of a card.
 */
const PICTURES: Partial<Record<Art, string>> = {
  glucksmann: 'portraits/glucksmann-card.webp',
  melenchon: 'portraits/melenchon-card.webp',
  antifascisti: 'portraits/antifascisti-card.webp',
  marianne: 'portraits/marianne-card.webp',
  ...BACK_PICTURES,
}
const picture = computed(() => PICTURES[props.art] ?? null)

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

const viewBox = computed(() => (props.seat ? `0 0 ${H} ${W}` : `0 0 ${W} ${H}`))
const turn = computed(() => (props.seat ? sideBackTurn(props.seat, W, H) : undefined))
</script>

<template>
  <svg class="block h-full w-full" :viewBox="viewBox" preserveAspectRatio="none" aria-hidden="true">
    <g :transform="turn">
      <!-- Rosette art déco, drawn: black and gold, a sunburst between two fans -->
      <template v-if="art === 'art-deco' && !picture">
        <rect :width="W" :height="H" fill="#15161b" />
        <rect x="6" y="6" :width="W - 12" :height="H - 12" fill="none" :stroke="GOLD" stroke-width="3" />
        <rect
          x="11.5"
          y="11.5"
          :width="W - 23"
          :height="H - 23"
          fill="none"
          :stroke="GOLD"
          stroke-width="1.2"
        />
        <path
          :d="`M${CX - 22} 12 A22 22 0 0 0 ${CX + 22} 12`"
          fill="none"
          :stroke="GOLD"
          stroke-width="2.5"
        />
        <path :d="`M${CX - 13} 12 A13 13 0 0 0 ${CX + 13} 12`" :fill="GOLD" />
        <path
          :d="`M${CX - 22} ${H - 12} A22 22 0 0 1 ${CX + 22} ${H - 12}`"
          fill="none"
          :stroke="GOLD"
          stroke-width="2.5"
        />
        <path :d="`M${CX - 13} ${H - 12} A13 13 0 0 1 ${CX + 13} ${H - 12}`" :fill="GOLD" />
        <circle :cx="CX" :cy="CY" r="34" fill="none" :stroke="GOLD" stroke-width="2.5" />
        <polygon v-for="(r, i) in rays" :key="i" :points="r" :fill="GOLD" />
        <circle :cx="CX" :cy="CY" r="10" :fill="GOLD" />
        <circle :cx="CX" :cy="CY" r="5.5" fill="#15161b" />
        <circle :cx="CX" :cy="CY" r="2.5" :fill="GOLD" />
      </template>

      <!-- Au nom de la table, pictured: the name in gold in the cartouche -->
      <template v-else-if="art === 'table-name' && picture">
        <image :href="asset(picture)" :width="W" :height="H" preserveAspectRatio="none" />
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

      <!-- Au nom de la table: the name in capitals, framed in red on cream, twice -->
      <template v-else-if="art === 'table-name'">
        <rect :width="W" :height="H" fill="#f1e6cf" />
        <rect
          x="5"
          y="5"
          :width="W - 10"
          :height="H - 10"
          rx="4"
          fill="none"
          stroke="#8c2b2f"
          stroke-width="3.5"
        />
        <line x1="22" :y1="CY" :x2="W - 22" :y2="CY" stroke="#8c2b2f" stroke-width="1.5" />
        <polygon :points="`${CX},${CY - 5} ${CX + 5},${CY} ${CX},${CY + 5} ${CX - 5},${CY}`" fill="#8c2b2f" />
        <text
          v-for="line in name"
          :key="line.key"
          class="font-display"
          :x="CX"
          :y="line.y"
          text-anchor="middle"
          :font-size="line.size"
          :textLength="line.length"
          :lengthAdjust="line.length ? 'spacingAndGlyphs' : undefined"
          fill="#2a1a12"
        >
          {{ line.text }}
        </text>
      </template>

      <!-- A picture: the whole photo or poster, cut to the card -->
      <image
        v-else-if="picture"
        :href="asset(picture)"
        :width="W"
        :height="H"
        :preserveAspectRatio="art in BACK_PICTURES ? 'none' : 'xMidYMid slice'"
      />
    </g>
  </svg>
</template>
