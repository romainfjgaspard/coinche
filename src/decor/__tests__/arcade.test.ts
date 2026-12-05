import { describe, expect, it } from 'vitest'
import {
  COINS_AT_START,
  MAX_LIVES,
  coinsLeft,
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
