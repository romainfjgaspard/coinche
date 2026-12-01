<script setup lang="ts">
/**
 * L'enculette, de bout en bout sur un seul écran : le salon (trois places, la limite),
 * la table à trois (les deux autres de part et d'autre du pli, ma main en bas), le
 * décompte de chaque donne, la fin de partie et la feuille de scores. Téléphone et PC.
 */
import { computed, ref } from 'vue'
import { isTrump, suitOf } from '../game/cards'
import { SUIT_GLYPH } from '../game/display'
import type { PlayerId } from '../game/players'
import { nameOf } from '../stores/roster'
import { useEnculette } from '../stores/enculette'
import { useLargeScreen } from '../composables/useLargeScreen'
import { TARGETS } from '../firebase/enculette'
import PlayingCard from './PlayingCard.vue'

const enc = useEnculette()
const large = useLargeScreen()

const g = computed(() => enc.game)
const me = computed(() => enc.playerId!)
const phase = computed(() => g.value?.phase)
const seatedCount = computed(() => Object.keys(g.value?.seats ?? {}).length)
const trump = computed(() => enc.deal?.trump ?? null)
const SUIT_NAME: Record<string, string> = { s: 'pique', h: 'cœur', d: 'carreau', c: 'trèfle' }

/** Le pli affiché : celui en cours, sinon le dernier fini (on voit qui l'a ramassé). */
const shownTrick = computed(() => {
  const d = enc.deal
  if (!d) return null
  if (d.current.length > 0) return { plays: d.current, winner: null as PlayerId | null, done: false }
  const last = d.completed.at(-1)
  return last ? { plays: last.plays, winner: last.winner, done: true } : null
})
const playOf = (p: PlayerId) => shownTrick.value?.plays.find((x) => x.player === p)?.card ?? null

/** Plis ramassés dans la donne en cours, par joueur. */
const tricksNow = computed(() => {
  const out: Record<PlayerId, number> = {}
  for (const t of enc.deal?.completed ?? []) out[t.winner] = (out[t.winner] ?? 0) + 1
  return out
})
const cardsLeft = (p: PlayerId): number =>
  8 -
  (enc.deal
    ? [...enc.deal.completed.flatMap((t) => t.plays), ...enc.deal.current].filter((x) => x.player === p)
        .length
    : 0)

const total = (p: PlayerId): number => g.value?.totals[p] ?? 0
const lastDeal = computed(() => g.value?.history.at(-1) ?? null)
const order = computed<PlayerId[]>(() => (g.value?.seating ? [...g.value.seating] : []))
const sheetOpen = ref(false)
const rulesOpen = ref(false)
/** Je ne peux pas fournir, et aucun atout n'est encore fixé : ma carte va le choisir. */
const choosingTrump = computed(() => {
  const d = enc.deal
  if (!enc.myTurn || !d || d.trump || d.current.length === 0) return false
  const lead = suitOf(d.current[0].card)
  return !enc.hand.some((c) => suitOf(c) === lead)
})

