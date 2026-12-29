<script setup lang="ts">
/**
 * La partie donne par donne : le contrat et son issue, et en dépliant, les enchères
 * complètes (qui a dit quoi, tour par tour) et « Revoir la donne ».
 */
import { computed, ref } from 'vue'
import { type PlayerId, nextPlayer, teamOfPlayer } from '../game/players'
import type { BiddingEntry, Declaration } from '../game/bidding'
import { type ReviewedDeal, reviewDeal } from '../game/review'
import { nameOf } from '../stores/roster'
import DealReview from './DealReview.vue'
import SuitBadge from './SuitBadge.vue'
import GameAnalysis from './GameAnalysis.vue'
import { injectGameView } from '../composables/useGameView'

const game = injectGameView()
const events = game.events
const seating = game.seating
const us = game.us

interface Row {
  number: number
  dealer: PlayerId
  callList: { player: PlayerId; text: string; suit: Declaration | null; coinche: boolean }[]
  contract: { who: string; value: string; suit: Declaration | null; multiplierN: number } | null
  result: string
  /** Made (capot and générale included) or fallen: the badge that tells it at a glance */
  outcome: 'made' | 'down' | null
  scores: [number, number] | null
}

/** A made contract in green, a fall in red, as the values elsewhere in the stats. */
const OUTCOME_BADGE = {
  made: { mark: '✓', class: 'border-[#52a884]/60 bg-[#52a884]/20 text-[#7cc4a4]' },
  down: { mark: '✗', class: 'border-[#cc6b4a]/60 bg-[#cc6b4a]/20 text-[#f0a293]' },
} as const

/** The text of an announcement, and its colour, drawn in its ivory badge as at the table. */
const textOf = (b: BiddingEntry): { text: string; suit: Declaration | null } => {
  switch (b.kind) {
    case 'pass':
      return { text: 'Passe', suit: null }
    case 'contract':
      return { text: String(b.value), suit: b.suit }
    case 'capot':
      return { text: 'Capot', suit: b.declaration }
    case 'generale':
      return { text: 'Générale', suit: b.declaration }
    default:
      return { text: b.kind, suit: null }
  }
}
const RESULT: Record<string, string> = {
  made: 'réussi',
  down: 'chuté',
  capot: 'capot',
  generale: 'générale',
}

const rows = computed<Row[]>(() => {
  const out: Row[] = []
  let currentOne: Row | null = null
  for (const e of events.value) {
    if (e.type === 'deal_started') {
      currentOne = {
        number: e.dealNumber,
        dealer: e.dealer,
        callList: [],
        contract: null,
        result: 'en cours',
        outcome: null,
        scores: null,
      }
      out.push(currentOne)
    } else if (!currentOne) continue
    else if (e.type === 'bid')
      currentOne.callList.push({ player: e.player, ...textOf(e.entry), coinche: false })
    else if (e.type === 'coinche' || e.type === 'surcoinche') {
      currentOne.callList.push({
        player: e.player,
        text: e.type === 'coinche' ? 'Coinche' : 'Surcoinche',
        suit: null,
        coinche: true,
      })
    } else if (e.type === 'contract_set') {
      currentOne.contract = {
        who: nameOf(e.taker),
        value: e.generale ? 'Générale' : e.capot ? 'Capot' : String(e.value),
        suit: e.declaration ?? e.trump ?? null,
        multiplierN: e.multiplier,
      }
    } else if (e.type === 'deal_done') {
      currentOne.result = e.blitz ? 'blitz' : (RESULT[e.status] ?? e.status)
      currentOne.outcome = e.blitz ? null : e.status === 'down' ? 'down' : 'made'
      currentOne.scores = e.scores
    } else if (e.type === 'deal_cancelled') currentOne.result = 'passedOut'
  }
  return out.reverse()
})

const openKey = ref<number | null>(null)
const review = ref<ReviewedDeal | null>(null)
function openReview(n: number): void {
  review.value = reviewDeal(events.value, n, seating.value)
}
/** L'ordre de parole de la donne : celui qui suit le donneur, puis le tour de table. */
const order = (dealer: PlayerId): PlayerId[] => {
  const first = nextPlayer(dealer, seating.value)
  return [
    first,
    nextPlayer(first, seating.value),
    nextPlayer(nextPlayer(first, seating.value), seating.value),
    dealer,
  ]
}
const color = (p: PlayerId): string =>
  teamOfPlayer(p, seating.value) === us.value ? 'text-gold' : 'text-them'
