<script setup lang="ts">
/** The tooltip drawn by `useFloatingTip`: its first line in bold, over the visual. */
import type { FloatingTip } from '../composables/useFloatingTip'

defineProps<{ tip: FloatingTip | null }>()
</script>

<template>
  <div
    v-if="tip"
    role="tooltip"
    class="pointer-events-none absolute z-10 max-w-[18rem] -translate-y-full rounded-lg border border-white/15 bg-felt-dark/95 px-2.5 py-1.5 text-[12px] leading-snug text-mist shadow-lg"
    :style="{ top: `${tip.y - 4}px`, [tip.align]: `${tip.x}px` }"
  >
    <p class="font-semibold text-ivory">{{ tip.lines[0] }}</p>
    <p v-for="l in tip.lines.slice(1)" :key="l">{{ l }}</p>
  </div>
</template>
