<script setup lang="ts">
/**
 * The panache: one bar per player, from the group's median at the centre, more daring to
 * the right, more cautious to the left. Shared by the phone and the PC layouts; the PC
 * adds the titles (le panache, le kamikaze, le comptable, la prise du siècle).
 */
import { computed } from 'vue'
import type { Archive } from '../game/archive'
import type { PlayerId } from '../game/players'
import type { PlayerStats } from '../game/statsGlobal'
import { SCALE } from '../game/strength'
import { nameOf } from '../stores/roster'
import StatsTitle from './StatsTitle.vue'

const props = defineProps<{
  players: PlayerStats[]
  /** Read for "la prise du siècle" only. */
  archives: Archive[]
  phone?: boolean
  /** Show the titles under the bars. */
  withTitles?: boolean
}>()

const GOOD = '#52a884'
const BAD = '#cc6b4a'
const LIGHT = '#cfe0d8'

const rate = (a: number, b: number): number => (b === 0 ? 0 : Math.round((a / b) * 100))
/** One decimal, French comma, sign always written. */
const signed = (v: number): string =>
  v === 0 ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1).replace('.', ',')}`

const bars = computed(() => {
  const measured = props.players.filter((j) => j.panache !== null)
  const max = Math.max(10, ...measured.map((j) => Math.abs(j.panache!)))
  return [...measured]
    .sort((a, b) => b.panache! - a.panache!)
    .map((j) => {
      const share = (Math.abs(j.panache!) / max) * 50
      const positive = j.panache! > 0
      // More daring than the group in orange, more cautious in green.
      return {
        name: nameOf(j.player),
        fill: positive ? BAD : GOOD,
        left: `${(positive ? 50 : 50 - share).toFixed(1)}%`,
        width: `${share.toFixed(1)}%`,
        value: signed(j.panache!),
      }
    })
})

const groupRate = computed(() => {
  const t = props.players.reduce((s, j) => ({ r: s.r + j.made, p: s.p + j.takes }), { r: 0, p: 0 })
  return rate(t.r, t.p)
})

/** Who dares, who dares too much, who counts, and the finest take. */
const titles = computed(() => {
  if (!props.withTitles) return []
  const measured = props.players.filter((j) => j.panache !== null && j.takes > 0)
  if (!measured.length) return []
  const success = (j: (typeof measured)[number]) => rate(j.made, j.takes)
  const bold = [...measured].sort((a, b) => b.panache! - a.panache!)
  const out: { title: string; who: string; color: string; detail: string }[] = []
  const dashing = bold.find((j) => j.panache! > 0 && success(j) >= groupRate.value)
  if (dashing) {
    out.push({
      title: 'LE PANACHE',
      who: nameOf(dashing.player),
      color: GOOD,
      detail: `${signed(dashing.panache!)} au-dessus du groupe, et ${success(dashing)} % de réussite quand même`,
    })
  }
  const kamikaze = bold.find((j) => j.panache! > 0 && success(j) < groupRate.value)
  if (kamikaze) {
    out.push({
      title: 'LE KAMIKAZE',
      who: nameOf(kamikaze.player),
      color: BAD,
      detail: `${signed(kamikaze.panache!)} au-dessus du groupe, ${success(kamikaze)} % seulement`,
    })
  }
  const accountant = [...measured].reverse().find((j) => j.panache! < 0)
  if (accountant) {
    out.push({
      title: 'LE COMPTABLE',
      who: nameOf(accountant.player),
      color: LIGHT,
      detail: `${signed(accountant.panache!)} sous le groupe, mais ${success(accountant)} % de réussite`,
    })
  }
  // The take of the century: the highest contract made, measured against the hand.
  let century: { player: PlayerId; value: number; strength: number; date: number } | null = null
  for (const a of props.archives) {
    for (const [p, j] of Object.entries(a.players)) {
      for (const d of j.detail) {
        if (!d.isMade || d.strength === null || d.capot) continue
        const boldness = d.value - 8 * d.strength
        if (!century || boldness > century.value - 8 * century.strength) {
          century = { player: p, value: d.value, strength: d.strength, date: a.finishedAt }
        }
      }
    }
  }
  if (century) {
    const dayOf = new Date(century.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
    out.push({
      title: 'LA PRISE DU SIÈCLE',
      who: nameOf(century.player),
      color: GOOD,
      detail: `${century.value} avec une main de force ${century.strength}, réussi le ${dayOf}`,
    })
  }
  return out
})
</script>

<template>
  <section>
    <StatsTitle
      class="mb-1 font-display text-xl"
      :class="phone ? 'mt-6' : 'mt-9 font-normal'"
      title="Le panache"
      help="panache"
    />
    <p v-if="phone" class="mb-3 text-[13px] leading-relaxed text-sage">
      Écart moyen entre ce qu'un joueur annonce au-delà du minimum (80, ou 10 de plus que la dernière annonce
      adverse) et ce que <em>les autres</em> annoncent au-delà du minimum avec une main de force comparable.
      Capots et générales à part.
    </p>
    <p v-else class="mb-3.5 text-[13px] text-sage">
      Force de main : +{{ SCALE.trump }} par atout, +{{ SCALE.trumpJack }} pour le valet, +{{
        SCALE.trumpNine
      }}
      pour le 9, +{{ SCALE.sideAce }} par as extérieur, +{{ SCALE.extraTrump }} par atout au-delà du
      quatrième, +{{ SCALE.void }} par chicane. Le panache est l'écart moyen entre ce qu'un joueur annonce
      au-delà du minimum (80, ou 10 de plus que la dernière annonce adverse) et ce que les autres annoncent
      au-delà du minimum avec une main de même force. Capots et générales à part.
    </p>
    <div :class="phone ? '' : 'max-w-[720px]'">
      <h3 v-if="!phone" class="mb-3 text-[15px] font-semibold">Audacieux ou prudent</h3>
      <p v-if="!bars.length" class="text-sage" :class="phone ? 'text-[15px]' : 'text-sm'">
        Pas encore assez de prises pour comparer les tempéraments.
      </p>
      <template v-else>
        <div class="flex flex-col" :class="phone ? 'gap-2' : 'gap-2.5'">
          <div
            v-for="b in bars"
            :key="b.name"
            class="flex items-center"
            :class="phone ? 'gap-2.5' : 'gap-3.5'"
          >
            <span
              class="shrink-0 text-right font-semibold"
              :class="phone ? 'w-16 text-[15px]' : 'w-[74px] text-sm'"
              >{{ b.name }}</span
            >
            <div class="relative grow" :class="phone ? 'h-6' : 'h-[30px]'">
              <div
                class="absolute left-1/2 w-px"
                :class="phone ? 'top-0 bottom-0 bg-white/20' : '-top-[3px] -bottom-[3px] bg-white/22'"
              ></div>
              <div
                class="absolute top-0 rounded"
                :class="phone ? 'h-6' : 'h-[30px]'"
                :style="{ background: b.fill, left: b.left, width: b.width }"
              ></div>
            </div>
            <span
              class="shrink-0 font-bold tabular-nums"
              :class="phone ? 'w-12 text-[15px]' : 'w-11 text-sm'"
              :style="{ color: b.fill }"
              >{{ b.value }}</span
            >
          </div>
        </div>
        <div
          class="flex justify-between text-dusk"
          :class="phone ? 'mt-3 mr-14 ml-[74px] text-[12px]' : 'mt-2 ml-[88px] text-[11px]'"
        >
          <span>{{ phone ? 'plus prudent' : 'plus prudent que le groupe' }}</span>
          <span>plus audacieux</span>
        </div>
      </template>
      <div v-if="titles.length" class="mt-4 flex flex-col gap-2">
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
    </div>
  </section>
</template>
