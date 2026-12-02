<script setup lang="ts">
/**
 * Points made compared with the announcement, for the taker: one box plot per player on a
 * common axis where zero is marked. The box runs from the first to the third quartile, a
 * line marks the median, a dot and its written value the mean, the whiskers reach the
 * smallest and the largest gap, and the number of contracts ends the row.
 *
 * A switch shows all the contracts, the made ones or the failed ones (gold, green, red);
 * the axis is built on every gap, so it keeps its scale from one view to the other, and the
 * rows stay in place (a player with no contract in a view keeps an empty row). Capots and
 * générales are not in it: they are played for the tricks. The numbers come from
 * `src/game/boxes.ts`. Game in progress and all games, phone and computer.
 */
import { computed, ref } from 'vue'
import { axisScale, boxStats, positionOn } from '../game/boxes'
import { SHADE_HUES, type ShadeHue } from '../game/gridShade'
import type { PlayerId } from '../game/players'
import type { Gaps } from '../game/statsBidding'
import { nameOf } from '../stores/roster'
import { useFloatingTip } from '../composables/useFloatingTip'
import FloatingTip from './FloatingTip.vue'
import GridSwitch from './GridSwitch.vue'
import StatsTitle from './StatsTitle.vue'

const props = defineProps<{
  players: PlayerId[]
  colors: Record<PlayerId, string>
  gaps: Map<PlayerId, Gaps>
}>()

type View = 'all' | 'made' | 'down'
const VIEWS: { id: View; label: string; hue: ShadeHue }[] = [
  { id: 'all', label: 'tous', hue: 'gold' },
  { id: 'made', label: 'réussis', hue: 'green' },
  { id: 'down', label: 'chutés', hue: 'red' },
]
const view = ref<View>('all')
const VIEW_TITLE: Record<View, string> = {
  all: 'tous les contrats',
  made: 'contrats réussis',
  down: 'contrats chutés',
}
const hue = computed(() => SHADE_HUES[VIEWS.find((v) => v.id === view.value)!.hue])

const valuesOf = (g: Gaps, v: View): number[] =>
  v === 'made' ? g.madeGaps : v === 'down' ? g.downs : [...g.madeGaps, ...g.downs]

const signed = (v: number): string => {
  const r = Math.round(v)
  return r === 0 ? '0' : `${r > 0 ? '+' : '−'}${Math.abs(r)}`
}
const decimal = (v: number): string => {
  const r = Math.round(v * 10) / 10
  const text = Math.abs(r).toLocaleString('fr-FR', { maximumFractionDigits: 1 })
  return r === 0 ? '0' : `${r > 0 ? '+' : '−'}${text}`
}
const contracts = (n: number): string => `${n} ${n > 1 ? 'contrats' : 'contrat'}`

/** Every player with at least one contract on points, whatever the view. */
const shown = computed(() =>
  props.players.flatMap((p) => {
    const g = props.gaps.get(p)
    return g && g.madeGaps.length + g.downs.length > 0 ? [{ p, g }] : []
  }),
)
/** One axis for the three views: built on every gap of every player shown. */
const scale = computed(() => axisScale(shown.value.flatMap(({ g }) => valuesOf(g, 'all'))))
/** On a phone, one graduation in two is written (zero always), so that the labels never touch. */
const sparse = (i: number): boolean => (i - scale.value.ticks.indexOf(0)) % 2 !== 0
const at = (v: number): string => `${positionOn(scale.value, v).toFixed(2)}%`

const rows = computed(() =>
  shown.value.map(({ p, g }) => {
    const b = boxStats(valuesOf(g, view.value))
    const name = nameOf(p)
    if (!b)
      return {
        id: p,
        name,
        color: props.colors[p],
        n: 0,
        box: null,
        tip: [name, 'aucun contrat dans cette vue'],
      }
    const mean = positionOn(scale.value, b.mean)
    return {
      id: p,
      name,
      color: props.colors[p],
      n: b.n,
      box: {
        whisker: {
          left: at(b.min),
          width: `${(positionOn(scale.value, b.max) - positionOn(scale.value, b.min)).toFixed(2)}%`,
        },
        min: at(b.min),
        max: at(b.max),
        left: at(b.q1),
        width: `${(positionOn(scale.value, b.q3) - positionOn(scale.value, b.q1)).toFixed(2)}%`,
        median: at(b.median),
        mean: at(b.mean),
        meanText: signed(b.mean),
        /** The mean's value stays inside the plot near its ends. */
        meanShift: mean < 8 ? '0%' : mean > 92 ? '-100%' : '-50%',
      },
      tip: [
        `${name} · ${VIEW_TITLE[view.value]}`,
        `${contracts(b.n)} ; moyenne ${decimal(b.mean)}`,
        `médiane ${decimal(b.median)} ; la moitié des contrats entre ${decimal(b.q1)} et ${decimal(b.q3)}`,
        `du plus petit au plus grand : ${signed(b.min)} à ${signed(b.max)}`,
      ],
    }
  }),
)

const box = ref<HTMLElement | null>(null)
const { tip, show, hide, onHover, onLeave } = useFloatingTip(box)
</script>

