<script setup lang="ts">
/**
 * Le niveau estimé de chaque joueur (`levels`) : un point et son intervalle à 80 %, sur
 * un axe centré sur la moyenne du groupe. Sur PC comme sur téléphone.
 */
import { computed } from 'vue'
import type { Archive } from '../game/archive'
import { levels } from '../game/statsDealLog'
import { nameOf } from '../stores/roster'

const props = defineProps<{ archives: Archive[]; phone?: boolean }>()

const GOOD = '#52a884'
const BAD = '#cc6b4a'
/** Un intervalle à 80 % : ± 1,28 écart type. */
const Z80 = 1.28

const fmt = (v: number): string => {
  const r = Math.round(v)
  return r === 0 ? '0' : `${r > 0 ? '+' : '−'}${Math.abs(r)}`
}

const rows = computed(() => {
  const list = levels(props.archives)
  const span = Math.max(10, ...list.map((l) => Math.abs(l.level) + Z80 * l.sd))
  const x = (v: number): string => `${(50 + (v / span) * 50).toFixed(1)}%`
  return list.map((l) => ({
    key: l.player,
    name: nameOf(l.player),
    color: l.level >= 0 ? GOOD : BAD,
    at: x(l.level),
    from: x(l.level - Z80 * l.sd),
    width: `${((Z80 * l.sd * 2 * 50) / span).toFixed(1)}%`,
    value: fmt(l.level),
    margin: ` ± ${Math.round(Z80 * l.sd)}`,
    deals: l.deals,
  }))
})
</script>

<template>
  <section>
    <h2 class="mb-1 font-display text-xl" :class="phone ? 'mt-6' : 'mt-9 font-normal'">Le niveau estimé</h2>
    <p class="mb-3 text-[13px] leading-relaxed text-sage">
      Ce que chacun apporte à l'écart de points de son équipe, en points par donne, par rapport à la moyenne
      du groupe, une fois retirés le partenaire et les adversaires qu'il a eus. Le trait couvre 80 % des
      valeurs plausibles : tant que deux traits se chevauchent largement, rien ne permet encore de départager
      les deux joueurs.
    </p>
    <p v-if="!rows.length" class="text-[15px] text-sage">
      Pas encore assez de donnes pour estimer un niveau.
    </p>
    <div v-else class="flex flex-col gap-2">
      <div v-for="r in rows" :key="r.key" class="flex items-center gap-2.5">
        <span
          class="shrink-0 text-right text-[15px] font-semibold"
          :class="phone ? 'w-16' : 'w-[74px] text-sm'"
          >{{ r.name }}</span
        >
        <div class="relative h-6 grow">
          <div class="absolute top-0 bottom-0 left-1/2 w-px bg-white/20"></div>
          <div
            class="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full opacity-60"
            :style="{ left: r.from, width: r.width, background: r.color }"
          ></div>
          <div
            class="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full"
            :style="{ left: r.at, background: r.color }"
            :title="`${r.deals} donnes jouées`"
          ></div>
        </div>
        <span
          class="w-[74px] shrink-0 whitespace-nowrap tabular-nums"
          :class="phone ? 'text-[15px]' : 'text-sm'"
        >
          <span class="font-bold" :style="{ color: r.color }">{{ r.value }}</span>
          <span class="text-[12px] text-dusk">{{ r.margin }}</span>
        </span>
      </div>
      <div
        class="mt-1 flex justify-between text-[12px] text-dusk"
        :class="phone ? 'mr-[84px] ml-[74px]' : 'mr-[84px] ml-[84px]'"
      >
        <span>− moins</span><span>moyenne</span><span>plus +</span>
      </div>
    </div>
  </section>
</template>
