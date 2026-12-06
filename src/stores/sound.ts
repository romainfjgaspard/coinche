/**
 * The sounds of this device (docs/DECOR.md): its two switches, kept in `localStorage`
 * and never shared with the table, and what plays the sounds of the ambiance shown.
 * Nothing is set up until `start` is called: only the showcase does so for now.
 */
import { ref, watch } from 'vue'
import { defineStore } from 'pinia'
import type { StrikeKind } from '../decor/strike'
import { type SoundManager, createSoundManager } from '../sound/soundManager'
import { type Cue, SOUND_SETTINGS_KEY, type SoundSettings, readSoundSettings } from '../sound/sounds'
import { useDecor } from './decor'
import { useWeather } from './weather'

function stored(): string | null {
  try {
    return localStorage.getItem(SOUND_SETTINGS_KEY)
  } catch {
    return null
  }
}

async function load(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  return response.arrayBuffer()
}

export const useSound = defineStore('sound', () => {
  const settings = ref<SoundSettings>(readSoundSettings(stored()))
  watch(
    settings,
    (value) => {
      try {
        localStorage.setItem(SOUND_SETTINGS_KEY, JSON.stringify(value))
      } catch {
        /* the switches fall back to their defaults next time */
      }
    },
    { deep: true },
  )

  let manager: SoundManager | null = null

  function start(): void {
    if (manager) return
    const decor = useDecor()
    const weather = useWeather()
    const playing = createSoundManager({
      createContext: () => new AudioContext(),
      load,
      page: document,
      base: `${import.meta.env.BASE_URL}sounds/`,
    })
    manager = playing
    watch(
      () => ({
        ambiance: decor.shown.ambiance,
        hits: settings.value.hits,
        loop: settings.value.ambiance,
        rain: weather.raining,
      }),
      (state) => playing.set(state),
      { immediate: true },
    )
  }

  function strike(kind: StrikeKind): void {
    manager?.strike(kind)
  }

  /** A sound of the table's ambiance, when its objects react to the game. */
  function cue(name: Cue): void {
    manager?.cue(name)
  }

  return { settings, start, strike, cue }
})
