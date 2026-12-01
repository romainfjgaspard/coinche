<script setup lang="ts">
/**
 * Points faits comparés à l'annonce, pour le preneur : de combien il dépasse quand il
 * réussit (barre verte, à droite), de combien il manque quand il chute (barre orange, à
 * gauche). Deux barres par joueur, sur une même échelle : simple à lire, même avec peu
 * de contrats (le nombre est écrit à côté de chaque moyenne).
 */
import { computed } from 'vue'
import StatsTitle from './StatsTitle.vue'
import type { PlayerId } from '../game/players'
import { type Gaps, averageOf } from '../game/statsBidding'
import { nameOf } from '../stores/roster'

const props = defineProps<{
  players: PlayerId[]
  colors: Record<PlayerId, string>
  gaps: Map<PlayerId, Gaps>
}>()

const GOOD = '#52a884'
const BAD = '#cc6b4a'

const signed = (v: number): string => {
  const r = Math.round(v)
  return r === 0 ? '0' : `${r > 0 ? '+' : '−'}${Math.abs(r)}`
}

const rows = computed(() => {
  const list = props.players
    .map((p) => ({ p, e: props.gaps.get(p) }))
    .filter((x): x is { p: PlayerId; e: Gaps } => Boolean(x.e && x.e.madeGaps.length + x.e.downs.length > 0))
    .map(({ p, e }) => ({ p, made: averageOf(e.madeGaps), down: averageOf(e.downs), e }))
  const max = Math.max(10, ...list.flatMap((r) => [Math.abs(r.made ?? 0), Math.abs(r.down ?? 0)]))
  /** Le plus grand écart prend 30 % de la ligne de chaque côté : la place restante est pour l'étiquette. */
  const share = (v: number): string => `${((Math.abs(v) / max) * 30).toFixed(1)}%`
  return list.map((r) => ({
    id: r.p,
    name: nameOf(r.p),
    color: props.colors[r.p],
    made: r.made === null ? null : { width: share(r.made), label: signed(r.made), n: r.e.madeGaps.length },
    down: r.down === null ? null : { width: share(r.down), label: signed(r.down), n: r.e.downs.length },
  }))
})
</script>

<template>
  <section>
    <StatsTitle
      class="mt-6 text-[15px] font-semibold lg:text-[15px]"
      title="Écart à l&#39;annonce"
      help="ecart"
    />
    <p class="mb-3 text-[13px] text-sage lg:text-xs">
      Points faits par le preneur (cartes, dix de der, belote) moins son annonce, en moyenne : à droite quand
      il réussit, à gauche quand il chute. Entre parenthèses, le nombre de contrats. Capots et générales à
      part.
    </p>
    <p v-if="!rows.length" class="py-3 text-center text-[15px] text-sage lg:text-sm">
      Aucun contrat joué pour l'instant.
    </p>
    <div v-else class="flex flex-col gap-2.5">
      <div v-for="r in rows" :key="r.id" class="flex items-center gap-2">
        <span class="w-[72px] shrink-0 truncate text-[15px] font-semibold lg:text-[13px]">
          <span
            class="mr-1.5 inline-block size-2 rounded-full align-middle"
            :style="{ background: r.color }"
          ></span
          >{{ r.name }}
        </span>
        <div class="relative h-7 grow">
          <div class="absolute -top-1 -bottom-1 left-1/2 w-px bg-white/25"></div>
          <div
            v-if="r.down"
            class="absolute top-0 right-1/2 mr-px flex h-7 items-center justify-start rounded-l-[4px]"
            :style="{ width: r.down.width, background: BAD }"
            :title="`${r.down.n} contrats chutés`"
          ></div>
          <span
            v-if="r.down"
            class="absolute top-1/2 -translate-y-1/2 pr-1.5 text-[13px] font-semibold whitespace-nowrap tabular-nums lg:text-xs"
            :style="{ right: `calc(50% + ${r.down.width})` }"
            >{{ r.down.label }} <span class="font-normal text-dusk">({{ r.down.n }})</span></span
          >
          <div
            v-if="r.made"
            class="absolute top-0 left-1/2 ml-px h-7 rounded-r-[4px]"
            :style="{ width: r.made.width, background: GOOD }"
            :title="`${r.made.n} contrats réussis`"
          ></div>
          <span
            v-if="r.made"
            class="absolute top-1/2 -translate-y-1/2 pl-1.5 text-[13px] font-semibold whitespace-nowrap tabular-nums lg:text-xs"
            :style="{ left: `calc(50% + ${r.made.width})` }"
            >{{ r.made.label }} <span class="font-normal text-dusk">({{ r.made.n }})</span></span
          >
        </div>
      </div>
      <div class="ml-[80px] flex justify-between text-[12px] text-dusk lg:text-[11px]">
        <span>chuté : il manquait</span><span>réussi : en plus</span>
      </div>
    </div>
  </section>
</template>
