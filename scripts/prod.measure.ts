/**
 * Measures what the statistics and the card-by-card analysis rest on, over the whole
 * database, **without writing anything there**: whether the odds the analysis shows match
 * the contracts that were made, which archives were written late or lack a field, which
 * games never got their end or their archive, and how many deals the analysis would have to
 * judge again. `scripts/__tests__/readOnly.test.ts` checks that no write is named here.
 *
 * The result goes to the screen and to `prod-measures-<date>.json` (ignored by git: real
 * games), in the folder it runs from. How to read it: docs/MODELE-DONNEES.md.
 *
 * Real database, from Google Cloud Shell (signed in to the project's account, no key):
 *   git clone https://github.com/romainfjgaspard/coinche && cd coinche && npm ci
 *   npm run measure:prod
 * Emulator (npm run emu, with games in it):
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 PROJECT=demo-coinche npm run measure:prod
 */
import { writeFileSync } from 'node:fs'
import { describe, it } from 'vitest'
import type { Archive } from '../src/game/archive'
import { type Calibration, type CalibrationRow, EARLY_TRICKS, calibrate } from '../src/game/calibration'
import type { JudgedCard } from '../src/game/cardAnalysis'
import {
  analyzableCount,
  countByVersion,
  finishedUnarchived,
  isStuckOverTarget,
  lateArchives,
  missingFields,
} from '../src/game/dataChecks'
import type { GameEvent } from '../src/game/events'
import { type AnalysisDocument, type KeptAnalysis, keptAnalyses } from '../src/game/keptAnalyses'
import type { Seating } from '../src/game/players'
import { withoutUndone } from '../src/game/replay'
import { deals } from '../src/game/stats'
import { EMULATOR, PROJECT, readAll, readEvents } from './firestoreReads'

/** Games read at the same time: more would only pile up requests that Cloud Shell drops. */
const LANES = 4

/** Seconds to analyse one deal on one device at 40 samples: a ten-deal game takes one to two minutes. */
const DEAL_SECONDS = [6, 12]
const SAMPLES_NOW = 40
const SAMPLES_NEXT = 100

interface GameRead {
  code: string
  phase: string
  target?: number
  seating: Seating | null
  events: GameEvent[]
  analyses: KeptAnalysis[]
  /** Documents that are not a readable analysis: their paths, so that none is left out in silence */
  unreadable: string[]
}

/** A finished deal with its kept analysis, and what became of its contract. */
interface MeasuredDeal {
  code: string
  deal: number
  version: number
  judged: JudgedCard[]
  taker: string
  seating: Seating
  made: boolean
  beloteForgotten: boolean
}

type StoredGame = Pick<GameRead, 'phase' | 'target' | 'seating'> & { dealNumber: number }

/** The games dealt at least once: their analyses, and their journal when a measure needs it. */
async function readGames(): Promise<GameRead[]> {
  const waiting = (await readAll<StoredGame>('games')).filter((g) => g.data.dealNumber > 0)
  console.log(`${waiting.length} parties commencées à lire…`)
  const read: GameRead[] = []
  const lane = async (): Promise<void> => {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      const { id: code, data } = next
      const path = `games/${code}/analyses`
      const { analyses, unreadable } = keptAnalyses(await readAll<AnalysisDocument['data']>(path))
      const needed = data.phase === 'finished' || data.phase === 'playing' || analyses.length > 0
      const events = needed ? withoutUndone(await readEvents(code)) : []
      read.push({
        code,
        phase: data.phase,
        target: data.target,
        seating: data.seating,
        events,
        analyses,
        unreadable: unreadable.map((id) => `${path}/${id}`),
      })
    }
  }
  await Promise.all(Array.from({ length: LANES }, lane))
  return read.sort((a, b) => a.code.localeCompare(b.code))
}

/** The analysed deals that were played to their count: a deal still being played has no outcome. */
function measuredDeals(game: GameRead): MeasuredDeal[] {
  const { code, seating, events, analyses } = game
  if (!seating) return []
  const summaries = deals(events, seating)
  return analyses.flatMap(({ deal, version, judged }) => {
    const d = summaries.find((s) => s.dealNumber === deal)
    if (!d?.taker || d.status === null || judged.length === 0) return []
    const beloteForgotten = d.beloteForgottenBy !== null
    return [
      { code, deal, version, judged, taker: d.taker, seating, made: d.status !== 'down', beloteForgotten },
    ]
  })
}

