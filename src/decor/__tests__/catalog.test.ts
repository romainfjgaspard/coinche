import { describe, expect, it } from 'vitest'
import {
  AMBIANCES,
  AMBIANCE_BACKS,
  AMBIANCE_EDGES,
  BACKS,
  CLASSIC_DECOR,
  DECKS,
  EDGES,
  FELTS,
  ambianceOf,
  resolveDecor,
} from '../catalog'

const ID = /^[a-z0-9-]{1,24}$/

describe('decor catalogue', () => {
  it('lists eight ambiances, ten felts, six edges, four decks and eight backs, each id short and unique', () => {
    for (const [list, count] of [
      [AMBIANCES, 8],
      [FELTS, 10],
      [EDGES, 6],
      [DECKS, 4],
      [BACKS, 8],
    ] as const) {
      expect(list).toHaveLength(count)
      const ids = list.map((x) => x.id)
      expect(new Set(ids).size).toBe(count)
      for (const id of ids) expect(id).toMatch(ID)
      for (const x of list) expect(x.label.length).toBeGreaterThan(0)
    }
  })

  it('orders the felts: the four plain cloths, the four printed bar mats, the fun ones', () => {
    expect(FELTS.map((f) => f.id)).toEqual([
      'green',
      'burgundy',
      'midnight',
      'black-gold',
      'bar-green',
      'bar-burgundy',
      'bar-blue',
      'bar-black',
      'antifascisti',
      'antifa-poster',
    ])
    expect(FELTS.filter((f) => f.fun).map((f) => f.id)).toEqual(['antifascisti', 'antifa-poster'])
  })

  it('lists the backs, the fun ones last, the pictures among them', () => {
    expect(BACKS.map((b) => b.id)).not.toContain('moustache')
    expect(BACKS.map((b) => b.id)).not.toContain('tartan')
    expect(BACKS.filter((b) => b.fun).map((b) => b.id)).toEqual([
      'table-name',
      'antifascisti',
      'marianne',
      'canopee',
    ])
  })

  it('lists four decks, each pictured one with its own back, chosen apart too; the Arcade deck with the Arcade back', () => {
    expect(DECKS.map((d) => [d.id, d.label, d.ownBack])).toEqual([
      ['classic', 'Classique', null],
      ['presidentiel', 'Présidentiel', 'marianne'],
      ['canopee', 'Canopée', 'canopee'],
      ['arcade', 'Arcade', 'arcade'],
    ])
    for (const d of DECKS.filter((x) => x.ownBack && x.id !== 'arcade'))
      expect(BACKS.map((b) => b.id)).toContain(d.ownBack)
    // The Arcade back belongs to its ambiance: shown by matching, never chosen apart.
    expect(AMBIANCE_BACKS).toContain('arcade')
  })

  it('lays a felt in Classic and Poker only', () => {
    expect(AMBIANCES.filter((a) => a.hasFelt).map((a) => a.id)).toEqual(['classic', 'poker'])
  })

  it('lists the six edges of the table, the woods, the quilted leathers, the brass, and none', () => {
    expect(EDGES.map((e) => [e.id, e.label])).toEqual([
      ['walnut', 'Bois verni'],
      ['oak', 'Bois clair'],
      ['black-leather', 'Cuir noir matelassé'],
      ['burgundy-leather', 'Cuir bordeaux matelassé'],
      ['brass', 'Laiton'],
      ['none', 'Sans bord'],
    ])
  })

  it('gives each ambiance with a felt its own edge: walnut in Classic, black leather at Poker', () => {
    expect(ambianceOf('classic').ownEdge).toBe('walnut')
    expect(ambianceOf('poker').ownEdge).toBe('black-leather')
    for (const a of AMBIANCES.filter((x) => !x.hasFelt)) expect(a.ownEdge).toBeNull()
  })

  it('gives the Jungle, its own surface, a bamboo rail of its own, never chosen apart', () => {
    expect(ambianceOf('jungle').surfaceEdge).toBe('bamboo')
    for (const a of AMBIANCES.filter((x) => x.id !== 'jungle')) expect(a.surfaceEdge).toBeNull()
    expect(AMBIANCE_EDGES).toEqual(['bamboo'])
    expect(EDGES.map((e) => e.id)).not.toContain('bamboo')
  })

  it('starts from Classic, the green felt and the back matching the ambiance', () => {
    expect(CLASSIC_DECOR).toEqual({
      ambiance: 'classic',
      felt: 'green',
      edge: null,
      deck: 'classic',
      back: 'matching',
    })
    expect(AMBIANCES[0].id).toBe('classic')
    expect(FELTS[0].id).toBe('green')
    expect(BACKS[0].id).toBe('matching')
  })

  it("gives Classic today's red lattice as its own back", () => {
    expect(ambianceOf('classic').ownBack).toBe('red-lattice')
  })

  it('gives Poker a casino back, the Foyer a coaster, the Arcade a neon one and the Jungle its foliage, never chosen apart', () => {
    expect(ambianceOf('poker').ownBack).toBe('casino')
    expect(ambianceOf('foyer').ownBack).toBe('coaster')
    expect(ambianceOf('neon').ownBack).toBe('arcade')
    expect(ambianceOf('jungle').ownBack).toBe('foliage')
    expect(AMBIANCE_BACKS).toEqual(['casino', 'coaster', 'arcade', 'foliage'])
    for (const id of AMBIANCE_BACKS) expect(BACKS.map((b) => b.id)).not.toContain(id)
  })
})

