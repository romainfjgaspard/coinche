<script setup lang="ts">
/**
 * "Roux a choisi le Foyer": shown for a few seconds to the others when a player changes
 * the table's decor (docs/DECOR.md), over the screen, under the header. It catches no
 * click and pushes nothing; a newer choice replaces it.
 */
import { useTableDecor } from '../stores/tableDecor'
import { nameOf } from '../stores/roster'

const tableDecor = useTableDecor()
</script>

<template>
  <div class="pointer-events-none fixed inset-x-0 top-[68px] z-[65] flex justify-center px-4 lg:top-24">
    <Transition
      enter-active-class="transition-opacity duration-300"
      leave-active-class="transition-opacity duration-500"
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
    >
      <p
        v-if="tableDecor.mention"
        :key="tableDecor.mention.id"
        role="status"
        data-decor-mention
        class="rounded-full border border-white/15 bg-felt-dark/90 px-4 py-1.5 text-sm text-mist shadow-xl lg:text-base"
      >
        <span class="font-semibold text-ivory">{{ nameOf(tableDecor.mention.by) }}</span> a choisi
        {{ tableDecor.mention.what }}
      </p>
    </Transition>
  </div>
</template>