const one = (n: number): string =>
  n.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** Aligned columns: the first one to the left, the figures to the right. */
function table(head: string[], rows: string[][]): string {
  const widths = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)))
  const line = (cells: string[]) =>
    '  ' + cells.map((c, i) => (i === 0 ? c.padEnd(widths[i]) : c.padStart(widths[i]))).join('   ')
  return [line(head), line(widths.map((w) => '-'.repeat(w))), ...rows.map(line)].join('\n')
}

const JUDGE_NAMES = { all: 'tous', taker: 'preneur', partner: 'partenaire', defence: 'défense' }
const FIGURES = ['cartes', 'donnes', 'chances affichées', 'contrats passés', 'écart', 'marge']
const figures = (r: CalibrationRow): string[] => [
  String(r.cards),
  String(r.deals),
  `${one(r.shown)} %`,
  `${one(r.made)} %`,
  `${r.gap > 0 ? '+' : ''}${one(r.gap)}`,
  r.margin === null ? '-' : `± ${one(r.margin)}`,
]

const trickTable = (c: Calibration): string =>
  table(
    ['pli', ...FIGURES],
    c.byTrick.map((r) => [`${r.trick} ${JUDGE_NAMES[r.judge]}`, ...figures(r)]),
  )

const oddsTable = (c: Calibration): string =>
  table(
    ['chances', ...FIGURES],
    c.byOdds.map((r) => [`${r.from} à ${r.to} %`, ...figures(r)]),
  )

const listed = (codes: string[]): string => (codes.length ? `${codes.length} (${codes.join(', ')})` : '0')
const when = (ms: number): string => new Date(ms).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })
const minutes = (count: number, seconds: number): number =>
  Math.round((count * seconds * SAMPLES_NEXT) / SAMPLES_NOW / 60)

function measure(archives: Archive[], games: GameRead[], summaries: { version?: number }[]) {
  const analysed = games.flatMap(measuredDeals)
  const versions = [...new Set(analysed.map((d) => d.version))].sort((a, b) => a - b)
  return {
    calibration: versions.map((version) => {
      const ofVersion = analysed.filter((d) => d.version === version)
      const clean = ofVersion.filter((d) => !d.beloteForgotten)
      const forgotten = ofVersion.filter((d) => d.beloteForgotten)
      return {
        version,
        deals: clean.length,
        ...calibrate(clean),
        beloteForgotten: { deals: forgotten.length, ...calibrate(forgotten) },
      }
    }),
    archives: { total: archives.length, ...lateArchives(archives), missing: missingFields(archives) },
    games: {
      started: games.length,
      finished: games.filter((g) => g.phase === 'finished').length,
      stuckOverTarget: games.filter((g) => isStuckOverTarget(g, g.events)).map((g) => g.code),
      withoutArchive: finishedUnarchived(games, archives),
    },
    analysis: {
      analysesByVersion: countByVersion(games.flatMap((g) => g.analyses)),
      unreadable: games.flatMap((g) => g.unreadable),
      summariesByVersion: countByVersion(summaries),
      toAnalyse: analyzableCount(
        games.flatMap(({ phase, seating, events }) =>
          phase === 'finished' && seating ? [{ seating, events }] : [],
        ),
      ),
    },
    // Each judged card behind the calibration, so that another cut needs no second reading.
    cards: analysed.map((d) => ({
      code: d.code,
      deal: d.deal,
      version: d.version,
      made: d.made,
      beloteForgotten: d.beloteForgotten,
      taker: d.taker,
      judged: d.judged
        .filter((c) => c.quality !== 'forced')
        .map((c) => ({ trick: c.trick, player: c.player, odds: c.oddsAfter })),
    })),
  }
}

