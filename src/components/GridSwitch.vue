<script setup lang="ts" generic="T extends string">
/**
 * One switch of a statistics visual: a label and its options, as pills, the chosen one in
 * the colour its cells take (gold, green or red). The labels never change, so that a click
 * moves nothing: neither the bar nor what follows it.
 */
import type { ShadeHue } from '../game/gridShade'

defineProps<{
  label: string
  options: { id: T; label: string; hue?: ShadeHue }[]
}>()
const chosen = defineModel<T>({ required: true })

/** The pressed pill, in the colour its cells take. */
const ACTIVE: Record<ShadeHue, string> = {
  gold: 'border-gold bg-gold/20 text-gold',
  green: 'border-[#52a884] bg-[#52a884]/20 text-[#7cc4a5]',
  red: 'border-[#cc6b4a] bg-[#cc6b4a]/20 text-[#e3957a]',
}
</script>

<template>
  <div role="group" :aria-label="label" class="flex items-center gap-1.5">
    <span class="text-sage">{{ label }} :</span>
    <button
      v-for="o in options"
      :key="o.id"
      type="button"
      class="cursor-pointer rounded-full border px-2.5 py-[3px] whitespace-nowrap"
      :class="chosen === o.id ? ACTIVE[o.hue ?? 'gold'] : 'border-white/15 text-mist hover:border-white/35'"
      :aria-pressed="chosen === o.id"
      @click="chosen = o.id"
    >
      {{ o.label }}
    </button>
  </div>
</template>
