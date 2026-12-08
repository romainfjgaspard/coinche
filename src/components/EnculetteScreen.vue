<script setup lang="ts">
/**
 * L'enculette : le salon (trois places, la limite, le lien), puis la table à trois
 * (`EnculetteTable`, dans le style de la coinche), avec par-dessus le décompte de chaque
 * donne une fois le dernier pli ramassé, la fin de partie et la feuille de scores.
 */
import { computed, ref } from 'vue'
import { SUIT_GLYPH } from '../game/display'
import type { PlayerId } from '../game/players'
import { nameOf } from '../stores/roster'
import { useEnculette } from '../stores/enculette'
import { useGameSwitch } from '../stores/gameSwitch'
import { TARGETS } from '../firebase/enculette'
import EnculetteTable from './EnculetteTable.vue'
import ModalDialog from './ModalDialog.vue'
import PixelUi from './PixelUi.vue'
import DecorButton from './DecorButton.vue'

const enc = useEnculette()
const gameSwitch = useGameSwitch()

const g = computed(() => enc.game)
const me = computed(() => enc.playerId!)
const phase = computed(() => g.value?.phase)
const seatedCount = computed(() => Object.keys(g.value?.seats ?? {}).length)
const SUIT_NAME: Record<string, string> = { s: 'pique', h: 'cœur', d: 'carreau', c: 'trèfle' }

const total = (p: PlayerId): number => g.value?.totals[p] ?? 0
const lastDeal = computed(() => g.value?.history.at(-1) ?? null)
const order = computed<PlayerId[]>(() => (g.value?.seating ? [...g.value.seating] : []))
const sheetOpen = ref(false)
const rulesOpen = ref(false)
const atTable = computed(
  () => phase.value === 'playing' || phase.value === 'scoring' || phase.value === 'finished',
)
/** Le décompte attend que le dernier pli soit ramassé, comme à la coinche. */
const table = ref<{ settled: boolean } | null>(null)
const showResult = computed(
  () =>
    (phase.value === 'scoring' || phase.value === 'finished') &&
    lastDeal.value !== null &&
    (table.value?.settled ?? true),
)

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

/** Quitter une partie en cours l'annule pour tous : on le demande d'abord. */
const confirmQuit = ref(false)
function quit(): void {
  if (phase.value === 'finished' || phase.value === 'cancelled') return enc.leave()
  confirmQuit.value = true
}
function cancelAndLeave(): void {
  confirmQuit.value = false
  void enc.cancel().then(() => enc.leave())
}
</script>

