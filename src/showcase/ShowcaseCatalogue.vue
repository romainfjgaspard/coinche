<script setup lang="ts">
/**
 * The catalogue page of the showcase (`?vitrine=catalogue`, docs/DECOR.md): every felt,
 * every edge, every back and the 32 cards of every pictured deck at once, drawn by the
 * table's own components. Each edge is a corner of the table, at the thickness of the
 * phone's rail and of the PC's. Each back is shown at the size of the phone's opponents'
 * backs (the smallest), lying on its side, and large. Each deck is shown at about the size
 * of a hand, and its court cards and aces at the size of the phone's last trick.
 */
import { BACKS, DECKS, EDGES, FELTS } from '../decor/catalog'
import { DECK_PAPER } from '../decor/decks'
import { type Card, DECK } from '../game/cards'
import { useLargeScreen } from '../composables/useLargeScreen'
import CardBack from '../components/CardBack.vue'
import PlayingCard from '../components/PlayingCard.vue'
import TableSurface from '../components/TableSurface.vue'

/** The phone's backs, the smallest on screen (`GameTable.vue`). */
const PHONE_BACK = 30
/** The rail's thickness on the phone (`TableSurface.vue`) and on a PC in 1920 × 1080. */
const RAILS = [
  { rim: 12, label: 'téléphone' },
  { rim: 16, label: 'PC' },
]

/** How the back printing the table's name copes with other names, and with none. */
const NAMES = [
  { name: 'les-potes-du-jeudi', label: 'nom en deux lignes' },
  { name: 'a-la-belle-coinche-du-vendredi-soir', label: 'nom le plus long' },
  { name: 'potes', label: 'à la table « potes »' },
]

const large = useLargeScreen()
/** The decks made of pictures; the Classic deck, drawn by the app, is everywhere else. */
const PICTURED = DECKS.filter((d) => DECK_PAPER[d.id])
/** The phone's last trick (`GameTable.vue`), where a pip card turns into a mini card. */
const LAST_TRICK = 34
/** The court cards and the aces, shown at the last trick's size. */
const SMALL: readonly Card[] = DECK.filter((c) => /^[JQKA]/.test(c))
</script>

<template>
  <main class="min-h-full bg-table px-4 py-6 text-ivory lg:px-16 lg:py-10">
    <h1 class="font-display text-3xl">Le décor : tapis, bords, dos et cartes</h1>
    <p class="mt-1 text-sm text-sage">
      Vitrine de développement. Les dos à gauche ont la taille de ceux des adversaires sur téléphone.
    </p>

    <h2 class="mt-8 text-xs font-semibold tracking-[.2em] text-dusk uppercase">Tapis</h2>
    <ul class="mt-3 grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
      <li v-for="felt in FELTS" :key="felt.id" :data-felt="felt.id">
        <div class="relative h-28 lg:h-44">
          <TableSurface shape="swatch" :felt="felt.id" />
        </div>
        <p class="mt-2 text-sm">
          {{ felt.label }}
          <span v-if="felt.fun" class="text-xs text-sage">· pour rire</span>
        </p>
        <p class="font-mono text-[11px] text-dusk">{{ felt.id }}</p>
      </li>
    </ul>

    <h2 class="mt-10 text-xs font-semibold tracking-[.2em] text-dusk uppercase">Bords</h2>
    <ul class="mt-3 grid grid-cols-2 gap-4 lg:grid-cols-3 lg:gap-6">
      <li v-for="edge in EDGES" :key="edge.id" :data-edge="edge.id">
        <div class="flex gap-2">
          <div v-for="r in RAILS" :key="r.rim" class="relative h-24 grow overflow-hidden rounded-md lg:h-36">
            <TableSurface shape="corner" felt="green" :edge="edge.id" :rim="r.rim" />
            <span class="absolute bottom-1 left-1.5 text-[10px] text-mist">{{ r.label }}</span>
          </div>
        </div>
        <p class="mt-2 text-sm">{{ edge.label }}</p>
        <p class="font-mono text-[11px] text-dusk">
          {{ edge.id }}<template v-if="edge.id === 'walnut'"> · celui du Classique</template
          ><template v-if="edge.id === 'black-leather'"> · celui du Poker</template>
        </p>
      </li>
    </ul>

    <h2 class="mt-10 text-xs font-semibold tracking-[.2em] text-dusk uppercase">Dos</h2>
    <ul class="mt-3 grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4 lg:gap-x-6">
      <li v-for="back in BACKS" :key="back.id" :data-back="back.id">
        <div class="flex items-end gap-3">
          <CardBack :back="back.id" :width="PHONE_BACK" />
          <CardBack :back="back.id" :width="PHONE_BACK" seat="right" />
          <CardBack :back="back.id" :width="72" />
        </div>
        <p class="mt-2 text-sm">
          {{ back.label }}
          <span v-if="back.fun" class="text-xs text-sage">· pour rire</span>
        </p>
        <p class="font-mono text-[11px] text-dusk">
          {{ back.id }}<template v-if="back.id === 'matching'"> · le treillis rouge en Classique</template
          ><template v-if="back.id === 'table-name'"> · COINCHE sans table nommée</template>
        </p>
      </li>
      <li v-for="n in NAMES" :key="n.label">
        <div class="flex items-end gap-3">
          <CardBack back="table-name" :table-name="n.name" :width="PHONE_BACK" />
          <CardBack back="table-name" :table-name="n.name" :width="PHONE_BACK" seat="right" />
          <CardBack back="table-name" :table-name="n.name" :width="72" />
        </div>
        <p class="mt-2 text-sm">Au nom de la table</p>
        <p class="font-mono text-[11px] text-dusk">{{ n.label }}</p>
      </li>
    </ul>

    <h2 class="mt-10 text-xs font-semibold tracking-[.2em] text-dusk uppercase">Jeux de cartes</h2>
    <section v-for="d in PICTURED" :key="d.id" class="mt-4" :data-deck="d.id">
      <p class="text-sm">
        {{ d.label }} <span class="font-mono text-[11px] text-dusk">{{ d.id }}</span>
      </p>
      <div class="mt-2 grid w-fit grid-cols-4 gap-1.5 lg:grid-cols-8 lg:gap-3">
        <PlayingCard v-for="card in DECK" :key="card" :card="card" :deck="d.id" :width="large ? 96 : 80" />
      </div>
      <p class="mt-3 text-xs text-sage">Figures et as à la taille du dernier pli sur téléphone</p>
      <div class="mt-1.5 flex flex-wrap gap-1.5">
        <PlayingCard v-for="card in SMALL" :key="card" :card="card" :deck="d.id" :width="LAST_TRICK" />
      </div>
    </section>
  </main>
</template>
