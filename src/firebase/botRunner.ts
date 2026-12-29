/**
 * Le bot branché sur une vraie partie.
 *
 * Il ne lit que sa propre main et le journal public : ce qu'il décide ne dépend de rien
 * d'autre (voir `bot.ts` et `botExpert.ts`). Attention, ce sont le code et les tests
 * qui le garantissent, pas les règles Firestore : les bots d'un même onglet partagent
 * une session anonyme, qui a donc accès à leurs mains à tous. Rien ici ne contourne
 * `game.ts` — le bot passe par les mêmes fonctions que l'écran, donc il subit les
 * mêmes validations et écrit les mêmes événements.
 */
import type { Card } from '../game/cards'
import type { GameEvent } from '../game/events'
import type { PlayerId } from '../game/players'
import { type BiddingEntry, canCoinche, currentBidder } from '../game/bidding'
import { beloteDeclarations, biddingFromEvents, currentDeal, playFromEvents } from '../game/replay'
import { canDeclareBelote, currentPlayer, playableFor } from '../game/play'
import { type BotLevel, type BotView, chooseBid, chooseCard, shouldCoinche } from '../game/bot'
import { expertCard } from '../game/botExpertWorker'
import { TRICK_VISIBLE_MS } from '../game/display'
import { pendingUndo } from '../game/undo'
import { type Client, makeClient } from './app'
import {
  type GameDoc,
  allSeatsTaken,
  answerUndo,
  deal,
  moveCount,
  placeBid,
  playCard,
  replaceWithBot,
  takeOverBotSeat,
  signIn,
  tableOf,
  takeSeat,
  watchEvents,
  watchGame,
  watchHand,
} from './game'

/** Un temps de réflexion par défaut, pour que la table reste lisible par des humains. */
export const THINK_MS = 550

export interface BotHandle {
  player: PlayerId
  level: BotLevel
  stop: () => void
}

/**
 * Une source de données **publiques** : le document de partie et le journal.
 *
 * Les bots ne rouvrent pas leurs propres écoutes dessus. Ce n'est pas une question
 * de secret — ces deux flux sont lisibles par tous les joueurs — mais de plomberie :
 * le navigateur plafonne le nombre de connexions par origine, et trois bots qui
 * ouvrent chacun trois écoutes affament les autres. Mesuré : le bot donneur mettait
 * 54 secondes à lancer la partie.
 *
 * La main, elle, reste l'écoute propre du bot : elle n'est lisible que par lui.
 */
export type PublicFeed = (cb: (game: GameDoc | null, events: GameEvent[]) => void) => () => void

export interface BotOptions {
  level?: BotLevel
  /** Temps de réflexion avant chaque action. Abaissé par les tests. */
  delayMs?: number
  /** Fourni par l'onglet hôte, qui écoute déjà ces flux. */
  feed?: PublicFeed
  /**
   * Le client Firebase des bots, partagé par tous les bots de cet onglet.
   *
   * Un seul suffit : il tient les sièges des bots, donc les règles l'autorisent à
   * lire leurs mains — et **pas** celle de l'humain. Ouvrir une application
   * Firebase par bot multipliait les connexions et laissait des écritures en
   * suspens : distribution à 57 secondes, lectures servies depuis un cache vide,
   * changement de phase jamais écrit.
   */
  client?: Client
  /**
   * Prévenu quand une action échoue. Un refus concurrent est normal et sera
   * rejoué ; le reste doit se voir, d'où le journal par défaut plutôt qu'un
   * `catch` muet.
   */
  onError?: (what: string, error: unknown) => void
  /**
   * Feu vert pour distribuer la donne suivante. Sans lui, un bot donneur relançait
   * la donne en moins d'une seconde et personne n'avait le temps de lire le décompte.
   * L'onglet hôte ne le donne que lorsqu'un humain a cliqué pour continuer.
   */
  mayDealNext?: (dealNumber: number) => boolean
  /**
   * Reprendre un bot dont l'onglet a disparu, plutôt que d'en asseoir un nouveau :
   * l'uid qui tenait son siège, que la reprise remplace.
   */
  takeOverFrom?: string
  /** Avec `takeOverFrom` : le siège est celui d'un joueur humain qui ne répond plus. */
  replacesHuman?: boolean
  /** Prévenu quand un autre onglet a repris ce bot : celui-ci s'est arrêté. */
  onDetache?: () => void
}

