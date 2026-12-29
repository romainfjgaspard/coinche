/**
 * The expert bot thinks in a worker: half a second of solving would otherwise freeze the
 * screen of the player who hosts the bots. Outside a browser (tests, scripts), it thinks on
 * the spot. If anything goes wrong, the simple bot plays instead.
 */
import type { Card } from './cards'
import { chooseCard } from './bot'
import { type ExpertOptions, type ExpertView, chooseExpertCard } from './botExpert'

/** Past this the worker is given up and the simple bot plays: it keeps its own time, unless stuck. */
const MAX_DELAY_MS = 2500

let worker: Worker | null = null
let nextId = 0
const pending = new Map<number, (card: Card | null) => void>()

function open(): Worker {
  const f = new Worker(new URL('./botExpert.worker.ts', import.meta.url), { type: 'module' })
  f.onmessage = (e: MessageEvent<{ id: number; card: Card }>) => {
    pending.get(e.data.id)?.(e.data.card)
    pending.delete(e.data.id)
  }
  f.onerror = giveUp
  return f
}

/** Everyone waiting falls back on the simple bot, and the next card opens a new worker. */
function giveUp(): void {
  for (const end of pending.values()) end(null)
  pending.clear()
  worker?.terminate()
  worker = null
}

export function expertCard(view: ExpertView, legal: Card[], options: ExpertOptions = {}): Promise<Card> {
  if (typeof Worker === 'undefined') return Promise.resolve(chooseExpertCard(view, legal, options))
  return new Promise((resolve) => {
    const id = nextId++
    // Left running, a stuck worker would make the next bots queue behind this card.
    const timer = setTimeout(giveUp, MAX_DELAY_MS)
    pending.set(id, (card) => {
      clearTimeout(timer)
      // La carte doit être permise : sinon, le bot de base.
      resolve(card && legal.includes(card) ? card : chooseCard(view, legal))
    })
    try {
      worker ??= open()
      // Copie simple : les objets réactifs de Vue ne passent pas d'un fil à l'autre.
      worker.postMessage(JSON.parse(JSON.stringify({ id, view, legal, options })))
    } catch {
      pending.get(id)?.(null)
      pending.delete(id)
    }
  })
}
