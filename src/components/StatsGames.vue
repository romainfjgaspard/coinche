<script setup lang="ts">
/**
 * The games: how many and how long, the evenings (games chained with "Rejouer"), and those
 * that did not reach their end (cancelled, abandoned, or still in progress). Each game of an unfolded evening
 * opens its "Partie" view.
 */
import { computed, ref, watch } from 'vue'
import StatsTitle from './StatsTitle.vue'
import { type Archive, endOf } from '../game/archive'
import { evenings } from '../game/statsGlobal'
import { durations, playingTime } from '../game/statsDealLog'
import { duration } from '../game/display'
import type { UnfinishedGame } from '../firebase/game'
import { nameOf } from '../stores/roster'

const props = defineProps<{
  archives: Archive[]
  unfinished: UnfinishedGame[] | null
  /** The game whose view was just left: its evening stays unfolded */
  cameFrom?: string | null
}>()
const emit = defineEmits<{ open: [code: string] }>()

const list = computed(() => evenings(props.archives))
const times = computed(() => durations(props.archives))

/** Une durée de partie : « 52 min », « 1 h 07 ». */
const minutes = (ms: number): string => {
  const m = Math.round(ms / 60_000)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`
}
const timeOf = (a: Archive): string | null => {
  const t = playingTime(a)
  return t ? minutes(t.ms) : null
}
const plural = (n: number, word: string): string => `${n} ${word}${n > 1 ? 's' : ''}`
/** The games finished in the current selection: shown even when none has a measured time. */
const totalTile = computed(() => ({
  what: 'Parties',
  value: String(props.archives.length),
  sub: `terminées, en ${plural(list.value.length, 'soirée')}`,
}))
const tiles = computed(() => {
  const d = times.value
  if (!props.archives.length) return []
  if (!d.games) return [totalTile.value]
  return [
    totalTile.value,
    { what: 'Une partie', value: minutes(d.perGame!), sub: `en moyenne, sur ${d.games}` },
    { what: 'Une donne', value: duration(d.perDeal!), sub: 'en moyenne' },
    {
      what: 'La plus longue',
      value: minutes(d.longest!.ms),
      sub: dayOf(endOf(d.longest!.archive)),
    },
    {
      what: 'La plus courte',
      value: minutes(d.shortest!.ms),
      sub: dayOf(endOf(d.shortest!.archive)),
    },
  ]
})
const openKey = ref<string | null>(null)
// Back from a game (a link opened cold included): its evening is unfolded, as it was left.
watch(
  [() => props.cameFrom, list],
  ([code]) => {
    const evening = code ? list.value.find((s) => s.games.some((a) => a.code === code)) : undefined
    if (evening) openKey.value = evening.key
  },
  { immediate: true },
)
/**
 * In an unfolded evening, the duo that won each game in green, the one that lost in red,
 * both semibold to stay readable on the felt; the score beside them says it without colour.
 */
const WON = '#52a884'
const LOST = '#cc6b4a'

const dayOf = (ms: number): string =>
  new Date(ms).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
const hourOf = (ms: number): string =>
  new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const duo = (a: string, b: string): string => `${nameOf(a)} & ${nameOf(b)}`

/** Sans nouvelles depuis six heures, une partie non annulée est tenue pour abandonnée. */
const ABANDON_MS = 6 * 3600 * 1000
const statusOf = (p: UnfinishedGame): string =>
  p.cancelled
    ? 'annulée'
    : p.createdAt !== null && Date.now() - p.createdAt < ABANDON_MS
      ? 'en cours'
      : 'abandonnée'
const teams = (p: UnfinishedGame): string =>
  p.seating
    ? `${duo(p.seating[0], p.seating[2])} contre ${duo(p.seating[1], p.seating[3])}`
    : p.players.map(nameOf).join(', ')
</script>

<template>
  <div>
    <section>
      <StatsTitle
        class="mt-5 text-[15px] font-semibold lg:text-[15px]"
        title="Les parties en chiffres"
        help="partiesEnChiffres"
      />
      <p class="mb-2 text-[13px] lg:text-xs text-sage">
        Combien, et combien de temps : de la distribution de la première donne à la fin de la partie. Plus de
        20 minutes entre deux donnes, c'est une pause : elle compte pour une donne ordinaire<span
          v-if="times.paused"
        >
          ({{ times.paused }} partie{{ times.paused > 1 ? 's' : '' }} concernée{{
            times.paused > 1 ? 's' : ''
          }})</span
        >.
      </p>
      <div v-if="tiles.length" class="grid grid-cols-2 gap-2.5 lg:grid-cols-5">
        <!-- The total heads the row: full width on a phone, so the four timings stay two by two -->
        <div
          v-for="(t, i) in tiles"
          :key="t.what"
          class="rounded-xl border border-white/8 bg-white/4 px-3 py-2.5"
          :class="{ 'col-span-2 lg:col-span-1': i === 0 }"
        >
          <p class="text-[13px] lg:text-xs text-sage">{{ t.what }}</p>
          <p class="text-xl font-semibold tabular-nums">{{ t.value }}</p>
          <p class="text-[12px] lg:text-[11px] text-dusk">{{ t.sub }}</p>
        </div>
      </div>
      <p v-if="tiles.length <= 1" class="py-3 text-center text-[15px] lg:text-sm text-sage">
        Aucune partie mesurée dans cette sélection.
      </p>
    </section>

    <section>
      <StatsTitle class="mt-6 text-[15px] font-semibold lg:text-[15px]" title="Les soirées" help="soirees" />
      <p class="mb-2 text-[13px] lg:text-xs text-sage">
        Les parties enchaînées avec « Rejouer » forment une soirée ; une partie s'ouvre d'un clic.
      </p>
      <p v-if="!list.length" class="py-3 text-center text-[15px] lg:text-sm text-sage">
        Aucune partie terminée pour l'instant.
      </p>
      <div v-for="s in list" :key="s.key" class="border-t border-white/8">
        <button
          type="button"
          class="flex w-full cursor-pointer items-center gap-3 py-2 text-left"
          :aria-expanded="openKey === s.key"
          :data-evening="s.key"
          @click="openKey = openKey === s.key ? null : s.key"
        >
          <span class="w-24 shrink-0 text-[15px] lg:text-[13px] font-semibold">{{ dayOf(s.start) }}</span>
          <span class="shrink-0 text-[13px] text-sage lg:w-[18%] lg:text-xs"
            >{{ s.games.length }} partie{{ s.games.length > 1 ? 's' : '' }}</span
          >
          <span class="grow truncate text-right text-[13px] text-mist lg:text-left lg:text-xs">
            {{
              s.victories
                .filter((v) => v.won > 0)
                .map((v) => `${duo(v.pair[0], v.pair[1])} ${v.won}`)
                .join(' · ')
            }}
          </span>
          <span
            class="text-[13px] lg:text-xs text-dusk transition"
            :class="openKey === s.key ? 'rotate-180' : ''"
            >▼</span
          >
        </button>
        <div v-if="openKey === s.key" class="pb-3">
          <button
            v-for="a in s.games"
            :key="a.code"
            type="button"
            :data-game="a.code"
            title="Voir la partie"
            class="flex w-full cursor-pointer items-center gap-3 rounded-md py-1 pl-3 text-left text-[14px] transition hover:bg-white/5 lg:text-[12px]"
            @click="emit('open', a.code)"
          >
            <span class="w-12 shrink-0 text-sage">{{ hourOf(endOf(a)) }}</span>
            <!-- Two lines on a phone rather than a cut that would hide the second duo. -->
            <span class="min-w-0 grow leading-snug lg:w-[20%] lg:grow-0 lg:truncate">
              <span class="font-semibold" :style="{ color: a.winner === 0 ? WON : LOST }">{{
                duo(a.seating[0], a.seating[2])
              }}</span>
              <span class="text-dusk"> contre </span>
              <span class="font-semibold" :style="{ color: a.winner === 1 ? WON : LOST }">{{
                duo(a.seating[1], a.seating[3])
              }}</span>
            </span>
            <span v-if="timeOf(a)" class="shrink-0 text-dusk tabular-nums lg:w-16">{{ timeOf(a) }}</span>
            <span class="shrink-0 tabular-nums text-mist">{{ a.scores[0] }} – {{ a.scores[1] }}</span>
            <span class="shrink-0 pr-1 text-dusk lg:ml-auto" aria-hidden="true">›</span>
          </button>
        </div>
      </div>
    </section>

    <section>
      <h2 class="mt-6 text-[15px] font-semibold lg:text-[15px]">
        Parties non finies<span v-if="unfinished" class="font-normal text-sage">
          · {{ unfinished.length }}</span
        >
      </h2>
      <p class="mb-2 text-[13px] lg:text-xs text-sage">
        Commencées mais pas allées au bout. Elles ne comptent dans aucune autre statistique.
      </p>
      <p v-if="unfinished === null" class="py-3 text-center text-[15px] lg:text-sm text-sage">Chargement…</p>
      <p v-else-if="!unfinished.length" class="py-3 text-center text-[15px] lg:text-sm text-sage">
        Aucune : toutes les parties sont allées au bout.
      </p>
      <div
        v-for="p in unfinished ?? []"
        :key="p.code"
        class="flex items-center gap-3 border-t border-white/8 py-2 text-[14px] lg:text-[12px]"
      >
        <span class="w-20 shrink-0 text-sage">{{ p.createdAt ? dayOf(p.createdAt) : '—' }}</span>
        <span class="min-w-0 grow lg:w-[19%] lg:grow-0">
          <span class="block truncate text-mist">{{ teams(p) }}</span>
          <span class="text-dusk"
            >{{ p.deals }} donne{{ p.deals > 1 ? 's' : '' }} · {{ p.scores[0] }} – {{ p.scores[1] }}</span
          >
        </span>
        <span
          class="shrink-0 rounded-full px-2 py-0.5 text-[13px] lg:text-[11px] font-semibold"
          :class="
            statusOf(p) === 'annulée'
              ? 'bg-red-card/25 text-[#f0a293]'
              : statusOf(p) === 'en cours'
                ? 'bg-gold/20 text-gold'
                : 'bg-white/10 text-mist'
          "
          >{{ statusOf(p) }}</span
        >
      </div>
    </section>
  </div>
</template>