<template>
  <!-- La table, en plein écran -->
  <PixelUi v-if="g && atTable && !enc.lost">
    <div class="fixed inset-0">
      <EnculetteTable ref="table" @quit="quit" @sheet="sheetOpen = true" />

      <!-- Le décompte de la donne, la fin de partie : par-dessus le tapis -->
      <div
        v-if="showResult && lastDeal"
        data-overlay
        class="absolute inset-0 z-40 flex items-center justify-center bg-black/35 px-4"
      >
        <section class="w-full max-w-md rounded-2xl border border-gold/30 bg-felt-dark p-4 shadow-2xl">
          <h2 class="font-display text-xl">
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
      </div>

      <!-- La feuille de scores -->
      <ModalDialog v-if="sheetOpen" title="Feuille de scores" @close="sheetOpen = false">
        <p v-if="!g.history.length" class="text-sm text-sage">Aucune donne terminée.</p>
        <table v-else class="w-full text-[13px] tabular-nums">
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
                <span v-if="d.capot" class="text-gold"> capot</span>
              </td>
              <td v-for="p in order" :key="p" class="py-1 text-right">{{ d.points[p] }}</td>
            </tr>
            <tr class="border-t border-white/20 font-semibold">
              <td class="py-1">total</td>
              <td v-for="p in order" :key="p" class="py-1 text-right">{{ total(p) }}</td>
            </tr>
          </tbody>
        </table>
      </ModalDialog>

      <ModalDialog v-if="confirmQuit" title="Quitter la partie ?" @close="confirmQuit = false">
        <p class="text-sm text-mist">Elle sera annulée pour les trois joueurs.</p>
        <div class="mt-4 flex gap-2">
          <button
            type="button"
            class="h-10 flex-1 cursor-pointer rounded-xl border border-white/20 text-sm font-semibold text-mist"
            @click="confirmQuit = false"
          >
            Continuer
          </button>
          <button
            type="button"
            class="h-10 flex-1 cursor-pointer rounded-xl bg-red-card text-sm font-bold text-ivory"
            @click="cancelAndLeave"
          >
            Annuler la partie
          </button>
        </div>
      </ModalDialog>

      <p
        v-if="enc.error"
        class="absolute inset-x-4 top-16 z-50 rounded-lg bg-bad/90 px-3 py-2 text-center text-[14px] text-ivory"
      >
        {{ enc.error }}
      </p>
    </div>
  </PixelUi>

  <div v-else class="mx-auto flex min-h-full max-w-5xl flex-col px-4 pt-3 pb-6 lg:px-8">
    <!-- En-tête -->
    <header class="flex items-center gap-3">
      <h1 class="font-display text-[length:calc(24px/var(--ambiance-font-width))]">Enculette</h1>
      <span class="rounded-full border border-white/15 px-2.5 py-0.5 text-[13px] tracking-[.1em] text-mist">{{
        enc.code
      }}</span>
      <span v-if="g" class="text-[13px] text-sage">en {{ g.target }}</span>
      <span class="ml-auto"><DecorButton look="icon" /></span>
      <button
        type="button"
        class="cursor-pointer rounded-xl border px-3 py-1.5 text-[13px] font-semibold transition"
        :class="
          confirmQuit
            ? 'border-bad bg-bad/20 text-[#f0a293]'
            : 'border-white/20 text-mist hover:border-white/40'
        "
        @click="confirmQuit ? cancelAndLeave() : phase === 'cancelled' ? enc.leave() : (confirmQuit = true)"
      >
        {{ confirmQuit ? 'Annuler la partie ?' : phase === 'cancelled' ? 'Accueil' : 'Quitter' }}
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

      <!-- The game: back to the coinche moves the whole lobby, as the coinche lobby does -->
      <h2 class="mt-5 mb-2 text-[15px] font-semibold">Jeu</h2>
      <div class="flex gap-2">
        <button
          type="button"
          aria-pressed="false"
          class="flex-1 cursor-pointer rounded-xl border border-white/15 py-2 text-[15px] font-semibold text-mist transition enabled:hover:border-white/35 disabled:cursor-default disabled:opacity-50"
          :disabled="enc.busy || gameSwitch.busy"
          @click="gameSwitch.toCoinche()"
        >
          {{ gameSwitch.busy ? 'Coinche…' : 'Coinche' }}
        </button>
        <button
          type="button"
          aria-pressed="true"
          class="flex-1 cursor-default rounded-xl border border-gold bg-gold/20 py-2 text-[15px] font-semibold text-gold"
        >
          Enculette
        </button>
      </div>
      <p v-if="gameSwitch.error" class="mt-2 text-[13px] text-[#f0a293]">{{ gameSwitch.error }}</p>

      <div class="mt-5 rounded-2xl border border-white/10 bg-white/4 p-4">
        <p class="text-[13px] tracking-[.08em] text-dusk">CODE DE LA PARTIE</p>
        <div class="mt-1 flex items-center gap-3">
          <span class="font-display text-[length:calc(36px/var(--ambiance-font-width))] tracking-[.15em]">{{
            enc.code
          }}</span>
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
      <p v-if="g.switchedTo" class="text-[15px] text-sage">On passe à la coinche…</p>
      <p v-else class="text-[15px] text-sage">Cette partie a été annulée.</p>
      <button
        v-if="!g.switchedTo"
        type="button"
        class="mt-3 rounded-xl bg-gold px-5 py-2 font-bold text-felt"
        @click="enc.leave()"
      >
        Retour à l'accueil
      </button>
    </section>
  </div>
</template>
