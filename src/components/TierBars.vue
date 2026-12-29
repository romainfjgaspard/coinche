<script setup lang="ts">
/**
 * How high each one goes, tier by tier (80 to 170, capot, générale), read in one look: a row
 * per player or duo, a bar per tier, green for what was won and red for what was lost. Under
 * each bar, the share won there. On demand, a pale bar behind says how often he spoke at that
 * tier: what is played is part of it.
 *
 * - Heights are shares of the row's own entries (`src/game/tierBars.ts`): players compare
 *   whatever the number of games each one played. The counts are in the tooltip.
 * - A row carries figures: two before the tiers and some after them on a computer; on a
 *   phone, a line beside the name and one under it. The twelve tiers fit a phone: nothing
 *   slides sideways.
 * - With announcements, one switch shows them; the bars open on what was played alone. It
 *   moves nothing: the bars keep their place and their full height.
 */
import { computed, ref } from 'vue'
import { useFloatingTip } from '../composables/useFloatingTip'
import { SHADE_HUES } from '../game/gridShade'
import { BID_LABEL, BID_LEVELS } from '../game/statsBidding'
import { type TierEntries, tierBars } from '../game/tierBars'
import FloatingTip from './FloatingTip.vue'
import GridSwitch from './GridSwitch.vue'

/** A figure of the row, and what its tooltip says. */
export interface TierFigure {
  text: string
  tip?: string
}
export interface TierHead {
  label: string
  title?: string
  /** Its name in the line of a phone, before the figure */
  phone?: string
}
export interface TierBarsRow extends TierEntries {
  id: string
  name: string
  /** A dot before the name, in the player's colour */
  color?: string
  before: TierFigure[]
  after: TierFigure[]
}

const props = withDefaults(
  defineProps<{
    rows: TierBarsRow[]
    beforeHeads: TierHead[]
    afterHeads: TierHead[]
    /** What the bars count, and how its two outcomes are called: « contrats », « réussis », « chutés » */
    words: { played: string; won: string; lost: string }
    phone?: boolean
    /** Lower bars, for the blocks that count few entries */
    low?: boolean
    empty: string
  }>(),
  { phone: false, low: false },
)

const VIEWS = [
  { id: 'played', label: 'contrats seuls' },
  { id: 'all', label: 'avec les annonces' },
]
const view = ref('played')
const hasSaid = computed(() => props.rows.some((r) => r.said))
const withSaid = computed(() => hasSaid.value && view.value === 'all')

const sum = (l: number[]): number => l.reduce((s, v) => s + v, 0)
const share = (a: number, b: number): string => `${Math.round((100 * a) / b)}\u00a0%`

const lines = computed(() => {
  const bars = tierBars(props.rows, withSaid.value)
  return props.rows.map((r, k) => {
    const played = r.won.map((w, i) => w + r.lost[i])
    return {
      ...r,
      tiers: bars[k].map((bar, i) => {
        const tip = [`${r.name} · ${BID_LABEL[BID_LEVELS[i]]}`]
        if (r.said?.[i])
          tip.push(`${share(r.said[i], sum(r.said))} de ses annonces : ${r.said[i]} sur ${sum(r.said)}`)
        if (played[i]) {
          tip.push(
            `${share(played[i], sum(played))} de ses ${props.words.played} : ${played[i]} sur ${sum(played)}`,
          )
          tip.push(`${r.won[i]} ${props.words.won}, ${r.lost[i]} ${props.words.lost}`)
        }
        return {
          id: `${r.id}·${BID_LEVELS[i]}`,
          label: BID_LABEL[BID_LEVELS[i]],
          tip: tip.length > 1 ? tip : undefined,
          rate: bar.rate === null ? '' : `${bar.rate}${props.phone ? '' : '\u00a0'}%`,
          said: `${100 * bar.said}%`,
          won: `${100 * bar.won}%`,
          lost: `${100 * bar.lost}%`,
        }
      }),
    }
  })
})

const box = ref<HTMLElement | null>(null)
const { tip, show, hide, onHover, onLeave } = useFloatingTip(box)
const figureTip = (name: string, f: TierFigure): string[] | undefined => (f.tip ? [name, f.tip] : undefined)
</script>

