<script setup lang="ts">
/**
 * The decor panel (docs/DECOR.md), over the table, under a light veil: five rows of
 * thumbnails, the ambiance, the felt, the edge, the cards (the deck) and the back. A choice
 * applies at once, on every screen of the table, and shows behind the panel. The felt and
 * edge rows are greyed in an ambiance that is its own surface (they come back on leaving
 * it), the back printing the table's name without a named table. While the table has
 * chosen no edge, the ambiance's own is the one ringed. Below, under "Sur cet appareil", this device's two
 * sound switches, never shared with the table.
 *
 * Choosing only moves a ring around a thumbnail: nothing in the panel changes size.
 */
import { computed } from 'vue'
import {
  BACKS,
  type BackId,
  DECKS,
  type DeckId,
  EDGES,
  type EdgeId,
  FELTS,
  type FeltId,
  ambianceOf,
  deckOf,
  edgeOf,
} from '../decor/catalog'
import type { Card } from '../game/cards'
import { CHOOSABLE_AMBIANCES } from '../decor/shared'
import { useDecor } from '../stores/decor'
import { useSession } from '../stores/session'
import { useSound } from '../stores/sound'
import { useTableDecor } from '../stores/tableDecor'
import { useLargeScreen } from '../composables/useLargeScreen'
import CardBack from './CardBack.vue'
import PlayingCard from './PlayingCard.vue'
import DecorAmbianceTile from './DecorAmbianceTile.vue'
import ModalDialog from './ModalDialog.vue'
import TableSurface from './TableSurface.vue'

const emit = defineEmits<{ close: [] }>()

const decor = useDecor()
const tableDecor = useTableDecor()
const session = useSession()
const sound = useSound()
const large = useLargeScreen()

const choice = computed(() => decor.shown.choice)
const ambiance = computed(() => ambianceOf(choice.value.ambiance))
const named = computed(() => session.tableName !== null)
const feltLabel = computed(() => FELTS.find((f) => f.id === choice.value.felt)!.label)
const backLabel = computed(() => BACKS.find((b) => b.id === choice.value.back)!.label)
/**
 * The edge ringed: the one chosen, or the one the ambiance shows while none is chosen (in
 * the Foyer, which has none, the one Classic would show). Its thumbnails show the felt chosen.
 */
const edge = computed<EdgeId>(
  () => choice.value.edge ?? ambiance.value.ownEdge ?? ambianceOf('classic').ownEdge!,
)

/** The back a thumbnail shows: "matching" is the deck's own, or else the ambiance's. */
const drawnBack = (id: BackId) =>
  id === 'matching' ? (deckOf(choice.value.deck).ownBack ?? ambiance.value.ownBack ?? 'red-lattice') : id
/** The three court cards a deck's thumbnail fans out. */
const SAMPLE: readonly Card[] = ['Kh', 'Qs', 'Jd']
const backDisabled = (id: BackId) => id === 'table-name' && !named.value

const pickFelt = (id: FeltId) => void tableDecor.choose({ felt: id })
const pickEdge = (id: EdgeId) => void tableDecor.choose({ edge: id })
const pickDeck = (id: DeckId) => void tableDecor.choose({ deck: id })
const pickBack = (id: BackId) => void tableDecor.choose({ back: id })

const ring = (on: boolean) =>
  on
    ? 'ring-2 ring-gold ring-offset-2 ring-offset-felt-dark'
    : 'ring-1 ring-white/15 enabled:hover:ring-white/45'
</script>