<template>
  <section>
    <StatsTitle
      class="mt-6 text-[15px] font-semibold lg:text-[15px]"
      title="Écart à l&#39;annonce"
      help="ecart"
    />
    <p class="mb-2 text-[13px] text-sage lg:text-xs">
      Points faits par le preneur (cartes, dix de der, belote) moins son annonce : à droite du zéro, il a fait
      plus ; à gauche, il manquait des points. La boîte tient la moitié centrale de ses contrats, le trait est
      la médiane, le point la moyenne, les moustaches vont du plus petit au plus grand écart. Capots et
      générales à part.
    </p>
    <p v-if="!rows.length" class="py-3 text-center text-[15px] text-sage lg:text-sm">
      Aucun contrat joué pour l'instant.
    </p>
    <div
      v-else
      ref="box"
      data-grid
      class="relative [--count:3.5rem] [--name:5.5rem] lg:[--count:5.5rem] lg:[--name:11rem]"
      @keydown.esc="hide"
    >
      <div class="flex flex-wrap items-center gap-x-5 gap-y-1.5 pb-2 text-[12.5px] lg:text-xs">
        <GridSwitch v-model="view" label="Contrats" :options="VIEWS" />
      </div>

      <div class="grid grid-cols-[var(--name)_1fr_var(--count)] items-end">
        <span></span>
        <span></span>
        <span class="pb-0.5 text-right text-[10px] font-semibold tracking-[.04em] text-sage">CONTRATS</span>
      </div>
      <div
        v-for="r in rows"
        :key="r.id"
        class="grid grid-cols-[var(--name)_1fr_var(--count)] items-center"
        :aria-label="r.tip.join('. ')"
      >
        <span class="flex min-w-0 items-center pr-2 text-[14px] font-semibold lg:text-[13px]">
          <span
            class="mr-1.5 inline-block size-2 shrink-0 rounded-full"
            :style="{ background: r.color }"
          ></span>
          <span class="truncate">{{ r.name }}</span>
        </span>
        <div
          class="relative h-11 cursor-default"
          @pointerenter="onHover(r.id, r.tip, $event)"
          @pointerleave="onLeave"
          @click="show(r.id, r.tip, $event)"
        >
          <span
            v-for="t in scale.ticks"
            :key="t"
            class="absolute inset-y-0 w-px"
            :class="t === 0 ? 'bg-white/45' : 'bg-white/6'"
            :style="{ left: at(t) }"
          ></span>
          <template v-if="r.box">
            <span
              class="absolute top-[29px] h-[2px] -translate-y-1/2 opacity-80"
              :style="{ left: r.box.whisker.left, width: r.box.whisker.width, background: hue }"
            ></span>
            <span
              class="absolute top-[29px] h-2.5 w-[2px] -translate-x-1/2 -translate-y-1/2"
              :style="{ left: r.box.min, background: hue }"
            ></span>
            <span
              class="absolute top-[29px] h-2.5 w-[2px] -translate-x-1/2 -translate-y-1/2"
              :style="{ left: r.box.max, background: hue }"
            ></span>
            <span
              class="absolute top-[20px] h-[18px] min-w-[2px] rounded-[3px] border-[1.5px]"
              :style="{ left: r.box.left, width: r.box.width, borderColor: hue, background: `${hue}59` }"
            ></span>
            <span
              class="absolute top-[20px] h-[18px] w-[2px] -translate-x-1/2 bg-ivory"
              :style="{ left: r.box.median }"
            ></span>
            <span
              class="absolute top-[29px] size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-felt-dark bg-ivory"
              :style="{ left: r.box.mean }"
            ></span>
            <span
              class="absolute top-0 text-[11px] leading-[14px] font-semibold whitespace-nowrap text-ivory tabular-nums"
              :style="{ left: r.box.mean, transform: `translateX(${r.box.meanShift})` }"
              >{{ r.box.meanText }}</span
            >
          </template>
          <span v-else class="absolute top-[22px] left-2 text-[12px] text-dusk">aucun contrat</span>
          <span
            v-if="tip?.id === r.id"
            class="pointer-events-none absolute inset-0 rounded-[4px] ring-1 ring-ivory/50"
          ></span>
        </div>
        <span class="text-right text-[14px] tabular-nums text-mist lg:text-[13px]">{{ r.n }}</span>
      </div>
      <div class="grid grid-cols-[var(--name)_1fr_var(--count)]">
        <span></span>
        <div class="relative h-5 text-[11px] text-dusk tabular-nums">
          <span
            v-for="(t, i) in scale.ticks"
            :key="t"
            class="absolute top-1 whitespace-nowrap"
            :class="[t === 0 ? 'font-semibold text-mist' : '', sparse(i) ? 'max-lg:hidden' : '']"
            :style="{
              left: at(t),
              transform: `translateX(${i === 0 ? '0' : i === scale.ticks.length - 1 ? '-100%' : '-50%'})`,
            }"
            >{{ signed(t) }}</span
          >
        </div>
        <span></span>
      </div>
      <FloatingTip :tip="tip" />
    </div>
  </section>
</template>
