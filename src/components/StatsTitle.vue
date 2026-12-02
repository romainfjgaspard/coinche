<script setup lang="ts">
/**
 * The title of a statistic, with its ⓘ button: it opens a bubble that gives the principle,
 * the calculation and sometimes an example (texts in `statsHelp.ts`). A tap, not a hover:
 * it works on a phone too. The size and margins of the title come from the class set on
 * the component; the bubble always keeps the same type.
 *
 * The bubble takes the width of the title's container, with no cap of its own: a title
 * shares the container of its visual, at the width of the visual, so that the bubble
 * covers what it comments.
 */
import { ref, useId } from 'vue'
import { HELP, type Help, type HelpKey } from './statsHelp'

const props = defineProps<{ title: string; help: HelpKey; level?: 'h2' | 'h3' }>()

const open = ref(false)
const id = useId()
const text: Help = HELP[props.help]
</script>

<template>
  <div>
    <div class="flex items-center gap-2">
      <component :is="level ?? 'h2'">{{ title }}</component>
      <button
        type="button"
        class="inline-flex size-[22px] shrink-0 cursor-pointer items-center justify-center rounded-full border font-sans text-[12px] leading-none font-semibold not-italic transition lg:size-5 lg:text-[11px]"
        :class="open ? 'border-gold bg-gold/20 text-gold' : 'border-white/25 text-sage hover:border-white/50'"
        :aria-expanded="open"
        :aria-controls="id"
        :aria-label="`${title} : principe et calcul`"
        @click="open = !open"
      >
        i
      </button>
    </div>
    <div
      v-if="open"
      :id="id"
      class="mt-2 mb-1 rounded-xl border border-gold/30 bg-felt-dark/90 px-3.5 py-3 font-sans text-[13px] leading-relaxed font-normal tracking-normal text-mist"
    >
      <p><b class="text-ivory">Principe.</b> {{ text.principle }}</p>
      <p v-if="typeof text.calcul === 'string'" class="mt-1.5">
        <b class="text-ivory">Calcul.</b> {{ text.calcul }}
      </p>
      <template v-else>
        <p class="mt-1.5"><b class="text-ivory">Calcul.</b></p>
        <ul class="mt-0.5 list-disc space-y-0.5 pl-4">
          <li v-for="c in text.calcul" :key="c">{{ c }}</li>
        </ul>
      </template>
      <p v-if="text.example" class="mt-1.5"><b class="text-ivory">Exemple.</b> {{ text.example }}</p>
      <p v-if="text.reading" class="mt-1.5"><b class="text-ivory">Lecture.</b> {{ text.reading }}</p>
    </div>
  </div>
</template>
