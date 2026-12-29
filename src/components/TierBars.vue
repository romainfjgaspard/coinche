<script setup lang="ts">
/**
 * How high each one goes, tier by tier (80 to 170, capot, générale), read in one look: a
 * card per player or duo, a bar per tier, green for what was won and red for what was lost.
 * Above each bar, the share won there; under it, its tier, in bold where something was
 * played. On demand, a pale bar behind says how often he spoke at that tier: what is played
 * is part of it.
 *
 * - Heights are shares of the row's own entries (`src/game/tierBars.ts`): players compare
 *   whatever the number of games each one played. The counts are in the tooltip.
 * - The head of a card says how much was played and the share won, then the figures of the
 *   row. Cards stand side by side on a computer and one under the other on a phone; the
 *   twelve tiers fit a phone: nothing slides sideways.
 * - With announcements, one switch shows them. It moves nothing: the bars keep their place
 *   and their height.
 */
import { computed, ref } from 'vue'
import { useFloatingTip } from '../composables/useFloatingTip'
import { SHADE_HUES } from '../game/gridShade'
import { BID_LABEL, BID_LEVELS } from '../game/statsBidding'
import { type TierEntries, tierBars } from '../game/tierBars'
import FloatingTip from './FloatingTip.vue'
import GridSwitch from './GridSwitch.vue'

/** A figure in the head of a card: its name, its value, and what its tooltip says. */
export interface TierFigure {
  label: string
  text: string
  tip?: string
}
export interface TierBarsRow extends TierEntries {
  id: string
  name: string
  /** A dot before the name, in the player's colour */
  color?: string
  figures: TierFigure[]
}

const props = withDefaults(
  defineProps<{
    rows: TierBarsRow[]
    /**
     * What the bars count and how its two outcomes are called: « contrats », « contrat »,
     * « aucun contrat », « réussis », « chutés »
     */
    words: { played: string; one: string; none: string; won: string; lost: string }
    phone?: boolean
    /** The announcements are shown from the start: for the few contracts of one game */
    openWithSaid?: boolean
    empty: string
  }>(),
  { phone: false, openWithSaid: false },
)

const VIEWS = [
  { id: 'played', label: 'contrats seuls' },
  { id: 'all', label: 'avec les annonces' },
]
const view = ref(props.openWithSaid ? 'all' : 'played')
const hasSaid = computed(() => props.rows.some((r) => r.said))
const withSaid = computed(() => hasSaid.value && view.value === 'all')

/** The room kept above the bars for the share won, in px: the highest bar stops under it. */
const rateRoom = computed(() => (props.phone ? 15 : 18))
const height = (fraction: number): string => `calc((100% - ${rateRoom.value}px) * ${fraction})`
/** Two stacked parts share out their bar by these weights. */
const weight = (fraction: number): string => `${Math.round(1000 * fraction)} 0 0`

const sum = (l: number[]): number => l.reduce((s, v) => s + v, 0)
const share = (a: number, b: number): string => `${Math.round((100 * a) / b)}\u00a0%`

const lines = computed(() => {
  const bars = tierBars(props.rows, withSaid.value)
  return props.rows.map((r, k) => {
    const played = r.won.map((w, i) => w + r.lost[i])
    const total = sum(played)
    return {
      ...r,
      total,
      rate: total ? share(sum(r.won), total) : '',
      figures: r.figures.map((f, i) => ({
        ...f,
        id: `${r.id}·figure-${i}`,
        tip: f.tip ? [r.name, f.tip] : undefined,
      })),
      tiers: bars[k].map((bar, i) => {
        const tip = [`${r.name} · ${BID_LABEL[BID_LEVELS[i]]}`]
        if (r.said?.[i])
          tip.push(`${share(r.said[i], sum(r.said))} de ses annonces : ${r.said[i]} sur ${sum(r.said)}`)
        if (played[i]) {
          tip.push(`${share(played[i], total)} de ses ${props.words.played} : ${played[i]} sur ${total}`)
          tip.push(`${r.won[i]} ${props.words.won}, ${r.lost[i]} ${props.words.lost}`)
        }
        return {
          id: `${r.id}·${BID_LEVELS[i]}`,
          label: props.phone && BID_LEVELS[i] === 'capot' ? 'Cap.' : BID_LABEL[BID_LEVELS[i]],
          tip: tip.length > 1 ? tip : undefined,
          rate: bar.rate === null ? '' : `${bar.rate}${props.phone ? '' : '\u00a0'}%`,
          bar,
        }
      }),
    }
  })
})

const box = ref<HTMLElement | null>(null)
const { tip, show, hide, onHover, onLeave } = useFloatingTip(box)
</script>

