<script setup lang="ts">
/**
 * The back of a card (docs/DECOR.md): the decor's, or the one given (a thumbnail of the
 * catalogue), bordered in ivory like a real deck. The two lattices are woven in CSS; every
 * other back is a picture shown by `CardBackArt.vue`: the backs retouched with ChatGPT
 * (`pictures.ts`), an ambiance's own included, the portraits, and the Arcade's neon back,
 * drawn by the app (`arcadeArt.ts`).
 */
import { computed } from 'vue'
import type { DrawnBackId } from '../decor/catalog'
import { type BackSeat, lies } from '../decor/backTurn'
import { tableNameLines } from '../decor/tableNameBack'
import { useDecor } from '../stores/decor'
import { useSession } from '../stores/session'
import CardBackArt from './CardBackArt.vue'

const props = withDefaults(
  defineProps<{
    width?: number
    /**
     * The other player whose hand holds the card: lying on its side at a side seat, upside
     * down at my partner's; absent, upright.
     */
    seat?: BackSeat
    back?: DrawnBackId
    /** The name printed by the back "Au nom de la table"; absent, the session's table. */
    tableName?: string | null
  }>(),
  { width: 26, seat: undefined, back: undefined, tableName: undefined },
)

const decor = useDecor()
const session = useSession()

const lattice = (color: string) => ({
  backgroundColor: color,
  backgroundImage:
    'repeating-linear-gradient(45deg, rgba(255,255,255,.17) 0 2px, transparent 2px 5px),' +
    'repeating-linear-gradient(-45deg, rgba(255,255,255,.17) 0 2px, transparent 2px 5px)',
})
const LATTICES: Partial<Record<DrawnBackId, { backgroundColor: string; backgroundImage: string }>> = {
  'red-lattice': lattice('#8c2b2f'),
  'blue-lattice': lattice('#1f3c6e'),
}
type Art = Exclude<DrawnBackId, 'matching' | 'red-lattice' | 'blue-lattice'>
/** The mean colour of each pictured back, shown under it until it is loaded. */
const ART_BASE: Readonly<Record<Art, string>> = {
  'art-deco': '#1b2636',
  'table-name': '#194028',
  casino: '#54261b',
  coaster: '#c58267',
  glucksmann: '#262a44',
  melenchon: '#37202c',
  antifascisti: '#f6f4ef',
  marianne: '#13254a',
  canopee: '#525013',
  arcade: '#07071a',
  foliage: '#1b5d06',
}
const isArt = (id: DrawnBackId): id is Art => id in ART_BASE

const nameLines = computed(() =>
  tableNameLines(props.tableName !== undefined ? props.tableName : session.tableName),
)
/** The back shown: one that has no look of its own ("matching" left unresolved) shows the red lattice. */
const drawn = computed<DrawnBackId>(() => {
  const id = props.back ?? decor.shown.back
  return id in LATTICES || isArt(id) ? id : 'red-lattice'
})
const art = computed<Art | null>(() => (isArt(drawn.value) ? drawn.value : null))
const design = computed(() => (art.value ? { backgroundColor: ART_BASE[art.value] } : LATTICES[drawn.value]!))

const size = computed(() => {
  const w = props.width
  const h = Math.round(w * 1.44)
  return lies(props.seat) ? { width: `${h}px`, height: `${w}px` } : { width: `${w}px`, height: `${h}px` }
})
</script>

<template>
  <span
    class="block shrink-0 rounded border border-[#f2ece0] shadow-[0_2px_4px_rgba(0,0,0,.45)]"
    :class="{ 'overflow-hidden': art }"
    :style="{ ...size, ...design }"
    data-card
  >
    <CardBackArt v-if="art" :art="art" :seat="seat" :name-lines="nameLines" />
  </span>
</template>
