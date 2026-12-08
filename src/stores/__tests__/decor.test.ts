// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useDecor } from '../decor'
import { useSession } from '../session'

describe('decor store', () => {
  beforeEach(() => {
    delete document.documentElement.dataset.ambiance
    setActivePinia(createPinia())
  })

  it("shows Classic by default and marks the page's root with it", () => {
    const decor = useDecor()
    expect(decor.shown).toEqual({
      choice: { ambiance: 'classic', felt: 'green', edge: null, deck: 'classic', back: 'matching' },
      ambiance: 'classic',
      felt: 'green',
      edge: 'walnut',
      deck: 'classic',
      back: 'red-lattice',
    })
    expect(document.documentElement.dataset.ambiance).toBe('classic')
  })

  it("puts the Arcade's pixel on the root, as its table has it, and follows the screen", () => {
    window.innerWidth = 1920
    window.innerHeight = 1080
    useDecor()
    expect(document.documentElement.style.getPropertyValue('--ambiance-pixel')).toBe('3px')
    window.innerWidth = 1366
    window.innerHeight = 768
    window.dispatchEvent(new Event('resize'))
    expect(document.documentElement.style.getPropertyValue('--ambiance-pixel')).toBe('2px')
  })

  it('shows an imposed decor, and its ambiance on the root', async () => {
    const decor = useDecor()
    decor.impose({ ambiance: 'foyer', felt: 'burgundy', back: 'tartan' })
    expect(decor.shown.ambiance).toBe('foyer')
    expect(decor.shown.felt).toBeNull()
    await nextTick()
    expect(document.documentElement.dataset.ambiance).toBe('foyer')
  })

  it('keeps the back printing the table name with or without a named table', () => {
    const decor = useDecor()
    decor.impose({ back: 'table-name' })
    expect(decor.shown.back).toBe('table-name')
    useSession().tableName = 'potes'
    expect(decor.shown.back).toBe('table-name')
  })
})
