import { describe, expect, it } from 'vitest'
import { finishedSource, readerOf, tableOrder, viewpointOf, writerOf } from '../gameView'
import type { Seating } from '../players'

// Seats 0 and 2 against seats 1 and 3.
const SEATING: Seating = ['romain', 'benel', 'viv', 'roux']
const SEATS = {
  romain: { uid: 'u-romain' },
  benel: { uid: 'u-benel' },
  viv: { uid: 'u-benel', bot: true },
  roux: { uid: 'u-host', bot: true, formerUid: 'u-roux' },
}

describe('the order of the players', () => {
  it('puts me first, then my partner, then the two others round the table', () => {
    expect(tableOrder('benel', SEATING)).toEqual(['benel', 'roux', 'viv', 'romain'])
    expect(tableOrder('romain', SEATING)).toEqual(['romain', 'viv', 'benel', 'roux'])
  })
})

describe('who reads the game', () => {
  it('is the human seat this device held', () => {
    expect(readerOf(SEATING, SEATS, 'u-romain', null)).toBe('romain')
  })

  it('not a bot this device hosted, even when it hosted one', () => {
    expect(readerOf(SEATING, SEATS, 'u-benel', null)).toBe('benel')
    expect(readerOf(SEATING, { viv: { uid: 'u-benel', bot: true } }, 'u-benel', null)).toBeNull()
  })

  it('is also the player a bot replaced, on the device they played from', () => {
    expect(readerOf(SEATING, SEATS, 'u-roux', null)).toBe('roux')
  })

  it('is the player chosen on this device when it did not sit at the game', () => {
    expect(readerOf(SEATING, SEATS, 'u-elsewhere', 'viv')).toBe('viv')
    expect(readerOf(SEATING, null, null, 'viv')).toBe('viv')
  })

  it('is nobody for a fifth player', () => {
    expect(readerOf(SEATING, SEATS, 'u-elsewhere', 'jean')).toBeNull()
    expect(readerOf(SEATING, SEATS, 'u-elsewhere', null)).toBeNull()
  })
})

describe('who may keep an analysis', () => {
  it('a device that held a seat, in the name of its human seat first', () => {
    expect(writerOf(SEATING, SEATS, 'u-benel')).toBe('benel')
    expect(writerOf(SEATING, SEATS, 'u-host')).toBe('roux')
  })

  it('no device that held none, even one a bot replaced', () => {
    expect(writerOf(SEATING, SEATS, 'u-elsewhere')).toBeNull()
    expect(writerOf(SEATING, SEATS, 'u-roux')).toBeNull()
    expect(writerOf(SEATING, null, 'u-benel')).toBeNull()
    expect(writerOf(SEATING, SEATS, null)).toBeNull()
  })
})

describe('the point of view', () => {
  it("is the reader's team", () => {
    expect(viewpointOf(SEATING, 'roux')).toEqual({ me: 'roux', us: 1 })
  })

  it('is the first duo of the seating for a reader who did not play', () => {
    expect(viewpointOf(SEATING, null)).toEqual({ me: 'romain', us: 0 })
  })
})

describe('the source of a finished game', () => {
  const game = { seating: SEATING, seats: SEATS, scores: [620, 1010] as [number, number] }

  it('takes the seating, the scores, and the first dealer of the game', () => {
    const s = finishedSource(game, [], 'u-elsewhere', null)
    expect(s).toMatchObject({ seating: SEATING, scores: [620, 1010], dealer: 'benel', me: 'romain', us: 0 })
  })

  it('reads 1000 and a normal game when the game document says nothing else', () => {
    expect(finishedSource(game, [], null, null)).toMatchObject({ target: 1000, blitz: false })
    expect(finishedSource({ ...game, target: 500, blitz: true }, [], null, null)).toMatchObject({
      target: 500,
      blitz: true,
    })
  })

  it("is seen from the reader's team when they played", () => {
    expect(finishedSource(game, [], 'u-benel', null)).toMatchObject({ me: 'benel', us: 1 })
  })
})
