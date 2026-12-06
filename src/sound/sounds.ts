/**
 * The sounds of the table (docs/DECOR.md): for each ambiance drawn, the strike of the
 * coinche on the table with the ambiance's own noise (the chips, the glasses, the
 * parrot's cry), and a quiet loop of the room; the Jungle's shower, over its loop. Short files in the public domain (CC0), listed with their sources in
 * `public/sounds/LICENCE.md`. Pure.
 *
 * Two switches of this device, never shared with the table: the strikes, on by default,
 * and the ambiance's loop, off by default; kept in `localStorage`.
 */
import type { AmbianceId } from '../decor/catalog'

/** A sound an ambiance plays once, when its table reacts to the game. */
export type Cue = 'life'

export interface AmbianceSounds {
  /** The strike on the table, played at each impact of the fist. */
  hit: string
  /** The loop of the room. */
  loop: string | null
  /** Its own cues: the Arcade's monster losing a life. */
  cues?: Partial<Record<Cue, string>>
  /** The rain of its shower, looped over the room while it rains (the Jungle). */
  rain?: string
}

/** The files, in `public/sounds/`. */
export const SOUNDS: Partial<Record<AmbianceId, AmbianceSounds>> = {
  classic: { hit: 'classic-hit.mp3', loop: 'classic-loop.mp3' },
  poker: { hit: 'poker-hit.mp3', loop: 'poker-loop.mp3' },
  foyer: { hit: 'foyer-hit.mp3', loop: 'foyer-loop.mp3' },
  neon: { hit: 'neon-hit.mp3', loop: 'neon-loop.mp3', cues: { life: 'neon-life.mp3' } },
  jungle: { hit: 'jungle-hit.mp3', loop: 'jungle-loop.mp3', rain: 'jungle-rain.mp3' },
}

export interface SoundSettings {
  /** The strike of the coinche. */
  hits: boolean
  /** The loop of the ambiance. */
  ambiance: boolean
}

export const SOUND_SETTINGS_KEY = 'coinche.sons'
export const DEFAULT_SOUND_SETTINGS: SoundSettings = { hits: true, ambiance: false }

/** The switches as stored on this device; their defaults when nothing readable is stored. */
export function readSoundSettings(raw: string | null): SoundSettings {
  let stored: unknown = null
  try {
    stored = raw === null ? null : JSON.parse(raw)
  } catch {
    stored = null
  }
  const value = (key: keyof SoundSettings): boolean => {
    const v = stored && typeof stored === 'object' ? (stored as Record<string, unknown>)[key] : undefined
    return typeof v === 'boolean' ? v : DEFAULT_SOUND_SETTINGS[key]
  }
  return { hits: value('hits'), ambiance: value('ambiance') }
}
