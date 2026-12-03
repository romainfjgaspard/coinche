<script setup lang="ts">
/**
 * The dealer's token, like a casino chip: a red disc notched with white, a "D" in the
 * middle. In the poker ambiance (docs/DECOR.md), a real dealer button: a white disc
 * ringed in black, a black "D".
 */
import { computed } from 'vue'
import { useDecor } from '../stores/decor'

withDefaults(defineProps<{ size?: number }>(), { size: 18 })

const decor = useDecor()
const poker = computed(() => decor.shown.ambiance === 'poker')
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 40 40"
    role="img"
    aria-label="Donneur"
    class="shrink-0 drop-shadow-[0_1px_1.5px_rgba(0,0,0,.5)]"
  >
    <title>Donneur</title>
    <!-- The poker button: white, a black ring, a black D -->
    <template v-if="poker">
      <circle cx="20" cy="20" r="19" fill="#f6f3ec" stroke="#1b1a1c" stroke-width="2" />
      <circle cx="20" cy="20" r="14.5" fill="none" stroke="#1b1a1c" stroke-width="1.4" />
      <text
        x="20"
        y="26.2"
        text-anchor="middle"
        font-family="Outfit, system-ui, sans-serif"
        font-size="18"
        font-weight="800"
        fill="#1b1a1c"
      >
        D
      </text>
    </template>
    <template v-else>
      <circle cx="20" cy="20" r="19" fill="#c0392b" />
      <!-- The notches of the edge: eight white bands -->
      <circle
        cx="20"
        cy="20"
        r="16"
        fill="none"
        stroke="#faf9f5"
        stroke-width="6"
        stroke-dasharray="6.28 6.28"
        transform="rotate(-11 20 20)"
      />
      <circle cx="20" cy="20" r="11.5" fill="#faf9f5" stroke="#c0392b" stroke-width="1.5" />
      <text
        x="20"
        y="24.6"
        text-anchor="middle"
        font-family="Outfit, system-ui, sans-serif"
        font-size="13"
        font-weight="800"
        fill="#0f3d2e"
      >
        D
      </text>
    </template>
  </svg>
</template>
