<script setup lang="ts">
/**
 * A distribution as a coloured grid: one row per player or duo, one column per category
 * (bid tier, time band...), each cell writing its share of the row and tinted by it. Nothing
 * is invented between two categories, unlike a smoothed curve.
 *
 * - A fixed bar of switches sits above the grid: what is counted, when the parent offers
 *   two measures (decisions or time spent), and the colour scale (the whole table, or each
 *   column making 100 %). Switching changes neither the bar nor the height of the grid.
 * - The percentages written are rounded row by row (`src/game/gridShares.ts`): a row adds
 *   up to 100. The tint follows the exact share.
 * - Summary columns come right after the name, in bold; count columns end the row. A gap
 *   sets both apart from the categories.
 * - Hovering a cell (or tapping it, on a phone) opens a tooltip over the grid: its value and
 *   its count.
 * - On a phone the grid slides sideways, the name and the summary columns staying fixed on
 *   the left so that they read without sliding.
 *
 * The tint itself is computed in `src/game/gridShade.ts`.
 */
import { computed, ref } from 'vue'
import { type ShadeScale, intensities, shadeOf } from '../game/gridShade'
import { largestRemainder, shareLabel } from '../game/gridShares'
import { useFloatingTip } from '../composables/useFloatingTip'
import FloatingTip from './FloatingTip.vue'
import GridSwitch from './GridSwitch.vue'

/** A summary or count cell: its text, and what its tooltip says. */
export interface GridText {
  text: string
  tip?: string
  /** A text colour that stands out (the stars) */
  ink?: string
}

export interface GridSeries {
  id: string
  name: string
  /** A dot before the name, in the player's colour (never on the text) */
  color?: string
  /** Entries per category; every cell is a share of their sum. */
  counts: number[]
  summary?: GridText[]
  trailing?: GridText[]
}

export interface GridHead {
  label: string
  title?: string
}

/**
 * The words of the measure switch, « Compter : les décisions | le temps passé »: the parent
 * holds the chosen measure (`v-model:measure`) and gives the counts it calls for.
 */
export interface GridMeasure {
  label: string
  options: { id: string; label: string }[]
}

const props = withDefaults(
  defineProps<{
    series: GridSeries[]
    categories: string[]
    /** What a cell is a share of, for the tooltip: « de ses annonces chiffrées » */
    share: string
    /** The measure switch, when the parent counts in two ways */
    measures?: GridMeasure
    /** How a count reads in the tooltip: « 3 », or « 1 min 30 s » for time spent */
    countLabel?: (n: number) => string
    summaryHeads?: GridHead[]
    trailingHeads?: GridHead[]
    /** The least width of a category column, when its labels are longer than a bid tier's */
    categoryWidth?: string
    empty?: string
  }>(),
  {
    measures: undefined,
    categoryWidth: undefined,
    countLabel: (n: number) => String(n),
    summaryHeads: () => [],
    trailingHeads: () => [],
    empty: 'Pas encore assez de données.',
  },
)

const SCALES: { id: ShadeScale; label: string }[] = [
  { id: 'table', label: 'à l’échelle du tableau' },
  { id: 'column', label: 'par colonne' },
]

const scale = ref<ShadeScale>('table')
const measure = defineModel<string>('measure', { default: '' })

const sum = (l: number[]): number => l.reduce((s, v) => s + v, 0)

const rows = computed(() => {
  const percents = props.series.map((s) => {
    const total = sum(s.counts)
    return s.counts.map((c) => (total ? (100 * c) / total : 0))
  })
  const levels = intensities(percents, scale.value)
  return props.series.map((s, r) => {
    const total = sum(s.counts)
    const written = largestRemainder(s.counts)
    return {
      ...s,
      cells: percents[r].map((_, i) => {
        const text = shareLabel(written[i], s.counts[i])
        const tip = [
          `${s.name} · ${props.categories[i]}`,
          `${text || '0\u00a0%'} ${props.share} : ${props.countLabel(s.counts[i])} sur ${props.countLabel(total)}`,
        ]
        return { key: props.categories[i], text, tip, ...shadeOf(levels[r][i]) }
      }),
    }
  })
})
/** The least width of the table: below it, the grid slides sideways. */
const minWidth = computed(
  () =>
    `calc(var(--name) + ${props.summaryHeads.length} * var(--sum) + var(--gap) + ${props.categories.length} * var(--cat) + ${props.trailingHeads.length ? `var(--gap) + ${props.trailingHeads.length} * var(--trail)` : '0px'})`,
)
/** The last column before the categories (the name when there is no summary) carries the gap. */
const lastSummary = computed(() => props.summaryHeads.length - 1)
const GAP_AFTER = { paddingRight: 'calc(var(--gap) + 1px)' }
const GAP_BEFORE = { paddingLeft: 'calc(var(--gap) + 1px)' }
const stickyLeft = (i: number): string => `calc(var(--name) + ${i} * var(--sum))`

// --- The tooltip: over the grid, never in the flow, so that opening it moves nothing.
const box = ref<HTMLElement | null>(null)
const { tip, show, hide, onHover, onLeave } = useFloatingTip(box)
</script>

