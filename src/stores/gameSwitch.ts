/**
 * Switching a lobby between the coinche and the enculette, both ways, and following a
 * switch made by someone else.
 *
 * The two games live in separate collections and stores. A switch cancels one lobby with
 * a pointer (`switchedTo`) to the lobby that replaces it, and every seated player follows
 * the pointer: this store is the only one that knows both games.
 */
import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import type { PlayerId } from '../game/players'
import { switchLobbyToCoinche, switchLobbyToEnculette } from '../firebase/enculette'
import { type DecorHome, copyDecor } from '../firebase/decor'
import { useSession } from './session'
import { useEnculette } from './enculette'

export const useGameSwitch = defineStore('gameSwitch', () => {
  const session = useSession()
  const enc = useEnculette()
  const busy = ref(false)
  const error = ref<string | null>(null)
  /** Codes this tab is already moving to: the switch and its echo must not both join. */
  const entering = new Set<string>()

  async function guarded(action: () => Promise<void>): Promise<void> {
    error.value = null
    busy.value = true
    try {
      await action()
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
    } finally {
      busy.value = false
    }
  }

  // Joined first, then the old lobby is let go: the screen goes straight to the new game.
  async function enterEnculette(next: string, me: PlayerId): Promise<void> {
    if (entering.has(next)) return
    entering.add(next)
    await enc.join(next, me)
    session.leave()
  }
  async function enterCoinche(next: string, me: PlayerId): Promise<void> {
    if (entering.has(next)) return
    entering.add(next)
    await session.join(next, me)
    enc.leave()
  }

  /** The lobby's decor goes along with it (docs/DECOR.md): a write apart, after the switch. */
  const carryDecor = (from: DecorHome, to: DecorHome, me: PlayerId) =>
    copyDecor(from, to, me).catch((e) => console.warn('[decor]', e))

  /** From the coinche lobby: this player creates the enculette, the others follow. */
  const toEnculette = () =>
    guarded(async () => {
      const from = session.code
      const me = session.playerId
      if (!from || !me) return
      const next = await switchLobbyToEnculette(from, me)
      await carryDecor({ kind: 'games', id: from }, { kind: 'enculettes', id: next }, me)
      await enterEnculette(next, me)
    })

  /** From the enculette lobby: back to a coinche lobby, the others follow. */
  const toCoinche = () =>
    guarded(async () => {
      const from = enc.code
      const me = enc.playerId
      if (!from || !me) return
      const next = await switchLobbyToCoinche(from, me)
      await carryDecor({ kind: 'enculettes', id: from }, { kind: 'games', id: next }, me)
      await enterCoinche(next, me)
    })

  // Someone else switched the lobby this tab sits in: follow.
  watch(
    () =>
      session.code && session.seated && session.game?.phase === 'cancelled'
        ? (session.game.switchedTo ?? null)
        : null,
    (next) => {
      const me = session.playerId
      if (next && me) void enterEnculette(next, me)
    },
  )
  watch(
    () =>
      enc.code && enc.playerId && enc.game?.seats[enc.playerId] && enc.game.phase === 'cancelled'
        ? (enc.game.switchedTo ?? null)
        : null,
    (next) => {
      const me = enc.playerId
      if (next && me) void enterCoinche(next, me)
    },
  )

  return { busy, error, toEnculette, toCoinche }
})
