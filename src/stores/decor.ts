/**
 * The decor shown on this screen (docs/DECOR.md): Classic, today's table, unless someone
 * imposes another one: the listening to the table's shared decor (`tableDecor`), or the
 * showcase.
 *
 * The ambiance is marked on the page's root (`data-ambiance`): the theme's colours read
 * their values from it, so that no component has to know which ambiance is on. Another
 * ambiance than Classic writes its theme in a style of its own, and loads its kit (its
 * objects, its back, its surface) in a chunk of its own; Classic loads nothing. The
 * pictures the decor shows (its felt, its edge, its back, a pictured deck's 32 cards) load
 * as soon as it is chosen. The Arcade's pixel, as its table has it on this screen
 * (`screenPixel`), is on the root too (`--ambiance-pixel`): its game screen's pixel font
 * is sized from it.
 */
import { computed, ref, shallowRef, watch } from 'vue'
import { defineStore } from 'pinia'
import { type AmbianceId, resolveDecor } from '../decor/catalog'
import { AMBIANCE_THEMES, themeCss } from '../decor/themes'
import { screenPixel } from '../decor/arcade'
import { LARGE_SCREEN } from '../composables/useLargeScreen'
import { KIT_LOADERS } from '../decor/ambiances'
import { preloadDeck } from '../decor/decks'
import { picturesOf } from '../decor/pictures'
import { preloadPictures } from '../decor/preload'
import type { AmbianceKit } from '../decor/ambiances/kit'

const THEME_STYLE_ID = 'ambiance-theme'

/** The Arcade's pixel on the root, for the screen as it is now. */
function writePixel(): void {
  const large = window.matchMedia?.(LARGE_SCREEN).matches ?? window.innerWidth >= 1024
  const pixel = screenPixel(window.innerWidth, window.innerHeight, large)
  document.documentElement.style.setProperty('--ambiance-pixel', `${pixel}px`)
}

/** The theme of an ambiance in a style of its own; none for Classic, declared in `style.css`. */
function writeTheme(id: AmbianceId): void {
  const theme = AMBIANCE_THEMES[id]
  let style = document.getElementById(THEME_STYLE_ID)
  if (!theme) {
    style?.remove()
    return
  }
  if (!style) {
    style = document.createElement('style')
    style.id = THEME_STYLE_ID
    document.head.appendChild(style)
  }
  style.textContent = themeCss(id, theme)
}

export const useDecor = defineStore('decor', () => {
  /** The decor as given, possibly malformed: `shown` makes it showable. */
  const chosen = ref<unknown>(null)
  const shown = computed(() => resolveDecor(chosen.value))
  /** The kit of the ambiance shown, once loaded; null in Classic. */
  const kit = shallowRef<AmbianceKit | null>(null)

  function impose(raw: unknown): void {
    chosen.value = raw
  }

  watch(
    () => shown.value.ambiance,
    (ambiance) => {
      writeTheme(ambiance)
      document.documentElement.dataset.ambiance = ambiance
      kit.value = null
      const load = KIT_LOADERS[ambiance]
      if (!load) return
      void load().then((loaded) => {
        if (shown.value.ambiance === ambiance) kit.value = loaded
      })
    },
    { immediate: true },
  )

  writePixel()
  window.addEventListener('resize', writePixel)

  watch(() => shown.value.deck, preloadDeck, { immediate: true })
  watch(
    () => picturesOf(shown.value),
    (files) => void preloadPictures(files),
    { immediate: true },
  )

  return { chosen, shown, kit, impose }
})
