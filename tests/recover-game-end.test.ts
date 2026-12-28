/**
 * A last deal counted without the end of the game: the phone that closed it wrote the count
 * to the journal, then vanished before the write that ends the game. The journal says the
 * target is passed, the game document still says « playing » with the scores of the deal
 * before. Any seated player ends it.
 * Run: npm run test:rules
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getDoc, updateDoc } from 'firebase/firestore'
import {
  appendEvent,
  archiveRef,
  createGame,
  deal,
  gameRef,
  placeBid,
  readEvents,
  recoverDeal,
  signIn,
  takeSeat,
  type GameDoc,
} from '../src/firebase/game'
import { mainClient } from '../src/firebase/app'
import { currentBidder, outcome } from '../src/game/bidding'
import { biddingFromEvents } from '../src/game/replay'
import { DEFAULT_SEATING, PLAYER_IDS, type PlayerId, teamOfPlayer } from '../src/game/players'
import { useSession } from '../src/stores/session'

const TARGET = 500
const BID = 170

const gameOf = async (code: string): Promise<GameDoc> => (await getDoc(gameRef(code))).data() as GameDoc

/** A blitz table of four, one account holding every seat, as in the other emulator tests. */
async function table(): Promise<string> {
  const code = await createGame('benel', DEFAULT_SEATING, undefined, mainClient, {
    target: TARGET,
    blitz: true,
  })
  for (const p of PLAYER_IDS.filter((p) => p !== 'benel')) await takeSeat(code, p)
  return code
}

/**
 * Deals, then lets the first player of team 0 take at 170, the others passing. In blitz an
 * uncoinched contract is counted without being played. With `closing` false the last pass
 * is left unsaid: the bidding stays open, one pass short of its contract.
 */
async function bidDeal(code: string, closing = true): Promise<PlayerId> {
  await deal(code)
  const dealer = (await gameOf(code)).dealer
  let taken = false
  for (;;) {
    const state = biddingFromEvents(await readEvents(code), dealer, DEFAULT_SEATING)
    const player = currentBidder(state)!
    const last = taken && state.entries.slice(-2).every((e) => e.kind === 'pass') && state.entries.length > 2
    if (last && !closing) return player
    if (!taken && teamOfPlayer(player, DEFAULT_SEATING) === 0) {
      await placeBid(code, { kind: 'contract', player, value: BID, suit: 'h' })
      taken = true
    } else {
      await placeBid(code, { kind: 'pass', player })
    }
    if (last) return player
  }
}

/**
 * The closing pass and the count of the deal as the vanished phone left them: the pass, the
 * contract and the « playing » phase, the count in the journal, and nothing after.
 */
async function countWithoutEnding(code: string, lastSpeaker: PlayerId): Promise<void> {
  const g = await gameOf(code)
  await appendEvent(code, {
    type: 'bid',
    player: lastSpeaker,
    round: 1,
    entry: { kind: 'pass', player: lastSpeaker },
  })
  const result = outcome(biddingFromEvents(await readEvents(code), g.dealer, DEFAULT_SEATING))
  if (result.status !== 'contract') throw new Error('the bidding should be closed')
  const seq = await appendEvent(code, {
    type: 'contract_set',
    taker: result.taker,
    value: result.value,
    trump: result.trump,
    declaration: result.declaration,
    multiplier: result.multiplier,
    capot: result.capot,
    generale: result.generale,
  })
  // The rules want a journal number on each write of the game document.
  await updateDoc(gameRef(code), { eventSeq: seq + 1, phase: 'playing' })
  await appendEvent(code, {
    type: 'deal_done',
    dealNumber: g.dealNumber,
    status: 'made',
    cardPoints: [0, 0],
    compared: [0, 0],
    scores: [BID, 0],
    beloteDeclaredBy: null,
    beloteForgottenBy: null,
    shameStar: null,
    blitz: true,
  })
}

beforeAll(async () => {
  await signIn()
}, 30_000)

describe('last deal counted, end of game never written', () => {
  let code: string

  beforeAll(async () => {
    code = await table()
    await bidDeal(code)
    await bidDeal(code)
    await countWithoutEnding(code, await bidDeal(code, false))
  }, 60_000)

  it('stays « playing », with the scores of the deal before', async () => {
    const game = await gameOf(code)
    expect(game.phase).toBe('playing')
    expect(game.scores).toEqual([2 * BID, 0])
    const events = await readEvents(code)
    expect(events.filter((e) => e.type === 'deal_done')).toHaveLength(3)
    expect(events.some((e) => e.type === 'game_over')).toBe(false)
    expect((await getDoc(archiveRef(code))).exists()).toBe(false)
  })

  it('the four phones recover it together: one end of game, the scores of the journal', async () => {
    const results = await Promise.all(PLAYER_IDS.map(() => recoverDeal(code)))
    expect(results.filter(Boolean)).toHaveLength(1)

    const over = (await readEvents(code)).filter((e) => e.type === 'game_over')
    expect(over).toHaveLength(1)
    expect(over[0]).toMatchObject({ scores: [3 * BID, 0], winner: 0, deals: 3 })
    const game = await gameOf(code)
    expect(game.phase).toBe('finished')
    expect(game.scores).toEqual([3 * BID, 0])
  }, 30_000)

  it('its archive is written, with the same scores', async () => {
    const archive = (await getDoc(archiveRef(code))).data()
    expect(archive).toMatchObject({ code, scores: [3 * BID, 0], winner: 0, deals: 3, target: TARGET })
  })

  it('once ended, a recovery does nothing', async () => {
    const before = (await readEvents(code)).length
    expect(await recoverDeal(code)).toBe(false)
    expect(await readEvents(code)).toHaveLength(before)
  })
})

describe('deal counted below the target, document not yet moved', () => {
  it('is left alone: the game is not over', async () => {
    const code = await table()
    await countWithoutEnding(code, await bidDeal(code, false))
    expect((await gameOf(code)).phase).toBe('playing')

    expect(await recoverDeal(code)).toBe(false)
    expect((await readEvents(code)).some((e) => e.type === 'game_over')).toBe(false)
    expect((await gameOf(code)).phase).toBe('playing')
  }, 30_000)
})

describe('a seated table left on such a deal', () => {
  let session: ReturnType<typeof useSession>

  beforeAll(() => {
    setActivePinia(createPinia())
    session = useSession()
  })
  afterAll(() => session.leave())

  it('ends the game by itself after a few seconds', async () => {
    const code = await table()
    await bidDeal(code)
    await bidDeal(code)
    await countWithoutEnding(code, await bidDeal(code, false))
    // The phone of a seated player, open on the game: nobody touches anything.
    await session.join(code, 'benel')
    expect(session.game?.phase ?? 'playing').toBe('playing')

    // The store waits 4 to 5.5 seconds before it takes the closing phone for lost.
    await vi.waitFor(() => expect(session.game?.phase).toBe('finished'), { timeout: 12_000, interval: 100 })
    expect((await readEvents(code)).filter((e) => e.type === 'game_over')).toHaveLength(1)
    await vi.waitFor(async () => expect((await getDoc(archiveRef(code))).exists()).toBe(true), {
      timeout: 5000,
      interval: 200,
    })
  }, 60_000)
})
