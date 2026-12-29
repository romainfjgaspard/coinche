/**
 * État de la session : qui je suis, dans quelle partie, et ce que je vois.
 * Le `playerId` est mémorisé dans le navigateur pour qu'un rafraîchissement
 * ne fasse pas perdre son siège.
 */
import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { getDoc } from '../firebase/meter'
import { type Card, sortHand } from '../game/cards'
import type { PlayerId } from '../game/players'
import {
  ConcurrentWrite,
  type GameDoc,
  type KnownState,
  ackDeal,
  allSeatsTaken,
  answerUndo as answerUndoInDb,
  cancelGame,
  createGame,
  deal,
  gameRef,
  moveSeat,
  placeBid,
  primeJournal,
  playCard,
  readArchives,
  recoverArchive,
  recoverDeal,
  replay as replayGame,
  reclaimSeat as reclaimSeatInDb,
  requestUndo as requestUndoInDb,
  restoreCard,
  setOptions,
  setPause,
  setSeating,
  signIn,
  takeSeat,
  watchEvents,
  watchGame,
  watchHand,
} from '../firebase/game'
import type { Archive } from '../game/archive'
import type { GameEvent } from '../game/events'
import {
  type BiddingEntry,
  canCoinche,
  canSurcoinche,
  coincheAnswers,
  taker as takerOf,
  currentBidder,
  legalValues,
  outcome,
} from '../game/bidding'
import { type CompletedTrick, canDeclareBelote, currentPlayer, isDealOver, playableFor } from '../game/play'
import { TRICK_VISIBLE_MS } from '../game/display'
import {
  beloteDeclarations,
  biddingFromEvents,
  currentDeal,
  playFromEvents,
  starsInGame,
} from '../game/replay'
import {
  type DealSummary,
  type ThinkTime,
  type Tally,
  deals,
  momentum,
  thinkTimes,
  runningScores,
  tallies,
} from '../game/stats'
import { DEFAULT_SEATING, type Seating, teamOfPlayer } from '../game/players'
import { type Finesse, finesseTallies, finessesOfGame } from '../game/finesses'
import type { BotLevel } from '../game/bot'
import { type BotHandle, type PublicFeed, startBot } from '../firebase/botRunner'
import { mainClient } from '../firebase/app'
import { nameOf } from './roster'
import { lastRefusal, pendingUndo, undoableBid, undoableCard, withoutUndone } from '../game/undo'
import { saveAnalysis, watchAnalyses } from '../firebase/analyses'
import { followSwitches, readEnculette } from '../firebase/enculette'
import { pointTable, readTable, tableFromAddress } from '../firebase/tables'
import { copyDecor } from '../firebase/decor'
import type { JudgedCard } from '../game/cardAnalysis'

const STORE_KEY = 'coinche.session'
/**
 * Once the last trick is laid, the count and the end of the game follow within a second:
 * past this delay, the phone that was closing the deal is taken for lost.
 */
const UNDECIDED_DEAL_MS = 4000
/** How long the client that ended a game has to write its archive before others step in. */
const UNARCHIVED_GAME_MS = 8000
/** Le dernier code de partie utilisé : l'accueil le pré-remplit. */
export const LAST_CODE_KEY = 'coinche.dernierCode'

interface Persisted {
  playerId: PlayerId | null
  code: string | null
}

function restore(): Persisted {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (raw) return JSON.parse(raw) as Persisted
  } catch {
    // Navigation privée, stockage bloqué : on repart d'une session vierge.
  }
  return { playerId: null, code: null }
}

function persist(value: Persisted): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(value))
  } catch {
    // Sans mémoire locale on rejoue l'écran d'accueil : ce n'est pas bloquant.
  }
}

/** Le code de partie de l'adresse (`?code=ABCD`), s'il y en a un, lu au chargement. */
function linkCode(): string | null {
  try {
    const c = new URLSearchParams(location.search).get('code')?.trim().toUpperCase() ?? ''
    return /^[A-Z]{4}$/.test(c) ? c : null
  } catch {
    return null
  }
}

/**
 * Le code de la partie en cours reste dans l'adresse : on peut la copier pour la partager,
 * la mettre en favori, ou la rouvrir pour revenir à sa place. Il disparaît en quittant.
 */
function showCodeInAddress(c: string | null): void {
  try {
    const url = new URL(location.href)
    if (c) url.searchParams.set('code', c)
    else url.searchParams.delete('code')
    if (url.href !== location.href) history.replaceState(history.state, '', url)
  } catch {
    // Adresse non modifiable (aperçu, test) : sans gravité.
  }
}

