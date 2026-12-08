import { describe, expect, it } from 'vitest'
import { CHOOSABLE_AMBIANCES, DECOR_ID, decorRecord, mentionOf, nextChoice, phrase } from '../shared'

describe('the ambiances a table can choose', () => {
  it('are the drawn ones only: Classic, Poker, the Foyer, the Arcade and the Jungle', () => {
    expect(CHOOSABLE_AMBIANCES.map((a) => a.id)).toEqual(['classic', 'poker', 'foyer', 'neon', 'jungle'])
  })
})

describe('nextChoice', () => {
  it('applies a change to the decor in place, Classic when there is none', () => {
    expect(nextChoice(null, { ambiance: 'foyer' })).toEqual({
      ambiance: 'foyer',
      felt: 'green',
      edge: null,
      deck: 'classic',
      back: 'matching',
    })
    expect(
      nextChoice(
        { ambiance: 'poker', felt: 'burgundy', edge: 'oak', deck: 'presidentiel', back: 'art-deco' },
        { felt: 'midnight' },
      ),
    ).toEqual({ ambiance: 'poker', felt: 'midnight', edge: 'oak', deck: 'presidentiel', back: 'art-deco' })
    expect(nextChoice({ ambiance: 'poker' }, { edge: 'none' }).edge).toBe('none')
  })

  it("changing the ambiance brings back its own deck: the Arcade's, Canopée in the Jungle, Classic elsewhere", () => {
    const at = (ambiance: string, deck: string) => ({ ambiance, felt: 'green', deck, back: 'matching' })
    expect(nextChoice(at('classic', 'presidentiel'), { ambiance: 'neon' }).deck).toBe('arcade')
    expect(nextChoice(at('neon', 'arcade'), { ambiance: 'jungle' }).deck).toBe('canopee')
    expect(nextChoice(at('jungle', 'canopee'), { ambiance: 'foyer' }).deck).toBe('classic')
    expect(nextChoice(at('neon', 'presidentiel'), { ambiance: 'poker' }).deck).toBe('classic')
  })

  it('keeps the deck chosen when the ambiance stays, or when a deck comes with it', () => {
    const arcade = { ambiance: 'neon', felt: 'green', deck: 'presidentiel', back: 'matching' }
    expect(nextChoice(arcade, { ambiance: 'neon' }).deck).toBe('presidentiel')
    expect(nextChoice(arcade, { felt: 'midnight' }).deck).toBe('presidentiel')
    expect(nextChoice(arcade, { ambiance: 'jungle', deck: 'classic' }).deck).toBe('classic')
  })

  it('keeps the back printing the table name, which a screen without the name cannot show', () => {
    const raw = { ambiance: 'classic', felt: 'green', back: 'table-name' }
    expect(nextChoice(raw, { felt: 'midnight' }).back).toBe('table-name')
  })

  it('cleans what it cannot show: unknown ids, an ambiance not drawn yet', () => {
    expect(
      nextChoice(
        { ambiance: 'chalet', felt: 'tartan', edge: 'marble', deck: 'tarot', back: 'casino' },
        { back: 'blue-lattice' },
      ),
    ).toEqual({
      ambiance: 'classic',
      felt: 'green',
      edge: null,
      deck: 'classic',
      back: 'blue-lattice',
    })
  })
})

describe('decorRecord', () => {
  it('writes the five ids and who chose, every id short enough for the rules', () => {
    const record = decorRecord(
      {
        ambiance: 'foyer',
        felt: 'antifascisti',
        edge: 'burgundy-leather',
        deck: 'presidentiel',
        back: 'table-name',
      },
      'roux',
    )
    expect(record).toEqual({
      ambiance: 'foyer',
      felt: 'antifascisti',
      edge: 'burgundy-leather',
      deck: 'presidentiel',
      back: 'table-name',
      by: 'roux',
    })
    for (const id of [record.ambiance, record.felt, record.edge, record.deck, record.back])
      expect(id).toMatch(DECOR_ID)
  })

  it('writes no edge while none is chosen: the ambiance keeps its own', () => {
    const record = decorRecord(
      { ambiance: 'poker', felt: 'green', edge: null, deck: 'classic', back: 'matching' },
      'roux',
    )
    expect(record).not.toHaveProperty('edge')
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
    expect(mentionOf(before, { ...before, felt: 'burgundy', by: 'roux' }, 'romain')?.what).toBe(
      'le tapis Bordeaux',
    )
    expect(mentionOf(before, { ...before, back: 'blue-lattice', by: 'roux' }, 'romain')?.what).toBe(
      'le dos Treillis bleu',
    )
  })

  it('names the edge, after the felt and before the deck', () => {
    expect(mentionOf(before, { ...before, edge: 'black-leather', by: 'roux' }, 'romain')?.what).toBe(
      'le bord Cuir noir matelassé',
    )
    expect(mentionOf(before, { ...before, edge: 'none', by: 'roux' }, 'romain')?.what).toBe(
      'la table sans bord',
    )
    expect(mentionOf(before, { ...before, felt: 'burgundy', edge: 'oak', by: 'roux' }, 'romain')?.what).toBe(
      'le tapis Bordeaux',
    )
    expect(
      mentionOf(before, { ...before, edge: 'oak', deck: 'presidentiel', by: 'roux' }, 'romain')?.what,
    ).toBe('le bord Bois clair')
  })

  it('says nothing when the edge chosen is the one the ambiance already showed', () => {
    expect(mentionOf(before, { ...before, edge: 'walnut', by: 'roux' }, 'romain')).toBeNull()
  })

  it('names the deck, before the back it may bring along', () => {
    expect(
      mentionOf(before, { ...before, deck: 'presidentiel', back: 'marianne', by: 'roux' }, 'romain')?.what,
    ).toBe('les cartes Présidentiel')
  })

  it('says the ambiance first when one choice changes several settings', () => {
    expect(
      mentionOf(before, { ambiance: 'poker', felt: 'burgundy', back: 'matching', by: 'roux' }, 'romain')
        ?.what,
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
    expect(phrase.ambiance('neon')).toBe("l'Arcade")
    expect(phrase.ambiance('jungle')).toBe('la Jungle')
  })

  it('says where, at each ambiance: au Foyer, à l’Arcade, à la Jungle, chez mamie', () => {
    expect(phrase.at('foyer')).toBe('au Foyer')
    expect(phrase.at('classic')).toBe('au Classique')
    expect(phrase.at('neon')).toBe("à l'Arcade")
    expect(phrase.at('jungle')).toBe('à la Jungle')
    expect(phrase.at('grandma')).toBe('chez mamie')
  })

  it("names an ambiance's own rail", () => {
    expect(phrase.ownEdge('bamboo')).toBe('bambou')
  })
})
