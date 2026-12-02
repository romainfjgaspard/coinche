<script setup lang="ts">
/**
 * The panache: two bars per player, at the opening and in support, each against the
 * group's median in the same situation at the centre, more daring to the right, more
 * cautious to the left, with the number of takes compared. Shared by the phone and the PC
 * layouts; the PC adds the titles (le panache, le kamikaze, le comptable, la prise du
 * siècle), read on the panache at the opening.
 */
import { computed, ref } from 'vue'
import type { Archive } from '../game/archive'
import { panacheBars } from '../game/panacheBars'
import type { Situation } from '../game/statsBids'
import { type PlayerStats, panacheTitles, takeOfTheCentury } from '../game/statsGlobal'
import { PANACHE_MIN_TAKES, SCALE } from '../game/strength'
import { useFloatingTip } from '../composables/useFloatingTip'
import { nameOf } from '../stores/roster'
import FloatingTip from './FloatingTip.vue'
import StatsTitle from './StatsTitle.vue'
import { unloggedNote } from './statsHelp'

const props = defineProps<{
  players: PlayerStats[]
  /** Read for "la prise du siècle" and the games without their deal summary. */
  archives: Archive[]
  phone?: boolean
  /** Show the titles under the bars. */
  withTitles?: boolean
}>()

const GOOD = '#52a884'
const BAD = '#cc6b4a'
const LIGHT = '#cfe0d8'

