/**
 * Loads and decodes pictures before they show (docs/DECOR.md): a card, a felt or a chip
 * shown before its picture arrives would stay blank for a moment. Each picture is fetched
 * once and kept decoded: an image let go would have to be decoded again.
 */
import { asset } from './pictures'

const kept = new Map<string, HTMLImageElement>()

/** How long a kit waits for its pictures at most: a slow network must not hold the table. */
const PATIENCE_MS = 2500

/**
 * Starts loading these files (paths under `public/`), once each, and resolves when they are
 * decoded, or failed, or after `PATIENCE_MS`. A failed preload stops nothing: the picture
 * loads when it shows.
 */
export function preloadPictures(files: readonly string[]): Promise<void> {
  const decoded = files.map((file) => {
    let img = kept.get(file)
    if (!img) {
      img = new Image()
      img.src = asset(file)
      kept.set(file, img)
    }
    return img.decode().catch(() => {})
  })
  return Promise.race([
    Promise.all(decoded).then(() => {}),
    new Promise<void>((done) => setTimeout(done, PATIENCE_MS)),
  ])
}
