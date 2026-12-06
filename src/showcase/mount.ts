/**
 * The showcase (docs/DECOR.md): the real table, with a frozen game and a chosen decor,
 * without any database. Development only: `main.ts` loads it on `?vitrine=` when
 * `import.meta.env.DEV`, so the built site never contains it.
 *
 * The stores are filled before the screens mount, exactly as a game's listeners would
 * fill them; nothing listens to the database. A change to play out (`&then=`) fills them
 * again a moment later, as the listeners would when the game moves on: a coinche arriving
 * so strikes the table through the table's own detector. `&strike=` plays the strike
 * again without changing the game; `&rain=` lets the Jungle's shower fall, which never falls
 * otherwise. The showcase turns the strikes and the sounds on.
 * Buttons that would write lead nowhere, and the showcase opens in emulator mode only:
 * with the real project's keys, a screen's incidental read (the players' names) would
 * reach the real database.
 */
import { createApp } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useEmulators } from '../firebase/app'
import { useDecor } from '../stores/decor'
import { useEnculette } from '../stores/enculette'
import { useSession } from '../stores/session'
import { useSound } from '../stores/sound'
import { useStrike } from '../stores/strike'
import { useWeather } from '../stores/weather'
import { readShowcaseAddress } from './address'
import {
  type CoincheScene,
  type EnculetteScene,
  STRIKERS,
  coincheScene,
  enculetteScene,
  enculetteTransition,
  transitionScenes,
} from './scenes'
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
  useDecor().impose({
    ambiance: request.ambiance,
    felt: request.felt,
    edge: request.edge,
    deck: request.deck,
    back: request.back,
  })
  const strike = useStrike()
  strike.live = true
  useSound().start()
  const weather = useWeather()
  weather.forced = request.rain === 'on'
  if (request.rain === 'soon') setTimeout(() => (weather.forced = true), THEN_DELAY_MS)

  if (request.players === 3) {
    const enc = useEnculette()
    const show = (scene: EnculetteScene) => {
      enc.code = scene.code
      enc.playerId = scene.playerId
      enc.game = scene.game
      enc.hand = scene.hand
    }
    if (request.then === 'game-end') {
      const [before, after] = enculetteTransition('game-end')
      show(before)
      setTimeout(() => show(after), THEN_DELAY_MS)
    } else show(enculetteScene(request.moment, { tricks: request.tricks }))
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
    } else show(coincheScene(request.moment, { tricks: request.tricks, viewer: request.viewer }))
    const again = request.strike
    if (again) setTimeout(() => strike.play(again, STRIKERS[again]), THEN_DELAY_MS)
  }

  createApp(ShowcaseApp, { request }).use(pinia).mount(selector)
}
