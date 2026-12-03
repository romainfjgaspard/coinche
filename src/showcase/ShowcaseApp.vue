<script setup lang="ts">
/**
 * The showcase's root: the same screens as `App.vue`, chosen by the frozen moment rather
 * than by a live game, or the catalogue of felts and backs. The screens do not know they
 * are in the showcase.
 */
import LobbyScreen from '../components/LobbyScreen.vue'
import GameScreen from '../components/GameScreen.vue'
import EnculetteScreen from '../components/EnculetteScreen.vue'
import type { ShowcaseRequest } from './address'
import ShowcaseCatalogue from './ShowcaseCatalogue.vue'

defineProps<{ request: ShowcaseRequest }>()
</script>

<template>
  <ShowcaseCatalogue v-if="request.catalogue" />
  <EnculetteScreen v-else-if="request.players === 3" />
  <LobbyScreen v-else-if="request.moment === 'lobby'" />
  <GameScreen v-else />
</template>
