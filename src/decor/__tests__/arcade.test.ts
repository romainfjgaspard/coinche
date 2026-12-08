import { describe, expect, it } from 'vitest'
import {
  COINS_AT_START,
  MAX_LIVES,
  arcadePixel,
  screenPixel,
  coinText,
  coinsLeft,
  gatherSeen,
  hopFrames,
  pixelPath,
  insideFrame,
  pairOnGrid,
  placeOnGrid,
  risingLines,
  snap,
  comboOf,
  initialsOf,
  livesLeft,
  newDealSeen,
  rollScore,
  scoreText,
  starField,
} from '../arcade'

describe('coinsLeft', () => {
  it('gives every player a pile of coins before the first deal and at it', () => {
    expect(coinsLeft(0)).toBe(COINS_AT_START)
    expect(coinsLeft(1)).toBe(COINS_AT_START)
  })

  it('spends a coin at every deal after the first, down to the last one', () => {
    expect(coinsLeft(2)).toBe(COINS_AT_START - 1)
    expect(coinsLeft(COINS_AT_START)).toBe(1)
    expect(coinsLeft(40)).toBe(1)
  })
})

describe('livesLeft', () => {
  it('loses a life at every fall of a taker, and never goes below none', () => {
    expect(livesLeft(0)).toBe(MAX_LIVES)
    expect(livesLeft(1)).toBe(MAX_LIVES - 1)
    expect(livesLeft(MAX_LIVES)).toBe(0)
    expect(livesLeft(MAX_LIVES + 4)).toBe(0)
  })
})

describe('scoreText', () => {
  it('writes a score on four digits, as an arcade screen does', () => {
    expect(scoreText(0)).toBe('0000')
    expect(scoreText(340)).toBe('0340')
    expect(scoreText(1020)).toBe('1020')
  })

  it('writes a score past four digits whole', () => {
    expect(scoreText(12345)).toBe('12345')
  })
})

describe('rollScore', () => {
  it('rolls from the old score to the new one, whole numbers on the way', () => {
    expect(rollScore(340, 500, 0)).toBe(340)
    expect(rollScore(340, 500, 1)).toBe(500)
    const mid = rollScore(340, 500, 0.5)
    expect(Number.isInteger(mid)).toBe(true)
    expect(mid).toBeGreaterThan(340)
    expect(mid).toBeLessThan(500)
  })

  it('never rolls past its ends', () => {
    expect(rollScore(340, 500, -1)).toBe(340)
    expect(rollScore(340, 500, 2)).toBe(500)
  })
})

describe('comboOf', () => {
  it('says nothing for a plain contract', () => {
    expect(comboOf(1)).toBeNull()
  })

  it('doubles at the coinche, and makes a combo of the surcoinche', () => {
    expect(comboOf(2)).toBe('×2')
    expect(comboOf(4)).toBe('×4 COMBO')
  })
})

describe('initialsOf', () => {
  it('keeps the first three letters of a name, in capitals, without accents', () => {
    expect(initialsOf('Romain')).toBe('ROM')
    expect(initialsOf('Élodie')).toBe('ELO')
    expect(initialsOf('Viv')).toBe('VIV')
  })

  it('skips what is not a letter, and makes do with a short name', () => {
    expect(initialsOf('Bot ★')).toBe('BOT')
    expect(initialsOf('Al')).toBe('AL')
    expect(initialsOf('★')).toBe('???')
  })
})

describe('newDealSeen', () => {
  it('sees a new deal arrive, never the one found on opening the table', () => {
    expect(newDealSeen(null, 3)).toBe(false)
    expect(newDealSeen(3, 3)).toBe(false)
    expect(newDealSeen(3, 4)).toBe(true)
  })

  it('does not take the next game for a new deal', () => {
    expect(newDealSeen(9, 1)).toBe(false)
  })
})

