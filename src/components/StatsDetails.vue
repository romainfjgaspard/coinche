<script setup lang="ts">
/**
 * "Stats perso": one card per player, for what is counted player by player outside the
 * table: belotes, stars of shame, thinking times. On a computer every player holds on one
 * line, whatever their number. Shared by the phone and the PC layouts.
 */
import { computed } from 'vue'
import { duration } from '../game/display'
import type { PlayerStats } from '../game/statsGlobal'
import { nameOf } from '../stores/roster'
import StatsTitle from './StatsTitle.vue'

const props = defineProps<{
  players: PlayerStats[]
  phone?: boolean
}>()

const GOLD = '#d9a441'
const LIGHT = '#cfe0d8'

const cards = computed(() =>
  props.players.map((j) => ({
    id: j.player,
    name: nameOf(j.player),
    rows: [
      { what: 'Belotes annoncées', value: String(j.belotesDeclared), color: LIGHT },
      { what: 'Étoiles de la honte', value: String(j.shameStars), color: GOLD },
      // Thinking times are measured since 24/09/2026: older games have none.
      {
        what: 'Temps pour annoncer',
        value: j.bidTime === null ? '—' : duration(j.bidTime),
        color: LIGHT,
      },
      { what: 'Temps pour jouer', value: j.cardTime === null ? '—' : duration(j.cardTime), color: LIGHT },
    ],
  })),
)
</script>

<template>
  <section>
    <StatsTitle
      class="font-display text-xl"
      :class="phone ? 'mt-6 mb-2' : 'mt-7 mb-2.5 font-normal'"
      title="Stats perso"
      help="details"
    />
    <div
      class="grid"
      :class="phone ? 'grid-cols-2 gap-2.5 max-[380px]:gap-2' : 'gap-4'"
      :style="
        phone ? undefined : { gridTemplateColumns: `repeat(${Math.max(1, cards.length)}, minmax(0, 1fr))` }
      "
    >
      <div
        v-for="d in cards"
        :key="d.id"
        class="rounded-xl border border-white/8 bg-white/4"
        :class="phone ? 'px-3 py-2.5 max-[380px]:px-2' : 'px-[18px] py-3.5'"
      >
        <p class="text-[15px] font-semibold" :class="phone ? 'mb-1.5' : 'mb-2.5'">{{ d.name }}</p>
        <div
          v-for="l in d.rows"
          :key="l.what"
          class="flex items-baseline"
          :class="phone ? 'gap-2 py-0.5' : 'gap-2.5 py-[5px]'"
        >
          <span class="grow text-sage" :class="phone ? 'text-[13px]' : 'text-xs'">{{ l.what }}</span>
          <span
            class="font-semibold whitespace-nowrap tabular-nums"
            :class="phone ? 'text-[14px]' : 'text-sm'"
            :style="{ color: l.color }"
            >{{ l.value }}</span
          >
        </div>
      </div>
    </div>
  </section>
</template>