<template>
  <p v-if="!rows.length" class="py-3 text-center text-[15px] text-sage lg:text-sm">{{ empty }}</p>
  <div v-else ref="box" data-tier-bars class="relative" @keydown.esc="hide">
    <div v-if="hasSaid" class="pb-2 text-[12.5px] lg:text-xs">
      <GridSwitch v-model="view" label="Voir" :options="VIEWS" />
    </div>

    <div v-if="!phone" class="flex items-end gap-4 pb-1 text-[10px] font-semibold tracking-[.04em] text-sage">
      <span class="w-44 shrink-0"></span>
      <span v-for="h in beforeHeads" :key="h.label" class="w-16 shrink-0 text-center" :title="h.title">
        {{ h.label }}
      </span>
      <div class="grid grow grid-cols-12 gap-1 text-center">
        <span v-for="c in BID_LEVELS" :key="c">{{ BID_LABEL[c] }}</span>
      </div>
      <span v-for="h in afterHeads" :key="h.label" class="w-24 shrink-0 text-center" :title="h.title">
        {{ h.label }}
      </span>
    </div>

    <div
      v-for="l in lines"
      :key="l.id"
      class="border-t border-white/8 py-2"
      :class="{ 'flex items-end gap-4': !phone }"
    >
      <div class="flex items-baseline" :class="{ 'w-44 shrink-0 pb-px': !phone }">
        <span
          v-if="l.color"
          class="mr-1.5 size-2 shrink-0 self-center rounded-full"
          :style="{ background: l.color }"
        ></span>
        <span class="font-semibold" :class="phone ? 'text-[15px]' : 'text-[13px]'">{{ l.name }}</span>
        <span v-if="phone" class="ml-auto pl-2 text-[13px] whitespace-nowrap text-sage">
          <b class="font-semibold text-ivory">{{ l.before[1].text }}</b> de {{ l.before[0].text }}
          {{ words.played }}
        </span>
      </div>
      <p v-if="phone" class="text-right text-[12.5px] text-sage">
        <template v-for="(f, i) in l.after" :key="i">
          <template v-if="i"> · </template>{{ afterHeads[i].phone }}
          <span class="text-mist">{{ f.text }}</span>
        </template>
      </p>
      <template v-else>
        <span
          v-for="(f, i) in l.before"
          :key="i"
          class="w-16 shrink-0 text-center text-[13px] font-bold text-ivory tabular-nums"
          :aria-label="f.tip"
          @pointerenter="onHover(`${l.id}b${i}`, figureTip(l.name, f), $event)"
          @pointerleave="onLeave"
          @click="show(`${l.id}b${i}`, figureTip(l.name, f), $event)"
          >{{ f.text }}</span
        >
      </template>

      <div class="grid grow grid-cols-12" :class="phone ? 'mt-1 gap-0.5' : 'gap-1'">
        <div
          v-for="t in l.tiers"
          :key="t.id"
          class="text-center tabular-nums"
          :aria-label="t.tip?.join('. ')"
          @pointerenter="onHover(t.id, t.tip, $event)"
          @pointerleave="onLeave"
          @click="show(t.id, t.tip, $event)"
        >
          <div class="relative border-b border-white/25" :class="low ? 'h-11' : 'h-[72px]'">
            <div
              class="absolute inset-x-0 bottom-0 mx-auto max-w-14 rounded-t-[3px] bg-white/14"
              :style="{ height: t.said }"
            ></div>
            <div class="absolute inset-0 mx-auto flex w-[62%] max-w-9 flex-col justify-end">
              <div
                class="shrink-0 rounded-t-[2px] border-felt-dark"
                :class="{ 'border-b-[1.5px]': t.won !== '0%' && t.lost !== '0%' }"
                :style="{ height: t.lost, background: SHADE_HUES.red }"
              ></div>
              <div
                class="shrink-0"
                :class="{ 'rounded-t-[2px]': t.lost === '0%' }"
                :style="{ height: t.won, background: SHADE_HUES.green }"
              ></div>
            </div>
          </div>
          <div
            class="flex h-[18px] items-center justify-center font-semibold whitespace-nowrap"
            :class="phone ? 'text-[10px] tracking-[-.04em]' : 'text-xs'"
          >
            {{ t.rate }}
          </div>
          <div v-if="phone" class="text-[10px] text-sage">{{ t.label.replace('Capot', 'Cap.') }}</div>
        </div>
      </div>

      <template v-if="!phone">
        <span
          v-for="(f, i) in l.after"
          :key="i"
          class="w-24 shrink-0 text-center text-[13px] text-mist tabular-nums"
          :aria-label="f.tip"
          @pointerenter="onHover(`${l.id}a${i}`, figureTip(l.name, f), $event)"
          @pointerleave="onLeave"
          @click="show(`${l.id}a${i}`, figureTip(l.name, f), $event)"
          >{{ f.text }}</span
        >
      </template>
    </div>

    <FloatingTip :tip="tip" />
  </div>
</template>