export const useSession = defineStore('session', () => {
  const saved = restore()
  /** Le lien ouvert, à comparer à la partie mémorisée : c'est lui qui décide. */
  let opened = linkCode()
  /** La table nommée de l'adresse (`?table=potes`) : son lien mène à sa partie en cours. */
  const tableName = ref<string | null>(tableFromAddress())
  /** La table n'a pas de partie en cours : l'accueil propose d'en lancer une. */
  const tableIdle = ref(false)
  /** La table a été lue : avant, l'accueil ne sait pas encore quoi proposer. */
  const tableChecked = ref(false)
  /**
   * Le code du lien tant qu'on n'est dans aucune partie : l'accueil le pré-remplit, et il
   * reste dans l'adresse. Oublié dès qu'on rejoint une partie ou qu'on la quitte.
   */
  const linkedCode = ref<string | null>(opened)

  const uid = ref<string | null>(null)
  const playerId = ref<PlayerId | null>(saved.playerId)
  const code = ref<string | null>(saved.code)
  const game = ref<GameDoc | null>(null)
  /**
   * The game the document in `game` belongs to. Not always `code`: on moving to another
   * game, `code` changes first, and `game` keeps the previous document until the new one is
   * read.
   */
  const loadedCode = ref<string | null>(null)
  // Le code dans l'adresse suit la partie ; hors partie, celui du lien ouvert.
  watch(code, (c) => {
    if (c) linkedCode.value = null
    showCodeInAddress(c ?? linkedCode.value)
  })
  watch(
    code,
    (c) => {
      if (!c) return
      try {
        localStorage.setItem(LAST_CODE_KEY, c)
      } catch {
        /* pré-remplissage perdu, sans gravité */
      }
    },
    { immediate: true },
  )
  /** La pause en cours : qui l'a mise. Nulle : on joue. */
  const pause = computed(() => game.value?.pause ?? null)
  const hand = ref<Card[]>([])
  const events = ref<GameEvent[]>([])
  /** Parties terminées, pour l'onglet « toutes les parties ». */
  const archives = ref<Archive[]>([])
  const error = ref<string | null>(null)
  const busy = ref(false)

  let stopGame: (() => void) | null = null
  let stopHand: (() => void) | null = null
  let stopEvents: (() => void) | null = null
  let stopAnalyses: (() => void) | null = null
  /** Les analyses carte par carte déjà faites dans cette partie, par numéro de donne. */
  const analyses = ref<Map<number, JudgedCard[]>>(new Map())

  const seated = computed(() => Boolean(playerId.value && game.value?.seats[playerId.value]))
  const ready = computed(() => Boolean(game.value && allSeatsTaken(game.value)))
  /** Qui est déjà assis : un joueur absent de la liste n'est pas là. */
  const takenBy = computed<Partial<Record<PlayerId, boolean>>>(() =>
    Object.fromEntries(Object.keys(game.value?.seats ?? {}).map((p) => [p, true])),
  )
  /** Les joueurs assis, dans l'ordre du placement quand la table est complète. */
  // Seulement ceux qui sont assis : après « Rejouer », le placement liste déjà les quatre,
  // et le salon affichait « En attente de 0 joueur » sans bouton pour lancer.
  const present = computed<PlayerId[]>(() => {
    const g = game.value
    if (!g) return []
    return g.seating ? g.seating.filter((p) => g.seats[p]) : Object.keys(g.seats)
  })
  /** Ceux que le placement attend encore : prévus, pas encore assis. */
  const missing = computed<PlayerId[]>(() => {
    const g = game.value
    return g?.seating ? g.seating.filter((p) => !g.seats[p]) : []
  })

  function subscribe(gameCode: string): void {
    stopGame?.()
    stopHand?.()
    stopEvents?.()
    stopAnalyses?.()
    analyses.value = new Map()
    stopAnalyses = watchAnalyses(gameCode, (m) => (analyses.value = m))
    stopGame = watchGame(
      gameCode,
      (g) => {
        loadedCode.value = gameCode
        game.value = g
      },
      mainClient,
      (reason) => {
        if (code.value !== gameCode) return
        // La partie n'existe pas : retour à l'accueil, avec un mot.
        if (reason === 'absent') {
          leave()
          opinion.value = `La partie ${gameCode} n'existe plus.`
          return
        }
        // Écoute coupée (réseau, quota Firestore dépassé…) : on garde la partie et on
        // réessaie. Renvoyer à l'accueil faisait oublier le code, et la partie en cours
        // devenait introuvable — c'est arrivé le 13/10 au soir, quota épuisé.
        error.value = 'Connexion à la partie perdue — nouvelle tentative…'
        setTimeout(() => {
          if (code.value === gameCode) subscribe(gameCode)
        }, 5000)
      },
    )
    // Les enchères et les cartes annulées sur vote sortent du journal dès la lecture : la
    // table, les statistiques et les bots ne les voient jamais.
    stopEvents = watchEvents(gameCode, (e) => {
      // Le journal brut nourrit aussi le cache des écritures : elles n'ont rien à relire.
      primeJournal(gameCode, e)
      events.value = withoutUndone(e)
    })
    if (playerId.value) stopHand = watchHand(gameCode, playerId.value, (c) => (hand.value = c))
  }

  // --- État dérivé du journal : rien n'est stocké en double.

  const seating = computed<Seating>(() => game.value?.seating ?? DEFAULT_SEATING)

  const bidding = computed(() =>
    game.value ? biddingFromEvents(events.value, game.value.dealer, seating.value) : null,
  )
  const biddingResult = computed(() => (bidding.value ? outcome(bidding.value) : null))
  /** On peut reprendre une enchère pendant les enchères, une carte pendant le jeu. */
  const mayUndo = computed(() => game.value?.phase === 'bidding' || game.value?.phase === 'playing')
  /** Une annulation d'enchère ou de carte en cours de vote : la parole est suspendue. */
  const undoPending = computed(() => (mayUndo.value ? pendingUndo(events.value) : null))
  const toBid = computed(() => (bidding.value && !undoPending.value ? currentBidder(bidding.value) : null))
  /** Ma dernière enchère, ou ma dernière carte, tant que je peux encore demander à la reprendre. */
  const myUndoableBid = computed(() => {
    if (!playerId.value || undoPending.value) return null
    if (game.value?.phase === 'bidding') return undoableBid(events.value, playerId.value)
    if (game.value?.phase === 'playing') return undoableCard(events.value, playerId.value)
    return null
  })
  /** Ma demande vient d'être refusée : par qui. */
  const undoRefusedBy = computed(() => {
    const r = mayUndo.value ? lastRefusal(events.value) : null
    return r && r.player === playerId.value ? r.by : null
  })
  const myBidTurn = computed(
    () => toBid.value !== null && toBid.value === playerId.value && !bidSending.value,
  )
  /**
   * CO-6 — coinché : le preneur et son partenaire répondent chacun (laisser jouer ou
   * surcoincher), sans attendre leur tour.
   */
  /** Qui tient l'enchère la plus haute. */
  const biddingTaker = computed(() => (bidding.value ? takerOf(bidding.value) : null))
  const answersCoinche = computed(() =>
    Boolean(
      game.value?.phase === 'bidding' &&
      bidding.value &&
      playerId.value &&
      !undoPending.value &&
      !bidSending.value &&
      coincheAnswers(bidding.value).includes(playerId.value),
    ),
  )
  const bidValues = computed(() => (bidding.value ? legalValues(bidding.value) : []))
  // Seulement pendant les enchères : l'historique des annonces reste lisible une fois le
  // contrat fixé, et le bouton « Coincher », sorti du panneau, restait affiché en plein jeu.
  const inBidding = computed(() => game.value?.phase === 'bidding')
  const mayCoinche = computed(() =>
    Boolean(
      inBidding.value &&
      !undoPending.value &&
      bidding.value &&
      playerId.value &&
      canCoinche(bidding.value, playerId.value),
    ),
  )
  const maySurcoinche = computed(() =>
    Boolean(
      inBidding.value &&
      !undoPending.value &&
      bidding.value &&
      playerId.value &&
      canSurcoinche(bidding.value, playerId.value),
    ),
  )

  const play = computed(() =>
    game.value ? playFromEvents(events.value, game.value.dealer, seating.value) : null,
  )
  /**
   * A deal its last player left half closed, the table frozen in « playing »: either the
   * eight tricks are played and the count never came, or the deal is counted and the phase
   * never moved, which only happens to the deal that ends the game (below the target, the
   * count and the next phase go in one write). After a few seconds every seated player
   * tries to finish the job; `recoverDeal` lets a single one write.
   *
   * Both states also exist for an instant in a healthy game, between two writes of the
   * phone that closes the deal: the timer is cleared as soon as the table moves on. The
   * game repaired is the one the document belongs to (`loadedCode`).
   */
  let undecidedTimer: ReturnType<typeof setTimeout> | undefined
  watch(
    () =>
      game.value?.phase === 'playing' &&
      seated.value &&
      (currentDeal(events.value).some((e) => e.type === 'deal_done') ||
        (play.value && isDealOver(play.value)))
        ? `${loadedCode.value}|${game.value.dealNumber}|${events.value.length}`
        : '',
    (key) => {
      clearTimeout(undecidedTimer)
      const gameCode = loadedCode.value
      if (!key || !gameCode) return
      // A little randomness: the four phones do not all show up at the same instant.
      undecidedTimer = setTimeout(
        () => void recoverDeal(gameCode).catch((e) => console.warn('[décompte]', gameCode, e)),
        UNDECIDED_DEAL_MS + Math.random() * 1500,
      )
    },
    { immediate: true },
  )
  /**
   * A finished game whose archive was never written: the client that ended it vanished
   * right after the last deal. A few seconds later, every seated player checks and writes
   * it if it is still missing. Each game is checked once per tab, and the timer is not
   * cancelled on leaving: « Rejouer » moves everyone to the next game within seconds.
   *
   * The game checked is the one the finished document belongs to, not `code`: while the
   * table moves to the next game, `code` already names it and the document is still the
   * finished one. Reading `code` there would mark the next game as checked before it has
   * begun, and leave nothing to catch its own missing archive.
   */
  const archiveChecked = new Set<string>()
  watch(
    () => (game.value?.phase === 'finished' && seated.value ? loadedCode.value : null),
    (gameCode) => {
      if (!gameCode || archiveChecked.has(gameCode)) return
      archiveChecked.add(gameCode)
      setTimeout(
        () => void recoverArchive(gameCode).catch((e) => console.warn('[archive]', gameCode, e)),
        UNARCHIVED_GAME_MS + Math.random() * 4000,
      )
    },
    { immediate: true },
  )
  /** Ma carte en route vers le serveur : déjà sur le tapis à l'écran, plus dans ma main. */
  const sendingCard = ref<Card | null>(null)
  // Dès que le journal la montre posée, ou que la donne change, l'affichage rejoint le réel.
  watch([events, () => game.value?.dealNumber], () => {
    const c = sendingCard.value
    if (
      c &&
      (play.value?.current.some((x) => x.card === c) ||
        play.value?.completed.some((t) => t.plays.some((x) => x.card === c)) ||
        !play.value)
    )
      sendingCard.value = null
  })
  const toPlay = computed(() => (play.value ? currentPlayer(play.value) : null))
  const myPlayTurn = computed(
    () =>
      toPlay.value !== null && toPlay.value === playerId.value && !sendingCard.value && !undoPending.value,
  )
  /**
   * Une carte qu'on m'a laissé reprendre : je la remets moi-même dans ma main, seul à
   * pouvoir y écrire. Relancé à chaque changement du journal ou de la main, jusqu'à ce
   * qu'elle y soit — y compris en revenant à la table après une coupure.
   */
  watch([events, hand], () => {
    if (!code.value || !playerId.value || game.value?.phase !== 'playing') return
    const me = playerId.value
    const deal = currentDeal(events.value)
    const played = new Set(deal.flatMap((e) => (e.type === 'card_played' ? [e.card] : [])))
    const missing = deal.some(
      (e) => e.type === 'card_undone' && e.of === me && !played.has(e.card) && !hand.value.includes(e.card),
    )
    if (missing) restoreCard(code.value, me).catch((e) => console.warn('[main]', e))
  })
  const playable = computed(() =>
    play.value && playerId.value ? playableFor(play.value, playerId.value, hand.value) : [],
  )

  /** Ce que chacun a annoncé de sa belote dans la donne en cours (1 : belote, 2 : rebelote). */
  const beloteCalls = computed(() => beloteDeclarations(events.value))
  /** BEL-2 — l'icône d'annonce n'apparaît que sur le Roi et la Dame d'atout. */
  const beloteCards = computed(() => {
    if (!play.value || !playerId.value) return []
    const already = (beloteCalls.value.get(playerId.value) ?? 0) > 0
    return hand.value.filter((c) =>
      canDeclareBelote(play.value!, playerId.value!, c, hand.value, play.value!.trump, already),
    )
  })
  /** Le bouton dit « Rebelote » sur la seconde tête, la belote déjà annoncée. */
  const beloteLabel = computed(() =>
    playerId.value && (beloteCalls.value.get(playerId.value) ?? 0) > 0 ? 'Rebelote' : 'Belote',
  )

  /** Le pli qui vient de se fermer, qu'il soit encore sur le tapis ou déjà ramassé. */
  const trickClosed = computed(() => play.value?.completed.at(-1) ?? null)

  /** Ma main, triée pour l'affichage : atout en tête dès qu'il est connu. */
  const sortedHand = computed(() =>
    sortHand(
      hand.value.filter((c) => c !== sendingCard.value),
      play.value?.trump ?? null,
    ),
  )

  /**
   * Le pli qui vient de se fermer, laissé sur le tapis `TRICK_VISIBLE_MS` : sans cette
   * tenue, la quatrième carte disparaissait à l'instant même où elle était posée, et
   * personne ne voyait qui ramassait.
   */
  const heldTrick = ref<CompletedTrick | null>(null)
  let heldTimer: ReturnType<typeof setTimeout> | undefined
  watch(
    () => play.value?.completed.length ?? 0,
    (n, before) => {
      clearTimeout(heldTimer)
      if (n > before && trickClosed.value) {
        heldTrick.value = trickClosed.value
        heldTimer = setTimeout(() => {
          heldTrick.value = null
        }, TRICK_VISIBLE_MS)
      } else {
        heldTrick.value = null
      }
    },
  )

  /** Ce que le tapis montre : le pli en cours, sinon celui qu'on vient de ramasser. */
  const shownTrick = computed(() => {
    const pending =
      sendingCard.value && playerId.value && !play.value?.current.some((x) => x.card === sendingCard.value)
        ? [{ player: playerId.value, card: sendingCard.value }]
        : []
    const current = [...(play.value?.current ?? []), ...pending]
    if (current.length > 0) return { plays: current, winner: null as PlayerId | null }
    if (heldTrick.value) return { plays: heldTrick.value.plays, winner: heldTrick.value.winner }
    return { plays: [], winner: null as PlayerId | null }
  })
  /**
   * Les plis ramassés, pour l'affichage : celui qui est encore posé sur le tapis n'y
   * compte qu'une fois disparu. Auparavant « dernier pli » et compteurs changeaient dès
   * la quatrième carte posée, pendant que le pli était encore sous les yeux.
   */
  const tricksTaken = computed(() => {
    const tricks = play.value?.completed ?? []
    const onFelt = heldTrick.value !== null && (play.value?.current.length ?? 0) === 0
    return onFelt ? tricks.slice(0, -1) : tricks
  })
  const lastTrick = computed(() => tricksTaken.value.at(-1) ?? null)
  const trickCounts = computed<[number, number]>(() => {
    const counts: [number, number] = [0, 0]
    for (const t of tricksTaken.value) counts[teamOfPlayer(t.winner, seating.value)] += 1
    return counts
  })
  const stars = computed(() => starsInGame(events.value, seating.value))

  // --- Statistiques : tout se déduit du journal, donc tout est déjà temps réel.
  const dealSummaries = computed<DealSummary[]>(() => deals(events.value, seating.value))
  const scoreCurve = computed(() => runningScores(dealSummaries.value))
  const momentumBars = computed(() => momentum(dealSummaries.value))
  const playerTallies = computed<Map<PlayerId, Tally>>(() => tallies(dealSummaries.value, seating.value))
  /** Temps de réflexion de chacun sur la partie, pour annoncer et pour jouer. */
  const gameThinkTimes = computed<Map<PlayerId, ThinkTime>>(() => thinkTimes(events.value))
  /** Les impasses se révèlent au fil des plis : définitives à la fin de chaque donne. */
  const finesses = computed<Finesse[]>(() =>
    game.value ? finessesOfGame(events.value, game.value.dealer, seating.value) : [],
  )
  const finesseCounts = computed(() => finesseTallies(finesses.value))
  const myTeam = computed(() => (playerId.value ? teamOfPlayer(playerId.value, seating.value) : 0))

  /** DEC-9 — la honte complète vient d'être atteinte dans cette partie. */
  const shame = computed(() => {
    const e = [...events.value].reverse().find((x) => x.type === 'full_shame')
    return e && e.type === 'full_shame' ? e : null
  })

  /** DEC-8 — étoile décrochée sur la donne qui vient de finir. */
  const lastStar = computed(() => {
    const e = [...currentDeal(events.value)].reverse().find((x) => x.type === 'deal_done')
    return e && e.type === 'deal_done' ? e.shameStar : null
  })

  async function run<T>(fn: () => Promise<T>): Promise<T | null> {
    busy.value = true
    error.value = null
    try {
      return await fn()
    } catch (e) {
      // Un coup dépassé par un autre déjà enregistré n'est pas une erreur à montrer :
      // la table se met à jour d'elle-même, et si c'est encore à nous, on rejoue.
      if (e instanceof ConcurrentWrite) console.info('[coup dépassé]', e.message)
      else error.value = e instanceof Error ? e.message : String(e)
      return null
    } finally {
      busy.value = false
    }
  }
  // Un message d'erreur s'efface de lui-même : il restait affiché des donnes entières.
  watch(error, (e) => {
    if (e)
      setTimeout(() => {
        if (error.value === e) error.value = null
      }, 6000)
  })

  /** Charge une partie sans y prendre place — sert à griser les sièges occupés. */
  async function peek(gameCode: string): Promise<void> {
    await signIn()
    const snap = await getDoc(gameRef(gameCode))
    loadedCode.value = snap.exists() ? gameCode : null
    game.value = snap.exists() ? (snap.data() as GameDoc) : null
    if (!snap.exists()) error.value = `Aucune partie au code ${gameCode}`
  }

  async function create(player: PlayerId): Promise<void> {
    await run(async () => {
      uid.value = await signIn()
      const newCode = await createGame(player)
      // Créée depuis le lien d'une table : la table pointe désormais sur elle.
      if (tableName.value) {
        await pointTable(tableName.value, newCode)
        tableIdle.value = false
        // The game starts from the table's last decor (docs/DECOR.md): a write apart, after.
        await copyDecor(
          { kind: 'tables', id: tableName.value },
          { kind: 'games', id: newCode },
          player,
        ).catch((e) => console.warn('[decor]', e))
      }
      playerId.value = player
      code.value = newCode
      persist({ playerId: player, code: newCode })
      subscribe(newCode)
    })
  }

  async function join(gameCode: string, player: PlayerId): Promise<void> {
    await run(async () => {
      uid.value = await signIn()
      const snap = await getDoc(gameRef(gameCode))
      if (!snap.exists()) throw new Error(`Aucune partie au code ${gameCode}`)
      const g = snap.data() as GameDoc
      const seat = g.seats[player]
      // Ma place, tenue par une session perdue (autre appareil, données effacées) : je la
      // reprends ici. Sinon, la prise de siège habituelle.
      if (seat && seat.uid !== uid.value && !seat.bot && g.dealNumber > 0) await moveSeat(gameCode, player)
      else await takeSeat(gameCode, player)
      playerId.value = player
      code.value = gameCode
      persist({ playerId: player, code: gameCode })
      subscribe(gameCode)
    })
  }

  /** Les bots lancés depuis cet onglet : on les arrête en quittant. */
  const bots = ref<BotHandle[]>([])
  /** La donne dont un humain a lu le décompte : un bot donneur peut alors redistribuer. */
  const dealAcknowledged = ref<number | null>(null)
  /** Le donneur est un bot que cet onglet fait tourner : c'est à nous de lui dire de continuer. */
  const botDealerHere = computed(() =>
    Boolean(game.value && bots.value.some((b) => b.player === game.value!.dealer)),
  )

  function continueToNextDeal(): void {
    if (game.value) dealAcknowledged.value = game.value.dealNumber
  }

  // --- Entre deux donnes : on attend que tous les humains aient vu le décompte.

  /** Entre deux donnes (décompte, ou donne blanche), avant la distribution suivante. */
  const betweenDeals = computed(
    () =>
      game.value?.phase === 'scoring' || (game.value?.phase === 'lobby' && (game.value?.dealNumber ?? 0) > 0),
  )
  /** Qui a dit « prêt » pour la donne qui vient de finir. */
  const readyPlayers = computed(() => {
    const n = game.value?.dealNumber
    return new Set(
      events.value.flatMap((e) => (e.type === 'deal_ack' && e.dealNumber === n ? [e.player] : [])),
    )
  })
  /** Les humains qu'on attend encore : les bots n'ont rien à lire. */
  const awaitedPlayers = computed<PlayerId[]>(() => {
    const g = game.value
    if (!g || !betweenDeals.value) return []
    return (Object.keys(g.seats) as PlayerId[]).filter((p) => !g.seats[p]?.bot && !readyPlayers.value.has(p))
  })
  const iAmReady = computed(() => Boolean(playerId.value && readyPlayers.value.has(playerId.value)))
  /** Le donneur peut passer outre : quelqu'un est parti sans le dire. */
  const forcedDeal = ref<number | null>(null)

  async function readyForNext(): Promise<void> {
    if (!code.value || !playerId.value || !game.value || iAmReady.value) return
    continueToNextDeal()
    const n = game.value.dealNumber
    await run(() => ackDeal(code.value!, playerId.value!, n))
  }
  /** Distribuer sans attendre les retardataires : le donneur, ou l'onglet de son bot. */
  function dealAnyway(): void {
    if (!game.value) return
    forcedDeal.value = game.value.dealNumber
    if (game.value.dealer === playerId.value) void startDeal()
  }
  // Je suis le donneur : dès que tout le monde est prêt, la donne part d'elle-même.
  watch(
    () => (betweenDeals.value && game.value?.dealer === playerId.value ? awaitedPlayers.value.length : -1),
    (left) => {
      if (left === 0 && game.value?.phase !== 'finished') void startDeal()
    },
  )
  /**
   * Installe un bot sur un siège libre.
   *
   * Il tourne avec la session de cet onglet, celle du joueur qui l'héberge : les règles
   * Firestore n'autorisent qu'un joueur assis à reprendre ou à remplacer un siège, et ce
   * joueur doit donc être celui qui fait tourner le bot. Ce que le bot décide ne dépend
   * que de sa main et du journal public (`bot.ts`, `botExpert.ts`) : il ne triche pas,
   * même si la session lui donnerait accès aux mains des autres bots de l'onglet.
   */
  async function addBot(
    player: PlayerId,
    level: BotLevel = 'basic',
    takeOverFrom?: string,
    replacesHuman = false,
  ): Promise<void> {
    if (!code.value) return
    const launch = async () => {
      // `?botDelay=` permet aux tests d'accélérer la table sans toucher au jeu.
      const delayMs = Number(new URLSearchParams(location.search).get('botDelay')) || undefined
      // L'onglet écoute déjà la partie et le journal : les bots s'y branchent au
      // lieu de rouvrir des connexions, que le navigateur finirait par étrangler.
      const feed: PublicFeed = (cb) => {
        cb(game.value, events.value)
        return watch([game, events], () => cb(game.value, events.value), { deep: false })
      }
      bots.value.push(
        await startBot(code.value!, player, {
          level,
          delayMs,
          feed,
          client: mainClient,
          // La première donne part du salon ; les suivantes, quand tous les humains ont vu
          // le décompte — ou quand le donneur a choisi de ne plus attendre.
          mayDealNext: (n) =>
            n === 0
              ? dealAcknowledged.value === n
              : game.value?.dealNumber === n && (awaitedPlayers.value.length === 0 || forcedDeal.value === n),
          takeOverFrom,
          replacesHuman,
          onDetache: () => {
            bots.value = bots.value.filter((b) => b.player !== player)
          },
        }),
      )
    }
    // Une reprise se fait sans bruit : perdue face à un autre onglet, elle n'est pas une erreur.
    if (!takeOverFrom || replacesHuman) {
      await run(launch)
      return
    }
    try {
      await launch()
    } catch (e) {
      console.warn('[reprise]', player, e)
    }
  }

  function stopBots(): void {
    for (const b of bots.value) b.stop()
    bots.value = []
  }

  // --- Des bots qui survivent à leur onglet.
  //
  // Un bot tourne dans l'onglet de celui qui l'a ajouté. Onglet fermé ou rechargé, le
  // bot « réfléchissait » pour toujours et la table restait figée : il fallait vider
  // le cache pour s'en sortir. Deux parades : l'onglet rechargé relance ses bots, et
  // tout autre onglet reprend un bot qui ne joue plus.

  /**
   * Les bots que cet onglet fait tourner : de quoi les relancer s'il est rechargé.
   * Dans `sessionStorage`, propre à l'onglet : partagée, la mémoire faisait reprendre
   * par un second onglet les bots qu'un premier faisait encore tourner.
   */
  const BOTS_KEY = 'coinche.bots'
  watch(
    () => bots.value.map((b) => `${b.player}:${b.level}`).join(','),
    () => {
      if (!code.value) return
      try {
        sessionStorage.setItem(
          BOTS_KEY,
          JSON.stringify({
            code: code.value,
            bots: bots.value.map((b) => ({ player: b.player, level: b.level })),
          }),
        )
      } catch {
        // Sans stockage, la reprise par un autre onglet prendra le relais.
      }
    },
  )
  /** Au rechargement, une fois la partie lue : on reprend les bots qu'on faisait tourner. */
  let relaunched = ''
  watch(game, (g) => {
    if (!g || !code.value || relaunched === code.value) return
    relaunched = code.value
    if (g.phase === 'finished' || g.phase === 'cancelled') return
    let memo: { code: string; bots: { player: PlayerId; level: BotLevel }[] } | null
    try {
      memo = JSON.parse(sessionStorage.getItem(BOTS_KEY) ?? 'null')
    } catch {
      memo = null
    }
    if (memo?.code !== code.value) return
    for (const b of memo.bots) {
      const seat = g.seats[b.player]
      if (seat?.bot && !bots.value.some((x) => x.player === b.player))
        void addBot(b.player, b.level, seat.uid)
    }
  })

  /**
   * Qui doit agir maintenant, si c'est un bot qu'on ne fait pas tourner ici. Le donneur
   * compte aussi entre deux donnes : sans lui, personne ne redistribue.
   */
  const awaitedBot = computed<{ player: PlayerId; dealer: boolean } | null>(() => {
    const g = game.value
    if (!g || g.pause || !allSeatsTaken(g)) return null
    const here = (p: PlayerId) => bots.value.some((b) => b.player === p)
    const expected =
      g.phase === 'bidding'
        ? toBid.value
        : g.phase === 'playing'
          ? toPlay.value
          : g.phase === 'scoring' || (g.phase === 'lobby' && g.dealNumber > 0)
            ? g.dealer
            : null
    if (!expected || !g.seats[expected]?.bot || here(expected)) return null
    return { player: expected, dealer: g.phase === 'scoring' || g.phase === 'lobby' }
  })
  /** Le dernier signe de vie de la table : un événement, un changement de phase. */
  let lastProgress = Date.now()
  /** Une horloge réactive, pour qu'un silence prolongé finisse par se voir à l'écran. */
  const clock = ref(Date.now())
  const silentSince = ref(Date.now())
  watch(
    () =>
      `${events.value.length}|${game.value?.phase}|${game.value?.dealNumber}|${Boolean(game.value?.pause)}`,
    () => {
      lastProgress = Date.now()
      silentSince.value = lastProgress
    },
  )

  /**
   * Un joueur humain à qui c'est le tour et qui ne répond plus depuis une minute : on
   * propose aux autres de le remplacer par un bot. Pas pendant une pause, ni pour moi.
   */
  const ABSENCE_MS = 60000
  const absentHuman = computed<PlayerId | null>(() => {
    const g = game.value
    if (!g || g.pause || !playerId.value) return null
    // Entre deux donnes, c'est le donneur qu'on attend : sans lui, personne ne redistribue.
    const expected =
      g.phase === 'bidding'
        ? toBid.value
        : g.phase === 'playing'
          ? toPlay.value
          : (g.phase === 'scoring' || (g.phase === 'lobby' && g.dealNumber > 0)) && allSeatsTaken(g)
            ? g.dealer
            : null
    if (!expected || expected === playerId.value || g.seats[expected]?.bot) return null
    return clock.value - silentSince.value >= ABSENCE_MS ? expected : null
  })
  async function replaceWithBot(p: PlayerId): Promise<void> {
    const seat = game.value?.seats[p]
    if (!seat || seat.bot) return
    await addBot(p, 'basic', seat.uid, true)
  }

  /** Ma place a été reprise depuis un autre appareil : cet onglet n'a plus la main. */
  const movedAway = computed(() => {
    const s = playerId.value ? game.value?.seats[playerId.value] : undefined
    return Boolean(s && !s.bot && uid.value && s.uid !== uid.value && s.formerUid === uid.value)
  })

  /** Ma place, prise par un bot pendant mon absence : je peux la reprendre. */
  const seatTaken = computed(() => {
    const s = playerId.value ? game.value?.seats[playerId.value] : undefined
    // Les règles ne laissent reprendre la place qu'au compte qui l'occupait : sur cet appareil.
    return Boolean(s?.bot && s.replaced && s.uid !== uid.value && s.formerUid === uid.value)
  })
  async function reclaimSeat(): Promise<void> {
    if (!code.value || !playerId.value) return
    const done = await run(async () => {
      await reclaimSeatInDb(code.value!, playerId.value!)
      return true
    })
    // La main est relue avec le siège retrouvé : l'écoute d'avant avait été refusée.
    if (done && code.value) subscribe(code.value)
  }
  /**
   * Un bot silencieux depuis trop longtemps : on le reprend ici. Un bot joue en
   * quelques secondes ; entre deux donnes, on laisse aux humains le temps de lire le
   * décompte. Le décalage par siège évite que les trois autres onglets se précipitent
   * ensemble — la transaction n'en laisse de toute façon passer qu'un.
   */
  const TAKEOVER_MS = 15000
  const DEALER_TAKEOVER_MS = 45000
  setInterval(() => {
    clock.value = Date.now()
    const b = awaitedBot.value
    const g = game.value
    if (!b || !g || busy.value || !playerId.value) return
    const rank = Math.max(0, seating.value.indexOf(playerId.value))
    const delay = (b.dealer ? DEALER_TAKEOVER_MS : TAKEOVER_MS) + rank * 2000
    if (Date.now() - lastProgress < delay) return
    const seat = g.seats[b.player]
    if (!seat) return
    lastProgress = Date.now()
    console.warn('[reprise] le bot', b.player, 'ne joue plus : repris ici')
    void addBot(b.player, seat.level ?? 'basic', seat.uid)
  }, 3000)

  /** Un double clic lançait deux distributions : la seconde se heurtait au verrou. */
  let distribution = false
  async function startDeal(): Promise<void> {
    if (!code.value || distribution) return
    distribution = true
    try {
      await run(() => deal(code.value!))
    } finally {
      distribution = false
    }
  }

  /** Change le placement avant la première donne. */
  /** Charge les condensés de fin de partie. Appelé à l'ouverture de l'onglet global. */
  async function loadArchives(): Promise<void> {
    await run(async () => {
      await signIn()
      archives.value = await readArchives()
    })
  }

  async function chooseOptions(options: { target?: number; blitz?: boolean }): Promise<void> {
    if (!code.value) return
    await run(() => setOptions(code.value!, options))
  }

  async function chooseSeating(next: Seating): Promise<void> {
    if (!code.value || !playerId.value) return
    await run(() => setSeating(code.value!, next, playerId.value!))
  }

  /** Ce que l'onglet sait déjà : l'écriture n'a pas à le relire (voir `KnownState`). */
  const known = (): KnownState | undefined =>
    game.value ? { game: game.value, events: events.value, hand: hand.value } : undefined

  /** Mon annonce part : le panneau se ferme aussitôt, sans attendre la réponse du serveur. */
  const bidSending = ref(false)
  async function bid(entry: BiddingEntry): Promise<void> {
    if (!code.value) return
    // La coinche se prend hors tour : pas de temps de réflexion qui ait un sens.
    const outOfTurn = entry.kind === 'coinche' || entry.kind === 'surcoinche'
    const think = outOfTurn ? undefined : thinkTimeNow()
    bidSending.value = true
    try {
      await run(() => placeBid(code.value!, entry, undefined, think, known()))
    } finally {
      bidSending.value = false
    }
  }

  /**
   * Keeps the analysis of a deal for the four players of a game: nobody will have to run it
   * again. It shows once it is kept, if this device still sits there; rejects when it could
   * not be kept.
   */
  async function storeAnalysis(
    gameCode: string,
    by: PlayerId,
    dealNumber: number,
    judged: JudgedCard[],
  ): Promise<void> {
    const kept = await saveAnalysis(gameCode, dealNumber, judged, by)
    if (code.value === gameCode) analyses.value = new Map(analyses.value).set(dealNumber, kept)
  }

  /** Demander à reprendre ma dernière enchère, sur fausse manipulation. */
  async function requestUndo(): Promise<void> {
    if (!code.value || !playerId.value) return
    await run(() => requestUndoInDb(code.value!, playerId.value!))
  }
  /** Répondre à la demande d'un autre joueur. */
  async function answerUndo(accept: boolean): Promise<void> {
    if (!code.value || !playerId.value) return
    await run(() => answerUndoInDb(code.value!, playerId.value!, accept))
  }

  /**
   * Les cartes en cours d'envoi : la dernière carte part toute seule, et le joueur la
   * touchait souvent en même temps — les deux envois se croisaient, et le second
   * affichait « Quelqu'un a joué en même temps que toi ».
   */
  const inFlight = new Set<string>()
  const cardKey = (card: Card) => `${code.value}|${game.value?.dealNumber}|${card}`
  async function sendCard(card: Card, declareBelote: boolean, thinkMs?: number): Promise<void> {
    if (!code.value || !playerId.value) return
    const key = cardKey(card)
    if (inFlight.has(key)) return
    inFlight.add(key)
    // La carte quitte ma main et file vers le tapis dès la touche : sur un téléphone, la
    // réponse du serveur se faisait attendre et la carte restait sous le doigt.
    sendingCard.value = card
    try {
      const done = await run(async () => {
        await playCard(code.value!, playerId.value!, card, declareBelote, undefined, thinkMs, known())
        return true
      })
      // Refusée : elle revient dans la main. Acceptée : elle reste posée jusqu'à ce que le
      // journal la montre, pour ne pas revenir en main un instant.
      if (!done && sendingCard.value === card) sendingCard.value = null
    } finally {
      inFlight.delete(key)
    }
  }
  async function playTheCard(card: Card, declareBelote = false): Promise<void> {
    await sendCard(card, declareBelote, thinkTimeNow())
  }

  /**
   * Le huitième pli se joue tout seul : il ne reste qu'une carte, il n'y a rien à
   * décider. Un court temps d'attente laisse voir le pli précédent se ramasser. La
   * belote (rebelote sur la dernière carte) s'annonce d'office : elle ne peut que servir.
   */
  let lastCardPlayed: string | null = null
  watch(
    () =>
      myPlayTurn.value && hand.value.length === 1 && heldTrick.value === null && !pause.value
        ? hand.value[0]
        : null,
    (card) => {
      if (!card) return
      const key = `${code.value}|${game.value?.dealNumber}|${card}`
      if (key === lastCardPlayed) return
      lastCardPlayed = key
      setTimeout(() => {
        if (
          myPlayTurn.value &&
          hand.value.length === 1 &&
          hand.value[0] === card &&
          code.value &&
          playerId.value
        ) {
          // Sans temps de réflexion : joué d'office, il fausserait les moyennes.
          void sendCard(card, beloteCards.value.includes(card))
        }
      }, 600)
    },
  )

  function leave(): void {
    linkedCode.value = null
    stopBots()
    stopGame?.()
    stopHand?.()
    stopEvents?.()
    stopAnalyses?.()
    stopGame = stopHand = stopEvents = stopAnalyses = null
    analyses.value = new Map()
    game.value = null
    loadedCode.value = null
    hand.value = []
    events.value = []
    code.value = null
    persist({ playerId: playerId.value, code: null })
  }

  /**
   * Depuis quand c'est à moi, vu de cet écran : le temps de réflexion se mesure ici,
   * sans dépendre des horloges des autres appareils.
   */
  let myTurnSince: number | null = null
  /** Les pauses prises pendant mon tour : elles ne sont pas de la réflexion. */
  let pauseTotal = 0
  let pausedSince: number | null = null
  watch(
    () => myBidTurn.value || myPlayTurn.value,
    (isMine) => {
      myTurnSince = isMine ? Date.now() : null
      pauseTotal = 0
      pausedSince = isMine && pause.value ? Date.now() : null
    },
    { immediate: true },
  )
  watch(
    () => Boolean(pause.value),
    (paused) => {
      if (myTurnSince === null) return
      if (paused) pausedSince = Date.now()
      else if (pausedSince !== null) {
        pauseTotal += Date.now() - pausedSince
        pausedSince = null
      }
    },
  )
  const thinkTimeNow = (): number | undefined => {
    if (myTurnSince === null) return undefined
    const pendingAction = pausedSince === null ? 0 : Date.now() - pausedSince
    return Math.max(0, Date.now() - myTurnSince - pauseTotal - pendingAction)
  }

  /** On ne met en pause que pendant les enchères et le jeu : c'est là que le temps court. */
  const canPause = computed(() => game.value?.phase === 'bidding' || game.value?.phase === 'playing')
  async function togglePause(): Promise<void> {
    if (!code.value || !playerId.value) return
    await run(() => setPause(code.value!, playerId.value!, !pause.value))
  }

  /** Un mot pour l'accueil quand on y revient sans l'avoir choisi : partie annulée. */
  const opinion = ref<string | null>(null)

  /** Arrête la partie pour les quatre, puis retour à l'accueil. */
  async function cancel(): Promise<void> {
    if (!code.value || !playerId.value) return
    const done = await run(async () => {
      await cancelGame(code.value!, playerId.value!)
      return true
    })
    if (done) leave()
  }

  // Annulée par quelqu'un d'autre : chacun revient à l'accueil, avec le nom de qui l'a fait.
  watch(
    () => game.value?.phase,
    (phase) => {
      // A lobby that switched to an enculette is not a cancellation: `gameSwitch` follows it.
      if (phase !== 'cancelled' || game.value?.switchedTo) return
      const by = [...events.value].reverse().find((e) => e.type === 'game_cancelled')
      const who = by && by.type === 'game_cancelled' ? by.player : null
      if (who !== playerId.value) {
        opinion.value = who ? `${nameOf(who)} a annulé la partie.` : 'La partie a été annulée.'
      }
      leave()
    },
  )

  /**
   * Passe à la partie suivante (« Rejouer ») : on s'y assoit — le créateur l'est déjà —
   * et on relance, avec leur niveau, les bots que cet onglet faisait tourner.
   */
  async function switchTo(nextGame: string): Promise<void> {
    const me = playerId.value
    if (!me || code.value === nextGame) return
    const toRestart = bots.value.map((b) => ({ player: b.player, level: b.level }))
    stopBots()
    await run(async () => {
      const g = (await getDoc(gameRef(nextGame))).data() as GameDoc | undefined
      if (!g?.seats[me]) await takeSeat(nextGame, me)
      code.value = nextGame
      persist({ playerId: me, code: nextGame })
      subscribe(nextGame)
    })
    for (const b of toRestart) await addBot(b.player, b.level)
  }

  /** « Rejouer » : l'organisateur crée la partie suivante, les autres y basculent seuls. */
  async function replay(): Promise<void> {
    if (!code.value || !playerId.value) return
    const me = playerId.value
    const finished = code.value
    const nextGame = await run(() => replayGame(finished, me))
    // The next game keeps the decor (docs/DECOR.md): a write apart, after the replay. When
    // two players replay at once, the one who created the game copies it.
    if (nextGame)
      await copyDecor({ kind: 'games', id: finished }, { kind: 'games', id: nextGame }, me).catch((e) =>
        console.warn('[decor]', e),
      )
    // « Rejouer » depuis une table : elle suit la nouvelle partie.
    if (nextGame && tableName.value) await run(() => pointTable(tableName.value!, nextGame))
    if (nextGame) await switchTo(nextGame)
  }

  // Les autres voient apparaître la partie suivante sur la partie finie : ils y basculent.
  watch(
    () => game.value?.nextGame,
    (nextGame) => {
      if (nextGame && game.value?.phase === 'finished') void switchTo(nextGame)
    },
  )

  /**
   * Reprise après rafraîchissement : on se rebranche sur la partie mémorisée. Si la
   * connexion échoue (réseau coupé), on réessaie sans oublier la partie ; l'écran de
   * connexion propose de lui-même, après quelques secondes, de revenir à l'accueil.
   */
  async function resume(): Promise<void> {
    // Le lien d'une table : on cherche sa partie en cours, et c'est elle qu'on ouvre.
    if (tableName.value) {
      const name = tableName.value
      await run(async () => {
        uid.value = await signIn()
        const pointed = await readTable(name)
        // A lobby that switched game points to its replacement: the table follows it.
        const current = pointed ? await followSwitches(pointed) : null
        const g = current ? ((await getDoc(gameRef(current))).data() as GameDoc | undefined) : undefined
        const e = current && !g ? await readEnculette(current) : null
        const live = g && g.phase !== 'finished' && g.phase !== 'cancelled'
        const enculetteLive = Boolean(e && e.phase !== 'finished' && e.phase !== 'cancelled')
        tableIdle.value = !live && !enculetteLive
        tableChecked.value = true
        if (live) {
          opened = current
          linkedCode.value = current
        } else {
          // The table plays an enculette: the home pre-fills its code, and the enculette
          // screen takes over by itself if this device already sits in it.
          if (enculetteLive) linkedCode.value = current
          if (code.value) {
            // La partie mémorisée n'est plus celle de la table : l'accueil propose la suivante.
            code.value = null
            persist({ playerId: playerId.value, code: null })
          }
        }
      })
    }
    // Un lien vers une autre partie que celle en mémoire : il l'emporte. Si cet appareil y a
    // déjà une place, on s'y remet ; sinon l'accueil s'ouvre, le code du lien pré-rempli.
    const link = opened
    if (link && link !== code.value) {
      const ok = await run(async () => {
        uid.value = await signIn()
        const g = (await getDoc(gameRef(link))).data() as GameDoc | undefined
        const mine = g
          ? (Object.keys(g.seats) as PlayerId[]).find((p) => g.seats[p]?.uid === uid.value)
          : undefined
        if (g && mine && g.phase !== 'cancelled') {
          playerId.value = mine
          code.value = link
          persist({ playerId: mine, code: link })
        } else {
          code.value = null
          persist({ playerId: playerId.value, code: null })
        }
        return true
      })
      if (!ok) code.value = null
    }
    if (!code.value || !playerId.value) return
    const gameCode = code.value
    showCodeInAddress(gameCode)
    const ok = await run(async () => {
      uid.value = await signIn()
      subscribe(gameCode)
      return true
    })
    if (!ok && code.value === gameCode && !game.value) setTimeout(() => void resume(), 5000)
  }

  return {
    uid,
    playerId,
    code,
    game,
    hand,
    events,
    archives,
    error,
    busy,
    seated,
    ready,
    takenBy,
    present,
    missing,
    myTeam,
    seating,
    bidding,
    biddingResult,
    analyses,
    storeAnalysis,
    undoPending,
    myUndoableBid,
    undoRefusedBy,
    requestUndo,
    answerUndo,
    toBid,
    myBidTurn,
    bidValues,
    mayCoinche,
    maySurcoinche,
    answersCoinche,
    biddingTaker,
    play,
    toPlay,
    myPlayTurn,
    playable,
    beloteCards,
    beloteLabel,
    beloteCalls,
    pause,
    canPause,
    togglePause,
    lastTrick,
    trickCounts,
    tricksTaken,
    stars,
    shame,
    lastStar,
    sortedHand,
    heldTrick,
    shownTrick,
    dealSummaries,
    scoreCurve,
    momentumBars,
    playerTallies,
    finesses,
    finesseCounts,
    gameThinkTimes,
    peek,
    create,
    join,
    chooseSeating,
    chooseOptions,
    startDeal,
    bid,
    playTheCard,
    leave,
    resume,
    loadArchives,
    opinion,
    cancel,
    replay,
    bots,
    addBot,
    stopBots,
    botDealerHere,
    dealAcknowledged,
    continueToNextDeal,
    awaitedPlayers,
    iAmReady,
    readyForNext,
    dealAnyway,
    absentHuman,
    replaceWithBot,
    seatTaken,
    reclaimSeat,
    movedAway,
    linkedCode,
    tableName,
    tableIdle,
    tableChecked,
  }
})
