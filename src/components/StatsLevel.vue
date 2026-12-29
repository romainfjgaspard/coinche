<script setup lang="ts">
/**
 * What each one brings (`levels`), drawn like the gaps to the announcement: a common axis
 * in points per deal where zero, the group's average, is marked; a band for the range where
 * the contribution lies eight chances in ten, a dot and its written value for the estimate,
 * and the number of deals at the end of the row. It is one estimate per player, not a
 * series of values: the band is its uncertainty, not a spread of deals. Phone and computer.
 */
import { computed, ref } from 'vue'
import type { Archive } from '../game/archive'
import { axisScale, positionOn } from '../game/boxes'
import { levelRange, levels } from '../game/statsDealLog'
import { useFloatingTip } from '../composables/useFloatingTip'
import { nameOf } from '../stores/roster'
import FloatingTip from './FloatingTip.vue'
import StatsTitle from './StatsTitle.vue'

const props = defineProps<{ archives: Archive[]; phone?: boolean }>()

const GOOD = '#52a884'
const BAD = '#cc6b4a'

const signed = (v: number): string => {
  const r = Math.round(v)
  return r === 0 ? '0' : `${r > 0 ? '+' : '−'}${Math.abs(r)}`
}

const list = computed(() => levels(props.archives))
/** One axis for every player: built on the ends of every range. */
const scale = computed(() =>
  axisScale(
    list.value.flatMap((l) => {
      const { low, high } = levelRange(l)
      return [low, high]
    }),
  ),
)
/** On a phone, one graduation in two is written (zero always), so that the labels never touch. */
const sparse = (i: number): boolean => (i - scale.value.ticks.indexOf(0)) % 2 !== 0
const at = (v: number): string => `${positionOn(scale.value, v).toFixed(2)}%`

const rows = computed(() =>
  list.value.map((l) => {
    const { low, high } = levelRange(l)
    const name = nameOf(l.player)
    const point = positionOn(scale.value, l.level)
    return {
      key: l.player,
      name,
      color: l.level >= 0 ? GOOD : BAD,
      left: at(low),
      width: `${(positionOn(scale.value, high) - positionOn(scale.value, low)).toFixed(2)}%`,
      at: at(l.level),
      value: signed(l.level),
      /** The value stays inside the plot near its ends. */
      shift: point < 8 ? '0%' : point > 92 ? '-100%' : '-50%',
      deals: l.deals,
      tip: [
        name,
        `${signed(l.level)} point${Math.abs(Math.round(l.level)) > 1 ? 's' : ''} par donne pour son équipe, par rapport à un joueur moyen du groupe`,
        `entre ${signed(low)} et ${signed(high)} huit fois sur dix`,
        `sur ${l.deals} donne${l.deals > 1 ? 's' : ''} jouée${l.deals > 1 ? 's' : ''}`,
      ],
    }
  }),
)

const box = ref<HTMLElement | null>(null)
const { tip, show, hide, onHover, onLeave } = useFloatingTip(box)
</script>

<template>
  <section>
    <StatsTitle
      class="mb-1 font-display text-xl"
      :class="phone ? 'mt-6' : 'mt-9 font-normal'"
      title="Ce que chacun apporte"
      help="apport"
    />
    <p class="mb-2 text-[13px] leading-relaxed text-sage lg:text-xs">
      <b class="font-semibold text-mist"
        >Il mesure des résultats, enchères et jeu ensemble ; «&nbsp;Qualité du jeu&nbsp;» ne juge que les
        cartes.</b
      >
      En points par donne pour son équipe, par rapport à un joueur moyen du groupe, partenaires et adversaires
      mis de côté. Le point est l'estimation, écrite au-dessus ; la bande, là où se trouve la vraie valeur
      huit fois sur dix : plus il a joué de donnes, plus elle est étroite.
    </p>
    <p v-if="!rows.length" class="text-[15px] text-sage">Pas encore assez de donnes pour le mesurer.</p>
    <div
      v-else
      ref="box"
      class="relative [--count:3.5rem] [--name:5.5rem] lg:[--count:5.5rem] lg:[--name:11rem]"
      @keydown.esc="hide"
    >
      <div class="grid grid-cols-[var(--name)_1fr_var(--count)] items-end">
        <span></span>
        <span></span>
        <span class="pb-0.5 text-right text-[10px] font-semibold tracking-[.04em] text-sage">DONNES</span>
      </div>
      <div
        v-for="r in rows"
        :key="r.key"
        class="grid grid-cols-[var(--name)_1fr_var(--count)] items-center"
        :aria-label="r.tip.join('. ')"
      >
        <span class="truncate pr-2 text-[14px] font-semibold lg:text-[13px]">{{ r.name }}</span>
        <div
          class="relative h-11 cursor-default"
          @pointerenter="onHover(r.key, r.tip, $event)"
          @pointerleave="onLeave"
          @click="show(r.key, r.tip, $event)"
        >
          <span
            v-for="t in scale.ticks"
            :key="t"
            class="absolute inset-y-0 w-px"
            :class="t === 0 ? 'bg-white/45' : 'bg-white/6'"
            :style="{ left: at(t) }"
          ></span>
          <span
            class="absolute top-[20px] h-[18px] min-w-[2px] rounded-[3px] border-[1.5px]"
            :style="{ left: r.left, width: r.width, borderColor: r.color, background: `${r.color}40` }"
          ></span>
          <span
            class="absolute top-[29px] size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-felt-dark"
            :style="{ left: r.at, background: r.color }"
          ></span>
          <span
            class="absolute top-0 text-[11px] leading-[14px] font-bold whitespace-nowrap tabular-nums"
            :style="{ left: r.at, transform: `translateX(${r.shift})`, color: r.color }"
            >{{ r.value }}</span
          >
          <span
            v-if="tip?.id === r.key"
            class="pointer-events-none absolute inset-0 rounded-[4px] ring-1 ring-ivory/50"
          ></span>
        </div>
        <span class="text-right text-[14px] tabular-nums text-mist lg:text-[13px]">{{ r.deals }}</span>
      </div>
      <div class="grid grid-cols-[var(--name)_1fr_var(--count)]">
        <span></span>
        <div class="relative h-5 text-[11px] text-dusk tabular-nums">
          <span
            v-for="(t, i) in scale.ticks"
            :key="t"
            class="absolute top-1 whitespace-nowrap"
            :class="[t === 0 ? 'font-semibold text-mist' : '', sparse(i) ? 'max-lg:hidden' : '']"
            :style="{
              left: at(t),
              transform: `translateX(${i === 0 ? '0' : i === scale.ticks.length - 1 ? '-100%' : '-50%'})`,
            }"
            >{{ t === 0 ? 'moyenne' : signed(t) }}</span
          >
        </div>
        <span></span>
      </div>
      <FloatingTip :tip="tip" />
    </div>
  </section>
</template>
