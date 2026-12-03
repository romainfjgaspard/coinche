<script setup lang="ts">
/**
 * The backs of the catalogue drawn in SVG (docs/DECOR.md): the art deco rosette, the
 * tartan, the table's name, the moustache, and three pictures (two portraits and a poster,
 * whole, `public/portraits/`). Drawn on a 100 × 144 card, scaled to the size
 * of the back; bold shapes and thick lines, so that they still read on the phone's
 * smallest backs (30 px wide). The phone shows only half of the opponents' backs (the
 * partner's under the header, the others off the edge): the name and the moustache are
 * printed in each half, like a two-way deck. Turned a quarter when the card lies on its
 * side.
 */
import { computed } from 'vue'

type Art = 'art-deco' | 'tartan' | 'table-name' | 'moustache' | 'glucksmann' | 'melenchon' | 'antifascisti'

const props = defineProps<{ art: Art; rotated: boolean; nameLines?: string[] | null }>()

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

/** The tartan: bands every 50 units, both ways, over the red. */
const BANDS = [
  { at: 14, size: 22, color: '#173f2c', opacity: 0.78 },
  { at: 0, size: 7, color: '#14233f', opacity: 0.7 },
  { at: 46, size: 7, color: '#14233f', opacity: 0.7 },
  { at: 24.2, size: 1.6, color: '#f4e9cf', opacity: 0.8 },
  { at: 41.5, size: 1.6, color: '#e2bf44', opacity: 0.9 },
]
const stripes = [0, 50, 100, 150].flatMap((start) => BANDS.map((b) => ({ ...b, from: start + b.at - 4 })))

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

/** The right half of a handlebar moustache, its tip curling up; the left is its mirror. */
const MOUSTACHE =
  'M0 -3 C4 -8 12 -9 18 -7 C24 -5 29 -7 32 -11 C33.5 -13 33 -15.5 31 -16 ' +
  'C34 -18 38.5 -15 38 -10 C37.5 -5 33 -1 25 1.5 C18 3.5 9 5 4 3 C2 2.2 1 1.4 0 1 Z'

/** The backs that are a picture: a photo or a poster, cut to the proportions of a card. */
const PICTURES: Partial<Record<Art, string>> = {
  glucksmann: 'portraits/glucksmann-card.webp',
  melenchon: 'portraits/melenchon-card.webp',
  antifascisti: 'portraits/antifascisti-card.webp',
}
const picture = computed(() => PICTURES[props.art] ?? null)
const asset = (file: string) => `${import.meta.env.BASE_URL}${file}`

const viewBox = computed(() => (props.rotated ? `0 0 ${H} ${W}` : `0 0 ${W} ${H}`))
const turn = computed(() => (props.rotated ? `translate(${H} 0) rotate(90)` : undefined))
</script>

<template>
  <svg class="block h-full w-full" :viewBox="viewBox" preserveAspectRatio="none" aria-hidden="true">
    <g :transform="turn">
      <!-- Rosette art déco: black and gold, a sunburst between two fans -->
      <template v-if="art === 'art-deco'">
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

      <!-- Écossais: red, crossed by green and navy bands, a white and a yellow line -->
      <template v-else-if="art === 'tartan'">
        <rect :width="W" :height="H" fill="#a51d28" />
        <rect
          v-for="(s, i) in stripes"
          :key="`v${i}`"
          :x="s.from"
          y="0"
          :width="s.size"
          :height="H"
          :fill="s.color"
          :fill-opacity="s.opacity * 0.62"
        />
        <rect
          v-for="(s, i) in stripes"
          :key="`h${i}`"
          x="0"
          :y="s.from"
          :width="W"
          :height="s.size"
          :fill="s.color"
          :fill-opacity="s.opacity * 0.62"
        />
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
        preserveAspectRatio="xMidYMid slice"
      />

      <!-- Moustache: a black handlebar moustache on mustard, in each half -->
      <template v-else>
        <rect :width="W" :height="H" fill="#e2ac35" />
        <rect
          x="6"
          y="6"
          :width="W - 12"
          :height="H - 12"
          rx="4"
          fill="none"
          stroke="#5a3a12"
          stroke-width="2"
        />
        <template v-for="middle in HALVES" :key="middle">
          <circle :cx="CX" :cy="middle" r="27" fill="#f3d27e" />
          <g :transform="`translate(${CX} ${middle + 3}) scale(1.05)`" fill="#1b1410">
            <path :d="MOUSTACHE" />
            <path :d="MOUSTACHE" transform="scale(-1 1)" />
          </g>
        </template>
      </template>
    </g>
  </svg>
</template>