</script>

<template>
  <div>
    <GameAnalysis />
    <section>
      <h2 class="mt-5 mb-2 text-[15px] font-semibold lg:text-[15px]">Donne par donne</h2>
      <p v-if="!rows.length" class="py-3 text-center text-[15px] lg:text-sm text-sage">
        Aucune donne pour l'instant.
      </p>
      <div v-for="l in rows" :key="l.number" class="border-t border-white/8">
        <button
          type="button"
          class="flex w-full cursor-pointer items-center gap-3 py-2 text-left"
          :aria-expanded="openKey === l.number"
          @click="openKey = openKey === l.number ? null : l.number"
        >
          <span class="w-9 shrink-0 text-[13px] lg:text-xs font-semibold text-sage">D{{ l.number }}</span>
          <!-- On a computer, columns near one another rather than the result at the far end of the line -->
          <span class="grow truncate text-[15px] lg:w-[24%] lg:grow-0 lg:text-[13px]">
            <template v-if="l.contract">
              {{ l.contract.who }} · {{ l.contract.value }}
              <SuitBadge v-if="l.contract.suit" :suit="l.contract.suit" :size="18" class="align-[-3px]" />
              <span v-if="l.contract.multiplierN > 1" class="text-[#f0a293]">
                ×{{ l.contract.multiplierN }}</span
              >
            </template>
            <template v-else>{{ l.result === 'passedOut' ? 'Donne blanche' : '—' }}</template>
          </span>
          <!-- On a phone the mark alone, so that the contract keeps its room; the word stays for screen readers -->
          <span v-if="l.outcome" class="shrink-0 lg:w-[10%]"
            ><span
              class="inline-block rounded-full border px-2 py-0.5 text-[13px] font-semibold whitespace-nowrap lg:text-xs"
              :class="OUTCOME_BADGE[l.outcome].class"
              >{{ OUTCOME_BADGE[l.outcome].mark
              }}<span class="max-lg:sr-only">&nbsp;{{ l.result }}</span></span
            ></span
          >
          <span v-else class="shrink-0 text-[13px] text-mist lg:w-[10%] lg:text-xs">{{
            l.result === 'passedOut' ? 'blanche' : l.result
          }}</span>
          <span v-if="l.scores" class="w-16 shrink-0 text-right text-[15px] lg:text-[13px] tabular-nums">
            <span class="text-gold">{{ l.scores[us] }}</span> ·
            <span class="text-them">{{ l.scores[us === 0 ? 1 : 0] }}</span>
          </span>
          <span
            class="text-[13px] lg:ml-auto lg:text-xs text-dusk transition"
            :class="openKey === l.number ? 'rotate-180' : ''"
            >▼</span
          >
        </button>
        <div v-if="openKey === l.number" class="pb-3 pl-12">
          <!-- Les enchères, une colonne par joueur dans l'ordre de parole -->
          <div class="grid grid-cols-4 gap-x-2 text-[14px] lg:text-[12px]">
            <span
              v-for="p in order(l.dealer)"
              :key="p"
              class="truncate pb-1 font-semibold"
              :class="color(p)"
              >{{ nameOf(p) }}</span
            >
          </div>
          <div class="grid grid-cols-4 gap-x-2 gap-y-0.5 text-[14px] lg:text-[12px]">
            <span
              v-for="(pa, i) in l.callList"
              :key="i"
              :style="{ gridColumnStart: order(l.dealer).indexOf(pa.player) + 1 }"
              :class="
                pa.coinche
                  ? 'font-semibold text-[#f0a293]'
                  : pa.text === 'Passe'
                    ? 'text-sage'
                    : ['font-semibold', color(pa.player)]
              "
              >{{ pa.text }} <SuitBadge v-if="pa.suit" :suit="pa.suit" :size="16" class="align-[-3px]"
            /></span>
          </div>
          <button
            v-if="l.result !== 'blitz' && l.result !== 'passedOut' && l.result !== 'en cours'"
            type="button"
            class="mt-2.5 cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-[13px] lg:text-xs font-semibold text-mist transition hover:border-white/35"
            @click="openReview(l.number)"
          >
            Revoir la donne
          </button>
        </div>
      </div>
      <DealReview v-if="review" :deal="review" @close="review = null" />
    </section>
  </div>
</template>
