/**
 * Vitest configuration of the long scripts, outside the usual tests:
 *
 * - `npm run seed:stats`: made-up history, always in the emulator.
 * - `npm run seed:stats:prod`: real database, in `semis-prod` mode (the `test` mode would force
 *   the emulator). The script also demands `SEED_CONFIRM=<project id>`.
 * - `npm run analysis:noise`: how much two draws of the hidden hands disagree, without Firebase.
 * - `npm run tournoi`: bots against bots, without Firebase.
 * - `npm run archives:recalcul`: rebuilds the archives from the journals (simulation by default).
 * - `npm run measure:prod`: measures over the whole database, read only.
 * - `npm run journals:export`: the deals played, brought out of the database, read only.
 */
import { defineConfig } from 'vitest/config'

export default defineConfig(({ mode }) => ({
  test: {
    include: ['scripts/**/*.{seed,bench,rebuild,measure,export}.ts'],
    env: mode === 'semis-prod' ? {} : { VITE_USE_EMULATORS: '1' },
  },
}))
