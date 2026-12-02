<script setup lang="ts">
/**
 * A distribution as a coloured grid: one row per player or duo, one column per category
 * (bid tier, time band...), each cell writing its share of the row and tinted by it. Nothing
 * is invented between two categories, unlike a smoothed curve.
 *
 * - A fixed bar of switches sits above the grid: the colour scale (the whole table, or each
 *   column making 100 %), and, when the data have an outcome, all / made / failed (gold,
 *   green, red). A cell is always a share of all the row's entries, so that made + failed
 *   make all, cell by cell. Switching changes neither the bar nor the height of the grid.
 * - Summary columns come right after the name, in bold; count columns end the row.
 * - Hovering a cell (or tapping it, on a phone) opens a tooltip over the grid: its value,
 *   its count and, with an outcome, the success rate of its category.
 * - On a phone the grid slides sideways, the name and the summary columns staying fixed on
 *   the left so that they read without sliding.
 *
 * The tint itself is computed in `src/game/gridShade.ts`.
 */
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { type ShadeHue, type ShadeScale, intensities, percentLabel, shadeOf } from '../game/gridShade'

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
  /** With an outcome: the won entries per category (made contract, won coinche). */
  wins?: number[]
  /** Under the name on a phone, at the end of the row on a computer: « moy. 96 » */
  note?: string
  summary?: GridText[]
  trailing?: GridText[]
}

export interface GridHead {
  label: string
  title?: string
}

/** The words of the outcome switch: « Contrats : tous | réussis | chutés ». */
export interface GridOutcome {
  label: string
  options: [string, string, string]
  /** The tooltip line on the success of a category: « Réussis à ce palier » */
  rate: string
}

const props = withDefaults(
  defineProps<{
    series: GridSeries[]
    categories: string[]
    /** What a cell is a share of, for the tooltip: « de ses contrats » */
    share: string
    outcome?: GridOutcome
    summaryHeads?: GridHead[]
    trailingHeads?: GridHead[]
    empty?: string
  }>(),
  {
    outcome: undefined,
    summaryHeads: () => [],
    trailingHeads: () => [],
    empty: 'Pas encore assez de données.',
  },
)

type Mode = 'all' | 'wins' | 'losses'
const MODES: Mode[] = ['all', 'wins', 'losses']
const HUE: Record<Mode, ShadeHue> = { all: 'gold', wins: 'green', losses: 'red' }
/** The switch buttons, in the colour their cells take. */
const ACTIVE: Record<ShadeHue, string> = {
  gold: 'border-gold bg-gold/20 text-gold',
  green: 'border-[#52a884] bg-[#52a884]/20 text-[#7cc4a5]',
  red: 'border-[#cc6b4a] bg-[#cc6b4a]/20 text-[#e3957a]',
}
const SCALES: { id: ShadeScale; label: string }[] = [
  { id: 'table', label: 'à l’échelle du tableau' },
  { id: 'column', label: 'par colonne' },
]

const scale = ref<ShadeScale>('table')
const mode = ref<Mode>('all')

const sum = (l: number[]): number => l.reduce((s, v) => s + v, 0)
const countsOf = (s: GridSeries, m: Mode): number[] =>
  m === 'all' || !s.wins ? s.counts : m === 'wins' ? s.wins : s.counts.map((c, i) => c - s.wins![i])
const rate = (a: number, b: number): number => Math.round((100 * a) / b)

const rows = computed(() => {
  const m = props.outcome ? mode.value : 'all'
  const percents = props.series.map((s) => {
    const total = sum(s.counts)
    return countsOf(s, m).map((c) => (total ? (100 * c) / total : 0))
  })
  const levels = intensities(percents, scale.value)
  return props.series.map((s, r) => {
    const total = sum(s.counts)
    const shown = countsOf(s, m)
    return {
      ...s,
      cells: percents[r].map((p, i) => {
        const tip = [
          `${s.name} · ${props.categories[i]}`,
          `${percentLabel(p) || '0\u00a0%'} ${props.share}${m === 'all' ? '' : `, ${props.outcome!.options[MODES.indexOf(m)]}`} : ${shown[i]} sur ${total}`,
        ]
        if (props.outcome && s.wins && s.counts[i])
          tip.push(
            `${props.outcome.rate} : ${s.wins[i]} sur ${s.counts[i]} (${rate(s.wins[i], s.counts[i])}\u00a0%)`,
          )
        return { key: props.categories[i], text: percentLabel(p), tip, ...shadeOf(levels[r][i], HUE[m]) }
      }),
    }
  })
})
const hasNote = computed(() => props.series.some((s) => s.note))