describe('resolveDecor', () => {
  it('shows Classic as today when nothing is chosen', () => {
    for (const raw of [undefined, null, {}, 'classic', 42]) {
      expect(resolveDecor(raw)).toEqual({
        choice: CLASSIC_DECOR,
        ambiance: 'classic',
        felt: 'green',
        edge: 'walnut',
        deck: 'classic',
        back: 'red-lattice',
      })
    }
  })

  it('replaces each unknown or malformed id by its Classic default', () => {
    const shown = resolveDecor({ ambiance: 'disco', felt: 'tartan', edge: 'marble', deck: 'tarot', back: 7 })
    expect(shown.choice).toEqual(CLASSIC_DECOR)
    expect(resolveDecor({ ambiance: 'poker', felt: 'GREEN' }).choice).toEqual({
      ambiance: 'poker',
      felt: 'green',
      edge: null,
      deck: 'classic',
      back: 'matching',
    })
  })

  it('reads a felt taken out of the catalogue as the green', () => {
    for (const felt of ['football', 'leopard', 'starry']) {
      const shown = resolveDecor({ ambiance: 'poker', felt, edge: 'oak' })
      expect(shown.felt).toBe('green')
      expect(shown.choice.felt).toBe('green')
    }
  })

  it('reads a back taken out of the catalogue as the one matching the ambiance', () => {
    for (const back of ['moustache', 'tartan']) {
      const shown = resolveDecor({ ambiance: 'poker', back })
      expect(shown.choice.back).toBe('matching')
      expect(shown.back).toBe('casino')
    }
  })

  it('keeps each known id', () => {
    const shown = resolveDecor({
      ambiance: 'poker',
      felt: 'burgundy',
      edge: 'oak',
      deck: 'presidentiel',
      back: 'art-deco',
    })
    expect(shown).toEqual({
      choice: { ambiance: 'poker', felt: 'burgundy', edge: 'oak', deck: 'presidentiel', back: 'art-deco' },
      ambiance: 'poker',
      felt: 'burgundy',
      edge: 'oak',
      deck: 'presidentiel',
      back: 'art-deco',
    })
  })

  it('keeps the felt in an ambiance without one, where it lays nothing', () => {
    const shown = resolveDecor({ ambiance: 'foyer', felt: 'burgundy', back: 'art-deco' })
    expect(shown.felt).toBeNull()
    expect(shown.choice.felt).toBe('burgundy')
  })

  it("shows the ambiance's own edge while none is chosen, or an unknown one", () => {
    for (const edge of [undefined, null, 'marble', 'OAK', 3]) {
      expect(resolveDecor({ ambiance: 'classic', edge }).edge).toBe('walnut')
      const poker = resolveDecor({ ambiance: 'poker', edge })
      expect(poker.edge).toBe('black-leather')
      expect(poker.choice.edge).toBeNull()
    }
  })

  it('lays a chosen edge in Classic and at Poker alike, the absence of an edge too', () => {
    for (const ambiance of ['classic', 'poker']) {
      expect(resolveDecor({ ambiance, edge: 'burgundy-leather' }).edge).toBe('burgundy-leather')
      expect(resolveDecor({ ambiance, edge: 'none' }).edge).toBe('none')
    }
  })

  it('keeps the edge in the Foyer, whose table is its own surface, where it lays nothing', () => {
    const shown = resolveDecor({ ambiance: 'foyer', edge: 'brass' })
    expect(shown.edge).toBeNull()
    expect(shown.choice.edge).toBe('brass')
    expect(resolveDecor({ ambiance: 'foyer' }).edge).toBeNull()
  })

  it('keeps the table-name back in a game without a named table, which prints COINCHE', () => {
    const shown = resolveDecor({ ambiance: 'classic', felt: 'green', back: 'table-name' })
    expect(shown.choice.back).toBe('table-name')
    expect(shown.back).toBe('table-name')
  })

  it("shows the ambiance's own back for the matching one, and keeps a back chosen apart", () => {
    expect(resolveDecor({ ambiance: 'poker' }).back).toBe('casino')
    expect(resolveDecor({ ambiance: 'foyer', back: 'matching' }).back).toBe('coaster')
    expect(resolveDecor({ ambiance: 'foyer', back: 'blue-lattice' }).back).toBe('blue-lattice')
  })

  it.each([
    ['poker', 'canopee', 'canopee'],
    ['foyer', 'arcade', 'arcade'],
    ['classic', 'presidentiel', 'marianne'],
    ['poker', 'presidentiel', 'marianne'],
    ['foyer', 'presidentiel', 'marianne'],
    ['neon', 'presidentiel', 'marianne'],
    ['jungle', 'presidentiel', 'marianne'],
    ['neon', 'canopee', 'canopee'],
    ['jungle', 'arcade', 'arcade'],
    ['classic', 'canopee', 'canopee'],
    ['classic', 'arcade', 'arcade'],
  ])(
    "shows, in %s with the %s deck, that deck's back: the last deck chosen leads",
    (ambiance, deck, back) => {
      expect(resolveDecor({ ambiance, deck, back: 'matching' }).back).toBe(back)
    },
  )

  it("shows the ambiance's own back with its own deck, and with the Classic deck, which has none", () => {
    expect(resolveDecor({ ambiance: 'neon', deck: 'arcade' }).back).toBe('arcade')
    expect(resolveDecor({ ambiance: 'jungle', deck: 'canopee' }).back).toBe('foliage')
    for (const [ambiance, back] of [
      ['classic', 'red-lattice'],
      ['poker', 'casino'],
      ['foyer', 'coaster'],
      ['neon', 'arcade'],
      ['jungle', 'foliage'],
    ])
      expect(resolveDecor({ ambiance, deck: 'classic', back: 'matching' }).back).toBe(back)
  })

  it('keeps a back chosen apart whatever the deck', () => {
    for (const deck of ['classic', 'presidentiel', 'canopee', 'arcade'])
      for (const ambiance of ['classic', 'poker', 'jungle'])
        expect(resolveDecor({ ambiance, deck, back: 'art-deco' }).back).toBe('art-deco')
  })

  it('keeps the Canopée back as a choice', () => {
    expect(resolveDecor({ deck: 'canopee', back: 'red-lattice' }).back).toBe('red-lattice')
    const apart = resolveDecor({ deck: 'presidentiel', back: 'canopee' })
    expect(apart.choice).toMatchObject({ deck: 'presidentiel', back: 'canopee' })
    expect(apart.back).toBe('canopee')
  })

  it("never takes an ambiance's own back as a choice: it falls back to the matching one", () => {
    const shown = resolveDecor({ ambiance: 'classic', back: 'casino' })
    expect(shown.choice.back).toBe('matching')
    expect(shown.back).toBe('red-lattice')
  })

  it('shows an ambiance not drawn yet as Classic: kept in the catalogue, never shown', () => {
    for (const ambiance of ['grandma', 'guinguette', 'chalet']) {
      const shown = resolveDecor({ ambiance, felt: 'burgundy', back: 'matching' })
      expect(shown.ambiance).toBe('classic')
      expect(shown.choice).toEqual({
        ambiance: 'classic',
        felt: 'burgundy',
        edge: null,
        deck: 'classic',
        back: 'matching',
      })
      expect(shown.back).toBe('red-lattice')
    }
  })

  it('draws Classic, Poker, the Foyer, the Arcade and the Jungle: the ambiances a table can choose', () => {
    expect(AMBIANCES.filter((a) => a.drawn).map((a) => a.id)).toEqual([
      'classic',
      'poker',
      'foyer',
      'neon',
      'jungle',
    ])
  })

  it('shows the Arcade as its own surface, without a felt nor an edge, its neon back matching', () => {
    const shown = resolveDecor({ ambiance: 'neon', felt: 'burgundy', edge: 'oak', back: 'matching' })
    expect(shown).toMatchObject({ ambiance: 'neon', felt: null, edge: null, back: 'arcade' })
    expect(shown.choice).toMatchObject({ felt: 'burgundy', edge: 'oak' })
    expect(ambianceOf('neon').label).toBe('Arcade')
  })

  it('shows the Jungle as its own surface in its bamboo rail, whatever the edge chosen, its foliage back matching', () => {
    const shown = resolveDecor({ ambiance: 'jungle', felt: 'burgundy', edge: 'oak', back: 'matching' })
    expect(shown).toMatchObject({ ambiance: 'jungle', felt: null, edge: 'bamboo', back: 'foliage' })
    expect(shown.choice).toMatchObject({ felt: 'burgundy', edge: 'oak' })
    expect(resolveDecor({ ambiance: 'jungle' }).edge).toBe('bamboo')
    expect(ambianceOf('jungle').label).toBe('Jungle')
  })
})
