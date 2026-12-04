// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import type { DecorHome, DecorSource } from '../../firebase/decor'

type Listener = (raw: Record<string, unknown> | null, source: DecorSource) => void
const listeners = new Map<string, Listener>()
const writes: { home: DecorHome; choice: unknown; by: string }[] = []

vi.mock('../../firebase/decor', () => ({
  watchDecor: (home: DecorHome, next: Listener) => {
    const key = `${home.kind}/${home.id}`
    listeners.set(key, next)
    return () => listeners.delete(key)
  },
  writeDecor: async (home: DecorHome, choice: unknown, by: string) => {
    writes.push({ home, choice, by })
  },
}))

// The ambiances' kits load in chunks of their own: none is needed here.
vi.mock('../../decor/ambiances', () => ({ KIT_LOADERS: {} }))

const { useTableDecor, MENTION_MS } = await import('../tableDecor')
const { useDecor } = await import('../decor')
const { useSession } = await import('../session')
const { useEnculette } = await import('../enculette')

const server: DecorSource = { pending: false, fromCache: false }
const cache: DecorSource = { pending: false, fromCache: true }
const foyer = { ambiance: 'foyer', felt: 'green', back: 'matching', by: 'roux' }

/** This screen seated at a coinche game, the listening started. */
async function seated(code = 'ABCD', me = 'benel') {
  const session = useSession()
  session.playerId = me
  session.code = code
  const table = useTableDecor()
  table.start()
  await nextTick()
  return { session, table, decor: useDecor() }
}

describe('the table decor store', () => {
  beforeEach(() => {
    listeners.clear()
    writes.length = 0
    localStorage.clear()
    setActivePinia(createPinia())
  })
  afterEach(() => vi.useRealTimers())

  it('listens to the decor of the game this screen sits at, and shows it', async () => {
    const { decor } = await seated()
    expect([...listeners.keys()]).toEqual(['games/ABCD'])
    listeners.get('games/ABCD')!(foyer, server)
    expect(decor.shown.ambiance).toBe('foyer')
  })

  it('listens to nothing out of any game, and shows Classic', async () => {
    const { session, decor } = await seated()
    listeners.get('games/ABCD')!(foyer, server)
    session.code = null
    await nextTick()
    expect(listeners.size).toBe(0)
    expect(decor.shown.ambiance).toBe('classic')
  })

  it("listens to the enculette's decor when this screen sits at one", async () => {
    await seated()
    const enc = useEnculette()
    enc.playerId = 'benel'
    enc.code = 'NKLT'
    await nextTick()
    expect([...listeners.keys()]).toEqual(['enculettes/NKLT'])
  })

  it('tells who chose what, for a while, only for a change seen after the first answer', async () => {
    vi.useFakeTimers()
    const { table } = await seated()
    const listen = listeners.get('games/ABCD')!
    listen(foyer, cache)
    listen(foyer, server)
    expect(table.mention).toBeNull()
    listen({ ...foyer, ambiance: 'poker' }, server)
    expect(table.mention).toMatchObject({ by: 'roux', what: 'le Poker' })
    vi.advanceTimersByTime(MENTION_MS)
    expect(table.mention).toBeNull()
  })

  it('never tells this screen about its own choice', async () => {
    const { table } = await seated()
    const listen = listeners.get('games/ABCD')!
    listen(null, server)
    listen({ ...foyer, by: 'benel' }, { pending: true, fromCache: false })
    listen({ ...foyer, by: 'benel' }, server)
    expect(table.mention).toBeNull()
  })

  it('keeps the decor from one game to the next until the next one arrives', async () => {
    const { session, decor } = await seated()
    listeners.get('games/ABCD')!(foyer, server)
    session.code = 'EFGH'
    await nextTick()
    listeners.get('games/EFGH')!(null, server)
    expect(decor.shown.ambiance).toBe('foyer')
    listeners.get('games/EFGH')!({ ...foyer, ambiance: 'poker', by: 'benel' }, server)
    expect(decor.shown.ambiance).toBe('poker')
  })

  it('starts from Classic when coming from the home screen', async () => {
    const { session, decor } = await seated()
    listeners.get('games/ABCD')!(foyer, server)
    session.code = null
    await nextTick()
    session.code = 'EFGH'
    await nextTick()
    listeners.get('games/EFGH')!(null, server)
    expect(decor.shown.ambiance).toBe('classic')
  })

  it("writes a choice to the game and to the named table, the decor's other settings kept", async () => {
    const { session, table } = await seated()
    session.tableName = 'potes'
    listeners.get('games/ABCD')!({ ...foyer, back: 'art-deco' }, server)
    await table.choose({ ambiance: 'poker' })
    const choice = { ambiance: 'poker', felt: 'green', edge: null, deck: 'classic', back: 'art-deco' }
    expect(writes).toEqual([
      { home: { kind: 'games', id: 'ABCD' }, choice, by: 'benel' },
      { home: { kind: 'tables', id: 'potes' }, choice, by: 'benel' },
    ])
  })

  it('without the listening (the showcase), a choice only changes this screen', async () => {
    const session = useSession()
    session.playerId = 'benel'
    session.code = 'VITR'
    const table = useTableDecor()
    await table.choose({ ambiance: 'foyer' })
    expect(writes).toEqual([])
    expect(listeners.size).toBe(0)
    expect(useDecor().shown.ambiance).toBe('foyer')
  })
})
