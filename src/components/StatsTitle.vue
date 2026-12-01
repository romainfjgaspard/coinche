<script setup lang="ts">
/**
 * Le titre d'une statistique, avec son bouton ⓘ : il ouvre une bulle qui dit le principe
 * et le calcul (textes dans `statsHelp.ts`). Un toucher, pas un survol : ça marche aussi
 * sur téléphone. La taille et les marges du titre viennent de la classe posée sur le
 * composant ; la bulle, elle, garde toujours la même écriture.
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
      class="mt-2 mb-1 max-w-[680px] rounded-xl border border-gold/30 bg-felt-dark/90 px-3.5 py-3 font-sans text-[13px] leading-relaxed font-normal tracking-normal text-mist"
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
      <p v-if="text.reading" class="mt-1.5"><b class="text-ivory">Lecture.</b> {{ text.reading }}</p>
    </div>
  </div>
</template>