<template>
  <p v-if="!series.length" class="py-3 text-center text-[15px] text-sage lg:text-sm">{{ empty }}</p>
  <div v-else ref="box" data-grid class="relative" @keydown.esc="hide">
    <div class="flex flex-wrap items-center gap-x-5 gap-y-1.5 pb-2 text-[12.5px] lg:text-xs">
      <GridSwitch v-if="measures" v-model="measure" :label="measures.label" :options="measures.options" />
      <GridSwitch v-model="scale" label="Couleur" :options="SCALES" />
    </div>

    <div class="-mx-5 overflow-x-auto max-[380px]:-mx-4 lg:mx-0" @scroll.passive="hide">
      <table
        class="w-full table-fixed border-collapse text-[13px] tabular-nums [--cat:2.75rem] [--gap:.5rem] [--name:7.25rem] [--sum:3.25rem] [--trail:3.6rem] max-[380px]:[--name:7rem] lg:text-xs lg:[--cat:3rem] lg:[--gap:1rem] lg:[--name:11rem] lg:[--sum:5rem] lg:[--trail:5.5rem]"
        :style="{ minWidth, ...(categoryWidth ? { '--cat': categoryWidth } : {}) }"
      >
        <colgroup>
          <col :style="{ width: summaryHeads.length ? 'var(--name)' : 'calc(var(--name) + var(--gap))' }" />
          <col
            v-for="(h, i) in summaryHeads"
            :key="h.label"
            :style="{ width: i === lastSummary ? 'calc(var(--sum) + var(--gap))' : 'var(--sum)' }"
          />
          <col v-for="c in categories" :key="c" />
          <col
            v-for="(h, i) in trailingHeads"
            :key="h.label"
            :style="{ width: i === 0 ? 'calc(var(--trail) + var(--gap))' : 'var(--trail)' }"
          />
        </colgroup>
        <thead>
          <tr class="text-[11px] tracking-[.04em] text-sage lg:text-[10px]">
            <th class="sticky left-0 z-[1] bg-felt-dark"></th>
            <th
              v-for="(h, i) in summaryHeads"
              :key="h.label"
              class="sticky z-[1] bg-felt-dark px-0.5 pb-1 text-center font-semibold"
              :style="{ left: stickyLeft(i), ...(i === lastSummary ? GAP_AFTER : {}) }"
              :title="h.title"
            >
              {{ h.label }}
            </th>
            <th
              v-for="c in categories"
              :key="c"
              class="px-0 pb-1 text-center font-semibold whitespace-nowrap"
            >
              {{ c }}
            </th>
            <th
              v-for="(h, i) in trailingHeads"
              :key="h.label"
              class="px-0.5 pb-1 text-center font-semibold"
              :style="i === 0 ? GAP_BEFORE : undefined"
              :title="h.title"
            >
              {{ h.label }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.id">
            <td
              class="sticky left-0 z-[1] bg-felt-dark py-0.5 pr-1.5 pl-5 leading-tight font-semibold max-[380px]:pl-4 lg:pr-2 lg:pl-0"
              :style="summaryHeads.length ? undefined : { paddingRight: 'var(--gap)' }"
            >
              <span class="flex items-center">
                <span
                  v-if="r.color"
                  class="mr-1.5 inline-block size-2 shrink-0 rounded-full"
                  :style="{ background: r.color }"
                ></span>
                <span class="min-w-0 break-words">{{ r.name }}</span>
              </span>
            </td>
            <td
              v-for="(t, i) in r.summary ?? []"
              :key="`s${i}`"
              class="sticky z-[1] bg-felt-dark p-[1px]"
              :style="{ left: stickyLeft(i), ...(i === lastSummary ? GAP_AFTER : {}) }"
            >
              <div
                class="flex h-9 items-center justify-center rounded-[4px] bg-white/4 font-bold whitespace-nowrap text-ivory lg:h-8"
                :aria-label="t.tip"
                @pointerenter="onHover(`${r.id}s${i}`, t.tip ? [r.name, t.tip] : undefined, $event)"
                @pointerleave="onLeave"
                @click="show(`${r.id}s${i}`, t.tip ? [r.name, t.tip] : undefined, $event)"
              >
                {{ t.text }}
              </div>
            </td>
            <td v-for="c in r.cells" :key="c.key" class="p-[1px]">
              <div
                class="flex h-9 items-center justify-center rounded-[4px] text-[12px] font-semibold whitespace-nowrap lg:h-8 lg:text-xs"
                :class="{ 'ring-1 ring-ivory/70': tip?.id === `${r.id}·${c.key}` }"
                :style="{ background: c.background, color: c.ink }"
                :aria-label="c.tip.join('. ')"
                @pointerenter="onHover(`${r.id}·${c.key}`, c.tip, $event)"
                @pointerleave="onLeave"
                @click="show(`${r.id}·${c.key}`, c.tip, $event)"
              >
                {{ c.text }}
              </div>
            </td>
            <td
              v-for="(t, i) in r.trailing ?? []"
              :key="`t${i}`"
              class="p-[1px]"
              :style="i === 0 ? GAP_BEFORE : undefined"
            >
              <div
                class="flex h-9 items-center justify-center whitespace-nowrap text-mist lg:h-8"
                :style="t.ink ? { color: t.ink } : undefined"
                :aria-label="t.tip"
                @pointerenter="onHover(`${r.id}t${i}`, t.tip ? [r.name, t.tip] : undefined, $event)"
                @pointerleave="onLeave"
                @click="show(`${r.id}t${i}`, t.tip ? [r.name, t.tip] : undefined, $event)"
              >
                {{ t.text }}
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <FloatingTip :tip="tip" />
  </div>
</template>
