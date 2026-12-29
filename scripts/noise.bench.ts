/**
 * How much of a judgement is luck: the same deals analysed with two seeds, that is with two
 * draws of the hidden hands, and the share of the cards that keep their quality from one to
 * the other. The two would always agree with endless draws.
 *
 * Launch: npm run analysis:noise, with DEALS for the number of deals (4), SAMPLES for the
 * layouts per card (those of the app), and SHARD for a share of the cards, `i/n`: a deal
 * takes minutes of a core, so run several shares at once and add their lines up:
 *
 *   for i in $(seq 0 11); do SHARD=$i/12 DEALS=24 npm run analysis:noise & done; wait
 */
import { describe, it } from 'vitest'
import { SAMPLES } from '../src/game/analysisMethod'
import { analyzeCards } from '../src/game/cardAnalysis'
import { DEFAULT_SEATING as SEATING } from '../src/game/players'
import { reviewDeal } from '../src/game/review'
import { simulateDeals } from '../src/game/__tests__/simulatedDeals'

const DEALS = Number(process.env.DEALS ?? 4)
const LAYOUTS = Number(process.env.SAMPLES ?? SAMPLES)
const [SHARD, SHARDS] = (process.env.SHARD ?? '0/1').split('/').map(Number)

const isRight = (quality: string): boolean => quality === 'best' || quality === 'good'

describe('le bruit du jugement', () => {
  it('deux graines, mêmes cartes', () => {
    let judged = 0
    let sameQuality = 0
    let sameSide = 0
    simulateDeals(DEALS).forEach(({ events }, d) => {
      const deal = reviewDeal(events, 1, SEATING)!
      const only = [...Array(32).keys()].filter((card) => (d + card) % SHARDS === SHARD)
      const [a, b] = [1, 2].map((seed) => analyzeCards(deal, SEATING, { samples: LAYOUTS, seed, only }))
      a.forEach((card, i) => {
        if (card.quality === 'forced') return
        judged += 1
        if (card.quality === b[i].quality) sameQuality += 1
        if (isRight(card.quality) === isRight(b[i].quality)) sameSide += 1
      })
    })
    console.log(
      `${LAYOUTS} tirages, part ${SHARD}/${SHARDS} de ${DEALS} donnes : ${judged} cartes jugées, ` +
        `${sameQuality} de même catégorie, ${sameSide} du même côté juste ou pas juste`,
    )
  }, 0)
})