export async function startBot(code: string, player: PlayerId, options: BotOptions = {}): Promise<BotHandle> {
  const {
    level = 'basic',
    delayMs = THINK_MS,
    feed,
    client,
    onError = defaultOnError,
    mayDealNext,
    takeOverFrom,
    onDetache,
    replacesHuman,
  } = options
  /** La pause après un pli suit le rythme du bot : les tests accélérés ne l'attendent pas. */
  const trickPause = Math.round((TRICK_VISIBLE_MS * delayMs) / THINK_MS)
  const c: Client = client ?? (await makeClient(`bot-${code}-${Date.now()}`))
  const myUid = await signIn(c)
  if (takeOverFrom && replacesHuman) await replaceWithBot(code, player, takeOverFrom, level, c)
  else if (takeOverFrom) await takeOverBotSeat(code, player, takeOverFrom, c)
  else await takeSeat(code, player, c, true, level)

  let game: GameDoc | null = null
  let events: GameEvent[] = []
  let hand: Card[] = []
  let busyNow = false
  /**
   * L'état exact sur lequel le bot a déjà agi, pour ne pas jouer deux fois pendant
   * que son écriture se propage.
   *
   * C'est une **empreinte prise avant d'agir**, jamais après : enregistrer le
   * compteur une fois l'action terminée revenait à s'attribuer les décisions que
   * les autres avaient écrites entre-temps, et le bot refusait ensuite d'y répondre.
   */
  let lastAct = ''
  /** La dernière donne que ce bot a distribuée, pour ne pas distribuer deux fois. */
  let lastDeal = -1
  let lastKey = ''
  /** Quand le bot a vu que c'était à lui : son temps de réflexion part de là. */
  let seenAt = Date.now()
  let alive = true

  type Action = 'deal' | 'bid' | 'play' | 'vote'

  /** Ce que le bot a à faire, et l'empreinte de l'état correspondant. */
  function nextAction(g: GameDoc): { what: Action; key: string } | null {
    const key = `${g.phase}|${g.dealNumber}|${moveCount(events)}`
    if (key === lastAct || g.phase === 'finished' || g.phase === 'cancelled') return null
    // En pause, on attend ; à la reprise, la réflexion repart de zéro.
    if (g.pause) {
      lastKey = ''
      return null
    }

    if (g.phase === 'lobby' || g.phase === 'scoring') {
      // Un bot donneur attend toujours le feu vert d'un humain de son onglet, y compris
      // pour la première donne : partie seule, elle sautait le salon, et avec lui le
      // choix des équipes. Après une donne jouée — ou blanche, qui ramène la partie en
      // « lobby » — c'est le temps de lire ce qui s'est passé.
      const goAhead = !mayDealNext || mayDealNext(g.dealNumber)
      return g.dealer === player && allSeatsTaken(g) && g.dealNumber !== lastDeal && goAhead
        ? { what: 'deal', key }
        : null
    }
    if (g.phase === 'bidding') {
      // Une demande d'annulation d'enchère : le bot accepte toujours, et ne parle pas pendant le vote.
      const undo = pendingUndo(events)
      if (undo) return undo.player !== player && !undo.answers.has(player) ? { what: 'vote', key } : null
      return currentBidder(biddingFromEvents(events, g.dealer, tableOf(g))) === player
        ? { what: 'bid', key }
        : null
    }
    if (g.phase === 'playing') {
      // Pareil pour une carte : le bot accepte, et ne joue pas pendant le vote.
      const undo = pendingUndo(events)
      if (undo) return undo.player !== player && !undo.answers.has(player) ? { what: 'vote', key } : null
      const state = playFromEvents(events, g.dealer, tableOf(g))
      return state && currentPlayer(state) === player ? { what: 'play', key } : null
    }
    return null
  }

  async function act(): Promise<void> {
    if (!alive || busyNow || !game) return
    // Repris par un autre onglet (celui-ci, ralenti en arrière-plan, passait pour
    // disparu) : on s'efface, sinon deux onglets joueraient pour le même bot.
    const seat = game.seats[player]
    if (seat && seat.uid !== myUid) {
      halt()
      onDetache?.()
      return
    }
    const decision = nextAction(game)
    if (!decision) return
    const { what, key } = decision
    if (key !== lastKey) {
      lastKey = key
      seenAt = Date.now()
      console.warn('[p]', player, what, key)
    }

    busyNow = true
    try {
      // Entamer juste après un pli : on laisse d'abord le pli complet sur le tapis.
      const state = what === 'play' ? playFromEvents(events, game!.dealer, tableOf(game!)) : null
      const lead = state !== null && state.current.length === 0 && state.completed.length > 0
      // He thinks during the pause, not after it: the expert bot then plays at the pace of the simple one.
      const handThen = hand
      const thought = what === 'play' ? chooseFor(player, game!, events, handThen, level) : null
      // Dropped if the table moves meanwhile: its failure then concerns nobody.
      thought?.catch(() => {})
      // Le pli reste affiché `trickPause` : on entame juste après, sans y ajouter la réflexion.
      await wait(lead ? Math.max(delayMs, trickPause + Math.round(delayMs / 4)) : delayMs)
      const after = nextAction(game!)?.key
      if (!alive || !game || after !== key) {
        console.warn('[p]', player, 'abandon', what, key, '->', after)
        return
      }
      console.warn('[p]', player, 'exécute', what, key)

      let acted: boolean
      if (what === 'vote') {
        await answerUndo(code, player, true, c)
        // Un vote ne compte pas comme un coup : refusée par un autre, la demande tombe sans
        // que le compteur de coups bouge, et le bot doit pouvoir jouer dans ce même état.
        // Sa réponse, déjà au journal, l'empêche de voter deux fois.
        acted = false
      } else if (what === 'deal') {
        const number = game.dealNumber
        await deal(code, null, c)
        // On note le succès, jamais l'intention : sinon un échec verrouillerait
        // définitivement cette donne et le bot ne distribuerait plus jamais.
        lastDeal = number
        acted = true
      } else {
        // Une main vide alors que c'est notre tour n'est pas une situation de jeu :
        // c'est que l'écoute n'a pas encore livré. On le dit, et le battement
        // suivant réessaiera plutôt que de laisser le bot muet.
        if (hand.length === 0) throw new Error(`main vide pour ${player}`)
        acted =
          what === 'bid'
            ? await speak(code, player, game, events, hand, c, Date.now() - seenAt)
            : await placeCard(
                code,
                player,
                // The hand may have come, or changed, during the pause: what was thought no longer holds.
                await (hand === handThen && thought ? thought : chooseFor(player, game, events, hand, level)),
                c,
                Date.now() - seenAt,
              )
      }
      // On ne marque un état comme traité **que si on a réellement joué**. Le tour
      // peut avoir bougé pendant la lecture de la main : marquer quand même
      // verrouillait le bot sur un état qu'il n'avait pas joué, et la table gelait.
      if (acted) lastAct = key
    } catch (e) {
      // Refus concurrent ou coup devenu illégal : le prochain instantané rejouera.
      onError(what, e)
    } finally {
      busyNow = false
    }
  }

  const cleanups = [
    /**
     * La main du bot, et elle seule — les règles Firestore interdisent aux autres
     * sièges de la lire. Une **écoute**, pas une lecture ponctuelle : sans écoute
     * ouverte, le client du bot n'a aucune connexion établie et `getDoc` se
     * contentait d'un cache vide, renvoyant une main inexistante sans erreur.
     * L'écoute maintient la connexion et garantit des données du serveur.
     */
    watchHand(
      code,
      player,
      (h) => {
        hand = h
      },
      c,
    ),
    ...(feed
      ? [
          feed((g, e) => {
            game = g
            events = e
          }),
        ]
      : [
          watchGame(
            code,
            (g) => {
              game = g
            },
            c,
          ),
          watchEvents(
            code,
            (e) => {
              events = e
            },
            c,
          ),
        ]),
  ]

  /**
   * Le bot réévalue au battement, pas sur l'arrivée d'un message.
   *
   * Piloter uniquement par instantané paraît plus élégant, mais chaque réveil
   * manqué fige la table : un message arrivé pendant qu'on écrit est perdu, et
   * plus rien ne relance le joueur à qui revient la main. Deux blocages distincts
   * sont venus de là. Ici la réévaluation ne coûte rien — elle lit un état déjà en
   * mémoire, sans aucune requête — donc autant la rendre inconditionnelle.
   */
  const heartbeat = setInterval(() => void act(), Math.max(120, Math.round(delayMs / 3)))

  function halt(): void {
    if (!alive) return
    alive = false
    clearInterval(heartbeat)
    for (const a of cleanups) a()
  }

  return { player, level, stop: halt }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

const defaultOnError = (what: string, error: unknown): void => {
  console.warn(`[bot] ${what} a échoué :`, error)
}

/** L'enchère. Rend `false` si le tour a bougé entre-temps : rien n'a été écrit. */
async function speak(
  code: string,
  player: PlayerId,
  game: GameDoc,
  events: GameEvent[],
  hand: Card[],
  c: Client,
  thinkMs?: number,
): Promise<boolean> {
  const state = biddingFromEvents(events, game.dealer, tableOf(game))
  if (currentBidder(state) !== player) return false

  // CO-5 — coinché, le preneur ne peut plus surenchérir : il laisse jouer.
  const coinche = state.entries.some((e) => e.kind === 'coinche')
  // CO-1 — le bot coinche à son tour de parole quand il tient de quoi faire chuter.
  const coincheIt = !coinche && canCoinche(state, player) && shouldCoinche(hand, state, player)
  const choice = coinche || coincheIt ? null : chooseBid(hand, state, player)
  const entry: BiddingEntry = coincheIt
    ? { kind: 'coinche', player }
    : choice
      ? { kind: 'contract', player, value: choice.value, suit: choice.trump }
      : { kind: 'pass', player }

  await placeBid(code, entry, c, thinkMs)
  return true
}

/** A card, and whether its « belote » is said with it. */
interface ChosenCard {
  card: Card
  belote: boolean
}

/** What the bot plays from there; null when it is not his turn, or when he has nothing to play. */
async function chooseFor(
  player: PlayerId,
  game: GameDoc,
  events: GameEvent[],
  hand: Card[],
  level: BotLevel,
): Promise<ChosenCard | null> {
  const state = playFromEvents(events, game.dealer, tableOf(game))
  if (!state || currentPlayer(state) !== player) return null

  const playable = playableFor(state, player, hand)
  if (playable.length === 0) return null

  // Le contrat de la donne en cours : `find` sur tout le journal renvoyait celui de la
  // première donne, et le bot jouait ensuite avec un faux preneur.
  const contract = [...currentDeal(events)].reverse().find((e) => e.type === 'contract_set')
  const taker = contract && contract.type === 'contract_set' ? contract.taker : player

  const view: BotView = {
    me: player,
    seating: tableOf(game),
    hand,
    trump: state.trump,
    taker: taker,
    current: state.current,
    completed: state.completed,
  }
  // Le bot ★ réfléchit avec le solveur, sur ce qu'il sait seulement ; le bot de base suit ses règles.
  const calls = beloteDeclarations(events)
  const card =
    level === 'expert' && contract && contract.type === 'contract_set'
      ? await expertCard(
          {
            ...view,
            contract: { value: contract.value, capot: contract.capot, generale: contract.generale },
            beloteDeclared: [...calls.keys()][0] ?? null,
          },
          playable,
        )
      : chooseCard(view, playable)

  // BEL-2 — un bot n'oublie jamais sa belote.
  const belote = canDeclareBelote(state, player, card, hand, state.trump, (calls.get(player) ?? 0) > 0)
  return { card, belote }
}

/** Plays it. False when there was nothing to play: nothing was written. */
async function placeCard(
  code: string,
  player: PlayerId,
  chosen: ChosenCard | null,
  c: Client,
  thinkMs?: number,
): Promise<boolean> {
  if (!chosen) return false
  await playCard(code, player, chosen.card, chosen.belote, c, thinkMs)
  return true
}
