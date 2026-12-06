import { describe, expect, it } from 'vitest'
import { AMBIANCE_VOLUME, RAIN_VOLUME, createSoundManager } from '../soundManager'
import { SOUNDS, readSoundSettings } from '../sounds'
import { impactsOf } from '../../decor/strike'

/** A page that only knows its listeners and whether it is shown. */
class FakePage {
  visibilityState: 'visible' | 'hidden' = 'visible'
  listeners = new Map<string, Set<() => void>>()
  addEventListener(type: string, fn: () => void) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set())
    this.listeners.get(type)!.add(fn)
  }
  removeEventListener(type: string, fn: () => void) {
    this.listeners.get(type)?.delete(fn)
  }
  fire(type: string) {
    for (const fn of [...(this.listeners.get(type) ?? [])]) fn()
  }
  hide() {
    this.visibilityState = 'hidden'
    this.fire('visibilitychange')
  }
  show() {
    this.visibilityState = 'visible'
    this.fire('visibilitychange')
  }
}

interface Played {
  url: string
  at: number
  loop: boolean
  volume: number
  stopped: boolean
}

/** An audio context that records what it is asked to play. */
class FakeContext {
  currentTime = 10
  state: 'running' | 'suspended' = 'running'
  destination = {}
  played: Played[] = []
  createGain() {
    return { gain: { value: 1 }, connect: (to: unknown) => to }
  }
  createBufferSource() {
    const played = this.played
    const source = {
      buffer: null as { url: string } | null,
      loop: false,
      gain: null as { gain: { value: number } } | null,
      entry: null as Played | null,
      connect(gain: { gain: { value: number } }) {
        source.gain = gain
        return gain
      },
      start(at = 0) {
        source.entry = {
          url: source.buffer!.url,
          at,
          loop: source.loop,
          volume: source.gain!.gain.value,
          stopped: false,
        }
        played.push(source.entry)
      },
      stop() {
        if (source.entry) source.entry.stopped = true
      },
    }
    return source
  }
  decodeAudioData(data: ArrayBuffer) {
    return Promise.resolve({ url: new TextDecoder().decode(data) })
  }
  suspend() {
    this.state = 'suspended'
    return Promise.resolve()
  }
  resume() {
    this.state = 'running'
    return Promise.resolve()
  }
}

function setUp() {
  const page = new FakePage()
  const contexts: FakeContext[] = []
  const loaded: string[] = []
  const manager = createSoundManager({
    createContext: () => {
      const c = new FakeContext()
      contexts.push(c)
      return c as unknown as AudioContext
    },
    load: (url) => {
      loaded.push(url)
      return Promise.resolve(new TextEncoder().encode(url).buffer as ArrayBuffer)
    },
    page,
    base: '/s/',
  })
  const ctx = () => contexts[0]
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
  return { page, contexts, loaded, manager, ctx, settle }
}

describe('readSoundSettings', () => {
  it('strikes on and the ambiance off, by default or when the stored value is unreadable', () => {
    expect(readSoundSettings(null)).toEqual({ hits: true, ambiance: false })
    expect(readSoundSettings('{oops')).toEqual({ hits: true, ambiance: false })
    expect(readSoundSettings('{"hits":"yes"}')).toEqual({ hits: true, ambiance: false })
  })

  it('reads back what the device chose', () => {
    expect(readSoundSettings('{"hits":false,"ambiance":true}')).toEqual({ hits: false, ambiance: true })
  })
})

describe('SOUNDS', () => {
  it('gives a strike and a loop to each ambiance drawn, and nothing to the others', () => {
    for (const id of ['classic', 'poker', 'foyer', 'neon', 'jungle'] as const) {
      expect(SOUNDS[id]?.hit).toMatch(/\.mp3$/)
      expect(SOUNDS[id]?.loop).toMatch(/\.mp3$/)
    }
    expect(SOUNDS.grandma).toBeUndefined()
  })

  it("gives the Jungle its shower, heard over its loop, and the parrot's cry in its strike", () => {
    expect(SOUNDS.jungle).toEqual({ hit: 'jungle-hit.mp3', loop: 'jungle-loop.mp3', rain: 'jungle-rain.mp3' })
    for (const id of ['classic', 'poker', 'foyer', 'neon'] as const) expect(SOUNDS[id]?.rain).toBeUndefined()
  })
})

