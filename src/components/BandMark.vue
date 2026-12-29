<script setup lang="ts">
/**
 * One estimate on an axis shared by several rows: the graduations, a band for the range where
 * the true value lies, a dot for the estimate and its value written above. The band is the
 * uncertainty of one estimate, not a spread of values.
 */
import { computed } from 'vue'
import { type AxisScale, positionOn } from '../game/boxes'

const props = defineProps<{
  scale: AxisScale
  low: number
  high: number
  value: number
  /** The value as it is written above the dot */
  label: string
  color: string
  /** The graduation drawn stronger than the others: the reference of the axis */
  reference?: number
  /** A ring around the row, while its tooltip is open */
  ring?: boolean
}>()

const at = (v: number): string => `${positionOn(props.scale, v).toFixed(2)}%`
const width = computed(
  () => `${(positionOn(props.scale, props.high) - positionOn(props.scale, props.low)).toFixed(2)}%`,
)
/** The written value stays inside the plot near its ends. */
const shift = computed(() => {
  const point = positionOn(props.scale, props.value)
  return point < 8 ? '0%' : point > 92 ? '-100%' : '-50%'
})
</script>

<template>
  <div class="relative h-11 cursor-default">
    <span
      v-for="t in scale.ticks"
      :key="t"
      class="absolute inset-y-0 w-px"
      :class="t === reference ? 'bg-white/45' : 'bg-white/6'"
      :style="{ left: at(t) }"
    ></span>
    <span
      class="absolute top-[20px] h-[18px] min-w-[2px] rounded-[3px] border-[1.5px]"
      :style="{ left: at(low), width, borderColor: color, background: `${color}40` }"
    ></span>
    <span
      class="absolute top-[29px] size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-felt-dark"
      :style="{ left: at(value), background: color }"
    ></span>
    <span
      class="absolute top-0 text-[11px] leading-[14px] font-bold whitespace-nowrap tabular-nums"
      :style="{ left: at(value), transform: `translateX(${shift})`, color }"
      >{{ label }}</span
    >
    <span v-if="ring" class="pointer-events-none absolute inset-0 rounded-[4px] ring-1 ring-ivory/50"></span>
  </div>
</template>
