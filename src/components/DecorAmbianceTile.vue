<script setup lang="ts">
/**
 * The thumbnail of an ambiance in the decor panel and the lobby's decor block: its table
 * seen from above with what stands on it, a picture made with ChatGPT (`AMBIANCE_TILES`),
 * preloaded with the decor button, on its mean colour until it is there. Only the drawn
 * ambiances have one.
 */
import { computed } from 'vue'
import type { AmbianceId } from '../decor/catalog'
import { AMBIANCE_TILES, asset } from '../decor/pictures'

const props = defineProps<{ ambiance: AmbianceId }>()

/** The mean colour of each thumbnail, shown under it until it is loaded. */
const BASE: Partial<Record<AmbianceId, string>> = { classic: '#2b4e27', poker: '#183a1f', foyer: '#5c3315' }
const picture = computed(() => {
  const file = AMBIANCE_TILES[props.ambiance]
  return file ? asset(file) : undefined
})
</script>

<template>
  <span class="block size-full" :style="{ backgroundColor: BASE[ambiance] }">
    <img :src="picture" alt="" class="block size-full object-cover" draggable="false" />
  </span>
</template>
