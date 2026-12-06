<script setup lang="ts">
/**
 * A great leaf leaning in from off the screen (docs/DECOR.md), a picture (`pictures.ts`),
 * laid out by `leafLayout`: its stem off the screen, its tip towards the table, swaying
 * very slightly about its stem. It keeps to its margin, a free place at the edge of the
 * screen, extended off the screen past the screen's own edges: what would leave it is cut
 * (under the header, on the PC). Off the screen, it hides nothing: `data-ambiance-overhang`
 * tells the placement checks to judge only what shows. While
 * the shower falls, drops run down over it. Without motion (`prefers-reduced-motion`),
 * it neither sways nor runs with drops.
 */
import { computed } from 'vue'
import { type LeafKind, type LeafPlace, rainDrops } from '../../jungle'
import { JUNGLE_PICTURES, asset } from '../../pictures'
import { type BoxSide, openSides } from '../../tableScene'

const props = defineProps<{ place: LeafPlace; index: number; raining: boolean }>()

const PICTURES: Record<LeafKind, string> = {
  monstera: JUNGLE_PICTURES.leafMonstera,
  palm: JUNGLE_PICTURES.leafPalm,
  banana: JUNGLE_PICTURES.leafBanana,
}
const px = (n: number) => `${Math.round(n * 10) / 10}px`

/** The margin, extended off the screen past its sides that are the screen's edges, by a leaf's length. */
const frame = computed(() => {
  const { box } = props.place.margin
  const open = openSides(props.place.margin)
  const off = (side: BoxSide) => (open.includes(side) ? props.place.length : 0)
  const [left, right, top, bottom] = [off('left'), off('right'), off('top'), off('bottom')]
  return {
    box: {
      left: px(box.x - left),
      top: px(box.y - top),
      width: px(box.w + left + right),
      height: px(box.h + top + bottom),
    },
    stem: { x: props.place.stem.x + left, y: props.place.stem.y + top },
    height: box.h + top + bottom,
  }
})
const leaf = computed(() => ({
  left: px(frame.value.stem.x - props.place.width / 2),
  top: px(frame.value.stem.y - props.place.length),
  width: px(props.place.width),
  height: px(props.place.length),
  '--turn': `${props.place.angle}deg`,
  animationDelay: `${-props.index * 2.3}s`,
  animationDuration: `${8 + props.index * 1.3}s`,
}))
const drops = rainDrops(28)
</script>

<template>
  <div
    :data-ambiance-object="`feuille ${place.margin.from}`"
    data-ambiance-overhang
    class="absolute overflow-hidden"
    :style="frame.box"
    aria-hidden="true"
  >
    <img
      :src="asset(PICTURES[place.kind])"
      alt=""
      class="leaf-sway absolute origin-bottom drop-shadow-[0_6px_8px_rgba(0,0,0,.45)]"
      :style="leaf"
      draggable="false"
    />
    <div v-if="raining" class="leaf-rain absolute inset-0" :style="{ '--fall': px(frame.height) }">
      <span
        v-for="(d, i) in drops"
        :key="i"
        class="absolute top-0 h-[18px] w-[2px] rounded-full bg-gradient-to-b from-transparent to-white/90 shadow-[0_0_2px_rgba(0,30,60,.5)]"
        :style="{
          left: `${(d.x * 100).toFixed(1)}%`,
          animationDelay: `${d.delay}ms`,
          animationDuration: `${d.duration}ms`,
        }"
      ></span>
    </div>
  </div>
</template>

<style scoped>
.leaf-sway {
  transform: rotate(var(--turn));
  animation: leaf-sway 8s ease-in-out infinite alternate;
}
@keyframes leaf-sway {
  from {
    transform: rotate(calc(var(--turn) - 1.1deg));
  }
  to {
    transform: rotate(calc(var(--turn) + 1.1deg));
  }
}
.leaf-rain span {
  animation: leaf-drop 700ms linear infinite;
  transform: translateY(-20px);
}
@keyframes leaf-drop {
  to {
    transform: translateY(var(--fall));
  }
}
@media (prefers-reduced-motion: reduce) {
  .leaf-sway {
    animation: none;
  }
  .leaf-rain {
    display: none;
  }
}
</style>
