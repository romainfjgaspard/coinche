// @vitest-environment happy-dom
/**
 * The game screen as its ambiance may impose it (docs/DECOR.md): what is marked, and the
 * windows that open from it, but never the reading ones.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import PixelUi from '../PixelUi.vue'
import ModalDialog from '../ModalDialog.vue'
import { usePixelUi } from '../../composables/pixelUi'
import { useDecor } from '../../stores/decor'

const overlay = () => document.body.querySelector('[data-overlay]')

describe('PixelUi', () => {
  beforeEach(() => setActivePinia(createPinia()))
  afterEach(() => (document.body.innerHTML = ''))

  it('marks the game screen without a box of its own: nothing moves', () => {
    const w = mount(PixelUi, { slots: { default: '<p>table</p>' } })
    expect(w.attributes()).toHaveProperty('data-pixel-ui')
    expect(w.classes()).toContain('contents')
  })

  it('marks a window opened from the game screen, though it lies outside it', () => {
    mount(PixelUi, {
      slots: { default: () => h(ModalDialog, { title: 'Annuler la partie ?' }) },
      attachTo: document.body,
    })
    expect(overlay()!.hasAttribute('data-pixel-ui')).toBe(true)
  })

  it('leaves a reading window as it is, from the game screen or anywhere else', () => {
    mount(PixelUi, {
      slots: { default: () => h(ModalDialog, { title: 'Décor', pixelUi: false }) },
      attachTo: document.body,
    })
    expect(overlay()!.hasAttribute('data-pixel-ui')).toBe(false)
    document.body.innerHTML = ''
    mount(
      defineComponent(() => () => h(ModalDialog, { title: 'Règles' })),
      { attachTo: document.body },
    )
    expect(overlay()!.hasAttribute('data-pixel-ui')).toBe(false)
  })
})

describe('usePixelUi', () => {
  beforeEach(() => setActivePinia(createPinia()))

  /** What a component of the game screen, or of elsewhere, is told. */
  const told = (inside: boolean) => {
    let pixel = false
    const Probe = defineComponent(() => {
      const ui = usePixelUi()
      return () => {
        pixel = ui.value
        return h('i')
      }
    })
    mount(inside ? defineComponent(() => () => h(PixelUi, null, () => h(Probe))) : Probe)
    return pixel
  }

  it('tells the game screen whether its ambiance imposes its look: at the Arcade only', () => {
    expect(told(true)).toBe(false)
    useDecor().impose({ ambiance: 'neon' })
    expect(told(true)).toBe(true)
  })

  it('tells nothing of the kind to a screen elsewhere, the Arcade on or not', () => {
    useDecor().impose({ ambiance: 'neon' })
    expect(told(false)).toBe(false)
  })
})
