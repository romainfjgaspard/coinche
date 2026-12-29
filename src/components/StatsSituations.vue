<script setup lang="ts">
/**
 * "Ouverture ou soutien": a player's own takes, at the opening (he launched the colour of
 * his contract) and in support (he raised the colour his partner had said first). For each
 * situation: the takes, their success against the group's in the same situation (the
 * line on the track), and, for all games, the panache (`panacheBars`), the most daring to
 * the right, with the number of takes it is measured on written before it: the compared
 * takes, fewer than the takes. The titles of the panache follow, on a computer.
 *
 * A computer gives each player one row per situation, the name spanning both; a phone puts
 * the name above its two rows, and the panache track narrower. Game in progress (without
 * the panache: a game rarely has enough takes) and all games.
 */
import { computed, ref } from 'vue'
import type { Archive } from '../game/archive'
import { panacheBars } from '../game/panacheBars'
import type { PlayerId } from '../game/players'
import { type BiddingLine, type Situation, emptyBiddingLine, groupSituations } from '../game/statsBids'
import { type PlayerStats, panacheTitles, takeOfTheCentury } from '../game/statsGlobal'
import { PANACHE_MIN_TAKES } from '../game/strength'
import { useFloatingTip } from '../composables/useFloatingTip'
import { nameOf } from '../stores/roster'
import FloatingTip from './FloatingTip.vue'
import StatsTitle from './StatsTitle.vue'
import { unloggedNote } from './statsHelp'

const props = withDefaults(
  defineProps<{
    players: PlayerId[]
    colors: Record<PlayerId, string>
    bidding: Map<PlayerId, BiddingLine>
    /** Games without a deal summary, left out */
    unlogged?: number
    /** All games: the panache of each player, and the archives for the take of the century */
    panache?: { players: PlayerStats[]; archives: Archive[] }
    phone?: boolean
  }>(),
  { unlogged: 0, panache: undefined },
)

const GOOD = '#52a884'
const BAD = '#cc6b4a'
const LIGHT = '#cfe0d8'

const SITUATIONS: { key: Situation; label: string; short: string }[] = [
  { key: 'opening', label: 'à l’ouverture', short: 'ouverture' },
  { key: 'support', label: 'en soutien', short: 'soutien' },
]

