<script setup lang="ts">
/**
 * The attract screen under the Arcade's glass (docs/DECOR.md, A3, A8): dim stars, one or
 * two pixels of the grid, and two or three planets standing still, one with its rings.
 * Neither objects nor obstacles: the background, dim so that the cards read over it. Each
 * is placed on the grid of the glass (CSS `round()`), never between two of its pixels.
 */
import { starField } from '../../arcade'
import { PLANET_INKS, planetSprite } from '../../arcadeArt'
import PixelArt from './PixelArt.vue'

const props = defineProps<{ pixel: number; shape: 'phone' | 'pc' | 'lobby' | 'swatch' }>()

const STARS = starField(46)

/** The planets: where they stand (0 to 1 across and down), their radius, their rings. */
const PLANETS = {
  pc: [
    { x: 0.58, y: 0.06, r: 9, ringed: true, ink: 0 },
    { x: 0.31, y: 0.7, r: 6, ringed: false, ink: 1 },
    { x: 0.88, y: 0.86, r: 4, ringed: false, ink: 2 },
  ],
  phone: [
    { x: 0.06, y: 0.19, r: 6, ringed: true, ink: 0 },
    { x: 0.06, y: 0.62, r: 4, ringed: false, ink: 1 },
  ],
}
const planets = (props.shape === 'pc' ? PLANETS.pc : PLANETS.phone).map((p) => ({
  ...p,
  sprite: planetSprite(p.r, p.ringed),
}))
const onGrid = (fraction: number) => `round(nearest, ${(fraction * 100).toFixed(2)}%, ${props.pixel}px)`
</script>

<template>
  <div class="absolute inset-0 overflow-hidden" aria-hidden="true">
    <span
      v-for="(s, i) in STARS"
      :key="i"
      class="absolute bg-white"
      :style="{
        left: onGrid(s.x),
        top: onGrid(s.y),
        width: `${s.size * pixel}px`,
        height: `${s.size * pixel}px`,
        opacity: s.size > 1 ? 0.5 : 0.3,
      }"
    ></span>
    <PixelArt
      v-for="(p, i) in planets"
      :key="`p${i}`"
      class="absolute"
      :style="{ left: onGrid(p.x), top: onGrid(p.y) }"
      :sprite="p.sprite"
      :pixel="pixel"
      :ink="PLANET_INKS[p.ink]"
    />
  </div>
</template>
