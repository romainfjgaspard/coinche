<script setup lang="ts">
/**
 * Des distributions en tableau coloré : une ligne par joueur, une colonne par catégorie
 * (palier d'annonce, tranche de temps…), la part de chaque case écrite et teintée d'or,
 * d'autant plus soutenu qu'elle est grande. Remplace les courbes lissées, illisibles
 * tant qu'il y a peu de parties : ici, rien n'est inventé entre deux paliers.
 *
 * La teinte se lit à l'échelle de tout le tableau, pour comparer les joueurs entre eux.
 * Sur téléphone, le tableau glisse de côté, le nom restant fixé à gauche.
 */
import { computed } from 'vue'

export interface GridSeries {
  id: string
  name: string
  /** La couleur du joueur, en pastille devant son nom (jamais sur le texte) */
  color: string
  /** Une part (en %) par catégorie */
  values: number[]
  /** Ce qu'on écrit en fin de ligne : « moy. 96 », « passe 64 % » */
  note?: string
}

const props = withDefaults(
  defineProps<{
    series: GridSeries[]
    categories: string[]
    /** Ce que mesure une case, pour l'infobulle : « de ses annonces chiffrées » */
    unit?: string
    empty?: string
  }>(),
  { unit: '', empty: 'Pas encore assez de données.' },
)

const max = computed(() => Math.max(1, ...props.series.flatMap((s) => s.values)))

const rows = computed(() =>
  props.series.map((s) => ({
    ...s,
    cells: s.values.map((v, i) => {
      const t = v / max.value
      const alpha = v > 0 ? 0.1 + t * 0.75 : 0
      return {
        key: props.categories[i],
        text: v > 0 ? (v < 1 ? '<1' : String(Math.round(v))) : '',
        background: v > 0 ? `rgba(217,164,65,${alpha.toFixed(2)})` : 'rgba(255,255,255,.03)',
        // Encre sombre sur l'or soutenu, claire sinon.
        color: alpha > 0.5 ? '#0a2a1f' : '#faf9f5',
        title: `${s.name} · ${props.categories[i]} : ${Math.round(v)} %${props.unit ? ` ${props.unit}` : ''}`,
      }
    }),
  })),
)
</script>

<template>
  <p v-if="!series.length" class="py-3 text-center text-[15px] text-sage lg:text-sm">{{ empty }}</p>
  <div v-else class="-mx-5 overflow-x-auto max-[380px]:-mx-4 lg:mx-0">
    <table class="w-full border-separate border-spacing-[2px] text-[13px] tabular-nums lg:text-xs">
      <thead>
        <tr class="text-[11px] tracking-[.04em] text-sage lg:text-[10px]">
          <th class="sticky left-0 z-[1] bg-felt-dark pl-5 max-[380px]:pl-4 lg:pl-0"></th>
          <th
            v-for="c in categories"
            :key="c"
            class="min-w-[1.45rem] px-0 pb-1 text-center font-semibold lg:min-w-[2.1rem] lg:px-0.5"
          >
            {{ c }}
          </th>
          <th class="hidden pb-1 pl-2 text-left font-semibold lg:table-cell"></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in rows" :key="r.id">
          <td
            class="sticky left-0 z-[1] bg-felt-dark py-1 pr-1.5 pl-5 font-semibold whitespace-nowrap max-[380px]:pl-4 lg:pr-2 lg:pl-0"
          >
            <span
              class="mr-1.5 inline-block size-2 rounded-full align-middle"
              :style="{ background: r.color }"
            ></span
            >{{ r.name }}
            <!-- Sur téléphone, la moyenne passe sous le nom : en fin de ligne, elle sortait de l'écran. -->
            <span
              v-if="r.note"
              class="block max-w-[5.5rem] text-[11px] leading-tight font-normal whitespace-normal text-sage lg:hidden"
              >{{ r.note }}</span
            >
          </td>
          <td
            v-for="c in r.cells"
            :key="c.key"
            class="h-9 rounded-[4px] text-center text-[12px] font-semibold lg:h-8 lg:text-xs"
            :style="{ background: c.background, color: c.color }"
            :title="c.title"
          >
            {{ c.text }}
          </td>
          <td class="hidden py-1 pl-2 text-[11px] whitespace-nowrap text-sage lg:table-cell">
            {{ r.note }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
