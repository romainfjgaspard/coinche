<script setup lang="ts">
/**
 * Des interrupteurs indépendants : avec ou sans bot, l'objectif de la partie (500, 1000…),
 * normale ou blitz.
 */
import { useArchiveFilter } from '../composables/useArchiveFilter'
import { useSession } from '../stores/session'

const {
  withBots,
  withoutBots,
  countWithBots,
  countWithoutBots,
  targets,
  shownTargets,
  toggleTarget,
  withNormal,
  withBlitz,
  countNormal,
  countBlitz,
  playerScope,
  countCore,
} = useArchiveFilter()
const session = useSession()
/** The two player scopes, one picked at a time: the core team, or everyone. */
const SCOPES = [
  { id: 'core', label: 'core team' },
  { id: 'all', label: 'tous' },
] as const
const CHIP =
  'flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[13px] lg:text-[11px] font-semibold transition'
const chipClass = (on: boolean): string =>
  on ? 'border-gold bg-gold/20 text-gold' : 'border-white/15 text-sage hover:border-white/35'
</script>

<template>
  <div class="flex flex-wrap gap-1.5">
    <!-- Only shown once someone outside the core team has played: otherwise both scopes match -->
    <div
      v-if="countCore < session.archives.length"
      role="radiogroup"
      aria-label="Joueurs"
      class="mr-1.5 flex gap-1.5"
    >
      <button
        v-for="s in SCOPES"
        :key="s.id"
        type="button"
        role="radio"
        :class="[CHIP, chipClass(playerScope === s.id)]"
        :aria-checked="playerScope === s.id"
        @click="playerScope = s.id"
      >
        <span>{{ playerScope === s.id ? '●' : '○' }}</span> {{ s.label }} ·
        {{ s.id === 'core' ? countCore : session.archives.length }}
      </button>
    </div>
    <button
      type="button"
      class="flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[13px] lg:text-[11px] font-semibold transition"
      :class="chipClass(withoutBots)"
      :aria-pressed="withoutBots"
      @click="withoutBots = !withoutBots"
    >
      <span>{{ withoutBots ? '✓' : '○' }}</span> sans bot · {{ countWithoutBots }}
    </button>
    <button
      type="button"
      class="flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[13px] lg:text-[11px] font-semibold transition"
      :class="chipClass(withBots)"
      :aria-pressed="withBots"
      @click="withBots = !withBots"
    >
      <span>{{ withBots ? '✓' : '○' }}</span> avec bot · {{ countWithBots }}
    </button>
    <!-- Un objectif seul ne se filtre pas : la puce n'apprendrait rien -->
    <template v-if="targets.length > 1">
      <button
        v-for="t in targets"
        :key="t.target"
        type="button"
        :class="[CHIP, chipClass(shownTargets.includes(t.target))]"
        :aria-pressed="shownTargets.includes(t.target)"
        @click="toggleTarget(t.target)"
      >
        <span>{{ shownTargets.includes(t.target) ? '✓' : '○' }}</span> en {{ t.target }} · {{ t.count }}
      </button>
    </template>
    <template v-if="countBlitz > 0">
      <button
        type="button"
        :class="[CHIP, chipClass(withNormal)]"
        :aria-pressed="withNormal"
        @click="withNormal = !withNormal"
      >
        <span>{{ withNormal ? '✓' : '○' }}</span> normale · {{ countNormal }}
      </button>
      <button
        type="button"
        :class="[CHIP, chipClass(withBlitz)]"
        :aria-pressed="withBlitz"
        @click="withBlitz = !withBlitz"
      >
        <span>{{ withBlitz ? '✓' : '○' }}</span> blitz · {{ countBlitz }}
      </button>
    </template>
  </div>
</template>
