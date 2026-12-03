<script setup lang="ts">
/**
 * The white lines of a football pitch, over the felt "Gazon de foot" (docs/DECOR.md): the
 * touchlines, the halfway line and its circle, a penalty area and a goal area at each
 * end. The pitch runs along the surface: upright on the phone, wide on the PC. Placed in
 * percentages, so that it fits every shape; clipped to the surface's rounded corners.
 */
import type { Orientation } from '../decor/feltLooks'

defineProps<{ orientation: Orientation; small?: boolean }>()
</script>

<template>
  <div class="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
    <svg
      class="absolute inset-0 h-full w-full"
      fill="none"
      stroke="#fff"
      :stroke-opacity="0.5"
      :stroke-width="small ? 1.2 : 2"
      aria-hidden="true"
    >
      <circle cx="50%" cy="50%" r="9.5%" />
      <circle cx="50%" cy="50%" :r="small ? 1.5 : 3" fill="#fff" fill-opacity="0.5" stroke="none" />
      <template v-if="orientation === 'portrait'">
        <rect x="4%" y="3%" width="92%" height="94%" />
        <line x1="4%" y1="50%" x2="96%" y2="50%" />
        <rect x="22%" y="3%" width="56%" height="13%" />
        <rect x="36%" y="3%" width="28%" height="5%" />
        <rect x="22%" y="84%" width="56%" height="13%" />
        <rect x="36%" y="92%" width="28%" height="5%" />
      </template>
      <template v-else>
        <rect x="3%" y="5%" width="94%" height="90%" />
        <line x1="50%" y1="5%" x2="50%" y2="95%" />
        <rect x="3%" y="24%" width="12%" height="52%" />
        <rect x="3%" y="37%" width="5%" height="26%" />
        <rect x="85%" y="24%" width="12%" height="52%" />
        <rect x="92%" y="37%" width="5%" height="26%" />
      </template>
    </svg>
  </div>
</template>
