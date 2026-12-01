<script setup lang="ts">
/**
 * « Jusqu'où … peut monter » : les contrats pris à chaque palier (hauteur de la barre) et
 * la part réussie (en or), pour tout le groupe, un duo ou un joueur. Sur l'onglet Duos le
 * choix porte sur les duos, sur l'onglet Joueurs sur les joueurs. PC et téléphone.
 */
import { computed, ref } from 'vue'
import type { Archive } from '../game/archive'
import type { PlayerId } from '../game/players'
import { byTier, pairsPlayed, playersOf, playerStats } from '../game/statsGlobal'
import { nameOf } from '../stores/roster'
import StatsTitle from './StatsTitle.vue'

const props = defineProps<{ archives: Archive[]; kind: 'duo' | 'player'; phone?: boolean }>()

const LIGHT = '#cfe0d8'
const pairName = (p: readonly PlayerId[]): string => p.map(nameOf).join(' & ')
const rate = (a: number, b: number): number => (b === 0 ? 0 : Math.round((a / b) * 100))

/** Le choix est retenu par son nom : la liste dépend des archives chargées. */
const choice = ref('Tous')
const filters = computed(() => {
  const who = playersOf(props.archives)
  return [
    { name: 'Tous', players: who },
    ...(props.kind === 'duo'
      ? pairsPlayed(props.archives).map((p) => ({ name: pairName(p), players: [...p] }))
      : who.map((p) => ({ name: nameOf(p), players: [p] }))),
  ]
})
const filter = computed(() => filters.value.find((f) => f.name === choice.value) ?? filters.value[0])

const height = computed(() => (props.phone ? 160 : 260))
const bars = computed(() => {
  const rows = byTier(props.archives, filter.value.players)
  const max = Math.max(1, ...rows.map((l) => l.madeGaps + l.downs))
  return rows.map((l) => {
    const total = l.madeGaps + l.downs
    return {
      tier: l.tier === 'capot' ? 'capot' : String(l.tier),
      total,
      pct: total ? String(rate(l.madeGaps, total)) : '',
      height: `${Math.max(26, Math.round((total / max) * height.value))}px`,
      made: l.madeGaps,
      down: l.downs,
      // Encre sombre sur la part dorée, claire quand elle est trop courte.
      ink: total && l.madeGaps / total > 0.28 ? '#0a2a1f' : LIGHT,
    }
  })
})

const summary = computed(() => {
  const who = playerStats(props.archives).filter((j) => filter.value.players.includes(j.player))
  const takes = who.reduce((s, j) => s + j.takes, 0)
  const made = who.reduce((s, j) => s + j.made, 0)
  return `${takes} prise${takes > 1 ? 's' : ''} · ${rate(made, takes)} % de réussite`
})
</script>

<template>
  <section>
    <StatsTitle
      class="mb-1 font-display text-xl"
      :class="phone ? 'mt-6' : 'mt-9 font-normal'"
      :title="`Jusqu'où ${kind === 'duo' ? 'chaque duo' : 'chacun'} peut monter`"
      :help="kind === 'duo' ? 'tiersDuo' : 'tiersPlayer'"
    />
    <p class="mb-2 text-[13px] text-sage">
      Hauteur de la barre : contrats pris à ce palier · part dorée : contrats réussis, dont le pourcentage est
      écrit dans la barre.
    </p>
    <div class="flex flex-wrap gap-1.5 rounded-xl border border-white/8 bg-white/4 p-2">
      <button
        v-for="f in filters"
        :key="f.name"
        type="button"
        class="cursor-pointer rounded-full border px-2.5 py-1 text-[13px] lg:text-[12.5px]"
        :class="
          filter.name === f.name
            ? 'border-gold bg-gold/20 font-semibold text-gold'
            : 'border-white/15 text-mist hover:border-white/35'
        "
        @click="choice = f.name"
      >
        {{ f.name }}
      </button>
    </div>
    <div class="mt-3 flex flex-wrap items-baseline gap-x-3">
      <h3 class="text-[15px] font-semibold">{{ filter.name }}</h3>
      <p class="text-[13px] text-sage lg:text-[12.5px]">{{ summary }}</p>
      <span class="ml-auto flex gap-3 text-xs text-mist">
        <span class="flex items-center gap-1.5"
          ><span class="size-2.5 rounded-[3px] bg-gold"></span>réussis</span
        >
        <span class="flex items-center gap-1.5"
          ><span class="size-2.5 rounded-[3px] bg-[#5d7a70]"></span>chutés</span
        >
      </span>
    </div>
    <div class="mt-3 flex items-end" :class="phone ? 'gap-1' : 'gap-2.5'">
      <div v-for="b in bars" :key="b.tier" class="flex min-w-0 flex-1 flex-col items-center">
        <div class="flex w-full items-end justify-center" :style="{ height: `${height}px` }">
          <div
            v-if="b.total"
            class="relative flex w-full max-w-[78px] flex-col gap-0.5"
            :style="{ height: b.height }"
            :title="`${b.made} réussis sur ${b.total}`"
          >
            <div class="rounded-t bg-[#5d7a70]" :style="{ flexGrow: b.down }"></div>
            <div class="rounded-b bg-gold" :style="{ flexGrow: b.made }"></div>
            <span
              class="absolute inset-x-0 bottom-1 text-center font-bold"
              :class="phone ? 'text-[11px]' : 'text-sm'"
              :style="{ color: b.ink }"
              >{{ b.pct }}</span
            >
          </div>
          <div
            v-else
            class="h-2.5 w-full max-w-[78px] rounded border border-dashed border-white/20"
            title="jamais pris"
          ></div>
        </div>
        <span class="mt-1 font-semibold" :class="phone ? 'text-[11px]' : 'text-[13px]'">{{ b.tier }}</span>
        <span class="text-[11px] text-dusk">{{ b.total }}</span>
      </div>
    </div>
  </section>
</template>
