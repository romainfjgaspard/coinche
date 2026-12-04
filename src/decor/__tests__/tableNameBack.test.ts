import { describe, expect, it } from 'vitest'
import { tableNameLines } from '../tableNameBack'

describe('tableNameLines', () => {
  it('prints a short name in capitals, on one line', () => {
    expect(tableNameLines('potes')).toEqual(['POTES'])
  })

  it('turns the dashes of a name into spaces, and packs the words into short lines', () => {
    expect(tableNameLines('les-potes-du-jeudi')).toEqual(['LES POTES', 'DU JEUDI'])
    expect(tableNameLines('bureau-42')).toEqual(['BUREAU 42'])
  })

  it('keeps a long word whole, on its own line', () => {
    expect(tableNameLines('coincheurs-anonymes')).toEqual(['COINCHEURS', 'ANONYMES'])
    expect(tableNameLines('superlongnamewithoutdash')).toEqual(['SUPERLONGNAMEWITHOUTDASH'])
  })

  it('never prints more than three lines: the rest joins the last one', () => {
    expect(tableNameLines('a-la-belle-coinche-du-vendredi-soir')).toEqual([
      'A LA BELLE',
      'COINCHE DU',
      'VENDREDI SOIR',
    ])
  })

  it('prints COINCHE without a named table: a game opened by its code alone', () => {
    expect(tableNameLines(null)).toEqual(['COINCHE'])
    expect(tableNameLines('')).toEqual(['COINCHE'])
    expect(tableNameLines('---')).toEqual(['COINCHE'])
  })
})
