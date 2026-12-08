import { describe, expect, it } from 'vitest'
import { DECK, rankOf, suitOf } from '../../game/cards'
import {
  CARD_SIZE,
  MINI_SIZE,
  aceSuit,
  arcadeCardSvg,
  arcadeMarks,
  cardIndex,
  cardPalette,
  cardSprite,
  courtMonster,
  miniSprite,
  pipSuit,
  turned,
} from '../arcadeDeck'
import { BACK_SIZE } from '../arcadeArt'
import { scale2x, spriteSize } from '../pixels'

const at = (sprite: readonly string[], x: number, y: number) => sprite[y][x]
const COURTS = DECK.filter((c) => ['J', 'Q', 'K'].includes(rankOf(c)))
/** The pixels of a sprite in one ink. */
const count = (sprite: readonly string[], ink: string) => sprite.join('').split(ink).length - 1

describe('the Arcade cards', () => {
  it('draws the 32 cards on 57 × 82 pixels, the size of the Arcade back', () => {
    expect(CARD_SIZE).toEqual(BACK_SIZE)
    for (const card of DECK) expect(spriteSize(cardSprite(card))).toEqual({ w: 57, h: 82 })
  })

  it('steps the corners of the card, the same at all four, and outlines it', () => {
    for (const card of ['7h', 'Ks', 'Ad'] as const) {
      const s = cardSprite(card)
      const { w, h } = CARD_SIZE
      for (const [x, y] of [
        [0, 0],
        [w - 1, 0],
        [0, h - 1],
        [w - 1, h - 1],
      ])
        expect(at(s, x, y)).toBe('.')
      // A straight edge: the outline, then the paper.
      expect(at(s, 0, 40)).toBe('O')
      expect(at(s, 1, 40)).toBe('e')
      // The corner steps down: pixels of the corner row are empty, then outline.
      expect(s[0].indexOf('O')).toBeGreaterThan(1)
      expect(s[0].indexOf('O')).toBe(w - 1 - s[0].lastIndexOf('O'))
      expect(s[h - 1]).toBe(s[0])
    }
  })

  it('writes the index top left, and the same index turned half a turn bottom right', () => {
    for (const card of DECK) {
      const s = cardSprite(card)
      const index = cardIndex(rankOf(card), suitOf(card))
      const { w, h } = spriteSize(index)
      const top = s.slice(4, 4 + h).map((row) => row.slice(3, 3 + w))
      const bottom = s
        .slice(CARD_SIZE.h - 4 - h, CARD_SIZE.h - 4)
        .map((row) => row.slice(CARD_SIZE.w - 3 - w, CARD_SIZE.w - 3))
      expect(top.map((r) => r.replaceAll('e', '.'))).toEqual(index)
      expect(bottom.map((r) => r.replaceAll('e', '.'))).toEqual(turned(index))
    }
  })

  it('writes the rank ten pixels high, its suit under it: the 10 keeps clear of the pips', () => {
    const ten = cardIndex('10', 'c')
    expect(spriteSize(ten).h).toBe(10 + 2 + 7)
    expect(spriteSize(ten).w).toBeLessThanOrEqual(9)
    const s = cardSprite('10c')
    // Between the index and the nearest pip, a column of paper.
    const left = s.slice(4, 30).map((row) => row.slice(3, 13))
    expect(left.every((row) => row.endsWith('e'))).toBe(true)
  })

  it('lays the pips as a real card: as many as the rank, the lower half turned', () => {
    // Every pip of 9 × 9 is drawn in the suit's ink; the index adds its own.
    const index = (card: (typeof DECK)[number]) => count(cardIndex(rankOf(card), suitOf(card)), 'x')
    const pip = count(cardSprite('7h'), 'x') - 2 * index('7h')
    expect((count(cardSprite('10h'), 'x') - 2 * index('10h')) / pip).toBeCloseTo(10 / 7)
    // The 7 of spades: its two pips of the bottom row point down.
    const s = cardSprite('7s')
    expect(s.slice(41).join('\n')).not.toEqual(s.slice(0, 41).join('\n'))
  })

  it("draws the ace's one suit by hand, about twice a pip, never pixels twice as big", () => {
    for (const suit of ['h', 'd', 's', 'c'] as const) {
      const ace = aceSuit(suit)
      const { w, h } = spriteSize(ace)
      expect(w).toBeGreaterThanOrEqual(13)
      expect(h).toBeGreaterThanOrEqual(16)
      // Drawn as it is, not a pip refined by Scale2x.
      expect(ace).not.toEqual(scale2x(pipSuit(suit)))
      // Laid in the middle of the ace.
      const card = cardSprite(`A${suit}`)
      const x = Math.round((CARD_SIZE.w - w) / 2)
      const y = Math.round((CARD_SIZE.h - h) / 2)
      expect(card.slice(y, y + h).map((row) => row.slice(x, x + w).replaceAll('e', '.'))).toEqual(ace)
    }
  })

  it("never joins two parts of the ace's suit by a corner alone", () => {
    // Two inked pixels meeting only at a corner, the two beside them empty: the stray
    // links Scale2x drew between the leaves of the spade and the club.
    const corners = (sprite: readonly string[]) => {
      const found: [number, number][] = []
      const ink = (x: number, y: number) => sprite[y][x] !== '.'
      for (let y = 0; y + 1 < sprite.length; y++)
        for (let x = 0; x + 1 < sprite[0].length; x++)
          if (
            (ink(x, y) && ink(x + 1, y + 1) && !ink(x + 1, y) && !ink(x, y + 1)) ||
            (ink(x + 1, y) && ink(x, y + 1) && !ink(x, y) && !ink(x + 1, y + 1))
          )
            found.push([x, y])
      return found
    }
    for (const suit of ['h', 'd', 's', 'c'] as const) expect(corners(aceSuit(suit))).toEqual([])
  })

  it('makes each of the 12 court cards its own: a monster per suit, a headgear per rank', () => {
    const monsters = COURTS.map((c) => courtMonster(rankOf(c) as 'J' | 'Q' | 'K', suitOf(c)).join('\n'))
    expect(new Set(monsters).size).toBe(12)
    // The king's crown is gold, the jack's cap is not.
    expect(count(courtMonster('K', 'h'), 'y')).toBeGreaterThan(count(courtMonster('Q', 'h'), 'y'))
    expect(count(courtMonster('J', 'h'), 'y')).toBe(0)
  })

  it('frames a court card as a little screen and writes its name in it', () => {
    const s = cardSprite('Kd')
    expect(count(s, 'f')).toBeGreaterThan(1000)
    expect(count(s, 'Z')).toBeGreaterThan(0)
    expect(count(cardSprite('7d'), 'f')).toBe(0)
  })

  it('colours the suits red and black, on the light paper chosen', () => {
    expect(cardPalette('h').x).toBe(cardPalette('d').x)
    expect(cardPalette('s').x).toBe(cardPalette('c').x)
    expect(cardPalette('h').x).not.toBe(cardPalette('s').x)
    for (const card of DECK) {
      const palette = cardPalette(suitOf(card))
      for (const ink of new Set(cardSprite(card).join('').replaceAll('.', '')))
        expect(palette[ink]).toBeDefined()
    }
  })

  it('draws a thumbnail on 19 × 27 pixels, its rank large and one suit', () => {
    for (const card of DECK) {
      const s = miniSprite(card)
      expect(spriteSize(s)).toEqual(MINI_SIZE)
      expect(at(s, 0, 0)).toBe('.')
      const palette = cardPalette(suitOf(card))
      for (const ink of new Set(s.join('').replaceAll('.', ''))) expect(palette[ink]).toBeDefined()
    }
  })

  it('makes each card an SVG, crisp at any size, its thumbnail apart', () => {
    const svg = arcadeCardSvg('Qh')
    expect(svg).toMatch(/^<svg [^>]*viewBox="0 0 57 82"[^>]*shape-rendering="crispEdges"/)
    expect(arcadeCardSvg('Qh', true)).toContain('viewBox="0 0 19 27"')
    expect(arcadeCardSvg('Qh')).toBe(svg)
  })
})

