/**
 * The games the global statistics keep, from three settings whose buttons turn on and off:
 * who plays, the target of the game, its mode. By default, comparable games: the core team
 * without a bot, in 1000, normal.
 *
 * The state is shared (module level): phone and PC, tab and sub-tabs see the same choice.
 * The rules of the filter are pure (`game/archiveFilter.ts`); the bots of one level are
 * grouped in the archives handed out.
 */
import { computed, reactive, ref } from 'vue'
import type { Archive } from '../game/archive'
import { type FilterChoice, type Offer, keeps, offeredBy, selectionOf, toggled } from '../game/archiveFilter'
import { groupBots } from '../game/statsGlobal'
import { type UnfinishedGame, readUnfinishedGames } from '../firebase/game'
import { useSession } from '../stores/session'

/** A setting as drawn: its title, and its buttons. */
export interface FilterSetting {
  id: keyof FilterChoice
  label: string
  options: { id: string; label: string; count: number; on: boolean; toggle: () => void }[]
}

const LABELS: Record<string, string> = { core: 'core team', guests: 'invités', bots: 'bots' }

const rawUnfinished = ref<UnfinishedGame[] | null>(null)
const choice = reactive<FilterChoice>({ groups: null, targets: null, modes: null })

export function useArchiveFilter() {
  const session = useSession()
  const offered = computed(() => offeredBy(session.archives))
  const selection = computed(() => selectionOf(session.archives, choice))

  const optionsOf = <T extends string | number>(
    offers: Offer<T>[],
    kept: T[] | null,
    keep: (values: T[]) => void,
  ): FilterSetting['options'] =>
    offers.map(({ value, count }) => ({
      id: String(value),
      label: LABELS[String(value)] ?? String(value),
      count,
      on: kept?.includes(value) ?? true,
      toggle: () => keep(toggled(kept ?? [], value)),
    }))
  /** The settings that offer a choice: one with a single value is not drawn. */
  const settings = computed<FilterSetting[]>(() => {
    const { groups, targets, modes } = selection.value
    const all: FilterSetting[] = [
      {
        id: 'groups',
        label: 'Qui joue',
        options: optionsOf(offered.value.groups, groups, (v) => (choice.groups = v)),
      },
      {
        id: 'targets',
        label: 'Objectif',
        options: optionsOf(offered.value.targets, targets, (v) => (choice.targets = v)),
      },
      {
        id: 'modes',
        label: 'Mode',
        options: optionsOf(offered.value.modes, modes, (v) => (choice.modes = v)),
      },
    ]
    return all.filter((s) => s.options.length > 1)
  })

  const archives = computed<Archive[]>(() =>
    groupBots(session.archives.filter((a) => keeps(a, selection.value))),
  )
  const unfinished = computed(() => rawUnfinished.value?.filter((a) => keeps(a, selection.value)) ?? null)

  async function loadUnfinished(): Promise<void> {
    try {
      rawUnfinished.value = await readUnfinishedGames()
    } catch {
      rawUnfinished.value = []
    }
  }

  return { archives, unfinished, loadUnfinished, settings }
}