describe('starField', () => {
  it('scatters the same stars on every screen', () => {
    expect(starField(30)).toEqual(starField(30))
  })

  it('keeps every star in the surface, dim or a little brighter', () => {
    const stars = starField(40)
    expect(stars).toHaveLength(40)
    for (const s of stars) {
      expect(s.x).toBeGreaterThanOrEqual(0)
      expect(s.x).toBeLessThan(1)
      expect(s.y).toBeGreaterThanOrEqual(0)
      expect(s.y).toBeLessThan(1)
      expect([1, 2]).toContain(s.size)
    }
    expect(new Set(stars.map((s) => s.x)).size).toBe(40)
  })
})

describe('screenPixel', () => {
  it("gives the screen's pixel as the table's: from the PC's unit on a large screen, 2 on a phone", () => {
    expect(screenPixel(1920, 1080, true)).toBe(3)
    expect(screenPixel(2560, 1440, true)).toBe(4)
    expect(screenPixel(1366, 768, true)).toBe(2)
    // The PC's unit follows the narrower of the two sides.
    expect(screenPixel(2560, 1080, true)).toBe(3)
    expect(screenPixel(390, 844, false)).toBe(2)
    expect(screenPixel(1100, 1500, false)).toBe(2)
  })
})

describe('arcadePixel', () => {
  it('makes a pixel of 3 screen pixels on a PC in 1920, 2 on a phone', () => {
    expect(arcadePixel('pc', 1)).toBe(3)
    expect(arcadePixel('phone', 1)).toBe(2)
    expect(arcadePixel('lobby', 1)).toBe(2)
  })

  it('follows the size of the screen in whole pixels, never under 2', () => {
    expect(arcadePixel('pc', 4 / 3)).toBe(4)
    expect(arcadePixel('pc', 0.8)).toBe(2)
    expect(arcadePixel('pc', 0.5)).toBe(2)
    for (const u of [0.6, 0.71, 0.9, 1.1, 1.5, 2]) expect(Number.isInteger(arcadePixel('pc', u))).toBe(true)
  })
})

describe('snap', () => {
  it('puts a length on the grid of the pixel, the nearest whole number of pixels', () => {
    expect(snap(10, 3)).toBe(9)
    expect(snap(11, 3)).toBe(12)
    expect(snap(-4, 2)).toBe(-4)
  })
})

describe('coinText', () => {
  it('writes the credits left on two figures after a times sign', () => {
    expect(coinText(7)).toBe('×07')
    expect(coinText(10)).toBe('×10')
  })
})

describe('risingLines', () => {
  const sides = [{ tone: 'us' as const }, { tone: 'them' as const }]
  const trick = { count: 3, dealNumber: 2, seat: 'left' as const, side: 1, points: 25, belote: null }

  it("raises what the trick is worth over its pile, in its side's colour", () => {
    expect(risingLines(trick, sides)).toEqual([{ text: '+25', tone: 'them' }])
  })

  it('says a trick of no points for what it is', () => {
    expect(risingLines({ ...trick, points: 0 }, sides)).toEqual([{ text: '+0', tone: 'them' }])
  })

  it('adds BELOTE ! in the colour of the side whose belote the trick completes', () => {
    expect(risingLines({ ...trick, belote: 0 }, sides)).toEqual([
      { text: '+25', tone: 'them' },
      { text: 'BELOTE !', tone: 'us' },
    ])
  })
})

describe('gatherSeen', () => {
  const at = (count: number, dealNumber = 4) => ({ count, dealNumber })

  it('sees a trick gathered under the eyes of the player, the first of a deal too', () => {
    expect(gatherSeen(at(2), at(3))).toBe(true)
    expect(gatherSeen(null, at(1))).toBe(true)
    expect(gatherSeen(at(8), at(1, 5))).toBe(true)
  })

  it('sees nothing new in the same trick, nor when a deal starts without one', () => {
    expect(gatherSeen(at(3), at(3))).toBe(false)
    expect(gatherSeen(at(3), null)).toBe(false)
  })
})