describe('the marks laid over an Arcade card', () => {
  const inks = (marks: ReturnType<typeof arcadeMarks>) => marks.map((m) => m.fill)

  it('marks nothing on a plain card', () => {
    expect(arcadeMarks({ trump: false, winner: false, dimmed: false }, 172, false)).toEqual([])
  })

  it("frames a trump in gold inside its outline, in steps, the band about the Classic one's width", () => {
    const [band] = arcadeMarks({ trump: true, winner: false, dimmed: false }, 172, false)
    expect(band.fill).toBe('#d9a441')
    // Inside the card, never on its outline nor its stepped corners.
    for (const r of band.rects) {
      expect(r.x).toBeGreaterThanOrEqual(1)
      expect(r.y).toBeGreaterThanOrEqual(1)
      expect(r.x + r.w).toBeLessThanOrEqual(CARD_SIZE.w - 1)
      expect(r.y + r.h).toBeLessThanOrEqual(CARD_SIZE.h - 1)
    }
    // Two pixels wide on a card of 172 px (Classic: 5 px).
    expect(Math.min(...band.rects.filter((r) => r.x === 1).map((r) => r.w))).toBe(2)
    const mini = arcadeMarks({ trump: true, winner: false, dimmed: false }, 26, true)[0]
    expect(Math.max(...mini.rects.map((r) => r.x + r.w))).toBeLessThanOrEqual(MINI_SIZE.w - 1)
  })

  it('rings the winner in gold just outside the card, its glow fading in two steps', () => {
    const marks = arcadeMarks({ trump: false, winner: true, dimmed: false }, 172, false)
    expect(inks(marks)).toEqual(['#d9a441', '#d9a441', '#d9a441'])
    expect(marks.map((m) => m.opacity)).toEqual([1, 0.55, 0.25])
    const ring = marks[0].rects
    expect(Math.min(...ring.map((r) => r.x))).toBe(-1)
    expect(Math.max(...ring.map((r) => r.y + r.h))).toBe(CARD_SIZE.h + 1)
  })

  it('veils a card that cannot be played over its whole stepped shape, after the other marks', () => {
    const marks = arcadeMarks({ trump: true, winner: false, dimmed: true }, 172, false)
    const veil = marks.at(-1)!
    expect(veil).toMatchObject({ fill: '#0c2a20', opacity: 0.6 })
    const area = veil.rects.reduce((sum, r) => sum + r.w * r.h, 0)
    expect(area).toBe(
      count(cardSprite('7h'), 'O') + count(cardSprite('7h'), 'e') + count(cardSprite('7h'), 'x'),
    )
  })
})
