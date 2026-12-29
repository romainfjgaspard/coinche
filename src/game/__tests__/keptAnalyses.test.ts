import { describe, expect, it } from 'vitest'
import { ANALYSIS_VERSION } from '../analysisMethod'
import type { JudgedCard } from '../cardAnalysis'
import { analysisId, analysisIds, currentAnalyses, keptAnalyses, parseAnalysisId } from '../keptAnalyses'

/** A judged list of its own for each document: which one was read shows. */
const judged = (trick: number): JudgedCard[] => [{ trick } as JudgedCard]
const document = (id: string, version: number | undefined, trick = 1) => ({
  id,
  data: { judged: judged(trick), version },
})

describe('the id of a kept analysis', () => {
  it('says the deal and the version of the method', () => {
    expect(analysisId(3, 2)).toBe('3-v2')
    expect(analysisId(12)).toBe(`12-v${ANALYSIS_VERSION}`)
    expect(parseAnalysisId('3-v2')).toEqual({ deal: 3, version: 2 })
    expect(parseAnalysisId('12-v10')).toEqual({ deal: 12, version: 10 })
  })

  it('is version 1 when it is the bare number of the deal, and only then', () => {
    expect(parseAnalysisId('12')).toEqual({ deal: 12, version: 1 })
    expect(analysisIds(12, 1)).toEqual(['12-v1', '12'])
    expect(analysisIds(12, 2)).toEqual(['12-v2'])
  })

  it('is nothing else', () => {
    for (const id of ['', 'v1', 'x-v1', '1-v', '1-v0', '1-v01', '1-v1-v1', '1234-v1', ' 1'])
      expect(parseAnalysisId(id), id).toBeNull()
  })
})

describe('the analyses kept for a game', () => {
  it('are read under both ids, each with its deal and its version', () => {
    const { analyses, unreadable } = keptAnalyses([
      document('1', 1, 1),
      document('2-v1', 1, 2),
      document('1-v2', 2, 3),
    ])
    expect(analyses).toEqual([
      { deal: 1, version: 1, judged: judged(1) },
      { deal: 2, version: 1, judged: judged(2) },
      { deal: 1, version: 2, judged: judged(3) },
    ])
    expect(unreadable).toEqual([])
  })

  it('count once a deal found under the two ids of version 1', () => {
    const { analyses } = keptAnalyses([document('4', 1, 1), document('4-v1', 1, 2)])
    expect(analyses).toEqual([{ deal: 4, version: 1, judged: judged(1) }])
  })

  it('hand back the documents that cannot be read, instead of dropping them in silence', () => {
    const { analyses, unreadable } = keptAnalyses([
      document('deal-1', 1),
      document('2', 2),
      document('3-v2', 1),
      document('4-v1', undefined),
      { id: '5-v1', data: { version: 1 } },
      document('6-v1', 1),
    ])
    expect(analyses.map((a) => a.deal)).toEqual([6])
    expect(unreadable).toEqual(['deal-1', '2', '3-v2', '4-v1', '5-v1'])
  })

  it('show in the app for the current version alone', () => {
    const other = ANALYSIS_VERSION + 1
    const shown = currentAnalyses([
      document(`7-v${other}`, other, 1),
      document(`7-v${ANALYSIS_VERSION}`, ANALYSIS_VERSION, 2),
      document(`8-v${other}`, other, 3),
    ])
    expect([...shown]).toEqual([[7, judged(2)]])
  })
})
