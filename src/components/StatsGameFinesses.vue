<script setup lang="ts">
/**
 * The finesses of the game shown (in progress or read back), player by player: tried, passed (and among those,
 * the tens taken from an opponent), failed. Shared by the phone and the PC layouts; the
 * title shares the block of the table, so that its bubble covers it and no more.
 */
import { computed } from 'vue'
import { nameOf } from '../stores/roster'
import { injectGameView } from '../composables/useGameView'
import StatsTitle from './StatsTitle.vue'

defineProps<{ phone?: boolean }>()

const game = injectGameView()

const rows = computed(() =>
  game.seating.value
    .map((p) => {
      const t = game.finesseCounts.value.get(p)
      return {
        id: p,
        name: nameOf(p),
        tried: t?.tried ?? 0,
        passed: t?.passed ?? 0,
        tenTaken: t?.tenTaken ?? 0,
        failed: t?.failed ?? 0,
      }
    })
    .sort((a, b) => b.tried - a.tried),
)

const none = computed(() => rows.value.every((r) => r.tried === 0))
const plural = (n: number, word: string): string => `${n} ${word}${n > 1 ? 's' : ''}`
</script>

<template>
  <section>
    <StatsTitle
      class="font-semibold"
      :class="phone ? 'mt-6 mb-1 text-[15px]' : 'mt-7 mb-2 text-[15px]'"
      title="Les impasses"
      help="impasses"
    />
    <p v-if="none" class="text-sage" :class="phone ? 'text-[15px]' : 'text-sm'">
      Personne n'a encore gardé un as. Ça viendra.
    </p>
    <template v-else-if="phone">
      <div v-for="r in rows" :key="r.id" class="flex items-center gap-2.5 border-b border-white/8 py-2">
        <span class="w-16 shrink-0 text-[15px] font-semibold">{{ r.name }}</span>
        <span class="w-6 shrink-0 text-[15px] tabular-nums text-mist">{{ r.tried }}</span>
        <span class="grow text-[14px]">
          <template v-if="r.passed">
            <span class="text-good">{{ plural(r.passed, 'passée') }}</span>
            <span v-if="r.tenTaken" class="text-sage">, dont {{ plural(r.tenTaken, 'dix piqué') }}</span>
          </template>
          <span v-if="r.passed && r.failed" class="text-dusk"> · </span>
          <span v-if="r.failed" class="text-bad">{{ plural(r.failed, 'ratée') }}</span>
          <span v-if="!r.tried" class="text-dusk">aucune</span>
        </span>
      </div>
      <p class="mt-2 text-[13px] leading-relaxed text-dusk">
        Impasse = garder l'as de la couleur entamée alors que personne n'a coupé. Passée si l'as ramène son
        pli, dix piqué si un adversaire y a joué le dix de la couleur ; ratée si l'as est coupé ou part en
        défausse.
      </p>
    </template>
    <template v-else>
      <table class="w-full border-collapse text-[13px]">
        <thead>
          <tr class="text-[11px] tracking-[.06em] text-sage">
            <th class="pb-2 text-left font-semibold">JOUEUR</th>
            <th class="pb-2 text-right font-semibold">TENTÉES</th>
            <th class="pb-2 text-right font-semibold">PASSÉES</th>
            <th class="pb-2 text-right font-semibold">DONT DIX PIQUÉS</th>
            <th class="pb-2 text-right font-semibold">RATÉES</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.id" class="border-t border-white/7">
            <td class="py-2 font-semibold">{{ r.name }}</td>
            <td class="py-2 text-right tabular-nums text-mist">{{ r.tried }}</td>
            <td class="py-2 text-right tabular-nums" :class="r.passed ? 'text-good' : 'text-mist'">
              {{ r.passed }}
            </td>
            <td class="py-2 text-right tabular-nums" :class="r.tenTaken ? 'text-good' : 'text-mist'">
              {{ r.tenTaken }}
            </td>
            <td class="py-2 text-right tabular-nums" :class="r.failed ? 'text-bad' : 'text-mist'">
              {{ r.failed }}
            </td>
          </tr>
        </tbody>
      </table>
      <p class="mt-2 text-[11px] leading-relaxed text-dusk">
        Garder l'as de la couleur entamée quand personne n'a coupé. Passée : l'as ramène son pli ; dix piqué :
        un adversaire y a joué le dix de la couleur. Ratée : l'as coupé ou parti en défausse.
      </p>
    </template>
  </section>
</template>
