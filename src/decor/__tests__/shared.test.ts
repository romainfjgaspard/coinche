import { describe, expect, it } from 'vitest'
import { CHOOSABLE_AMBIANCES, DECOR_ID, decorRecord, mentionOf, nextChoice, phrase } from '../shared'

describe('the ambiances a table can choose', () => {
  it('are the drawn ones only: Classic, Poker and the Foyer', () => {
    expect(CHOOSABLE_AMBIANCES.map((a) => a.id)).toEqual(['classic', 'poker', 'foyer'])
  })
})

describe('nextChoice', () => {
  it('applies a change to the decor in place, Classic when there is none', () => {
    expect(nextChoice(null, { ambiance: 'foyer' })).toEqual({
      ambiance: 'foyer',
      felt: 'green',
      deck: 'classic',
      back: 'matching',
    })
    expect(
      nextChoice(
        { ambiance: 'poker', felt: 'leopard', deck: 'presidentiel', back: 'art-deco' },
        { felt: 'starry' },
      ),
    ).toEqual({ ambiance: 'poker', felt: 'starry', deck: 'presidentiel', back: 'art-deco' })
  })

  it('keeps the back printing the table name, which a screen without the name cannot show', () => {
    const raw = { ambiance: 'classic', felt: 'green', back: 'table-name' }
    expect(nextChoice(raw, { felt: 'midnight' }).back).toBe('table-name')
  })

  it('cleans what it cannot show: unknown ids, an ambiance not drawn yet', () => {
    expect(
      nextChoice(
        { ambiance: 'neon', felt: 'tartan', deck: 'tarot', back: 'casino' },
        { back: 'blue-lattice' },
      ),
    ).toEqual({
      ambiance: 'classic',
      felt: 'green',
      deck: 'classic',
      back: 'blue-lattice',
    })
  })
})

describe('decorRecord', () => {
  it('writes the four ids and who chose, every id short enough for the rules', () => {
    const record = decorRecord(
      { ambiance: 'foyer', felt: 'antifascisti', deck: 'presidentiel', back: 'table-name' },
      'roux',
    )
    expect(record).toEqual({
      ambiance: 'foyer',
      felt: 'antifascisti',
      deck: 'presidentiel',
      back: 'table-name',
      by: 'roux',
    })
    for (const id of [record.ambiance, record.felt, record.deck, record.back]) expect(id).toMatch(DECOR_ID)
  })
})

describe('mentionOf', () => {
  const before = { ambiance: 'classic', felt: 'green', back: 'matching', by: 'viv' }

  it('says who chose which ambiance', () => {
    expect(mentionOf(before, { ...before, ambiance: 'foyer', by: 'roux' }, 'romain')).toEqual({
      by: 'roux',
      what: 'le Foyer',
    })
  })

  it('names the felt or the back when the ambiance stays', () => {
    expect(mentionOf(before, { ...before, felt: 'leopard', by: 'roux' }, 'romain')?.what).toBe(
      'le tapis Léopard',
    )
    expect(mentionOf(before, { ...before, back: 'blue-lattice', by: 'roux' }, 'romain')?.what).toBe(
      'le dos Treillis bleu',
    )
  })

  it('names the deck, before the back it may bring along', () => {
    expect(
      mentionOf(before, { ...before, deck: 'presidentiel', back: 'marianne', by: 'roux' }, 'romain')?.what,
    ).toBe('les cartes Présidentiel')
  })

  it('says the ambiance first when one choice changes several settings', () => {
    expect(
      mentionOf(before, { ambiance: 'poker', felt: 'leopard', back: 'matching', by: 'roux' }, 'romain')?.what,
    ).toBe('le Poker')
  })

  it('says nothing to the one who chose, nor when nothing shown has changed', () => {
    expect(mentionOf(before, { ...before, ambiance: 'foyer', by: 'romain' }, 'romain')).toBeNull()
    expect(mentionOf(before, { ...before, by: 'roux' }, 'romain')).toBeNull()
    expect(mentionOf(before, { ...before, ambiance: 'grandma', by: 'roux' }, 'romain')).toBeNull()
  })

  it('takes a decor that was not written yet for Classic', () => {
    expect(
      mentionOf(null, { ambiance: 'poker', felt: 'green', back: 'matching', by: 'roux' }, 'romain')?.what,
    ).toBe('le Poker')
    expect(mentionOf(undefined, { ...before, by: 'roux' }, 'romain')).toBeNull()
  })

  it('says nothing for a record without its author', () => {
    expect(mentionOf(before, { ambiance: 'foyer' }, 'romain')).toBeNull()
  })
})

describe('phrase', () => {
  it('names each ambiance with its article', () => {
    expect(phrase.ambiance('classic')).toBe('le Classique')
    expect(phrase.ambiance('poker')).toBe('le Poker')
    expect(phrase.ambiance('foyer')).toBe('le Foyer')
  })
})
