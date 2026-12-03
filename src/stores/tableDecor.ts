/**
 * The decor shared by the table (docs/DECOR.md): this screen listens to the decor of the
 * game it sits at, and shows it through the `decor` store; any seated player chooses one,
 * at any moment, and the others are told who chose what for a few seconds.
 *
 * One listener per open game, the coinche's or the enculette's. Out of any game (the home
 * screen, stats opened by a link without a game) nothing is listened to: Classic. Moving
 * straight from one game to the next ("Rejouer", the lobby switched between the coinche
 * and the enculette) keeps the decor in place until the new game's arrives: the one who
 * made the move copies it there, and nobody sees Classic flash in between.
 *
 * A choice is also written to the named table, if any: the next game created from the
 * table starts from it.
 *
 * The app starts the listening (`start`); the showcase does not, and a choice there only
 * changes the decor shown on its screen.
 */
import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import type { Decor } from '../decor/catalog'
import { type Mention, mentionOf, nextChoice } from '../decor/shared'
import { type DecorHome, watchDecor, writeDecor } from '../firebase/decor'
import type { PlayerId } from '../game/players'
import { useDecor } from './decor'
import { useEnculette } from './enculette'
import { useSession } from './session'

/** How long the others see who chose. */
export const MENTION_MS = 4000

export const useTableDecor = defineStore('tableDecor', () => {
  const session = useSession()
  const enc = useEnculette()
  const decor = useDecor()

  /** The game this screen sits at, as the app shows it: the enculette first. */
  const seat = computed<{ home: DecorHome; me: PlayerId } | null>(() => {
    if (enc.code && enc.playerId) return { home: { kind: 'enculettes', id: enc.code }, me: enc.playerId }
    if (session.code && session.playerId)
      return { home: { kind: 'games', id: session.code }, me: session.playerId }
    return null
  })
  const homeKey = computed(() => (seat.value ? `${seat.value.home.kind}/${seat.value.home.id}` : null))

  const live = ref(false)
  const mention = ref<(Mention & { id: number }) | null>(null)
  const error = ref<string | null>(null)
  let mentions = 0
  let mentionTimer: ReturnType<typeof setTimeout> | null = null

  /** The decor in place, as written (possibly carried over from the game before). */
  const show = (value: unknown) => decor.impose(value)

  function tell(found: Mention): void {
    if (mentionTimer) clearTimeout(mentionTimer)
    const shown = { ...found, id: ++mentions }
    mention.value = shown
    mentionTimer = setTimeout(() => {
      if (mention.value?.id === shown.id) mention.value = null
    }, MENTION_MS)
  }

  let stop: (() => void) | null = null
  const listen = () =>
    watch(
      homeKey,
      (key, before) => {
        stop?.()
        stop = null
        mention.value = null
        const here = seat.value
        if (!key || !here) {
          show(null)
          return
        }
        // Straight from one game to the next: the decor stays until the next one's arrives.
        const carry = Boolean(before)
        if (!carry) show(null)
        // Only a change seen after the server's first answer is news: what the cache or that
        // answer holds was chosen before this screen arrived.
        let answered = false
        stop = watchDecor(
          here.home,
          (value, source) => {
            if (homeKey.value !== key) return
            const news = answered && !source.pending
            if (!source.fromCache) answered = true
            if (!value) {
              if (!carry) show(null)
              return
            }
            const found = news ? mentionOf(decor.chosen, value, seat.value?.me ?? null) : null
            show(value)
            if (found) tell(found)
          },
          (e) => console.warn('[decor]', e),
        )
      },
      { immediate: true },
    )

  /** Listens to the decor of the game this screen sits at, from now on. */
  function start(): void {
    if (live.value) return
    live.value = true
    listen()
  }

  /** A choice, applied on every screen at once: one setting changed, the others kept. */
  async function choose(change: Partial<Decor>): Promise<void> {
    const choice = nextChoice(decor.chosen, change)
    const here = seat.value
    if (!live.value) return show(choice)
    if (!here) return
    error.value = null
    const table = session.tableName
    try {
      await Promise.all([
        writeDecor(here.home, choice, here.me),
        // Best effort: a player who is not seated at the table's game in progress keeps
        // the choice to this game.
        table
          ? writeDecor({ kind: 'tables', id: table }, choice, here.me).catch((e) =>
              console.warn('[decor] table', e),
            )
          : null,
      ])
    } catch (e) {
      console.warn('[decor]', e)
      error.value = 'Le décor n’a pas pu être enregistré.'
    }
  }

  return { seat, mention, error, start, choose }
})