describe('pixelPath', () => {
  const shifts = (frames: Keyframe[]) =>
    frames.map((f) =>
      String(f.transform)
        .match(/-?\d+(\.\d+)?/g)!
        .map(Number),
    )

  it('goes through its points in whole pixels of the grid', () => {
    const frames = pixelPath(
      [
        [0, 0],
        [0, -6],
        [-5, -6],
        [-5, 2],
      ],
      3,
    )
    expect(shifts(frames)).toEqual([
      [0, 0],
      [0, -18],
      [-15, -18],
      [-15, 6],
    ])
  })

  it('moves one pixel at a time: as many steps as pixels on each leg', () => {
    const frames = pixelPath(
      [
        [0, 0],
        [0, -6],
        [-5, -6],
      ],
      3,
    )
    expect(frames.map((f) => f.easing)).toEqual(['steps(6, end)', 'steps(5, end)', undefined])
  })

  it('times each leg by its length', () => {
    const frames = pixelPath(
      [
        [0, 0],
        [0, -6],
        [-2, -6],
      ],
      2,
    )
    expect(frames.map((f) => f.offset)).toEqual([0, 0.75, 1])
  })
})

describe('hopFrames', () => {
  it('goes up and comes down by whole pixels', () => {
    const frames = hopFrames(4, 3)
    expect(frames[1].transform).toBe('translate(0px, -12px)')
    expect(frames.at(-1)!.transform).toBe('translate(0px, 0px)')
    expect(frames[0].easing).toBe('steps(4, end)')
  })
})

describe('placeOnGrid', () => {
  it('centres a sprite in a free place, on the grid of the pixel', () => {
    expect(placeOnGrid({ x: 10, y: 20, w: 72, h: 115 }, 16, 18, 3)).toEqual({ x: 21, y: 51 })
  })

  it('keeps it inside its place, the grid notwithstanding', () => {
    const at = placeOnGrid({ x: 1, y: 1, w: 52, h: 58 }, 16, 18, 3)!
    expect(at.x).toBeGreaterThanOrEqual(1)
    expect(at.x + 48).toBeLessThanOrEqual(53)
    expect(at.x % 3).toBe(0)
    expect(at.y % 3).toBe(0)
  })

  it('lays nothing where it does not fit, nor in a place out of the surface', () => {
    expect(placeOnGrid({ x: 0, y: 0, w: 40, h: 100 }, 16, 18, 3)).toBeNull()
    expect(placeOnGrid({ x: -4, y: 0, w: 400, h: 100 }, 16, 18, 3)).toBeNull()
    expect(placeOnGrid({ x: 1, y: 0, w: 48, h: 100 }, 16, 18, 3)).toBeNull()
  })
})

describe('insideFrame', () => {
  it('cuts a place down to the inside of the neon frame', () => {
    expect(insideFrame({ x: 4, y: 600, w: 380, h: 60 }, { w: 390, h: 788 }, 20)).toEqual({
      x: 20,
      y: 600,
      w: 350,
      h: 60,
    })
  })

  it('leaves a place well inside as it is, and an empty one where nothing is left', () => {
    expect(insideFrame({ x: 40, y: 40, w: 10, h: 10 }, { w: 390, h: 788 }, 20)).toEqual({
      x: 40,
      y: 40,
      w: 10,
      h: 10,
    })
    expect(insideFrame({ x: 0, y: 0, w: 15, h: 15 }, { w: 390, h: 788 }, 20).w).toBe(0)
  })
})

describe('pairOnGrid', () => {
  it('lays two sprites side by side, standing on one line, centred together on the grid', () => {
    const pair = pairOnGrid({ x: 0, y: 0, w: 120, h: 120 }, { w: 26, h: 34 }, { w: 16, h: 18 }, 1, 2)!
    expect(pair.first).toEqual({ x: 18, y: 26 })
    expect(pair.second).toEqual({ x: 18 + 27 * 2, y: 26 + 16 * 2 })
  })

  it('lays nothing when the two do not fit', () => {
    expect(pairOnGrid({ x: 0, y: 0, w: 80, h: 120 }, { w: 26, h: 34 }, { w: 16, h: 18 }, 1, 2)).toBeNull()
  })
})
