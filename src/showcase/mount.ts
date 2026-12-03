/**
 * The showcase (docs/DECOR.md): the real table, with a frozen game and a chosen decor,
 * without any database. Development only: `main.ts` loads it on `?vitrine=` when
 * `import.meta.env.DEV`, so the built site never contains it.
 *
 * The stores are filled before the screens mount, exactly as a game's listeners would
 * fill them; nothing listens to the database. Buttons that would write lead nowhere, and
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
import { SHOWCASE_TABLE, coincheScene, enculetteScene } from './scenes'
import ShowcaseApp from './ShowcaseApp.vue'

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
    const scene = coincheScene(request.moment)
    session.playerId = scene.playerId
    session.code = scene.code
    session.game = scene.game
    session.events = scene.events
    session.hand = scene.hand
  }

  createApp(ShowcaseApp, { request }).use(pinia).mount(selector)
}
