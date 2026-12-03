<script setup lang="ts">
/** The back of a card, the decor's (docs/DECOR.md): bordered in ivory, like a real deck. */
import { computed } from 'vue'
import type { BackId } from '../decor/catalog'
import { useDecor } from '../stores/decor'

const props = withDefaults(defineProps<{ width?: number; rotated?: boolean }>(), {
  width: 26,
  rotated: false,
})

const decor = useDecor()

/** Each back drawn so far; the others show the red lattice until theirs is drawn. */
const DESIGNS: Partial<Record<BackId, { backgroundColor: string; backgroundImage: string }>> = {
  'red-lattice': {
    backgroundColor: '#8c2b2f',
    backgroundImage:
      'repeating-linear-gradient(45deg, rgba(255,255,255,.17) 0 2px, transparent 2px 5px),' +
      'repeating-linear-gradient(-45deg, rgba(255,255,255,.17) 0 2px, transparent 2px 5px)',
  },
}
const design = computed(() => DESIGNS[decor.shown.back] ?? DESIGNS['red-lattice']!)

const size = computed(() => {
  const w = props.width
  const h = Math.round(w * 1.44)
  return props.rotated ? { width: `${h}px`, height: `${w}px` } : { width: `${w}px`, height: `${h}px` }
})
</script>

<template>
  <span
    class="block shrink-0 rounded border border-[#f2ece0] shadow-[0_2px_4px_rgba(0,0,0,.45)]"
    :style="{ ...size, ...design }"
  ></span>
</template>
