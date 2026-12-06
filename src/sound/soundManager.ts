/**
 * What plays the table's sounds (docs/DECOR.md), on the Web Audio API.
 *
 * - Nothing before the first gesture on the page (browsers refuse to play before it):
 *   no audio context, no file loaded; the gesture wakes it.
 * - Each file is loaded when it is first needed: the strike of the ambiance shown while
 *   the strikes are on, its loop while the ambiance is on.
 * - The loop plays at a low volume, set once and for all, and everything pauses while the
 *   tab is in the background. While it rains on the table (the Jungle's shower), the rain
 *   loops over it, with the loop only.
 * - The strike lands on each impact of the fist: once for a coinche, twice and louder for
 *   a surcoinche.
 *
 * The page, the audio context and the loading of a file are given, so that it is tested
 * without a browser.
 */
import type { AmbianceId } from '../decor/catalog'
import { type StrikeKind, impactsOf } from '../decor/strike'
import { type Cue, SOUNDS } from './sounds'

/** The loop's volume: a room heard from afar, under the game. */
export const AMBIANCE_VOLUME = 0.15
/** The shower over the room: as loud as the room. */
export const RAIN_VOLUME = 0.15
const STRIKE_VOLUME: Record<StrikeKind, number> = { coinche: 0.7, surcoinche: 0.95 }
/** A cue of the table: under a strike, over the room. */
const CUE_VOLUME = 0.55
/** A strike whose file arrives this late after its impact is not played at all. */
const LATE_S = 0.25
const GESTURES = ['pointerdown', 'keydown', 'touchstart'] as const

interface Page {
  visibilityState: DocumentVisibilityState
  addEventListener(type: string, listener: () => void): void
  removeEventListener(type: string, listener: () => void): void
}

export interface SoundDeps {
  createContext: () => AudioContext
  load: (url: string) => Promise<ArrayBuffer>
  page: Page
  /** Where the files are served. */
  base: string
}

export interface SoundState {
  ambiance: AmbianceId
  hits: boolean
  loop: boolean
  /** It rains on the table: the ambiance's shower is heard, with its loop. */
  rain?: boolean
}

export interface SoundManager {
  set(state: SoundState): void
  strike(kind: StrikeKind): void
  /** A sound of the ambiance played at once, with the strikes: they are its table's noises. */
  cue(name: Cue): void
  dispose(): void
}

export function createSoundManager(deps: SoundDeps): SoundManager {
  let ctx: AudioContext | null = null
  let state: SoundState = { ambiance: 'classic', hits: true, loop: false }
  const buffers = new Map<string, Promise<AudioBuffer | null>>()
  /** The room's loop, and the rain over it: each a file looping, once it is loaded. */
  interface Looping {
    url: string
    source: AudioBufferSourceNode | null
  }
  let loop: Looping | null = null
  let rain: Looping | null = null

  const visible = () => deps.page.visibilityState !== 'hidden'

  function buffer(file: string): Promise<AudioBuffer | null> {
    const url = deps.base + file
    let ready = buffers.get(url)
    if (!ready) {
      const context = ctx!
      ready = deps
        .load(url)
        .then((data) => context.decodeAudioData(data))
        .catch(() => null)
      buffers.set(url, ready)
    }
    return ready
  }

  function play(sound: AudioBuffer, volume: number, at: number, repeat: boolean): AudioBufferSourceNode {
    const source = ctx!.createBufferSource()
    source.buffer = sound
    source.loop = repeat
    const gain = ctx!.createGain()
    gain.gain.value = volume
    source.connect(gain).connect(ctx!.destination)
    source.start(at)
    return source
  }

  /**
   * Turns a looping file to the one wanted, or to silence: the one playing is stopped, the
   * new one starts once it is loaded, unless another has been wanted meanwhile.
   */
  function looping(playing: Looping | null, wanted: string | null, volume: number): Looping | null {
    if (playing?.url === wanted) return playing
    playing?.source?.stop()
    if (!wanted) return null
    const current: Looping = { url: wanted, source: null }
    void buffer(wanted).then((sound) => {
      if (sound && (loop === current || rain === current)) current.source = play(sound, volume, 0, true)
    })
    return current
  }

  function stopLoops(): void {
    loop = looping(loop, null, 0)
    rain = looping(rain, null, 0)
  }

  /** Loads what the state needs, and plays the loop it asks for, and the rain over it. */
  function follow(): void {
    if (!ctx) return
    const files = SOUNDS[state.ambiance]
    if (state.hits && files)
      for (const file of [files.hit, ...Object.values(files.cues ?? {})]) void buffer(file)
    loop = looping(loop, state.loop && files?.loop ? files.loop : null, AMBIANCE_VOLUME)
    rain = looping(rain, state.loop && state.rain && files?.rain ? files.rain : null, RAIN_VOLUME)
  }

  function wake(): void {
    for (const type of GESTURES) deps.page.removeEventListener(type, wake)
    if (ctx) return
    ctx = deps.createContext()
    if (!visible()) void ctx.suspend()
    follow()
  }

  function onVisibility(): void {
    if (!ctx) return
    void (visible() ? ctx.resume() : ctx.suspend())
  }

  for (const type of GESTURES) deps.page.addEventListener(type, wake)
  deps.page.addEventListener('visibilitychange', onVisibility)

  return {
    set(next) {
      state = { ...next }
      follow()
    },
    strike(kind) {
      const file = SOUNDS[state.ambiance]?.hit
      if (!ctx || !state.hits || !file || !visible()) return
      const context = ctx
      const start = context.currentTime
      void buffer(file).then((sound) => {
        if (!sound || ctx !== context) return
        for (const ms of impactsOf(kind)) {
          const at = start + ms / 1000
          if (context.currentTime <= at + LATE_S) play(sound, STRIKE_VOLUME[kind], at, false)
        }
      })
    },
    cue(name) {
      const file = SOUNDS[state.ambiance]?.cues?.[name]
      if (!ctx || !state.hits || !file || !visible()) return
      const context = ctx
      void buffer(file).then((sound) => {
        if (sound && ctx === context) play(sound, CUE_VOLUME, context.currentTime, false)
      })
    },
    dispose() {
      for (const type of GESTURES) deps.page.removeEventListener(type, wake)
      deps.page.removeEventListener('visibilitychange', onVisibility)
      stopLoops()
      void ctx?.close()
      ctx = null
    },
  }
}
