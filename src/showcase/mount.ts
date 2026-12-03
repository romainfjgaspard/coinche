/**
 * The showcase (docs/DECOR.md): the real table, with a frozen game and a chosen decor,
 * without any database. Development only: `main.ts` loads it on `?vitrine=` when
 * `import.meta.env.DEV`, so the built site never contains it.
 *
 * The stores are filled before the screens mount, exactly as a game's listeners would
 * fill them; nothing listens to the database. A change to play out (`&then=`) fills them
 * again a moment later, as the listeners would when the game moves on. Buttons that would write lead nowhere, and
 * the showcase opens in emulator mode only: with the real project's keys, a screen's
 * incidental read (the players' names) would reach the real database.
 */
import { createApp } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useEmulators } from '../firebase/app'
import { useDecor } from '../stores/decor'
import { useEnculette } from '../stores/enculette'
import { useSession } from '../stores/session'
import { readShowcaseAddress } from './address'
import { type CoincheScene, SHOWCASE_TABLE, coincheScene, enculetteScene, transitionScenes } from './scenes'
import ShowcaseApp from './ShowcaseApp.vue'

/** How long the scene before a change stays, so that the change is seen happening. */
const THEN_DELAY_MS = 1500

export function mountShowcase(selector: string): void {
  if (!useEmulators) {
    const root = document.querySelector(selector)
    if (root)
      root.textContent =
        'La vitrine ne s’ouvre qu’en mode émulateur : npm run dev:emu (aucun émulateur n’a besoin de tourner).'
    return
  }
  const request = readShowcaseAddress(location.search)
  const pinia = createPinia()
  setActivePinia(pinia)

  const session = useSession()
  session.tableName = SHOWCASE_TABLE
  useDecor().impose({ ambiance: request.ambiance, felt: request.felt, back: request.back })

  if (request.players === 3) {
    const scene = enculetteScene(request.moment)
    const enc = useEnculette()
    enc.code = scene.code
    enc.playerId = scene.playerId
    enc.game = scene.game
    enc.hand = scene.hand
  } else {
    const show = (scene: CoincheScene) => {
      session.playerId = scene.playerId
      session.code = scene.code
      session.game = scene.game
      session.events = scene.events
      session.hand = scene.hand
    }
    if (request.then) {
      const [before, after] = transitionScenes(request.then)
      show(before)
      setTimeout(() => show(after), THEN_DELAY_MS)
    } else show(coincheScene(request.moment))
  }

  createApp(ShowcaseApp, { request }).use(pinia).mount(selector)
}
