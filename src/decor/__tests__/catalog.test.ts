import { describe, expect, it } from 'vitest'
import {
  AMBIANCES,
  AMBIANCE_BACKS,
  BACKS,
  CLASSIC_DECOR,
  DECKS,
  EDGES,
  FELTS,
  ambianceOf,
  resolveDecor,
} from '../catalog'

const ID = /^[a-z0-9-]{1,24}$/
const noTable = { namedTable: false }

describe('decor catalogue', () => {
  it('lists seven ambiances, twelve felts, six edges, two decks and nine backs, each id short and unique', () => {
    for (const [list, count] of [
      [AMBIANCES, 7],
      [FELTS, 12],
      [EDGES, 6],
      [DECKS, 2],
      [BACKS, 9],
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
      'glucksmann',
      'melenchon',
      'antifascisti',
      'antifa-poster',
    ])
    expect(FELTS.filter((f) => f.fun).map((f) => f.id)).toEqual([
      'glucksmann',
      'melenchon',
      'antifascisti',
      'antifa-poster',
    ])
  })

  it('lists the backs, the fun ones last, the pictures among them', () => {
    expect(BACKS.map((b) => b.id)).not.toContain('moustache')
    expect(BACKS.map((b) => b.id)).not.toContain('tartan')
    expect(BACKS.filter((b) => b.fun).map((b) => b.id)).toEqual([
      'table-name',
      'glucksmann',
      'melenchon',
      'antifascisti',
      'marianne',
    ])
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

  it('gives Poker a casino back and the Foyer a coaster, drawn for them and not chosen apart', () => {
    expect(ambianceOf('poker').ownBack).toBe('casino')
    expect(ambianceOf('foyer').ownBack).toBe('coaster')
    expect(AMBIANCE_BACKS).toEqual(['casino', 'coaster'])
    for (const id of AMBIANCE_BACKS) expect(BACKS.map((b) => b.id)).not.toContain(id)
  })
})

describe('resolveDecor', () => {
  it('shows Classic as today when nothing is chosen', () => {
    for (const raw of [undefined, null, {}, 'classic', 42]) {
      expect(resolveDecor(raw, noTable)).toEqual({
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
    const shown = resolveDecor(
      { ambiance: 'disco', felt: 'tartan', edge: 'marble', deck: 'tarot', back: 7 },
      noTable,
    )
    expect(shown.choice).toEqual(CLASSIC_DECOR)
    expect(resolveDecor({ ambiance: 'poker', felt: 'GREEN' }, noTable).choice).toEqual({
      ambiance: 'poker',
      felt: 'green',
      edge: null,
      deck: 'classic',
      back: 'matching',
    })
  })

  it('reads a felt taken out of the catalogue (the football pitch, the leopard, the starry sky) as the green', () => {
    for (const felt of ['football', 'leopard', 'starry']) {
      const shown = resolveDecor({ ambiance: 'poker', felt, edge: 'oak' }, noTable)
      expect(shown.felt).toBe('green')
      expect(shown.choice.felt).toBe('green')
    }
  })

  it('keeps each known id', () => {
    const shown = resolveDecor(
      { ambiance: 'poker', felt: 'burgundy', edge: 'oak', deck: 'presidentiel', back: 'art-deco' },
      noTable,
    )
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
    const shown = resolveDecor({ ambiance: 'foyer', felt: 'burgundy', back: 'art-deco' }, noTable)
    expect(shown.felt).toBeNull()
    expect(shown.choice.felt).toBe('burgundy')
  })

  it("shows the ambiance's own edge while none is chosen, or an unknown one", () => {
    for (const edge of [undefined, null, 'marble', 'OAK', 3]) {
      expect(resolveDecor({ ambiance: 'classic', edge }, noTable).edge).toBe('walnut')
      const poker = resolveDecor({ ambiance: 'poker', edge }, noTable)
      expect(poker.edge).toBe('black-leather')
      expect(poker.choice.edge).toBeNull()
    }
  })

  it('lays a chosen edge in Classic and at Poker alike, the absence of an edge too', () => {
    for (const ambiance of ['classic', 'poker']) {
      expect(resolveDecor({ ambiance, edge: 'burgundy-leather' }, noTable).edge).toBe('burgundy-leather')
      expect(resolveDecor({ ambiance, edge: 'none' }, noTable).edge).toBe('none')
    }
  })

  it('keeps the edge in the Foyer, whose table is its own surface, where it lays nothing', () => {
    const shown = resolveDecor({ ambiance: 'foyer', edge: 'brass' }, noTable)
    expect(shown.edge).toBeNull()
    expect(shown.choice.edge).toBe('brass')
    expect(resolveDecor({ ambiance: 'foyer' }, noTable).edge).toBeNull()
  })

  it('falls back from the table-name back to the matching one without a named table', () => {
    const raw = { ambiance: 'classic', felt: 'green', back: 'table-name' }
    expect(resolveDecor(raw, noTable).choice.back).toBe('matching')
    expect(resolveDecor(raw, noTable).back).toBe('red-lattice')
    expect(resolveDecor(raw, { namedTable: true }).back).toBe('table-name')
  })

  it("shows the ambiance's own back for the matching one, and keeps a back chosen apart", () => {
    expect(resolveDecor({ ambiance: 'poker' }, noTable).back).toBe('casino')
    expect(resolveDecor({ ambiance: 'foyer', back: 'matching' }, noTable).back).toBe('coaster')
    expect(resolveDecor({ ambiance: 'foyer', back: 'blue-lattice' }, noTable).back).toBe('blue-lattice')
  })

  it("shows the deck's own back for the matching one, before the ambiance's", () => {
    expect(resolveDecor({ ambiance: 'poker', deck: 'presidentiel' }, noTable).back).toBe('marianne')
    expect(resolveDecor({ ambiance: 'foyer', deck: 'classic' }, noTable).back).toBe('coaster')
    const chosen = resolveDecor({ deck: 'presidentiel', back: 'art-deco' }, noTable)
    expect(chosen.back).toBe('art-deco')
  })

  it("never takes an ambiance's own back as a choice: it falls back to the matching one", () => {
    const shown = resolveDecor({ ambiance: 'classic', back: 'casino' }, noTable)
    expect(shown.choice.back).toBe('matching')
    expect(shown.back).toBe('red-lattice')
  })

  it('shows an ambiance not drawn yet as Classic: kept in the catalogue, never shown', () => {
    for (const ambiance of ['grandma', 'neon', 'guinguette', 'chalet']) {
      const shown = resolveDecor({ ambiance, felt: 'burgundy', back: 'matching' }, noTable)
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

  it('draws Classic, Poker and the Foyer: the ambiances a table can choose', () => {
    expect(AMBIANCES.filter((a) => a.drawn).map((a) => a.id)).toEqual(['classic', 'poker', 'foyer'])
  })
})