/** The least width of the table: below it, the grid slides sideways. */
const minWidth = computed(
  () =>
    `calc(var(--name) + ${props.summaryHeads.length} * var(--sum) + ${props.categories.length} * var(--cat) + ${props.trailingHeads.length} * var(--trail)${hasNote.value ? ' + var(--note)' : ''})`,
)
const stickyLeft = (i: number): string => `calc(var(--name) + ${i} * var(--sum))`

// --- The tooltip: over the grid, never in the flow, so that opening it moves nothing.
const box = ref<HTMLElement | null>(null)
const tipId = useId()
const tip = ref<{ id: string; lines: string[]; x: number; y: number; align: 'left' | 'right' } | null>(null)

function show(id: string, lines: string[] | undefined, event: Event): void {
  if (!lines?.length || !box.value) return
  const cell = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const frame = box.value.getBoundingClientRect()
  // The computer layout is drawn at 1920 px and scaled: back to the unscaled pixels.
  const zoom = frame.width / box.value.offsetWidth || 1
  const left = (cell.left - frame.left) / zoom
  const right = (frame.right - cell.right) / zoom
  const align = left < right ? 'left' : 'right'
  tip.value = {
    id,
    lines,
    x: Math.max(0, align === 'left' ? left : right),
    y: (cell.top - frame.top) / zoom,
    align,
  }
}
const hide = (): void => {
  tip.value = null
}
function onHover(id: string, lines: string[] | undefined, event: PointerEvent): void {
  if (event.pointerType === 'mouse') show(id, lines, event)
}
function onLeave(event: PointerEvent): void {
  if (event.pointerType === 'mouse') hide()
}
function onOutside(event: PointerEvent): void {
  if (tip.value && box.value && !box.value.contains(event.target as Node)) hide()
}
onMounted(() => document.addEventListener('pointerdown', onOutside))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutside))
</script>