const rate = (made: number, takes: number): number => Math.round((100 * made) / takes)
const plural = (n: number, one: string, many: string): string => `${n} ${n > 1 ? many : one}`
/** One decimal, French comma, sign always written. */
const signed = (v: number): string =>
  v === 0 ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1).replace('.', ',')}`

const lineOf = (p: PlayerId): BiddingLine => props.bidding.get(p) ?? emptyBiddingLine()
const group = computed(() => groupSituations(props.players.map(lineOf)))
const bars = computed(() => new Map(panacheBars(props.panache?.players ?? []).map((r) => [r.player, r])))

const rows = computed(() =>
  props.players.flatMap((p) => {
    const line = lineOf(p)
    const panache = bars.value.get(p)
    if (line.opening + line.support === 0 && !panache) return []
    const name = nameOf(p)
    return [
      {
        id: p,
        name,
        color: props.colors[p],
        situations: SITUATIONS.map(({ key, label, short }) => {
          const takes = line[key]
          const made = line[`${key}Made`]
          const base = group.value[key]
          const success = takes ? rate(made, takes) : null
          const reference = base.takes ? rate(base.made, base.takes) : null
          const b = panache?.[key]
          const positive = (b?.value ?? 0) > 0
          return {
            key,
            label: props.phone ? short : label,
            takes,
            // The base of the panache: the takes that found a reference among the others.
            compared: b?.takes ?? 0,
            success: {
              text: success === null ? '—' : `${success}\u00a0%`,
              width: `${success ?? 0}%`,
              reference: reference === null ? null : `${reference}%`,
              tip: [
                `${name}, ${label}`,
                takes
                  ? `${plural(made, 'contrat réussi', 'contrats réussis')} sur ${plural(takes, 'prise', 'prises')} (${success}\u00a0%)`
                  : 'aucune prise',
                reference === null
                  ? ''
                  : `Le groupe, ${label} : ${reference}\u00a0% (${base.made} sur ${base.takes})`,
              ].filter(Boolean),
            },
            panache: b
              ? {
                  ...b,
                  fill: positive ? BAD : GOOD,
                  text: b.measured ? signed(b.value!) : '—',
                  tip: [
                    `${name}, panache ${label}`,
                    b.measured
                      ? `${signed(b.value!)} : ${positive ? 'plus audacieux' : b.value! < 0 ? 'plus prudent' : 'comme'} que le groupe, à main de même force`
                      : `Pas assez de prises comparées : il en faut ${PANACHE_MIN_TAKES}`,
                    `${plural(b.takes, 'prise comparée', 'prises comparées')}, ${plural(b.made, 'réussie', 'réussies')}`,
                  ],
                }
              : null,
          }
        }),
      },
    ]
  }),
)

const withPanache = computed(() => props.panache !== undefined)
const note = computed(() => unloggedNote(props.unlogged))

/** Who dares, who dares too much, who counts, and the finest take: on a computer. */
const TITLES = {
  dashing: { title: 'LE PANACHE', color: GOOD },
  kamikaze: { title: 'LE KAMIKAZE', color: BAD },
  accountant: { title: 'LE COMPTABLE', color: LIGHT },
} as const
const titles = computed(() => {
  if (!props.panache || props.phone) return []
  const out: { title: string; who: string; color: string; detail: string }[] = panacheTitles(
    props.panache.players,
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
  const century = takeOfTheCentury(props.panache.archives)
  if (century) {
    const dayOf = new Date(century.endedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
    out.push({
      title: 'LA PRISE DU SIÈCLE',
      who: nameOf(century.player),
      color: GOOD,
      detail: `${century.value} avec une main de force ${century.strength}, réussi le ${dayOf}`,
    })
  }
  return out
})

/**
 * The columns: situation, takes, success track and value, then the compared takes, the
 * panache track and its value.
 */
const columns = computed(() =>
  props.phone
    ? withPanache.value
      ? 'grid-cols-[4.1rem_1.6rem_1fr_2.6rem_1.6rem_1fr_2.6rem]'
      : 'grid-cols-[4.1rem_1.6rem_1fr_2.6rem]'
    : withPanache.value
      ? 'grid-cols-[7rem_4.5rem_1fr_4.5rem_5.5rem_1fr_4.5rem]'
      : 'grid-cols-[7rem_4.5rem_1fr_4.5rem]',
)
/** The head of the compared takes, short on a phone where its column is one number wide. */
const comparedHead = computed(() => (props.phone ? 'COMP.' : 'COMPARÉES'))

const box = ref<HTMLElement | null>(null)
const { tip, show, hide, onHover, onLeave } = useFloatingTip(box)
</script>

<template>
  <section>
    <StatsTitle
      class="mt-6 text-[15px] font-semibold lg:text-[15px]"
      title="Ouverture ou soutien"
      help="situations"
    />
    <p class="mb-2 text-[13px] text-sage lg:text-xs">
      Ses propres prises. À l'ouverture, il a lancé la couleur de son contrat ; en soutien, il est monté sur
      la couleur que son partenaire avait dite avant lui. La réussite se compare au groupe dans la même
      situation (le trait clair)<template v-if="withPanache"
        >, le panache à ce que les autres annoncent au-delà du minimum avec une main de même force : à droite,
        plus audacieux. {{ comparedHead }} compte celles de ses prises qui ont trouvé cette comparaison : une
        barre en demande {{ PANACHE_MIN_TAKES }}</template
      >.
      <template v-if="note">{{ note }}</template>
    </p>
    <p v-if="!rows.length" class="py-3 text-center text-[15px] text-sage lg:text-sm">
      Aucune prise pour l'instant.
    </p>
    <div v-else ref="box" class="relative" @keydown.esc="hide">
      <!-- Headers -->
      <div
        class="grid items-end gap-x-2 pb-1 text-[10px] font-semibold tracking-[.04em] text-sage lg:gap-x-3"
        :class="phone ? '' : 'grid-cols-[11rem_1fr]'"
      >
        <span v-if="!phone"></span>
        <div class="grid items-end gap-x-2 lg:gap-x-3" :class="columns">
          <span></span>
          <span class="text-right">PRISES</span>
          <span class="col-span-2 text-center">RÉUSSITE</span>
          <template v-if="withPanache">
            <span class="text-right">{{ comparedHead }}</span>
            <span class="col-span-2 text-center">PANACHE</span>
          </template>
        </div>
      </div>

      <div
        v-for="r in rows"
        :key="r.id"
        class="grid items-center gap-x-3 border-t border-white/8 py-1.5"
        :class="phone ? '' : 'grid-cols-[11rem_1fr]'"
      >
        <span class="flex min-w-0 items-center font-semibold" :class="phone ? 'text-[14px]' : 'text-[13px]'">
          <span
            class="mr-1.5 inline-block size-2 shrink-0 rounded-full"
            :style="{ background: r.color }"
          ></span>
          <span class="truncate">{{ r.name }}</span>
        </span>
        <div>
          <div
            v-for="s in r.situations"
            :key="s.key"
            class="grid items-center gap-x-2 lg:gap-x-3"
            :class="[columns, phone ? 'h-7' : 'h-8']"
          >
            <span class="text-sage" :class="phone ? 'text-[12px]' : 'text-xs'">{{ s.label }}</span>
            <span class="text-right tabular-nums text-mist" :class="phone ? 'text-[13px]' : 'text-[13px]'">{{
              s.takes
            }}</span>
            <!-- Success: 0 to 100 %, the group's rate as a light line -->
            <div
              class="relative h-full cursor-default"
              :aria-label="s.success.tip.join('. ')"
              @pointerenter="onHover(`${r.id}-${s.key}-s`, s.success.tip, $event)"
              @pointerleave="onLeave"
              @click="show(`${r.id}-${s.key}-s`, s.success.tip, $event)"
            >
              <div class="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 rounded-[3px] bg-white/5"></div>
              <div
                class="absolute top-1/2 left-0 h-3 -translate-y-1/2 rounded-[3px]"
                :style="{ width: s.success.width, background: GOOD }"
              ></div>
              <div
                v-if="s.success.reference"
                class="absolute top-1/2 h-5 w-[2px] -translate-x-1/2 -translate-y-1/2 bg-ivory/80"
                :style="{ left: s.success.reference }"
              ></div>
              <span
                v-if="tip?.id === `${r.id}-${s.key}-s`"
                class="pointer-events-none absolute inset-0 rounded-[4px] ring-1 ring-ivory/50"
              ></span>
            </div>
            <span
              class="text-right font-semibold tabular-nums"
              :class="phone ? 'text-[13px]' : 'text-[13px]'"
              >{{ s.success.text }}</span
            >
            <!-- Panache: its compared takes, then the group's median in the middle, more daring to the right -->
            <template v-if="withPanache">
              <span class="text-right text-[13px] tabular-nums text-mist">{{ s.compared }}</span>
              <div
                class="relative h-full cursor-default"
                :aria-label="s.panache?.tip.join('. ')"
                @pointerenter="onHover(`${r.id}-${s.key}-p`, s.panache?.tip, $event)"
                @pointerleave="onLeave"
                @click="show(`${r.id}-${s.key}-p`, s.panache?.tip, $event)"
              >
                <template v-if="s.panache?.measured">
                  <div class="absolute inset-y-1 left-1/2 w-px bg-white/25"></div>
                  <div
                    class="absolute top-1/2 h-3 -translate-y-1/2 rounded-[3px]"
                    :style="{
                      background: s.panache.fill,
                      left: `${s.panache.left.toFixed(1)}%`,
                      width: `${s.panache.width.toFixed(1)}%`,
                    }"
                  ></div>
                </template>
                <span
                  v-else
                  class="absolute inset-0 flex items-center justify-center whitespace-nowrap text-dusk"
                  :class="phone ? 'text-[11px]' : 'text-xs'"
                  >{{ phone ? 'trop peu' : 'pas assez de prises' }}</span
                >
                <span
                  v-if="tip?.id === `${r.id}-${s.key}-p`"
                  class="pointer-events-none absolute inset-0 rounded-[4px] ring-1 ring-ivory/50"
                ></span>
              </div>
              <span
                class="text-right font-bold tabular-nums"
                :class="phone ? 'text-[13px]' : 'text-[13px]'"
                :style="{ color: s.panache?.measured ? s.panache.fill : LIGHT }"
                >{{ s.panache?.text ?? '—' }}</span
              >
            </template>
          </div>
        </div>
      </div>
      <div
        class="grid gap-x-3 pt-1 text-dusk"
        :class="phone ? 'text-[11px]' : 'grid-cols-[11rem_1fr] text-[11px]'"
      >
        <span v-if="!phone"></span>
        <div class="grid gap-x-2 lg:gap-x-3" :class="columns">
          <span></span><span></span>
          <span class="flex justify-between whitespace-nowrap"
            ><span>0</span><span>{{ phone ? '100' : '100 %' }}</span></span
          >
          <span></span>
          <span v-if="withPanache && !phone"></span>
          <!-- On a phone the words of the panache run under its neighbours too: the track is narrow -->
          <span
            v-if="withPanache"
            class="flex justify-between gap-1 whitespace-nowrap"
            :class="{ 'col-span-3': phone }"
            ><span>{{ phone ? 'prudent' : 'plus prudent' }}</span
            ><span>{{ phone ? 'audacieux' : 'plus audacieux' }}</span></span
          >
        </div>
      </div>
      <FloatingTip :tip="tip" />
    </div>

    <template v-if="titles.length">
      <p class="mt-4 mb-2 text-xs text-sage">
        Les titres se lisent sur le panache à l'ouverture, parmi les joueurs qui y ont au moins
        {{ PANACHE_MIN_TAKES }} prises comparées : la main seule.
      </p>
      <div class="grid grid-cols-2 gap-2">
        <div
          v-for="t in titles"
          :key="t.title"
          class="flex items-baseline gap-3 rounded-[10px] border border-white/8 bg-white/4 px-[15px] py-[11px]"
        >
          <span class="w-[140px] shrink-0 text-[12.5px] font-semibold" :style="{ color: t.color }">{{
            t.title
          }}</span>
          <span class="text-sm font-semibold">{{ t.who }}</span>
          <span class="grow text-right text-xs text-sage">{{ t.detail }}</span>
        </div>
      </div>
    </template>
  </section>
</template>
