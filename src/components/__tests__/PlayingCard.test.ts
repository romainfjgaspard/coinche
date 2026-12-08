// @vitest-environment happy-dom
/**
 * The card: what was fixed by eye must stay fixed. Each test pins a flaw really seen on
 * screen; the last ones, the cards of a pictured deck (docs/DECOR.md).
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import PlayingCard from '../PlayingCard.vue'
import { useDecor } from '../../stores/decor'
import { courtCrop } from '../../game/display'
import type { Card } from '../../game/cards'

describe('PlayingCard', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('a court card adds no index: its picture carries its own', () => {
    const w = mount(PlayingCard, { props: { card: 'Kh', width: 120 } })
    expect(w.find('img').exists()).toBe(true)
    // The indices drawn in CSS hold the rank's letter: none here.
    expect(w.text()).not.toContain('R')
  })

  it('the picture overflows the card to hide its own drawn outline', () => {
    const img = mount(PlayingCard, { props: { card: 'Qs', width: 120 } }).find('img')
    // Cut court card by court card (courtCrop): wider than the card, so that the outline
    // drawn in the picture falls outside it.
    const crop = courtCrop('Qs')!
    expect(img.attributes('style')).toContain(`width: ${crop.width}`)
    expect(parseFloat(crop.width)).toBeGreaterThan(100)
    expect(img.attributes('decoding')).toBe('sync')
  })

  it('a pip card carries its four indices and the right number of pips', () => {
    const w = mount(PlayingCard, { props: { card: '9d', width: 120 } })
    expect(w.find('img').exists()).toBe(false)
    // The signs are vector paths, the court cards': 4 indices + 9 pips.
    expect(w.findAll('svg')).toHaveLength(13)
  })

  it("the central pips clearly outsize the indices'", () => {
    const w = mount(PlayingCard, { props: { card: '7s', width: 100 } })
    const sizes = w
      .findAll('svg')
      .map((s) => parseInt(s.attributes('style')?.match(/width: (\d+)px/)?.[1] ?? '0', 10))
    const index = Math.min(...sizes)
    const tip = Math.max(...sizes)
    expect(index).toBeGreaterThan(0)
    expect(tip).toBeGreaterThanOrEqual(index * 1.8)
  })

  it('the pips keep the same size from 7 to 10; only the ace carries a large sign', () => {
    const tip = (card: Card) => {
      const sizes = mount(PlayingCard, { props: { card, width: 120 } })
        .findAll('svg')
        .map((x) => parseInt(x.attributes('style')?.match(/width: (\d+)px/)?.[1] ?? '0', 10))
      return Math.max(...sizes)
    }
    const sizes = (['7s', '8h', '9d', '10c'] as Card[]).map(tip)
    expect(new Set(sizes).size).toBe(1)
    expect(tip('As')).toBeGreaterThan(sizes[0] * 1.5)
  })

  it("a pip card's sign is a drawn path, not a font character", () => {
    const w = mount(PlayingCard, { props: { card: '8h', width: 100 } })
    expect(w.text()).not.toContain('♥')
  })

  it('a card that cannot be played gets an opaque veil, not transparency', () => {
    const w = mount(PlayingCard, { props: { card: '8c', width: 100, dimmed: true } })
    expect(w.attributes('class')).not.toContain('opacity-')
    expect(w.find('[class*="bg-[#0c2a20]"]').exists()).toBe(true)
  })

  it('a trump is framed all around, not only at the top', () => {
    const w = mount(PlayingCard, { props: { card: 'Jh', width: 100, trump: true } })
    const frame = w.findAll('span').find((s) => s.attributes('style')?.includes('inset 0 0 0'))
    expect(frame).toBeDefined()
    expect(frame!.classes()).toContain('inset-0')
  })

  it('only a playable card is a button, with an explicit label', () => {
    const playable = mount(PlayingCard, { props: { card: 'Ah', clickable: true } })
    expect(playable.element.tagName).toBe('BUTTON')
    expect(playable.attributes('aria-label')).toBe('Jouer le as de cœur')
    const placedCard = mount(PlayingCard, { props: { card: 'Ah' } })
    expect(placedCard.element.tagName).toBe('DIV')
  })

  it('a click plays a playable card, not a card laid down', async () => {
    const playable = mount(PlayingCard, { props: { card: '10c', clickable: true } })
    await playable.trigger('click')
    expect(playable.emitted('select')).toEqual([['10c']])
    const placedCard = mount(PlayingCard, { props: { card: '10c' } })
    await placedCard.trigger('click')
    expect(placedCard.emitted('select')).toBeUndefined()
  })

  it("draws every card of the table's pictured deck as its whole picture, on the deck's paper", () => {
    useDecor().impose({ deck: 'presidentiel' })
    for (const [card, file] of [
      ['Kh', 'king-hearts'],
      ['7s', '7-spades'],
      ['Ad', 'ace-diamonds'],
    ] as const) {
      const w = mount(PlayingCard, { props: { card, width: 100 } })
      const img = w.find('img')
      expect(img.attributes('src')).toMatch(new RegExp(`cards/presidentiel/${file}\\.webp$`))
      expect(img.classes()).toContain('inset-0')
      expect(w.findAll('svg')).toHaveLength(0)
      expect(w.attributes('style')).toContain('background-color: #f8f0e4')
    }
  })

  it('as a thumbnail, keeps the picture of a court card but draws a pip card in large', () => {
    useDecor().impose({ deck: 'presidentiel' })
    expect(
      mount(PlayingCard, { props: { card: 'Qs', width: 30 } })
        .find('img')
        .attributes('src'),
    ).toContain('presidentiel/queen-spades')
    const pip = mount(PlayingCard, { props: { card: '9c', width: 30 } })
    expect(pip.find('img').exists()).toBe(false)
    expect(pip.text()).toContain('9')
  })

  it('draws the Canopée deck from its own pictures, on its cream paper', () => {
    useDecor().impose({ deck: 'canopee' })
    const w = mount(PlayingCard, { props: { card: 'Qs', width: 80 } })
    expect(w.find('img').attributes('src')).toMatch(/cards\/canopee\/queen-spades\.webp$/)
    expect(w.attributes('style')).toContain('background-color: #ffefd2')
  })

  it('draws the deck it is given, whatever the table plays', () => {
    const w = mount(PlayingCard, { props: { card: 'Jd', width: 40, deck: 'presidentiel' } })
    expect(w.find('img').attributes('src')).toContain('presidentiel/jack-diamonds')
    expect(
      mount(PlayingCard, { props: { card: 'Jd', width: 40 } })
        .find('img')
        .attributes('src'),
    ).toContain('Jack_of_diamonds_fr.svg')
  })
  it('draws the Arcade deck in pixels, crisp, its stepped corners left clear of any paper', () => {
    useDecor().impose({ deck: 'arcade' })
    const w = mount(PlayingCard, { props: { card: 'Qs', width: 172 } })
    const src = w.find('img').attributes('src')!
    expect(src).toMatch(/^data:image\/svg\+xml,/)
    expect(decodeURIComponent(src)).toContain('viewBox="0 0 57 82"')
    const style = w.attributes('style')!
    expect(style).not.toContain('background-color')
    expect(style).not.toContain('border-radius')
    expect(style).not.toContain('box-shadow')
  })

  it('as an Arcade thumbnail, draws a pip card on its own small grid and keeps the monster of a court card', () => {
    useDecor().impose({ deck: 'arcade' })
    const pip = mount(PlayingCard, { props: { card: '9c', width: 30 } })
      .find('img')
      .attributes('src')!
    expect(decodeURIComponent(pip)).toContain('viewBox="0 0 19 27"')
    const court = mount(PlayingCard, { props: { card: 'Kh', width: 30 } })
      .find('img')
      .attributes('src')!
    expect(decodeURIComponent(court)).toContain('viewBox="0 0 57 82"')
  })

  it("lays a trump's band, the winner's ring and the veil on an Arcade card in its pixels, in their gold", () => {
    useDecor().impose({ deck: 'arcade' })
    const plain = mount(PlayingCard, { props: { card: '7h', width: 172 } })
    expect(plain.find('[data-card-marks]').exists()).toBe(false)
    const w = mount(PlayingCard, {
      props: { card: '7h', width: 172, trump: true, winner: true, dimmed: true },
    })
    const marks = w.find('[data-card-marks]')
    expect(marks.attributes('shape-rendering')).toBe('crispEdges')
    expect(marks.findAll('g').map((g) => g.attributes('fill'))).toEqual([
      '#d9a441',
      '#d9a441',
      '#d9a441',
      '#d9a441',
      '#0c2a20',
    ])
    // The ring stands outside the card: nothing clips it.
    expect(w.classes()).not.toContain('overflow-hidden')
  })
})