describe('createSoundManager', () => {
  it('neither makes a sound nor loads anything before the first gesture on the page', async () => {
    const { manager, contexts, loaded, settle } = setUp()
    manager.set({ ambiance: 'poker', hits: true, loop: true })
    manager.strike('coinche')
    await settle()
    expect(contexts).toHaveLength(0)
    expect(loaded).toEqual([])
  })

  it('wakes at the first gesture: loads the strike of the ambiance, and its loop when it is on', async () => {
    const { manager, page, loaded, ctx, settle } = setUp()
    manager.set({ ambiance: 'poker', hits: true, loop: true })
    page.fire('pointerdown')
    await settle()
    expect(loaded).toEqual(['/s/poker-hit.mp3', '/s/poker-loop.mp3'])
    expect(ctx().played).toEqual([
      { url: '/s/poker-loop.mp3', at: 0, loop: true, volume: AMBIANCE_VOLUME, stopped: false },
    ])
  })

  it('leaves the loop unloaded while the ambiance is off, and the strike while the strikes are', async () => {
    const { manager, page, loaded, settle } = setUp()
    manager.set({ ambiance: 'foyer', hits: false, loop: false })
    page.fire('keydown')
    await settle()
    expect(loaded).toEqual([])
    manager.set({ ambiance: 'foyer', hits: false, loop: true })
    await settle()
    expect(loaded).toEqual(['/s/foyer-loop.mp3'])
  })

  it('strikes once at the impact of a coinche, twice and louder at those of a surcoinche', async () => {
    const { manager, page, ctx, settle } = setUp()
    manager.set({ ambiance: 'foyer', hits: true, loop: false })
    page.fire('pointerdown')
    await settle()
    manager.strike('coinche')
    await settle()
    const [coinche] = impactsOf('coinche')
    expect(ctx().played.map((p) => [p.url, p.at])).toEqual([['/s/foyer-hit.mp3', 10 + coinche / 1000]])
    manager.strike('surcoinche')
    await settle()
    const sur = ctx().played.slice(1)
    expect(sur.map((p) => p.at)).toEqual(impactsOf('surcoinche').map((ms) => 10 + ms / 1000))
    expect(sur[0].volume).toBeGreaterThan(ctx().played[0].volume)
  })

  it('keeps quiet when the strikes are off', async () => {
    const { manager, page, ctx, settle } = setUp()
    manager.set({ ambiance: 'classic', hits: false, loop: false })
    page.fire('pointerdown')
    manager.strike('coinche')
    await settle()
    expect(ctx().played).toEqual([])
  })

  it('pauses everything while the tab is in the background, and takes up again when it is back', async () => {
    const { manager, page, ctx, settle } = setUp()
    manager.set({ ambiance: 'poker', hits: true, loop: true })
    page.fire('pointerdown')
    await settle()
    page.hide()
    expect(ctx().state).toBe('suspended')
    manager.strike('coinche')
    await settle()
    expect(ctx().played.filter((p) => !p.loop)).toEqual([])
    page.show()
    expect(ctx().state).toBe('running')
  })

  it('lays the shower over the loop while it rains, and stops it when the rain does', async () => {
    const { manager, page, ctx, settle } = setUp()
    manager.set({ ambiance: 'jungle', hits: false, loop: true, rain: false })
    page.fire('pointerdown')
    await settle()
    manager.set({ ambiance: 'jungle', hits: false, loop: true, rain: true })
    await settle()
    expect(ctx().played.map((p) => [p.url, p.loop, p.volume, p.stopped])).toEqual([
      ['/s/jungle-loop.mp3', true, AMBIANCE_VOLUME, false],
      ['/s/jungle-rain.mp3', true, RAIN_VOLUME, false],
    ])
    manager.set({ ambiance: 'jungle', hits: false, loop: true, rain: false })
    await settle()
    expect(ctx().played.map((p) => p.stopped)).toEqual([false, true])
  })

  it('never plays the shower with the ambiance off, nor where it does not rain', async () => {
    const { manager, page, ctx, loaded, settle } = setUp()
    manager.set({ ambiance: 'jungle', hits: false, loop: false, rain: true })
    page.fire('pointerdown')
    await settle()
    manager.set({ ambiance: 'foyer', hits: false, loop: true, rain: true })
    await settle()
    expect(ctx().played.map((p) => p.url)).toEqual(['/s/foyer-loop.mp3'])
    expect(loaded).not.toContain('/s/jungle-rain.mp3')
  })

  it('changes the loop with the ambiance, and stops it when the ambiance is turned off', async () => {
    const { manager, page, ctx, settle } = setUp()
    manager.set({ ambiance: 'poker', hits: true, loop: true })
    page.fire('pointerdown')
    await settle()
    manager.set({ ambiance: 'foyer', hits: true, loop: true })
    await settle()
    expect(ctx().played.map((p) => [p.url, p.stopped])).toEqual([
      ['/s/poker-loop.mp3', true],
      ['/s/foyer-loop.mp3', false],
    ])
    manager.set({ ambiance: 'foyer', hits: true, loop: false })
    expect(ctx().played[1].stopped).toBe(true)
  })

  it('plays a cue of the ambiance at once, loaded with its strike, and keeps quiet with the strikes', async () => {
    const { manager, page, ctx, loaded, settle } = setUp()
    manager.set({ ambiance: 'neon', hits: true, loop: false })
    page.fire('pointerdown')
    await settle()
    expect(loaded).toEqual(['/s/neon-hit.mp3', '/s/neon-life.mp3'])
    manager.cue('life')
    await settle()
    expect(ctx().played.map((p) => [p.url, p.at, p.loop])).toEqual([['/s/neon-life.mp3', 10, false]])
    manager.set({ ambiance: 'neon', hits: false, loop: false })
    manager.cue('life')
    await settle()
    expect(ctx().played).toHaveLength(1)
  })

  it('plays no cue in an ambiance that has none, nor in the background', async () => {
    const { manager, page, ctx, settle } = setUp()
    manager.set({ ambiance: 'foyer', hits: true, loop: false })
    page.fire('pointerdown')
    manager.cue('life')
    await settle()
    manager.set({ ambiance: 'neon', hits: true, loop: false })
    page.hide()
    manager.cue('life')
    await settle()
    expect(ctx().played).toEqual([])
  })

  it('plays nothing in an ambiance without sounds', async () => {
    const { manager, page, ctx, loaded, settle } = setUp()
    manager.set({ ambiance: 'grandma', hits: true, loop: true })
    page.fire('pointerdown')
    manager.strike('coinche')
    await settle()
    expect(loaded).toEqual([])
    expect(ctx().played).toEqual([])
  })
})
