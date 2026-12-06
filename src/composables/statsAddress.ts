/**
 * La page des stats dans l'adresse (`?stats=toutes/duos`) : on peut copier le lien d'une
 * page et l'envoyer, ou le mettre en favori. Les mots sont en français, l'adresse se lit.
 *
 * `partie/…` vise la partie en cours, et ne s'ouvre qu'à sa table (avec `?code=`) ;
 * `toutes/…` s'ouvre partout, même depuis l'accueil. A finished game opened from the
 * Parties sub-tab adds its code and its own sub-tab: `toutes/parties/KDVA/encheres`.
 */
export type StatsTab = 'game' | 'global'
export interface StatsPage {
  tab: StatsTab
  view: string
  /** A finished game opened from the Parties sub-tab, and the sub-tab shown in it */
  game?: { code: string; view: string }
}

const TAB_WORDS: Record<StatsTab, string> = { game: 'partie', global: 'toutes' }
const VIEW_WORDS: Record<StatsTab, Record<string, string>> = {
  game: { score: 'score', bidding: 'encheres', playing: 'jeu', deals: 'donnes' },
  global: { duos: 'duos', players: 'joueurs', bidding: 'encheres', playing: 'jeu', games: 'parties' },
}
/** Words of earlier addresses, still opened: the times now live in « Jeu ». */
const OLD_WORDS: Record<StatsTab, Record<string, string>> = {
  game: {},
  global: { temps: 'playing' },
}
const PARAM = 'stats'
/** A game code: four capital letters. */
const CODE = /^[A-Z]{4}$/

/** The view of the given words, or the first one of the tab. */
const viewOf = (tab: StatsTab, word: string | undefined): string => {
  const views = VIEW_WORDS[tab]
  return (
    Object.keys(views).find((v) => views[v] === word) ??
    (word ? OLD_WORDS[tab][word] : undefined) ??
    Object.keys(views)[0]
  )
}

/** La page des stats demandée par l'adresse, ou null. Une page inconnue mène à la première. */
export function readStatsAddress(): StatsPage | null {
  try {
    const raw = new URLSearchParams(location.search).get(PARAM)
    if (!raw) return null
    const [tabWord, viewWord, code, gameWord] = raw.split('/')
    const tab =
      (Object.keys(TAB_WORDS) as StatsTab[]).find((t) => TAB_WORDS[t] === tabWord?.toLowerCase()) ?? 'global'
    const view = viewOf(tab, viewWord?.toLowerCase())
    const upper = code?.toUpperCase()
    if (tab === 'global' && view === 'games' && upper && CODE.test(upper))
      return { tab, view, game: { code: upper, view: viewOf('game', gameWord?.toLowerCase()) } }
    return { tab, view }
  } catch {
    return null
  }
}

/** The words of a page, as the address writes them. */
export function statsWords(page: StatsPage): string {
  const words = [TAB_WORDS[page.tab], VIEW_WORDS[page.tab][page.view] ?? page.view]
  if (page.game) words.push(page.game.code, VIEW_WORDS.game[page.game.view] ?? page.game.view)
  return words.join('/')
}

/** Écrit la page ouverte dans l'adresse, ou l'efface (null) en quittant les stats. */
export function writeStatsAddress(page: StatsPage | null): void {
  try {
    const url = new URL(location.href)
    if (page) url.searchParams.set(PARAM, statsWords(page))
    else url.searchParams.delete(PARAM)
    // Le « / » reste lisible : `toutes/duos` plutôt que `toutes%2Fduos`.
    const href = url.href.replace(
      /([?&]stats=)([^&#]*)/,
      (_, key: string, value: string) => key + value.replace(/%2F/gi, '/'),
    )
    if (href !== location.href) history.replaceState(history.state, '', href)
  } catch {
    // Adresse non modifiable (aperçu, test) : sans gravité.
  }
}
