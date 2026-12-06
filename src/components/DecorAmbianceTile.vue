<script setup lang="ts">
/**
 * The thumbnail of an ambiance in the decor panel and the lobby's decor block: its table
 * seen from above with what stands on it, a picture made with ChatGPT (`AMBIANCE_TILES`),
 * preloaded with the decor button, on its mean colour until it is there; the Arcade's is
 * drawn by the app (`arcadeArt.ts`). Only the drawn ambiances have one.
 */
import { computed } from 'vue'
import type { AmbianceId } from '../decor/catalog'
import { arcadeTileSvg, svgUri } from '../decor/arcadeArt'
import { AMBIANCE_TILES, asset } from '../decor/pictures'

const props = defineProps<{ ambiance: AmbianceId }>()

/** The mean colour of each thumbnail, shown under it until it is loaded. */
const BASE: Partial<Record<AmbianceId, string>> = {
  classic: '#2b4e27',
  poker: '#183a1f',
  foyer: '#5c3315',
  neon: '#07071a',
  jungle: '#aa5a27',
}
/** The thumbnails drawn by the app. */
const DRAWN: Partial<Record<AmbianceId, string>> = { neon: svgUri(arcadeTileSvg()) }
const picture = computed(() => {
  const file = AMBIANCE_TILES[props.ambiance]
  return file ? asset(file) : DRAWN[props.ambiance]
})
</script>

<template>
  <span class="block size-full" :style="{ backgroundColor: BASE[ambiance] }">
    <img :src="picture" alt="" class="block size-full object-cover" draggable="false" />
  </span>
</template>
