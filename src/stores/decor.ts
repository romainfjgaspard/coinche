/**
 * The decor shown on this screen (docs/DECOR.md): Classic, today's table, unless someone
 * imposes another one. Only the showcase does so for now; the table's shared setting will
 * feed `impose` once it is wired.
 *
 * The ambiance is marked on the page's root (`data-ambiance`): the theme's colours read
 * their values from it, so that no component has to know which ambiance is on.
 */
import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { resolveDecor } from '../decor/catalog'
import { useSession } from './session'

export const useDecor = defineStore('decor', () => {
  const session = useSession()
  /** The decor as given, possibly malformed: `shown` makes it showable. */
  const chosen = ref<unknown>(null)
  const shown = computed(() => resolveDecor(chosen.value, { namedTable: session.tableName !== null }))

  function impose(raw: unknown): void {
    chosen.value = raw
  }

  watch(
    () => shown.value.ambiance,
    (ambiance) => {
      document.documentElement.dataset.ambiance = ambiance
    },
    { immediate: true },
  )

  return { chosen, shown, impose }
})
