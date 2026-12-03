<script setup lang="ts">
/**
 * The showcase's own controls, off the table (docs/DECOR.md): play the coinche's strike
 * again, with its sound, and this device's two sound switches, which have no place in the
 * game yet. In the room's bottom right corner of the PC table, where nothing of the game
 * lies; not on a phone, whose table fills the screen.
 */
import { useSound } from '../stores/sound'
import { useStrike } from '../stores/strike'
import { STRIKERS } from './scenes'

const strike = useStrike()
const sound = useSound()
</script>

<template>
  <div
    data-showcase-controls
    class="fixed right-4 bottom-4 z-50 hidden w-64 flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl border border-white/15 bg-black/70 px-3 py-2.5 text-sm text-ivory shadow-lg lg:flex"
  >
    <button
      type="button"
      class="cursor-pointer rounded-lg border border-white/25 px-3 py-1 font-semibold hover:bg-white/10"
      @click="strike.play('coinche', STRIKERS.coinche)"
    >
      Coinche !
    </button>
    <button
      type="button"
      class="cursor-pointer rounded-lg border border-white/25 px-3 py-1 font-semibold hover:bg-white/10"
      @click="strike.play('surcoinche', STRIKERS.surcoinche)"
    >
      Surcoinche !
    </button>
    <label class="flex cursor-pointer items-center gap-1.5">
      <input v-model="sound.settings.hits" type="checkbox" class="accent-gold" />
      Coups
    </label>
    <label class="flex cursor-pointer items-center gap-1.5">
      <input v-model="sound.settings.ambiance" type="checkbox" class="accent-gold" />
      Ambiance
    </label>
  </div>
</template>
