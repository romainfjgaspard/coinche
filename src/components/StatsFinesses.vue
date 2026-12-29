<script setup lang="ts">
/**
 * The finesses, player by player: tried, passed (and among those, the tens taken from an
 * opponent), failed, with a bar that splits the tried ones (tens taken, other passed,
 * failed). The share of the tens is written with its base, the finesses whose tens are
 * counted: fewer than the tried ones as long as older archives do not count them. Shared by
 * the game shown (`StatsGameFinesses`) and all games, phone and computer; the title shares
 * the block of the table, so that its bubble covers it and no more.
 */
import { computed } from 'vue'
import { finesseBar } from '../game/finesses'
import StatsTitle from './StatsTitle.vue'

export interface FinesseRow {
  id: string
  name: string
  tried: number
  passed: number
  tenTaken: number
  failed: number
  /** The tried finesses whose tens are counted: all of them, except on older archives */
  tenOf: number
}

const props = defineProps<{
  rows: FinesseRow[]
  /** A line under the table: the games that do not count the tens */
  note?: string
  phone?: boolean
}>()

const GOOD = '#52a884'
const TENS = '#8fd1b4'
const BAD = '#cc6b4a'

const pct = (n: number, of: number): string => (of ? `${Math.round((100 * n) / of)}\u00a0%` : '')
const plural = (n: number, word: string): string => `${n} ${word}${n > 1 ? 's' : ''}`

const lines = computed(() =>
  props.rows.map((r) => {
    const bar = finesseBar(r)
    return {
      ...r,
      bar: [
        { key: 'tens', width: bar.tens, color: TENS },
        { key: 'passed', width: bar.passed, color: GOOD },
        { key: 'failed', width: bar.failed, color: BAD },
      ].filter((s) => s.width > 0),
      passedShare: pct(r.passed, r.tried),
      tenShare: pct(r.tenTaken, r.tenOf),
    }
  }),
)
const none = computed(() => props.rows.every((r) => r.tried === 0))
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
      <div v-for="r in lines" :key="r.id" class="border-b border-white/8 py-2">
        <div class="flex items-center gap-2.5">
          <span class="w-16 shrink-0 text-[15px] font-semibold">{{ r.name }}</span>
          <span class="w-6 shrink-0 text-[15px] tabular-nums text-mist">{{ r.tried }}</span>
          <span class="grow text-[14px]">
            <template v-if="r.passed">
              <span class="text-good">{{ plural(r.passed, 'passée') }}</span>
              <span v-if="r.tenTaken" class="text-sage"
                >, dont {{ plural(r.tenTaken, 'dix piqué')
                }}<template v-if="r.tenOf !== r.tried"> (sur {{ r.tenOf }})</template></span
              >
            </template>
            <span v-if="r.passed && r.failed" class="text-dusk"> · </span>
            <span v-if="r.failed" class="text-bad">{{ plural(r.failed, 'ratée') }}</span>
            <span v-if="!r.tried" class="text-dusk">aucune</span>
          </span>
        </div>
        <div v-if="r.tried" class="mt-1.5 ml-[6.6rem] flex h-2 gap-[2px]">
          <span
            v-for="s in r.bar"
            :key="s.key"
            class="h-full rounded-[2px]"
            :style="{ width: `${s.width}%`, background: s.color }"
          ></span>
        </div>
      </div>
    </template>
    <table v-else class="w-full border-collapse text-[13px]">
      <thead>
        <tr class="text-[11px] tracking-[.06em] text-sage">
          <th class="pb-2 text-left font-semibold">JOUEUR</th>
          <th class="pb-2 text-right font-semibold">TENTÉES</th>
          <th class="w-[40%] px-6 pb-2"></th>
          <th class="pb-2 text-right font-semibold">PASSÉES</th>
          <th class="pb-2 text-right font-semibold">DONT DIX PIQUÉS</th>
          <th class="pb-2 text-right font-semibold">RATÉES</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in lines" :key="r.id" class="border-t border-white/7">
          <td class="py-2 font-semibold">{{ r.name }}</td>
          <td class="py-2 text-right tabular-nums text-mist">{{ r.tried }}</td>
          <td class="px-6 py-2">
            <div class="flex h-2.5 gap-[2px]">
              <span
                v-for="s in r.bar"
                :key="s.key"
                class="h-full rounded-[2px]"
                :style="{ width: `${s.width}%`, background: s.color }"
              ></span>
            </div>
          </td>
          <td class="py-2 text-right tabular-nums" :class="r.passed ? 'text-good' : 'text-mist'">
            {{ r.passed }} <span class="text-[11px] text-dusk">{{ r.passedShare }}</span>
          </td>
          <td class="py-2 text-right tabular-nums" :class="r.tenTaken ? 'text-good' : 'text-mist'">
            <template v-if="r.tenOf">
              {{ r.tenShare }}
              <span class="text-[11px] text-dusk">({{ r.tenTaken }} sur {{ r.tenOf }})</span>
            </template>
            <template v-else>—</template>
          </td>
          <td class="py-2 text-right tabular-nums" :class="r.failed ? 'text-bad' : 'text-mist'">
            {{ r.failed }}
          </td>
        </tr>
      </tbody>
    </table>
    <p
      v-if="!none"
      class="mt-2 text-[11px] leading-relaxed text-dusk lg:text-[11px]"
      :class="{ 'text-[13px]': phone }"
    >
      Garder l'as de la couleur entamée quand personne n'a coupé. Passée : l'as ramène son pli ; dix piqué :
      un adversaire y a joué le dix de la couleur (le vert clair de la barre). Ratée : l'as coupé ou parti en
      défausse. La barre et la part des passées se lisent sur les impasses tentées ; les dix piqués, sur
      celles dont on a le compte<template v-if="!phone"> (entre parenthèses)</template>.
      <template v-if="note">{{ note }}</template>
    </p>
  </section>
</template>