<template>
  <ModalDialog title="Décor" size="lg" veil="light" @close="emit('close')">
    <p class="-mt-1 text-xs text-sage">Pour toute la table, tout de suite.</p>

    <section class="mt-3" aria-labelledby="decor-ambiance">
      <h3 id="decor-ambiance" class="truncate text-xs font-semibold tracking-wider text-mist">
        AMBIANCE · <span class="text-ivory">{{ ambiance.label }}</span>
      </h3>
      <div class="mt-2 grid grid-cols-3 gap-2.5">
        <button
          v-for="a in CHOOSABLE_AMBIANCES"
          :key="a.id"
          type="button"
          class="flex cursor-pointer flex-col overflow-hidden rounded-lg bg-felt text-left transition"
          :class="ring(choice.ambiance === a.id)"
          :aria-pressed="choice.ambiance === a.id"
          :data-decor-ambiance="a.id"
          @click="tableDecor.choose({ ambiance: a.id })"
        >
          <span class="block aspect-[5/3] w-full"><DecorAmbianceTile :ambiance="a.id" /></span>
          <span class="truncate px-2 py-1 text-[13px] font-semibold">{{ a.label }}</span>
        </button>
      </div>
    </section>

    <section class="mt-4" aria-labelledby="decor-felt">
      <!-- One line whatever is chosen: the rows below never move -->
      <h3 id="decor-felt" class="truncate text-xs font-semibold tracking-wider text-mist">
        TAPIS · <span class="text-ivory">{{ feltLabel }}</span
        ><span v-if="!ambiance.hasFelt" class="font-normal tracking-normal text-sage">
          · sans tapis au {{ ambiance.label }}</span
        >
      </h3>
      <div class="mt-2 grid grid-cols-5 gap-2 lg:grid-cols-7" :class="ambiance.hasFelt ? '' : 'opacity-40'">
        <button
          v-for="f in FELTS"
          :key="f.id"
          type="button"
          class="relative aspect-[4/3] cursor-pointer overflow-hidden rounded-md transition disabled:cursor-default"
          :class="ring(choice.felt === f.id)"
          :disabled="!ambiance.hasFelt"
          :aria-pressed="choice.felt === f.id"
          :aria-label="`Tapis ${f.label}`"
          :title="f.label"
          :data-decor-felt="f.id"
          @click="pickFelt(f.id)"
        >
          <TableSurface shape="swatch" :felt="f.id" />
        </button>
      </div>
    </section>

    <section class="mt-4" aria-labelledby="decor-edge">
      <h3 id="decor-edge" class="truncate text-xs font-semibold tracking-wider text-mist">
        BORD · <span class="text-ivory">{{ edgeOf(edge).label }}</span
        ><span v-if="!ambiance.hasFelt" class="font-normal tracking-normal text-sage">
          · sans bord au {{ ambiance.label }}</span
        >
      </h3>
      <div class="mt-2 grid grid-cols-6 gap-2" :class="ambiance.hasFelt ? '' : 'opacity-40'">
        <button
          v-for="e in EDGES"
          :key="e.id"
          type="button"
          class="relative aspect-[4/3] cursor-pointer overflow-hidden rounded-md transition disabled:cursor-default"
          :class="ring(edge === e.id)"
          :disabled="!ambiance.hasFelt"
          :aria-pressed="edge === e.id"
          :aria-label="`Bord ${e.label}`"
          :title="e.label"
          :data-decor-edge="e.id"
          @click="pickEdge(e.id)"
        >
          <TableSurface shape="corner" :edge="e.id" :felt="choice.felt" />
        </button>
      </div>
    </section>

    <section class="mt-4" aria-labelledby="decor-deck">
      <h3 id="decor-deck" class="truncate text-xs font-semibold tracking-wider text-mist">
        CARTES · <span class="text-ivory">{{ deckOf(choice.deck).label }}</span>
      </h3>
      <div class="mt-2 grid grid-cols-2 gap-2.5">
        <button
          v-for="d in DECKS"
          :key="d.id"
          type="button"
          class="flex cursor-pointer flex-col items-start gap-1.5 rounded-lg bg-felt px-3 py-2 text-left transition lg:flex-row lg:items-center lg:gap-3"
          :class="ring(choice.deck === d.id)"
          :aria-pressed="choice.deck === d.id"
          :data-decor-deck="d.id"
          @click="pickDeck(d.id)"
        >
          <span class="flex shrink-0" aria-hidden="true">
            <span v-for="(card, i) in SAMPLE" :key="card" :class="i ? (large ? '-ml-5' : '-ml-3.5') : ''">
              <PlayingCard :card="card" :deck="d.id" :width="large ? 40 : 26" />
            </span>
          </span>
          <span class="truncate text-[13px] font-semibold">{{ d.label }}</span>
        </button>
      </div>
    </section>

    <section class="mt-4" aria-labelledby="decor-back">
      <h3 id="decor-back" class="truncate text-xs font-semibold tracking-wider text-mist">
        DOS · <span class="text-ivory">{{ backLabel }}</span>
      </h3>
      <div class="mt-2 grid grid-cols-9 gap-1 lg:gap-2.5">
        <button
          v-for="b in BACKS"
          :key="b.id"
          type="button"
          class="flex cursor-pointer justify-center rounded-md p-0.5 transition disabled:cursor-default disabled:opacity-35"
          :class="ring(choice.back === b.id)"
          :disabled="backDisabled(b.id)"
          :aria-pressed="choice.back === b.id"
          :aria-label="`Dos ${b.label}`"
          :title="backDisabled(b.id) ? `${b.label} : seulement à une table nommée` : b.label"
          :data-decor-back="b.id"
          @click="pickBack(b.id)"
        >
          <CardBack :width="large ? 44 : 24" :back="drawnBack(b.id)" />
        </button>
      </div>
    </section>

    <p v-if="tableDecor.error" class="mt-3 text-xs text-[#f0a293]">{{ tableDecor.error }}</p>

    <section class="mt-5 border-t border-white/10 pt-3" aria-labelledby="decor-device">
      <h3 id="decor-device" class="text-xs font-semibold tracking-wider text-mist">SUR CET APPAREIL</h3>
      <div class="mt-2 grid gap-2 lg:grid-cols-2">
        <label
          v-for="s in [
            { key: 'hits', label: 'Coups', hint: 'le poing sur la table, à la coinche' },
            { key: 'ambiance', label: 'Ambiance', hint: 'les bruits de la salle, en fond' },
          ] as const"
          :key="s.key"
          class="flex cursor-pointer items-center gap-3 rounded-lg border border-white/10 px-3 py-2"
        >
          <input
            v-model="sound.settings[s.key]"
            type="checkbox"
            role="switch"
            class="peer sr-only"
            :data-decor-sound="s.key"
          />
          <span
            class="relative h-5 w-9 shrink-0 rounded-full bg-white/15 transition peer-checked:bg-gold peer-focus-visible:ring-2 peer-focus-visible:ring-gold/60"
            aria-hidden="true"
          >
            <span
              class="absolute top-0.5 left-0.5 size-4 rounded-full bg-ivory shadow transition-transform"
              :class="sound.settings[s.key] ? 'translate-x-4' : ''"
            ></span>
          </span>
          <span class="flex min-w-0 flex-col">
            <span class="text-sm font-semibold">{{ s.label }}</span>
            <span class="truncate text-xs text-sage">{{ s.hint }}</span>
          </span>
        </label>
      </div>
    </section>
  </ModalDialog>
</template>
