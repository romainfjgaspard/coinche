<script setup lang="ts">
/**
 * The settings above the global statistics: who plays, the target of the game, its mode.
 * Each button turns the games of its value on or off; a setting with a single value is not
 * drawn. A line per setting on a phone, all of them on one line on a computer.
 */
import { useArchiveFilter } from '../composables/useArchiveFilter'

defineProps<{ phone?: boolean }>()
const { settings } = useArchiveFilter()
</script>

<template>
  <div
    v-if="settings.length"
    :class="phone ? 'flex w-full flex-col gap-1.5' : 'flex flex-wrap gap-x-5 gap-y-1.5'"
  >
    <div
      v-for="s in settings"
      :key="s.id"
      role="group"
      :aria-label="s.label"
      class="flex items-center"
      :class="phone ? 'flex-wrap gap-[5px]' : 'gap-1.5'"
      :data-setting="s.id"
    >
      <span
        class="shrink-0 text-sage"
        :class="phone ? 'w-[52px] text-[12.5px] whitespace-nowrap' : 'text-[11px]'"
        >{{ s.label }}</span
      >
      <button
        v-for="o in s.options"
        :key="o.id"
        type="button"
        class="cursor-pointer rounded-full border py-1 font-semibold whitespace-nowrap transition"
        :class="[
          phone ? 'px-1.5 text-[12.5px]' : 'px-2.5 text-[11px]',
          o.on ? 'border-gold bg-gold/20 text-gold' : 'border-white/15 text-sage hover:border-white/35',
        ]"
        :aria-pressed="o.on"
        @click="o.toggle"
      >
        <span class="mr-[2px] inline-block w-[1em]" aria-hidden="true">{{ o.on ? '✓' : '○' }}</span
        >{{ o.label }} <span class="font-normal opacity-80">{{ o.count }}</span>
      </button>
    </div>
  </div>
</template>
