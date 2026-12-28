<script setup lang="ts">
/**
 * Where the analysis of all the games is, wherever the stats are shown: it goes on while
 * another tab is open, and this chip says so.
 */
import { useBulkAnalysis } from '../composables/useBulkAnalysis'

const { running, progress, percent } = useBulkAnalysis()
</script>

<template>
  <span
    v-if="running && progress"
    class="inline-flex items-center gap-1.5 rounded-full border border-gold/50 bg-gold/10 px-2.5 py-1 text-[13px] font-semibold whitespace-nowrap text-gold lg:text-[11px]"
    role="status"
    :title="`Analyse des parties : partie ${progress.game} sur ${progress.games}`"
  >
    <span class="size-1.5 animate-pulse rounded-full bg-gold"></span>
    Analyse {{ progress.game }}/{{ progress.games }} · {{ Math.floor(percent) }} %
  </span>
</template>