<template>
  <p v-if="!series.length" class="py-3 text-center text-[15px] text-sage lg:text-sm">{{ empty }}</p>
  <div v-else ref="box" data-grid class="relative" @keydown.esc="hide">
    <div class="flex flex-wrap items-center gap-x-5 gap-y-1.5 pb-2 text-[12.5px] lg:text-xs">
      <div role="group" aria-label="Couleur" class="flex items-center gap-1.5">
        <span class="text-sage">Couleur :</span>
        <button
          v-for="s in SCALES"
          :key="s.id"
          type="button"
          class="cursor-pointer rounded-full border px-2.5 py-[3px] whitespace-nowrap"
          :class="scale === s.id ? ACTIVE.gold : 'border-white/15 text-mist hover:border-white/35'"
          :aria-pressed="scale === s.id"
          @click="scale = s.id"
        >
          {{ s.label }}
        </button>
      </div>
      <div v-if="outcome" role="group" :aria-label="outcome.label" class="flex items-center gap-1.5">
        <span class="text-sage">{{ outcome.label }} :</span>
        <button
          v-for="(o, i) in outcome.options"
          :key="o"
          type="button"
          class="cursor-pointer rounded-full border px-2.5 py-[3px] whitespace-nowrap"
          :class="
            mode === MODES[i] ? ACTIVE[HUE[MODES[i]]] : 'border-white/15 text-mist hover:border-white/35'
          "
          :aria-pressed="mode === MODES[i]"
          @click="mode = MODES[i]"
        >
          {{ o }}
        </button>
      </div>
    </div>

    <div class="-mx-5 overflow-x-auto max-[380px]:-mx-4 lg:mx-0" @scroll.passive="hide">
      <table
        class="w-full table-fixed border-collapse text-[13px] tabular-nums [--cat:2.75rem] [--name:7.25rem] [--note:0rem] [--sum:3.25rem] [--trail:3.6rem] max-[380px]:[--name:7rem] lg:text-xs lg:[--cat:3rem] lg:[--name:11rem] lg:[--note:9rem] lg:[--sum:5rem] lg:[--trail:5.5rem]"
        :style="{ minWidth }"
      >
        <colgroup>
          <col :style="{ width: 'var(--name)' }" />
          <col v-for="h in summaryHeads" :key="h.label" :style="{ width: 'var(--sum)' }" />
          <col v-for="c in categories" :key="c" />
          <col v-for="h in trailingHeads" :key="h.label" :style="{ width: 'var(--trail)' }" />
          <col v-if="hasNote" :style="{ width: 'var(--note)' }" />
        </colgroup>
        <thead>
          <tr class="text-[11px] tracking-[.04em] text-sage lg:text-[10px]">
            <th class="sticky left-0 z-[1] bg-felt-dark"></th>
            <th
              v-for="(h, i) in summaryHeads"
              :key="h.label"
              class="sticky z-[1] bg-felt-dark px-0.5 pb-1 text-center font-semibold"
              :class="{ 'border-r border-white/10': i === summaryHeads.length - 1 }"
              :style="{ left: stickyLeft(i) }"
              :title="h.title"
            >
              {{ h.label }}
            </th>
            <th v-for="c in categories" :key="c" class="px-0 pb-1 text-center font-semibold">{{ c }}</th>
            <th
              v-for="h in trailingHeads"
              :key="h.label"
              class="px-0.5 pb-1 text-center font-semibold"
              :title="h.title"
            >
              {{ h.label }}
            </th>
            <th v-if="hasNote"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.id">
            <td
              class="sticky left-0 z-[1] bg-felt-dark py-0.5 pr-1.5 pl-5 leading-tight font-semibold max-[380px]:pl-4 lg:pr-2 lg:pl-0"
              :class="{ 'border-r border-white/10': !summaryHeads.length }"
            >
              <span class="flex items-center">
                <span
                  v-if="r.color"
                  class="mr-1.5 inline-block size-2 shrink-0 rounded-full"
                  :style="{ background: r.color }"
                ></span>
                <span class="min-w-0 break-words">{{ r.name }}</span>
              </span>
              <!-- On a phone the note goes under the name: at the end of the row, it left the screen. -->
              <span v-if="r.note" class="block text-[11px] leading-tight font-normal text-sage lg:hidden">{{
                r.note
              }}</span>
            </td>
            <td
              v-for="(t, i) in r.summary ?? []"
              :key="`s${i}`"
              class="sticky z-[1] bg-felt-dark p-[1px]"
              :class="{ 'border-r border-white/10': i === summaryHeads.length - 1 }"
              :style="{ left: stickyLeft(i) }"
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
            <td v-for="(t, i) in r.trailing ?? []" :key="`t${i}`" class="p-[1px]">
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
            <td v-if="hasNote" class="overflow-hidden p-0 text-[11px] lg:pl-2 whitespace-nowrap text-sage">
              <span class="hidden lg:inline">{{ r.note }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div
      v-if="tip"
      :id="tipId"
      role="tooltip"
      class="pointer-events-none absolute z-10 max-w-[18rem] -translate-y-full rounded-lg border border-white/15 bg-felt-dark/95 px-2.5 py-1.5 text-[12px] leading-snug text-mist shadow-lg"
      :style="{ top: `${tip.y - 4}px`, [tip.align]: `${tip.x}px` }"
    >
      <p class="font-semibold text-ivory">{{ tip.lines[0] }}</p>
      <p v-for="l in tip.lines.slice(1)" :key="l">{{ l }}</p>
    </div>
  </div>
</template>