function report(m: ReturnType<typeof measure>): string {
  const out: string[] = []
  const versions = (counts: Record<string, number>): string =>
    Object.entries(counts)
      .map(([v, n]) => `version ${v} : ${n}`)
      .join(', ') || 'aucun'

  if (!m.calibration.length) out.push('CALIBRATION : aucune analyse gardée sur une donne finie.')
  for (const c of m.calibration) {
    const first = c.byTrick.find((r) => r.trick === 1 && r.judge === 'all')
    out.push(
      `CALIBRATION, version ${c.version} : ${c.deals} donnes analysées, sans belote oubliée`,
      ...(first
        ? [
            `Au premier pli : écart de ${one(first.gap)} points${first.margin === null ? '' : `, à ${one(first.margin)} près`}.`,
          ]
        : []),
      '',
      trickTable(c),
      '',
      `Plis 1 à ${EARLY_TRICKS}, selon les chances affichées`,
      '',
      oddsTable(c),
      '',
      `À part, ${c.beloteForgotten.deals} donnes où le camp du preneur a oublié sa belote`,
    )
    if (c.beloteForgotten.deals)
      out.push(
        '',
        trickTable({
          ...c.beloteForgotten,
          byTrick: c.beloteForgotten.byTrick.filter((r) => r.judge === 'all'),
        }),
      )
    out.push('')
  }

  const { missing, late, unknown, total } = m.archives
  out.push(
    `ARCHIVES : ${total}`,
    `  écrites plus d'une minute après la fin de la partie : ${late.length}`,
    ...late.map(
      (a) => `    ${a.code}, finie le ${when(a.endedAt)}, écrite ${one(a.delay / 60_000)} min après`,
    ),
    `  sans l'heure de fin, donc impossibles à dire : ${listed(unknown)}`,
    `  sans coinchesWon : ${listed(missing.coinchesWon)}`,
    `  sans desperateCoinches : ${listed(missing.desperateCoinches)}`,
    `  sans surcoinches : ${listed(missing.surcoinches)}`,
    `  sans résumé des donnes : ${listed(missing.dealLog)}`,
    `  sans plis : ${listed(missing.tricks)}`,
    `  à part, ni surcoinches ni résumé des donnes : ${listed(missing.mixedCoinches)}`,
    '',
    `PARTIES : ${m.games.started} commencées, dont ${m.games.finished} finies`,
    `  encore en jeu alors que le journal dépasse l'objectif : ${listed(m.games.stuckOverTarget)}`,
    `  finies sans archive : ${listed(m.games.withoutArchive)}`,
    '',
    'ANALYSES',
    `  analyses gardées, une par donne : ${versions(m.analysis.analysesByVersion)}`,
    `  documents illisibles, comptés nulle part : ${listed(m.analysis.unreadable)}`,
    `  bilans gardés, un par partie : ${versions(m.analysis.summariesByVersion)}`,
  )
  const { all, core } = m.analysis.toAnalyse
  for (const [who, w] of [
    ['toutes les parties finies', all],
    ['parties de la core team', core],
  ] as const)
    out.push(
      `  donnes analysables, ${who} : ${w.deals} en ${w.games} parties, ` +
        `soit ${minutes(w.deals, DEAL_SECONDS[0])} à ${minutes(w.deals, DEAL_SECONDS[1])} min à ${SAMPLES_NEXT} tirages`,
    )
  return out.join('\n')
}

describe('mesures en lecture seule', () => {
  it(
    PROJECT + (EMULATOR ? ' (émulateur)' : ''),
    async () => {
      console.log(
        `Projet ${PROJECT}${EMULATOR ? ' (émulateur)' : ''} : LECTURE SEULE, rien ne sera écrit en base`,
      )
      const [archives, summaries, games] = await Promise.all([
        readAll<Archive>('archives'),
        readAll<{ version?: number }>('analysisSummaries'),
        readGames(),
      ])
      const measures = measure(
        archives.map((a) => a.data),
        games,
        summaries.map((s) => s.data),
      )
      console.log(report(measures))
      const now = new Date().toISOString()
      const file = `prod-measures-${now.replace(/[:.]/g, '-')}.json`
      writeFileSync(file, JSON.stringify({ project: PROJECT, at: now, ...measures }, null, 1))
      console.log(`Tout est aussi dans ${file}`)
    },
    30 * 60 * 1000,
  )
})
