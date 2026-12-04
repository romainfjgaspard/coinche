<script setup lang="ts">
/**
 * The back of a card (docs/DECOR.md): the decor's, or the one given (a thumbnail of the
 * catalogue), bordered in ivory like a real deck. The backs retouched with ChatGPT are
 * pictures (`pictures.ts`), shown by `CardBackArt.vue`, an ambiance's own back included;
 * the others keep their drawing: the lattices woven in CSS, the backs drawn in SVG by
 * `CardBackArt.vue`, an ambiance's own back by its kit, loaded with it (docs/DECOR.md).
 */
import { computed } from 'vue'
import { AMBIANCE_BACKS, type AmbianceBackId, type DrawnBackId } from '../decor/catalog'
import type { SideSeat } from '../decor/sideBackTurn'
import { tableNameLines } from '../decor/tableNameBack'
import { BACK_PICTURES } from '../decor/pictures'
import { useDecor } from '../stores/decor'
import { useSession } from '../stores/session'
import CardBackArt from './CardBackArt.vue'

const props = withDefaults(
  defineProps<{
    width?: number
    /** The side seat whose stack the card lies in, on its side; absent, upright. */
    seat?: SideSeat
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
/**
 * The base colour of each back drawn in SVG or shown as a picture, under it: a pictured
 * back shows its mean colour until it is loaded.
 */
const ART_BASE = {
  'art-deco': '#15161b',
  'table-name': '#f1e6cf',
  glucksmann: '#262a44',
  melenchon: '#37202c',
  antifascisti: '#f6f4ef',
  marianne: '#13254a',
} as const
const PICTURE_BASE: Partial<Record<DrawnBackId, string>> = {
  'red-lattice': '#e1c3b2',
  'blue-lattice': '#c2c5c1',
  'art-deco': '#1b2636',
  'table-name': '#194028',
  casino: '#54261b',
  coaster: '#c58267',
}
type Art = keyof typeof ART_BASE | 'red-lattice' | 'blue-lattice' | AmbianceBackId

const nameLines = computed(() =>
  tableNameLines(props.tableName !== undefined ? props.tableName : session.tableName),
)
const isAmbianceBack = (id: DrawnBackId): id is AmbianceBackId =>
  (AMBIANCE_BACKS as readonly string[]).includes(id)
const wanted = computed(() => props.back ?? decor.shown.back)
/** The kit drawing the ambiance's own back, once loaded, unless that back is a picture. */
const own = computed(() => {
  const id = wanted.value
  return isAmbianceBack(id) && !BACK_PICTURES[id] && decor.kit ? decor.kit : null
})
/**
 * The back shown: the name's without a name, "matching" in an ambiance whose own back is
 * not drawn yet, and an ambiance's own drawn back until its kit is loaded, show the red
 * lattice.
 */
const drawn = computed<DrawnBackId>(() => {
  const id = wanted.value
  if (id === 'table-name' && !nameLines.value) return 'red-lattice'
  if (BACK_PICTURES[id] || own.value) return id
  return id in LATTICES || id in ART_BASE ? id : 'red-lattice'
})
/** Drawn in SVG or shown as a picture, by `CardBackArt`. */
const art = computed<Art | null>(() =>
  BACK_PICTURES[drawn.value] || drawn.value in ART_BASE ? (drawn.value as Art) : null,
)
const design = computed(() =>
  own.value
    ? { backgroundColor: own.value.backBase }
    : art.value
      ? { backgroundColor: PICTURE_BASE[art.value] ?? ART_BASE[art.value as keyof typeof ART_BASE] }
      : LATTICES[drawn.value]!,
)

const size = computed(() => {
  const w = props.width
  const h = Math.round(w * 1.44)
  return props.seat ? { width: `${h}px`, height: `${w}px` } : { width: `${w}px`, height: `${h}px` }
})
</script>

<template>
  <span
    class="block shrink-0 rounded border border-[#f2ece0] shadow-[0_2px_4px_rgba(0,0,0,.45)]"
    :class="{ 'overflow-hidden': art || own }"
    :style="{ ...size, ...design }"
    data-card
  >
    <component :is="own.Back" v-if="own" :seat="seat" />
    <CardBackArt v-else-if="art" :art="art" :seat="seat" :name-lines="nameLines" />
  </span>
</template>
