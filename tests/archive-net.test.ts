/**
 * The archive safety net of the session store, across « Rejouer »: every game of an evening
 * whose archive was never written gets it from a seated player, the first game and the
 * following ones alike. Runs the real store against the emulator.
 * Run: npm run test:rules
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getDoc, updateDoc } from 'firebase/firestore'
import { archiveRef, deal, gameRef, setOptions, signIn, takeSeat, type GameDoc } from '../src/firebase/game'
import { PLAYER_IDS } from '../src/game/players'
import { useSession } from '../src/stores/session'

/** Every check the net made, in order: the game, and whether its archive was missing. */
const checks = vi.hoisted(() => [] as { code: string; wrote: Promise<boolean> }[])
// The real module, the net's only call noted on its way through.
vi.mock('../src/firebase/game', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/firebase/game')>()
  const recoverArchive: typeof real.recoverArchive = (code, ...rest) => {
    const wrote = real.recoverArchive(code, ...rest)
    checks.push({ code, wrote })
    return wrote
  }
  return { ...real, recoverArchive }
})

const ME = 'benel'
const OTHERS = PLAYER_IDS.filter((p) => p !== ME)
/** The net waits 8 to 12 seconds after it sees a game finished. */
const NET_MAX_MS = 12_000
const NET_MS = 20_000

let session: ReturnType<typeof useSession>

/**
 * Deals once, then ends the game without its archive, as when the phone that lays the last
 * card vanishes right after the end. The rules want a journal number on each write and a
 * target passed: at 500, one deal can pass it.
 */
async function endWithoutArchive(code: string): Promise<void> {
  await deal(code)
  const g = (await getDoc(gameRef(code))).data() as GameDoc
  await updateDoc(gameRef(code), { eventSeq: g.eventSeq + 1, phase: 'finished', scores: [510, 0] })
}

const sees = (what: () => boolean): Promise<void> =>
  vi.waitFor(() => expect(what()).toBe(true), { timeout: 10_000, interval: 50 })

const archived = (code: string): Promise<void> =>
  vi.waitFor(async () => expect((await getDoc(archiveRef(code))).exists()).toBe(true), {
    timeout: NET_MS,
    interval: 500,
  })

/** What the net's checks of one game found, in the order it made them. */
const checksOf = (code: string): Promise<boolean[]> =>
  Promise.all(checks.filter((c) => c.code === code).map((c) => c.wrote))

beforeAll(async () => {
  setActivePinia(createPinia())
  await signIn()
  session = useSession()
  await session.create(ME)
  const first = session.code!
  // One account holds the four seats, as in the other emulator tests.
  for (const p of OTHERS) await takeSeat(first, p)
  await setOptions(first, { target: 500 })
}, 30_000)

afterAll(() => session.leave())

describe('archive safety net across « Rejouer »', () => {
  let first: string
  let second: string

  it('the first game ends without its archive, and the table replays', async () => {
    first = session.code!
    await endWithoutArchive(first)
    await sees(() => session.game?.phase === 'finished')

    await session.replay()
    second = session.code!
    expect(second).not.toBe(first)
    await sees(() => session.game?.phase === 'lobby')
  }, 30_000)

  it('the second game ends without its archive too: the net writes it', async () => {
    for (const p of OTHERS) await takeSeat(second, p)
    // A game lasts longer than the net's delay: nothing armed while the table was moving
    // from the finished game to this one can still be pending when it ends.
    await new Promise((r) => setTimeout(r, NET_MAX_MS + 1000))
    await endWithoutArchive(second)
    await sees(() => session.game?.phase === 'finished')
    expect((await getDoc(archiveRef(second))).exists()).toBe(false)

    await archived(second)
    // The check that found the game finished is the one that wrote its archive.
    expect(await checksOf(second)).toContain(true)
    expect((await getDoc(archiveRef(second))).data()).toMatchObject({ code: second, evening: first })
  }, 60_000)

  it('the first game got its archive as well, though the table had left it', async () => {
    await archived(first)
    expect(await checksOf(first)).toEqual([true])
  }, 30_000)
})
