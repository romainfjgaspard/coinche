/**
 * The method of the card-by-card analysis: its settings, and the version that names them.
 *
 * Every kept analysis carries the version it was computed with, and only those of the current
 * version are read: two methods never mix in one table. Whatever changes a judgement (the
 * settings below, the thresholds, the drawing of the hidden hands, the solver) is a new
 * method and takes a new version; the fingerprints hold the code to it
 * (`__tests__/analysisMethod.test.ts`).
 */

/** Version of the method. The analyses of another one are ignored, and computed again on demand. */
export const ANALYSIS_VERSION: number = 2

/** Layouts of the hidden cards tried for each card: odds near 50 % are then right to about five points. */
export const SAMPLES = 100

/** Seconds one deal takes with these samples on a recent computer, in the browser: what the screens announce. */
export const DEAL_SECONDS = 40

/** Fixed, so that the same deal always gets the same analysis, whoever computes it. */
export const SEED = 1

/**
 * What each version of the method makes of a few fixed deals, in short. A line never changes:
 * a new method adds its own.
 */
export const FINGERPRINTS: Readonly<Record<number, string>> = {
  1: '6683c7bbc1dd1976',
  2: 'a54151d2b2a434cd',
}
