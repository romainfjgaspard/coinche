/**
 * The analyses as the database keeps them, one document per deal and per version of the
 * method: `games/{code}/analyses/{deal}-v{version}`. An analysis of version 1 may also be
 * under the bare number of its deal.
 *
 * Pure: no Firestore. The app and the scripts that measure the database read the ids here.
 */
import { ANALYSIS_VERSION } from './analysisMethod'
import type { JudgedCard } from './cardAnalysis'

/** The only version found under the bare number of the deal. */
const BARE_ID_VERSION = 1

/** The id an analysis is written under. */
export const analysisId = (deal: number, version = ANALYSIS_VERSION): string => `${deal}-v${version}`

/** Every id the analysis of a deal may be kept under, the one it is written under first. */
export const analysisIds = (deal: number, version = ANALYSIS_VERSION): string[] => [
  analysisId(deal, version),
  ...(version === BARE_ID_VERSION ? [String(deal)] : []),
]

/** What an id says: the deal judged, and the version of the method. Null for any other id. */
export function parseAnalysisId(id: string): { deal: number; version: number } | null {
  const parts = /^(\d{1,3})(?:-v([1-9]\d*))?$/.exec(id)
  return parts && { deal: Number(parts[1]), version: Number(parts[2] ?? BARE_ID_VERSION) }
}

/** A document of the `analyses` collection. */
export interface AnalysisDocument {
  id: string
  data: { judged?: JudgedCard[]; version?: number }
}

export interface KeptAnalysis {
  deal: number
  version: number
  judged: JudgedCard[]
}

/**
 * The analyses of a game, one per deal and per version. A document whose id cannot be read,
 * whose version is not the one of its id or that holds no judged card list is not dropped in
 * silence: its id is handed back in `unreadable`.
 */
export function keptAnalyses(documents: AnalysisDocument[]): {
  analyses: KeptAnalysis[]
  unreadable: string[]
} {
  const analyses = new Map<string, KeptAnalysis>()
  const unreadable: string[] = []
  for (const { id, data } of documents) {
    const named = parseAnalysisId(id)
    if (!named || data.version !== named.version || !Array.isArray(data.judged)) {
      unreadable.push(id)
      continue
    }
    const key = analysisId(named.deal, named.version)
    if (!analyses.has(key)) analyses.set(key, { ...named, judged: data.judged })
  }
  return { analyses: [...analyses.values()], unreadable }
}

/** The analyses of the current version of the method, by deal number. */
export const currentAnalyses = (documents: AnalysisDocument[]): Map<number, JudgedCard[]> =>
  new Map(
    keptAnalyses(documents)
      .analyses.filter((a) => a.version === ANALYSIS_VERSION)
      .map((a) => [a.deal, a.judged]),
  )
