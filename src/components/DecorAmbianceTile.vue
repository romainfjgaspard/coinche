<script setup lang="ts">
/**
 * The thumbnail of an ambiance in the decor panel: its table seen from above with what
 * stands on it, a picture made with ChatGPT (`AMBIANCE_TILES`), preloaded with the decor
 * button, on its mean colour until it is there. The flat drawing below stays until the
 * pictures are validated on mock-ups.
 */
import { computed, useId } from 'vue'
import type { AmbianceId } from '../decor/catalog'
import { AMBIANCE_TILES, asset } from '../decor/pictures'

const props = defineProps<{ ambiance: AmbianceId }>()
const lamp = `lamp-${useId()}`

/** The mean colour of each thumbnail, shown under it until it is loaded. */
const BASE: Partial<Record<AmbianceId, string>> = { classic: '#2b4e27', poker: '#183a1f', foyer: '#5c3315' }
const picture = computed(() => {
  const file = AMBIANCE_TILES[props.ambiance]
  return file ? asset(file) : null
})
</script>

<template>
  <span v-if="picture" class="block size-full" :style="{ backgroundColor: BASE[ambiance] }">
    <img :src="picture" alt="" class="block size-full object-cover" draggable="false" />
  </span>
  <svg v-else viewBox="0 0 120 72" class="block size-full" aria-hidden="true">
    <template v-if="ambiance === 'poker'">
      <rect width="120" height="72" fill="#0b090a" />
      <rect x="8" y="8" width="104" height="56" rx="28" fill="#141012" />
      <rect x="14" y="13" width="92" height="46" rx="23" fill="#15583f" />
      <rect x="20" y="18" width="80" height="36" rx="18" fill="none" stroke="#d9a441" stroke-width="1.4" />
      <g
        v-for="(chip, i) in [
          { x: 40, color: '#b8323a' },
          { x: 50, color: '#1d1d22' },
          { x: 60, color: '#2d5bb8' },
        ]"
        :key="i"
      >
        <ellipse :cx="chip.x" cy="40" rx="6" ry="2.6" :fill="chip.color" />
        <rect :x="chip.x - 6" y="34" width="12" height="6" :fill="chip.color" />
        <ellipse
          :cx="chip.x"
          cy="34"
          rx="6"
          ry="2.6"
          :fill="chip.color"
          stroke="#f6f1e7"
          stroke-width=".8"
          stroke-dasharray="1.6 1.6"
        />
      </g>
      <circle cx="80" cy="32" r="5.5" fill="#f6f1e7" stroke="#1d1d22" stroke-width="1" />
      <text x="80" y="34.6" text-anchor="middle" font-size="7" font-weight="700" fill="#1d1d22">D</text>
    </template>
    <template v-else-if="ambiance === 'foyer'">
      <rect width="120" height="72" fill="#4a3221" />
      <g stroke="#2a1a10" stroke-width="1.2" opacity=".7">
        <line x1="0" y1="18" x2="120" y2="18" />
        <line x1="0" y1="36" x2="120" y2="36" />
        <line x1="0" y1="54" x2="120" y2="54" />
      </g>
      <radialGradient :id="lamp" cx=".5" cy=".45" r=".6">
        <stop offset="0" stop-color="#ffd9a0" stop-opacity=".35" />
        <stop offset="1" stop-color="#000" stop-opacity=".45" />
      </radialGradient>
      <rect width="120" height="72" :fill="`url(#${lamp})`" />
      <circle cx="44" cy="44" r="11" fill="#f1e6cf" />
      <circle cx="44" cy="44" r="8" fill="#b8323a" />
      <path d="M38 22h12l-1.5 24h-9z" fill="#e2a33a" />
      <path d="M38 22h12v4H38z" fill="#fbf2e2" />
      <ellipse cx="80" cy="42" rx="12" ry="7" fill="#7d8389" />
      <ellipse cx="80" cy="41" rx="8.5" ry="4.5" fill="#3b3f44" />
      <rect x="74" y="38.5" width="12" height="2.4" rx="1" fill="#f1e6cf" transform="rotate(-14 80 40)" />
    </template>
    <template v-else>
      <rect width="120" height="72" fill="#071d15" />
      <rect x="8" y="8" width="104" height="56" rx="10" fill="#33241a" />
      <rect x="13" y="13" width="94" height="46" rx="7" fill="#15583f" />
      <rect
        x="17"
        y="17"
        width="86"
        height="38"
        rx="5"
        fill="none"
        stroke="#d9a441"
        stroke-opacity=".45"
        stroke-width="1"
        stroke-dasharray="2.5 2"
      />
      <rect x="44" y="24" width="15" height="22" rx="2" fill="#faf9f5" transform="rotate(-8 51 35)" />
      <rect
        x="59"
        y="25"
        width="15"
        height="22"
        rx="2"
        fill="#8c2b2f"
        stroke="#faf9f5"
        stroke-width="1.4"
        transform="rotate(7 66 36)"
      />
    </template>
  </svg>
</template>
