<script setup lang="ts">
/**
 * The game screen, marked so that its ambiance may impose its look on it (`[data-pixel-ui]`,
 * `style.css`, docs/DECOR.md): at the Arcade, its pixel font and its stepped corners. It
 * has no box of its own (`display: contents`): nothing moves. The windows opened from it
 * are marked too (`ModalDialog`), unless they are for reading.
 */
import { provide } from 'vue'
import { PIXEL_UI } from '../composables/pixelUi'

provide(PIXEL_UI, true)
</script>

<template>
  <div data-pixel-ui class="contents"><slot /></div>
</template>