/** One decimal, French comma, sign always written. */
const signed = (v: number): string =>
  v === 0 ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1).replace('.', ',')}`
const takesText = (n: number): string => `${n} prise${n > 1 ? 's' : ''}`

const SITUATIONS: { key: Situation; label: string; short: string }[] = [
  { key: 'opening', label: 'à l’ouverture', short: 'ouverture' },
  { key: 'support', label: 'en soutien', short: 'soutien' },
]

const rows = computed(() =>
  panacheBars(props.players).map((r) => ({
    id: r.player,
    name: nameOf(r.player),
    bars: SITUATIONS.map(({ key, label, short }) => {
      const b = r[key]
      const positive = (b.value ?? 0) > 0
      return {
        key,
        label: props.phone ? short : label,
        ...b,
        // More daring than the group in orange, more cautious in green.
        fill: positive ? BAD : GOOD,
        text: b.measured ? signed(b.value!) : '—',
        tip: [
          `${nameOf(r.player)}, ${label}`,
          b.measured
            ? `Panache ${signed(b.value!)} : ${positive ? 'plus audacieux' : b.value! < 0 ? 'plus prudent' : 'comme'} que le groupe`
            : `Pas assez de prises : il en faut ${PANACHE_MIN_TAKES}`,
          `${takesText(b.takes)} comparée${b.takes > 1 ? 's' : ''}, ${b.made} réussie${b.made > 1 ? 's' : ''}`,
        ],
      }
    }),
  })),
)

const unlogged = computed(() => unloggedNote(props.archives.filter((a) => !a.dealLog).length))

/** Who dares, who dares too much, who counts, and the finest take. */
const TITLES = {
  dashing: { title: 'LE PANACHE', color: GOOD },
  kamikaze: { title: 'LE KAMIKAZE', color: BAD },
  accountant: { title: 'LE COMPTABLE', color: LIGHT },
} as const
const titles = computed(() => {
  if (!props.withTitles) return []
  const out: { title: string; who: string; color: string; detail: string }[] = panacheTitles(
    props.players,
  ).map((t) => ({
    ...TITLES[t.kind],
    who: nameOf(t.player),
    detail:
      t.kind === 'dashing'
        ? `${signed(t.panache)} au-dessus du groupe, et ${t.success} % de réussite quand même`
        : t.kind === 'kamikaze'
          ? `${signed(t.panache)} au-dessus du groupe, ${t.success} % seulement`
          : `${signed(t.panache)} sous le groupe, mais ${t.success} % de réussite`,
  }))
  const century = takeOfTheCentury(props.archives)
  if (century) {
    const dayOf = new Date(century.finishedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
    out.push({
      title: 'LA PRISE DU SIÈCLE',
      who: nameOf(century.player),
      color: GOOD,
      detail: `${century.value} avec une main de force ${century.strength}, réussi le ${dayOf}`,
    })
  }
  return out
})

const box = ref<HTMLElement | null>(null)
const { tip, show, hide, onHover, onLeave } = useFloatingTip(box)
</script>

<template>
  <!-- The title shares the block of the bars, so that its bubble covers them and no more. -->
  <section :class="phone ? '' : 'max-w-[720px]'">
    <StatsTitle
      class="mb-1 font-display text-xl"
      :class="phone ? 'mt-6' : 'mt-9 font-normal'"
      title="Le panache"
      help="panache"
    />
    <p v-if="phone" class="mb-3 text-[13px] leading-relaxed text-sage">
      Ce qu'un joueur annonce au-delà du minimum, comparé à ce que <em>les autres</em> annoncent dans la même
      situation avec une main de force comparable. À l'ouverture, il a lancé la couleur ; en soutien, son
      partenaire l'avait dite avant lui, et seul ce qu'il ajoute au-dessus de lui compte. Capots et générales
      à part ; une barre demande {{ PANACHE_MIN_TAKES }} prises.
      <template v-if="unlogged">{{ unlogged }}</template>
    </p>
    <p v-else class="mb-3.5 text-[13px] text-sage">
      Force de main : +{{ SCALE.trump }} par atout, +{{ SCALE.trumpJack }} pour le valet, +{{
        SCALE.trumpNine
      }}
      pour le 9, +{{ SCALE.sideAce }} par as extérieur, +{{ SCALE.extraTrump }} par atout au-delà du
      quatrième, +{{ SCALE.void }} par chicane. Le panache est l'écart moyen entre ce qu'un joueur annonce
      au-delà du minimum et ce que les autres annoncent au-delà du minimum, dans la même situation, avec une
      main de même force. À l'ouverture (il a lancé la couleur), le minimum est 80 ou la plus haute annonce
      adverse + 10 ; en soutien (son partenaire l'avait dite avant lui), c'est aussi la dernière annonce du
      partenaire dans la couleur + 10. Capots et générales à part ; une barre demande
      {{ PANACHE_MIN_TAKES }} prises comparées.
      <template v-if="unlogged">{{ unlogged }}</template>
    </p>
    <h3 v-if="!phone" class="mb-3 text-[15px] font-semibold">Audacieux ou prudent</h3>
    <p v-if="!rows.length" class="text-sage" :class="phone ? 'text-[15px]' : 'text-sm'">
      Pas encore assez de prises pour comparer les tempéraments.
    </p>
    <div v-else ref="box" class="relative" @keydown.esc="hide">
      <p v-if="phone" class="pb-1 text-right text-[10px] font-semibold tracking-[.04em] text-sage">PRISES</p>
      <div class="flex flex-col" :class="phone ? 'gap-2.5' : 'gap-3'">
        <div v-for="r in rows" :key="r.id" class="flex items-center" :class="phone ? 'gap-2' : 'gap-3.5'">
          <span
            class="shrink-0 truncate text-right font-semibold"
            :class="phone ? 'w-16 text-[15px]' : 'w-[74px] text-sm'"
            >{{ r.name }}</span
          >
          <div class="flex grow flex-col" :class="phone ? 'gap-1' : 'gap-1.5'">
            <div
              v-for="b in r.bars"
              :key="b.key"
              class="flex cursor-default items-center"
              :class="phone ? 'gap-2' : 'gap-3'"
              :aria-label="b.tip.join('. ')"
              @pointerenter="onHover(`${r.id}-${b.key}`, b.tip, $event)"
              @pointerleave="onLeave"
              @click="show(`${r.id}-${b.key}`, b.tip, $event)"
            >
              <span
                class="shrink-0 text-sage"
                :class="phone ? 'w-[54px] text-[11.5px]' : 'w-[84px] text-xs'"
                >{{ b.label }}</span
              >
              <div class="relative grow" :class="phone ? 'h-5' : 'h-6'">
                <template v-if="b.measured">
                  <div class="absolute inset-y-0 left-1/2 w-px bg-white/20"></div>
                  <div
                    class="absolute inset-y-0 rounded"
                    :style="{
                      background: b.fill,
                      left: `${b.left.toFixed(1)}%`,
                      width: `${b.width.toFixed(1)}%`,
                    }"
                  ></div>
                </template>
                <!-- Across the whole track: the centre line is not drawn, nothing is measured -->
                <span
                  v-else
                  class="absolute inset-0 flex items-center justify-center whitespace-nowrap text-dusk"
                  :class="phone ? 'text-[11.5px]' : 'text-xs'"
                  >pas assez de prises</span
                >
              </div>
              <span
                class="shrink-0 text-right font-bold tabular-nums"
                :class="phone ? 'w-11 text-[14px]' : 'w-11 text-sm'"
                :style="{ color: b.measured ? b.fill : LIGHT }"
                >{{ b.text }}</span
              >
              <span
                class="shrink-0 text-right tabular-nums text-sage"
                :class="phone ? 'w-7 text-[12px]' : 'w-[64px] text-xs'"
                >{{ phone ? b.takes : takesText(b.takes) }}</span
              >
            </div>
          </div>
        </div>
      </div>
      <div
        class="flex justify-between text-dusk"
        :class="phone ? 'mt-2 mr-[88px] ml-[134px] text-[12px]' : 'mt-2 mr-[132px] ml-[184px] text-[11px]'"
      >
        <span>{{ phone ? 'prudent' : 'plus prudent que le groupe' }}</span>
        <span>{{ phone ? 'audacieux' : 'plus audacieux' }}</span>
      </div>
      <FloatingTip :tip="tip" />
    </div>
    <template v-if="titles.length">
      <p class="mt-4 mb-2 text-xs text-sage">
        Les titres se lisent sur le panache à l'ouverture : la main seule.
      </p>
      <div class="flex flex-col gap-2">
        <div
          v-for="t in titles"
          :key="t.title"
          class="flex items-baseline gap-3 rounded-[10px] border border-white/8 bg-white/4 px-[15px] py-[11px]"
        >
          <span class="w-[140px] text-[12.5px] font-semibold" :style="{ color: t.color }">{{ t.title }}</span>
          <span class="text-sm font-semibold">{{ t.who }}</span>
          <span class="grow text-right text-xs text-sage">{{ t.detail }}</span>
        </div>
      </div>
    </template>
  </section>
</template>
