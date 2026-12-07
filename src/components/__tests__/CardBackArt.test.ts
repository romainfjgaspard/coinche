// @vitest-environment happy-dom
/** A pictured back: the Arcade's, drawn by the app, stays crisp in a hand. */
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import CardBackArt from '../CardBackArt.vue'

describe('CardBackArt', () => {
  it('draws the Arcade back in its own pixels, crisp, never as a picture scaled down', () => {
    const w = mount(CardBackArt, { props: { art: 'arcade', seat: 'left' } })
    expect(w.find('image').exists()).toBe(false)
    const pixels = w.find('svg svg')
    expect(pixels.attributes('viewBox')).toBe('0 0 57 82')
    expect(pixels.attributes('shape-rendering')).toBe('crispEdges')
    expect(pixels.findAll('rect').length).toBeGreaterThan(20)
  })

  it('keeps a picture for the other backs', () => {
    expect(
      mount(CardBackArt, { props: { art: 'casino' } })
        .find('image')
        .exists(),
    ).toBe(true)
  })
})
