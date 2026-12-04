<script setup lang="ts">
/**
 * Opens the decor panel (docs/DECOR.md): a brush in the phone's header, where one more
 * word does not fit at 360 px, the word "Décor" on a large screen, or the lobby's block,
 * which shows the decor in place. The panel opens over the screen: nothing moves under it.
 * The ambiances' thumbnails are loaded as soon as the button shows, so that the panel never
 * opens on a blank one.
 */
import { onMounted, ref } from 'vue'
import { ambianceOf } from '../decor/catalog'
import { AMBIANCE_TILES } from '../decor/pictures'
import { preloadPictures } from '../decor/preload'
import { useDecor } from '../stores/decor'
import DecorAmbianceTile from './DecorAmbianceTile.vue'
import DecorPanel from './DecorPanel.vue'

defineProps<{
  /** `icon` (the brush), `word`, or `block` (the lobby's, with the decor in place). */
  look: 'icon' | 'word' | 'block'
}>()

const decor = useDecor()
const open = ref(false)
onMounted(() => void preloadPictures(Object.values(AMBIANCE_TILES)))
</script>

<template>
  <button
    v-if="look === 'icon'"
    type="button"
    class="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 text-mist"
    aria-label="Décor de la table"
    title="Décor de la table"
    data-decor-open
    @click="open = true"
  >
    <svg viewBox="0 0 16 16" class="size-4" aria-hidden="true">
      <path
        d="M14.2 1.8 8.4 8.6"
        stroke="currentColor"
        stroke-width="1.9"
        stroke-linecap="round"
        fill="none"
      />
      <path
        d="M7.6 8c-1.3-.9-3-.5-3.7.8-.6 1.1-.3 2.2-1.3 3.3-.4.4-.9.7-1.3.8 1.5.9 4.2 1.2 5.8-.3 1.2-1.1 1.6-3.4.5-4.6Z"
        fill="currentColor"
      />
    </svg>
  </button>
  <button
    v-else-if="look === 'word'"
    type="button"
    class="cursor-pointer rounded-lg border border-white/20 px-3.5 py-1.5 text-sm font-semibold text-mist transition hover:border-white/40 hover:bg-white/5"
    data-decor-open
    @click="open = true"
  >
    Décor
  </button>
  <button
    v-else
    type="button"
    class="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-white/15 py-1.5 pr-3.5 pl-1.5 text-left transition hover:border-white/35 lg:rounded-lg lg:py-1"
    data-decor-open
    @click="open = true"
  >
    <span class="block h-9 w-14 shrink-0 overflow-hidden rounded-md lg:h-7 lg:w-11">
      <DecorAmbianceTile :ambiance="decor.shown.ambiance" />
    </span>
    <span class="flex min-w-0 flex-col">
      <span class="text-sm font-semibold">Décor</span>
      <span class="truncate text-xs text-sage lg:hidden">{{ ambianceOf(decor.shown.ambiance).label }}</span>
    </span>
  </button>
  <DecorPanel v-if="open" @close="open = false" />
</template>