<template>
  <p v-if="!rows.length" class="py-3 text-center text-[15px] text-sage lg:text-sm">{{ empty }}</p>
  <div v-else ref="box" data-tier-bars class="relative" @keydown.esc="hide">
    <div v-if="hasSaid" class="pb-2 text-[12.5px] lg:text-xs">
      <GridSwitch v-model="view" label="Voir" :options="VIEWS" />
    </div>

    <!-- A card per row: three in a line for the duos, two for the four players of a table -->
    <div class="grid" :class="phone ? 'gap-2.5' : ['gap-4', rows.length > 4 ? 'grid-cols-3' : 'grid-cols-2']">
      <div
        v-for="l in lines"
        :key="l.id"
        class="rounded-lg border border-white/8 bg-white/[.035]"
        :class="phone ? 'px-3 pt-2.5 pb-2' : 'px-5 pt-3.5 pb-3'"
      >
        <div class="flex items-baseline">
          <span
            v-if="l.color"
            class="mr-1.5 size-2 shrink-0 self-center rounded-full"
            :style="{ background: l.color }"
          ></span>
          <span class="truncate text-[15px] font-semibold">{{ l.name }}</span>
          <span class="ml-auto pl-2 text-[13px] whitespace-nowrap text-sage">
            <template v-if="l.total">
              <b class="font-semibold text-ivory">{{ l.rate }}</b> {{ words.won }} sur {{ l.total }}
              {{ l.total > 1 ? words.played : words.one }}
            </template>
            <template v-else>{{ words.none }}</template>
          </span>
        </div>
        <p v-if="l.figures.length" class="text-right text-sage" :class="phone ? 'text-[12.5px]' : 'text-xs'">
          <!-- The dot stays with the figure before it: a line never starts with one -->
          <template v-for="(f, i) in l.figures" :key="f.id">
            <span
              class="whitespace-nowrap"
              @pointerenter="onHover(f.id, f.tip, $event)"
              @pointerleave="onLeave"
              @click="show(f.id, f.tip, $event)"
              >{{ f.label }} <span class="text-mist">{{ f.text }}</span
              >{{ i < l.figures.length - 1 ? ' ·' : '' }}</span
            >{{ ' ' }}
          </template>
        </p>

        <!-- One baseline for the twelve tiers; the share won sits on top of each bar -->
        <div
          class="relative grid grid-cols-12 border-b border-white/30"
          :class="phone ? 'mt-1.5 h-[84px]' : 'mt-2 h-[116px]'"
        >
          <div
            v-for="t in l.tiers"
            :key="t.id"
            class="relative"
            :aria-label="t.tip?.join('. ')"
            @pointerenter="onHover(t.id, t.tip, $event)"
            @pointerleave="onLeave"
            @click="show(t.id, t.tip, $event)"
          >
            <div
              class="absolute inset-x-0 bottom-0 mx-auto rounded-t-[4px] bg-white/14"
              :class="phone ? 'w-[92%]' : 'w-[86%] max-w-[72px]'"
              :style="{ height: height(t.bar.said) }"
            ></div>
            <div class="absolute inset-0 flex flex-col items-center justify-end">
              <span
                class="shrink-0 whitespace-nowrap text-mist tabular-nums"
                :class="phone ? 'h-[15px] text-[10px] tracking-[-.04em]' : 'h-[18px] text-[11.5px]'"
                >{{ t.rate }}</span
              >
              <!-- What was lost above what was won, a gap between the two -->
              <div
                class="flex shrink-0 flex-col gap-0.5"
                :class="phone ? 'w-[72%]' : 'w-[70%] max-w-[52px]'"
                :style="{ height: height(t.bar.won + t.bar.lost) }"
              >
                <div
                  v-if="t.bar.lost"
                  class="rounded-t-[4px]"
                  :style="{ flex: weight(t.bar.lost), background: SHADE_HUES.red }"
                ></div>
                <div
                  v-if="t.bar.won"
                  :class="{ 'rounded-t-[4px]': !t.bar.lost }"
                  :style="{ flex: weight(t.bar.won), background: SHADE_HUES.green }"
                ></div>
              </div>
            </div>
          </div>
        </div>
        <div class="grid grid-cols-12 pt-1 text-center tabular-nums">
          <div
            v-for="t in l.tiers"
            :key="t.id"
            :class="[
              phone ? 'text-[11px]' : 'text-[13px]',
              t.rate ? 'font-bold text-ivory' : 'font-normal text-dusk',
            ]"
          >
            {{ t.label }}
          </div>
        </div>
      </div>
    </div>

    <FloatingTip :tip="tip" />
  </div>
</template>