const shareLink = computed(() => `${location.origin}${location.pathname}?code=${enc.code}`)
const copied = ref(false)
async function copyLink(): Promise<void> {
  try {
    await navigator.clipboard.writeText(shareLink.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch {
    // Presse-papiers refusé : le code reste affiché.
  }
}

const cardWidth = computed(() => (large.value ? 84 : 52))
const trickWidth = computed(() => (large.value ? 100 : 80))
const confirmQuit = ref(false)
function quit(): void {
  if (phase.value === 'playing' || phase.value === 'scoring' || phase.value === 'lobby') {
    if (!confirmQuit.value) {
      confirmQuit.value = true
      return
    }
    void enc.cancel().then(() => enc.leave())
    return
  }
  enc.leave()
}
</script>

<template>
  <div class="mx-auto flex min-h-full max-w-5xl flex-col px-4 pt-3 pb-6 lg:px-8">
    <!-- En-tête -->
    <header class="flex items-center gap-3">
      <h1 class="font-display text-2xl">Enculette</h1>
      <span class="rounded-full border border-white/15 px-2.5 py-0.5 text-[13px] tracking-[.1em] text-mist">{{
        enc.code
      }}</span>
      <span v-if="g" class="text-[13px] text-sage">en {{ g.target }}</span>
      <button
        type="button"
        class="ml-auto cursor-pointer rounded-xl border px-3 py-1.5 text-[13px] font-semibold transition"
        :class="
          confirmQuit
            ? 'border-bad bg-bad/20 text-[#f0a293]'
            : 'border-white/20 text-mist hover:border-white/40'
        "
        @click="quit"
      >
        {{
          confirmQuit
            ? 'Annuler la partie ?'
            : phase === 'finished' || phase === 'cancelled'
              ? 'Accueil'
              : 'Quitter'
        }}
      </button>
    </header>
    <p v-if="enc.error" class="mt-2 rounded-lg bg-bad/20 px-3 py-2 text-[14px] text-[#f0a293]">
      {{ enc.error }}
    </p>

    <div v-if="enc.lost" class="mt-10 text-center text-sage">
      <p>La partie ne répond pas.</p>
      <button
        type="button"
        class="mt-3 rounded-xl bg-gold px-5 py-2 font-bold text-felt"
        @click="enc.leave()"
      >
        Retour à l'accueil
      </button>
    </div>
    <p v-else-if="!g" class="mt-10 text-center text-sage">Connexion à la partie {{ enc.code }}…</p>

    <!-- Le salon -->
    <section v-else-if="phase === 'lobby'" class="mx-auto mt-6 w-full max-w-md">
      <p class="text-[15px] text-mist">
        Trois joueurs, chacun pour soi : le moins de points gagne.
        <a
          class="text-gold underline underline-offset-4"
          href="#regles"
          @click.prevent="rulesOpen = !rulesOpen"
          >Les règles</a
        >
      </p>
      <div
        v-if="rulesOpen"
        class="mt-2 rounded-xl border border-white/10 bg-white/4 p-3 text-[13px] leading-relaxed text-mist"
      >
        24 cartes (sans 7 ni 8), 8 chacun. Pas d'enchères : on joue sans atout tant que tout le monde fournit
        ; le premier qui ne peut pas fournir pose la carte de son choix, et sa couleur devient l'atout jusqu'à
        la fin de la donne. Ensuite, comme à la coinche : fournir, monter à l'atout, couper, surcouper. Chacun
        marque les points de ses plis (à l'atout final), + 10 de der. Capot : 0 pour celui qui a tout pris, 50
        pour les deux autres. La partie s'arrête quand quelqu'un dépasse la limite.
      </div>

      <div class="mt-5 rounded-2xl border border-white/10 bg-white/4 p-4">
        <p class="text-[13px] tracking-[.08em] text-dusk">CODE DE LA PARTIE</p>
        <div class="mt-1 flex items-center gap-3">
          <span class="font-display text-4xl tracking-[.15em]">{{ enc.code }}</span>
          <button
            type="button"
            class="ml-auto cursor-pointer rounded-xl border border-white/20 px-3 py-1.5 text-[13px] text-mist hover:border-white/40"
            @click="copyLink"
          >
            {{ copied ? 'Lien copié' : 'Copier le lien' }}
          </button>
        </div>
      </div>

      <h2 class="mt-5 mb-2 text-[15px] font-semibold">À table · {{ seatedCount }}/3</h2>
      <div class="flex flex-col gap-2">
        <div
          v-for="p in Object.keys(g.seats)"
          :key="p"
          class="flex items-center gap-2 rounded-xl border border-white/10 bg-white/4 px-3 py-2.5 text-[15px]"
        >
          <span class="font-semibold">{{ nameOf(p) }}</span>
          <span v-if="p === me" class="text-[13px] text-sage">(toi)</span>
          <span v-if="g.seating && g.dealer === p" class="ml-auto text-[12px] text-gold">donne</span>
        </div>
        <div
          v-for="n in 3 - seatedCount"
          :key="`libre-${n}`"
          class="rounded-xl border border-dashed border-white/15 px-3 py-2.5 text-[14px] text-dusk"
        >
          Place libre : partage le code
        </div>
      </div>

      <h2 class="mt-5 mb-2 text-[15px] font-semibold">Limite</h2>
      <div class="flex gap-2">
        <button
          v-for="t in TARGETS"
          :key="t"
          type="button"
          class="flex-1 cursor-pointer rounded-xl border py-2 text-[15px] font-semibold transition"
          :class="
            g.target === t
              ? 'border-gold bg-gold/20 text-gold'
              : 'border-white/15 text-mist hover:border-white/35'
          "
          :disabled="enc.busy"
          @click="enc.chooseTarget(t)"
        >
          {{ t }}
        </button>
      </div>

      <button
        type="button"
        class="mt-6 h-12 w-full cursor-pointer rounded-xl bg-gold text-[16px] font-bold text-felt transition hover:brightness-110 disabled:cursor-default disabled:opacity-40"
        :disabled="!g.seating || enc.busy"
        @click="enc.nextDeal()"
      >
        {{
          g.seating
            ? 'Distribuer'
            : `En attente de ${3 - seatedCount} joueur${3 - seatedCount > 1 ? 's' : ''}`
        }}
      </button>
    </section>

    <!-- La partie annulée -->
    <section v-else-if="phase === 'cancelled'" class="mt-10 text-center">
      <p class="text-[15px] text-sage">Cette partie a été annulée.</p>
      <button
        type="button"
        class="mt-3 rounded-xl bg-gold px-5 py-2 font-bold text-felt"
        @click="enc.leave()"
      >
        Retour à l'accueil
      </button>
    </section>

    <!-- La table -->
    <template v-else>
      <!-- Les deux autres en haut : à ma gauche, à ma droite -->
      <div class="mt-4 grid grid-cols-2 gap-2 lg:gap-6">
        <div
          v-for="(p, i) in enc.others"
          :key="p"
          class="rounded-xl border px-3 py-2"
          :class="[
            i === 1 ? 'text-right' : '',
            enc.turn === p ? 'border-gold bg-gold/10' : 'border-white/10 bg-white/4',
          ]"
        >
          <p class="truncate text-[15px] font-semibold">
            {{ nameOf(p)
            }}<span v-if="g.dealer === p" class="ml-1.5 text-[11px] font-normal text-gold">donne</span>
          </p>
          <p class="text-[13px] text-sage tabular-nums">
            {{ total(p) }} pts · {{ tricksNow[p] ?? 0 }} pli{{ (tricksNow[p] ?? 0) > 1 ? 's' : '' }}
          </p>
          <p class="text-[12px] text-dusk">
            {{ enc.turn === p ? 'joue…' : `${cardsLeft(p)} carte${cardsLeft(p) > 1 ? 's' : ''}` }}
          </p>
        </div>
      </div>

      <!-- Le pli, au milieu de la table -->
      <div class="flex min-h-[220px] flex-1 flex-col items-center justify-center py-4">
        <p
          class="mb-2 rounded-full px-3 py-1 text-[13px] font-semibold"
          :class="trump ? 'bg-gold/20 text-gold' : 'bg-white/8 text-mist'"
        >
          <template v-if="trump">
            Atout
            <span :class="['h', 'd'].includes(trump) ? 'text-[#f0a293]' : 'text-ivory'">{{
              SUIT_GLYPH[trump]
            }}</span>
            {{ SUIT_NAME[trump] }}
          </template>
          <template v-else>Sans atout</template>
        </p>
        <div class="flex items-end gap-1.5 lg:gap-3">
          <div v-for="p in [enc.others[0], me, enc.others[1]]" :key="p" class="flex flex-col items-center">
            <div
              :style="{ width: `${trickWidth}px`, height: `${trickWidth * 1.45}px` }"
              class="flex items-end"
            >
              <PlayingCard
                v-if="playOf(p)"
                :card="playOf(p)!"
                :width="trickWidth"
                :trump="isTrump(playOf(p)!, trump)"
                :winner="shownTrick?.winner === p"
                :dimmed="shownTrick?.done && shownTrick?.winner !== p"
              />
              <div v-else class="h-full w-full rounded-lg border border-dashed border-white/10"></div>
            </div>
            <span class="mt-1 text-[11px] text-dusk">{{ p === me ? 'toi' : nameOf(p) }}</span>
          </div>
        </div>
        <p v-if="shownTrick?.done && phase === 'playing'" class="mt-1 text-[12px] text-sage">
          pli pour {{ shownTrick.winner === me ? 'toi' : nameOf(shownTrick.winner!) }}
        </p>
      </div>

      <!-- Le décompte de la donne, la fin de partie -->
      <section
        v-if="(phase === 'scoring' || phase === 'finished') && lastDeal"
        class="mx-auto mt-5 w-full max-w-md rounded-2xl border border-gold/30 bg-felt-dark/80 p-4"
      >
        <h2 class="text-[15px] font-semibold">
          {{ phase === 'finished' ? 'Fin de la partie' : `Donne ${lastDeal.dealNumber}` }}
        </h2>
        <p v-if="lastDeal.capot" class="mt-1 text-[14px] text-gold">
          Capot de {{ lastDeal.capot === me ? 'toi' : nameOf(lastDeal.capot) }} : 0 pour lui, 50 pour les
          autres.
        </p>
        <p v-else class="mt-1 text-[13px] text-sage">
          {{ lastDeal.trump ? `Atout ${SUIT_NAME[lastDeal.trump]}` : 'Personne n’a coupé : sans atout' }}
        </p>
        <table class="mt-2 w-full text-[14px] tabular-nums">
          <thead>
            <tr class="text-[12px] text-dusk">
              <th class="text-left font-semibold"></th>
              <th class="text-right font-semibold">plis</th>
              <th class="text-right font-semibold">donne</th>
              <th class="text-right font-semibold">total</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in order" :key="p" class="border-t border-white/8">
              <td class="py-1.5 font-semibold">
                {{ nameOf(p) }}
                <span v-if="phase === 'finished' && g.winners.includes(p)" class="ml-1 text-gold"
                  >★ gagne</span
                >
              </td>
              <td class="py-1.5 text-right text-mist">{{ lastDeal.tricks[p] }}</td>
              <td class="py-1.5 text-right">+{{ lastDeal.points[p] }}</td>
              <td
                class="py-1.5 text-right font-semibold"
                :class="total(p) > g.target ? 'text-[#f0a293]' : ''"
              >
                {{ total(p) }}
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="phase === 'finished'" class="mt-2 text-[14px] text-mist">
          {{
            g.winners.length > 1
              ? `Victoire partagée : ${g.winners.map(nameOf).join(' et ')}.`
              : `${nameOf(g.winners[0])} gagne avec le moins de points.`
          }}
        </p>
        <button
          v-if="phase === 'scoring'"
          type="button"
          class="mt-3 h-11 w-full cursor-pointer rounded-xl bg-gold text-[15px] font-bold text-felt transition hover:brightness-110 disabled:opacity-40"
          :disabled="enc.busy"
          @click="enc.nextDeal()"
        >
          Donne suivante
        </button>
        <button
          v-else
          type="button"
          class="mt-3 h-11 w-full cursor-pointer rounded-xl bg-gold text-[15px] font-bold text-felt"
          @click="enc.leave()"
        >
          Retour à l'accueil
        </button>
      </section>

      <!-- Moi et ma main -->
      <div class="pt-3">
        <div class="mb-2 flex items-baseline gap-2">
          <span class="text-[15px] font-semibold">{{ nameOf(me) }}</span>
          <span class="text-[13px] text-sage tabular-nums"
            >{{ total(me) }} pts · {{ tricksNow[me] ?? 0 }} pli{{ (tricksNow[me] ?? 0) > 1 ? 's' : '' }}</span
          >
          <span v-if="g.dealer === me" class="text-[11px] text-gold">donne</span>
          <span
            v-if="enc.myTurn"
            class="ml-auto rounded-full bg-gold px-2.5 py-0.5 text-[13px] font-bold text-felt"
            >À toi</span
          >
          <span v-else-if="enc.turn" class="ml-auto text-[13px] text-dusk">à {{ nameOf(enc.turn) }}</span>
        </div>
        <div v-if="phase === 'playing'" class="flex justify-center">
          <button
            v-for="(c, i) in enc.sortedHand"
            :key="c"
            type="button"
            class="relative transition-transform"
            :class="[
              i > 0 ? (large ? '-ml-3' : '-ml-3.5') : '',
              enc.playableCards.has(c) ? 'cursor-pointer hover:-translate-y-2' : 'cursor-default',
              enc.playableCards.has(c) ? '-translate-y-1' : '',
            ]"
            :disabled="!enc.playableCards.has(c) || enc.busy"
            :aria-label="`Jouer ${c}`"
            @click="enc.play(c)"
          >
            <PlayingCard
              :card="c"
              :width="cardWidth"
              :trump="isTrump(c, trump)"
              :dimmed="enc.myTurn && !enc.playableCards.has(c)"
            />
          </button>
        </div>
        <p v-if="phase === 'playing' && choosingTrump" class="mt-2 text-center text-[13px] text-gold">
          Tu ne peux pas fournir : la couleur que tu poses deviendra l’atout.
        </p>
      </div>

      <!-- La feuille de scores -->
      <div class="mt-5">
        <button
          type="button"
          class="cursor-pointer text-[13px] text-sage underline underline-offset-4 hover:text-mist"
          @click="sheetOpen = !sheetOpen"
        >
          {{
            sheetOpen
              ? 'Masquer la feuille de scores'
              : `Feuille de scores · ${g.history.length} donne${g.history.length > 1 ? 's' : ''}`
          }}
        </button>
        <table v-if="sheetOpen" class="mt-2 w-full max-w-md text-[13px] tabular-nums">
          <thead>
            <tr class="text-[12px] text-dusk">
              <th class="text-left font-semibold">donne</th>
              <th v-for="p in order" :key="p" class="text-right font-semibold">{{ nameOf(p) }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in g.history" :key="d.dealNumber" class="border-t border-white/8">
              <td class="py-1 text-sage">
                {{ d.dealNumber }}
                <span v-if="d.trump" :class="['h', 'd'].includes(d.trump) ? 'text-[#f0a293]' : ''">{{
                  SUIT_GLYPH[d.trump]
                }}</span>
                <span v-if="d.capot" class="text-gold">capot</span>
              </td>
              <td v-for="p in order" :key="p" class="py-1 text-right">{{ d.points[p] }}</td>
            </tr>
            <tr class="border-t border-white/20 font-semibold">
              <td class="py-1">total</td>
              <td v-for="p in order" :key="p" class="py-1 text-right">{{ total(p) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>
