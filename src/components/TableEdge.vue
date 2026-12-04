<script setup lang="ts">
/**
 * The rail around the felt (docs/DECOR.md), drawn as `edgeLooks.ts` says: four sides mitred
 * at the corners like a frame, each painted with its tiles running along it, then the
 * relief over the whole rail (its bevel) and at the felt's border (its lip); a pictured
 * brass frame lies between the rail and the felt.
 *
 * It fills the box it is given, rounded like the table's outer edge (`radius`); the felt
 * covers its middle, `--rim` in from its edge (set by the surface), with its own corners
 * (`innerRadius`). `miter` is how far in from each corner the sides meet: the rounding of
 * the outer corner, so that the joint runs at 45° through the curve. Drawn under the felt,
 * it catches no click.
 */
import { computed } from 'vue'
import { type DrawnEdgeId, EDGE_LOOKS, type Run } from '../decor/edgeLooks'

const props = defineProps<{
  edge: DrawnEdgeId
  radius: string
  innerRadius: string
  miter: string
}>()

const look = computed(() => EDGE_LOOKS[props.edge])

/**
 * A side's paint: its tiles, a rail thick, from the outer edge it runs along, over the
 * rail's colour, so that a side hides the one it overlaps at the mitre.
 */
const side = (run: Run, from: string) => ({
  backgroundColor: look.value.base,
  backgroundImage: look.value.layers(run),
  backgroundSize: look.value.sizes(run),
  backgroundPosition: from,
})

const sides = computed(() => {
  const m = props.miter
  return {
    top: { height: m, ...side('x', '0 0') },
    bottom: { height: m, ...side('x', '0 100%') },
    left: {
      width: m,
      clipPath: `polygon(0 0, 100% ${m}, 100% calc(100% - ${m}), 0 100%)`,
      ...side('y', '0 0'),
    },
    right: {
      width: m,
      clipPath: `polygon(0 ${m}, 100% 0, 100% 100%, 0 calc(100% - ${m}))`,
      ...side('y', '100% 0'),
    },
  }
})
</script>

<template>
  <div
    class="pointer-events-none absolute overflow-hidden"
    :style="{ borderRadius: radius, backgroundColor: look.base }"
    :data-table-edge="edge"
    aria-hidden="true"
  >
    <div class="absolute inset-x-0 top-0" :style="sides.top"></div>
    <div class="absolute inset-x-0 bottom-0" :style="sides.bottom"></div>
    <div class="absolute inset-y-0 left-0" :style="sides.left"></div>
    <div class="absolute inset-y-0 right-0" :style="sides.right"></div>
    <!-- A band of metal around the felt (brass), its outer side seamed in the wood -->
    <div
      v-if="look.frame"
      data-edge-frame
      class="absolute"
      :style="{
        inset: `calc(var(--rim) - ${look.frame.width})`,
        borderRadius: `calc(${innerRadius} + ${look.frame.width})`,
        backgroundImage: look.frame.image,
        backgroundSize: look.frame.size,
        boxShadow: '0 0 0 1px rgba(20,12,4,.85),inset 0 1px 0 rgba(255,246,214,.55)',
      }"
    ></div>
    <div
      class="absolute"
      :style="{ inset: 'var(--rim)', borderRadius: innerRadius, boxShadow: look.lip }"
    ></div>
    <div class="absolute inset-0" :style="{ borderRadius: 'inherit', boxShadow: look.bevel }"></div>
  </div>
</template>
