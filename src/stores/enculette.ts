/**
 * L'enculette en cours sur cet appareil : la partie, ma main, et ce qu'on en déduit
 * (la donne rejouée, à qui de jouer, mes cartes jouables). À part de la session de la
 * coinche : les deux jeux ne partagent que l'accueil.
 *
 * Retenue dans le navigateur (`coinche.enculette`) : un rechargement ramène à la table.
 */
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { Unsubscribe } from 'firebase/firestore'
import type { Card } from '../game/cards'
import { sortHand } from '../game/cards'
import type { PlayerId } from '../game/players'
import { signIn } from '../firebase/game'
import {
  type EncDoc,
  cancelEnculette,
  createEnculette,
  dealOf,
  joinEnculette,
  playEncCard,
  setTarget,
  startDeal,
  watchEncHand,
  watchEnculette,
} from '../firebase/enculette'
import { currentPlayer, nextOf, playable } from '../enculette/engine'

export const ENC_KEY = 'coinche.enculette'
const LAST_CODE_KEY = 'coinche.dernierCode'

interface Saved {
  code: string
  playerId: PlayerId
}
function load(): Saved | null {
  try {
    const raw = localStorage.getItem(ENC_KEY)
    return raw ? (JSON.parse(raw) as Saved) : null
  } catch {
    return null
  }
}
function save(v: Saved | null): void {
  try {
    if (v) {
      localStorage.setItem(ENC_KEY, JSON.stringify(v))
      localStorage.setItem(LAST_CODE_KEY, v.code)
    } else localStorage.removeItem(ENC_KEY)
  } catch {
    // Stockage indisponible (navigation privée) : on perd seulement la reprise.
  }
}

export const useEnculette = defineStore('enculette', () => {
  const saved = load()
  const code = ref<string | null>(saved?.code ?? null)
  const playerId = ref<PlayerId | null>(saved?.playerId ?? null)
  const game = ref<EncDoc | null>(null)
  const hand = ref<Card[]>([])
  const error = ref<string | null>(null)
  const busy = ref(false)
  /** La partie a disparu ou l'écoute est refusée : on propose de revenir à l'accueil. */
  const lost = ref(false)

  let stops: Unsubscribe[] = []
  function subscribe(c: string, p: PlayerId): void {
    for (const s of stops) s()
    lost.value = false
    stops = [
      watchEnculette(
        c,
        (g) => {
          game.value = g
          if (!g) lost.value = true
        },
        () => (lost.value = true),
      ),
      watchEncHand(c, p, (cards) => (hand.value = cards)),
    ]
  }

  async function run(action: () => Promise<void>): Promise<void> {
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

  async function resume(): Promise<void> {
    if (!code.value || !playerId.value) return
    await signIn()
    subscribe(code.value, playerId.value)
  }

  async function enter(c: string, p: PlayerId): Promise<void> {
    code.value = c
    playerId.value = p
    save({ code: c, playerId: p })
    subscribe(c, p)
  }

  const create = (p: PlayerId, target = 1000) =>
    run(async () => {
      const c = await createEnculette(p, target)
      await enter(c, p)
    })

  const join = (c: string, p: PlayerId) =>
    run(async () => {
      await joinEnculette(c, p)
      await enter(c, p)
    })

  function leave(): void {
    for (const s of stops) s()
    stops = []
    code.value = null
    playerId.value = null
    game.value = null
    hand.value = []
    save(null)
  }

  const deal = computed(() => (game.value ? dealOf(game.value) : null))
  const turn = computed(() =>
    deal.value && game.value?.phase === 'playing' ? currentPlayer(deal.value) : null,
  )
  const myTurn = computed(() => turn.value !== null && turn.value === playerId.value)
  const sortedHand = computed(() => sortHand(hand.value, deal.value?.trump ?? null))
  const playableCards = computed(() =>
    myTurn.value && deal.value ? new Set(playable(deal.value, hand.value)) : new Set<Card>(),
  )
  /** Les deux autres : à ma gauche (celui qui joue après moi), puis à ma droite. */
  const others = computed<PlayerId[]>(() => {
    const s = game.value?.seating
    const me = playerId.value
    if (!s || !me || !s.includes(me)) return Object.keys(game.value?.seats ?? {}).filter((p) => p !== me)
    const left = nextOf(me, s)
    return [left, nextOf(left, s)]
  })

  const play = (card: Card) =>
    run(async () => {
      if (!code.value || !playerId.value) return
      await playEncCard(code.value, playerId.value, card)
    })
  const nextDeal = () =>
    run(async () => {
      if (!code.value || !playerId.value) return
      await startDeal(code.value, playerId.value)
    })
  const chooseTarget = (t: number) =>
    run(async () => {
      if (code.value) await setTarget(code.value, t)
    })
  const cancel = () =>
    run(async () => {
      if (code.value && playerId.value) await cancelEnculette(code.value, playerId.value)
    })

  return {
    code,
    playerId,
    game,
    hand,
    error,
    busy,
    lost,
    deal,
    turn,
    myTurn,
    sortedHand,
    playableCards,
    others,
    resume,
    create,
    join,
    leave,
    play,
    nextDeal,
    chooseTarget,
    cancel,
  }
})
