/**
 * The help bubbles of the statistics: for each one, the principle (what it means) and the
 * calculation (how it is obtained), sometimes an example and a reading key. The technical
 * detail lives in docs/STATISTIQUES.md; here, enough to understand without reading it.
 */
import { DEAL_SECONDS, SAMPLES } from '../game/analysisMethod'

export interface Help {
  principle: string
  /** Un paragraphe, ou une liste quand il y a plusieurs choses à définir */
  calcul: string | string[]
  /** A worked case, shown after the calculation */
  example?: string
  reading?: string
}

/**
 * The line under a visual that reads the deal summaries, when some games have none: those
 * played before 16/11/2026 and not yet recomputed. Empty when there is none.
 */
export function unloggedNote(n: number): string {
  if (!n) return ''
  return `${n} ${n > 1 ? 'parties' : 'partie'} sans le résumé des donnes (jouées avant le 16/11/2026 et pas encore recalculées) ${n > 1 ? 'n’y sont' : 'n’y est'} pas.`
}

/**
 * The line under the detail cards when some games do not count the tens taken under a
 * finesse: laid before 02/12/2026 and not rebuilt since. Empty when there is none.
 */
export function untalliedTensNote(n: number): string {
  if (!n) return ''
  return `${n} ${n > 1 ? 'parties' : 'partie'} d’avant le 02/12/2026, pas encore ${n > 1 ? 'recalculées, n’ont' : 'recalculée, n’a'} pas le compte des dix piqués : leur part se lit sur les impasses des autres parties.`
}

/** How to read a distribution grid and its colour switch. */
const GRID_READING =
  'Les parts sont arrondies ligne par ligne, pour que la ligne écrite fasse bien 100 % : deux cases de même nombre peuvent s’écrire à un point d’écart, et l’infobulle donne le nombre. Toucher ou survoler une case dit sa part, son nombre et, par palier, la réussite. Couleur à l’échelle du tableau : plus la case est soutenue, plus la part est grande, pour comparer les lignes. Par colonne : les teintes s’étalent dans chaque colonne, de sa plus petite case (la plus pâle) à sa plus grande (la plus soutenue), ce qui montre qui est au-dessus des autres dans une colonne, même quand elle ne va que de 10 à 30 %.'

/** Les colonnes des tableaux des duos et des joueurs, groupe par groupe. */
const TABLE_CALCUL = [
  'Parties : jouées, gagnées, pourcentage ; score moyen (une partie gagnée compte pour l’objectif + 10, soit 1010 en 1000 : le surplus de la dernière donne n’est que du hasard) ; pire score.',
  'Séries : victoires (+) ou défaites (−) d’affilée jusqu’à la dernière partie ; la plus longue série de victoires, et de défaites.',
  'Donnes gagnées : son contrat tenu, ou celui de l’adversaire chuté. Prises et réussies : ses contrats.',
  'Bilan : valeur des contrats réussis moins celle des contrats chutés (offerte à la défense), divisée par les donnes jouées.',
  'Enchère moyenne : sur les contrats chiffrés pris (capots et générales à part).',
  'Coinches gagnées / tentées : les coinches posées sur un contrat adverse, gagnées quand il chute. Les surcoinches n’y sont pas (elles ont leur colonne dans l’onglet Enchères), ni les coinches de désespoir, posées quand le preneur gagnait la partie en faisant son contrat. Capots et générales : réussis / annoncés.',
  'Étoiles (★) : capots faits sans les avoir annoncés. Une étoile va aux deux joueurs de l’équipe : un joueur compte les siennes, un duo une seule par capot de l’équipe.',
  'Plis par donne : plis ramassés, ramenés à une donne de 8 plis (2 en moyenne pour un joueur, 4 pour un duo).',
  'Soutien : sur les donnes où son partenaire avait annoncé une couleur avant qu’il parle, la part de celles où il a annoncé cette même couleur à son tour (une couleur qu’il avait ouverte lui-même ne compte pas). Ce qui se dit après une coinche, laisser jouer ou surcoincher, n’est pas une occasion : plus personne ne peut annoncer.',
  'Bots : avec la puce « avec bot », tous les bots d’un même niveau font un seul joueur, « Bot » ou « Bot ★ ». Un duo ne compte que ses deux joueurs. Quand « Bot » est dans les deux camps d’une partie, sa ligne de joueur la compte une fois par camp : une gagnée et une perdue, chacune avec les chiffres des bots de ce camp.',
]

export const HELP = {
  duos: {
    principle:
      'Chaque paire qui a joué ensemble, avec les mêmes colonnes que pour un joueur : les prises, coinches, plis et le soutien de ses deux joueurs réunis. Le classement se fait sur le pourcentage de parties gagnées, puis sur le bilan par donne.',
    calcul: TABLE_CALCUL,
    reading:
      'Toucher un en-tête trie le tableau. Pour un duo, le soutien dit à quel point les deux « se trouvent » : quand l’un annonce une couleur, l’autre la reprend-il ?',
  },
  players: {
    principle:
      'Chaque joueur, toutes ses parties confondues, quel que soit son partenaire. Le classement se fait sur le pourcentage de parties gagnées, puis sur le bilan par donne.',
    calcul: TABLE_CALCUL,
    reading:
      'Une partie gagnée dépend aussi du partenaire : pour isoler ce que chacun apporte, voir la section suivante. Toucher un en-tête trie le tableau.',
  },
  apport: {
    principle:
      'Ce que chacun apporte à son équipe, une fois retirés l’effet de ses partenaires et de ses adversaires : jouer souvent avec le plus fort ne gonfle pas les chiffres, jouer souvent contre lui ne les plombe pas.',
    calcul:
      'Pour chaque donne, on prend l’écart de points entre les deux équipes. On suppose que cet écart vaut, en moyenne, l’apport des deux partenaires moins celui des deux adversaires ; le reste est le hasard des cartes. On cherche les apports qui expliquent le mieux toutes les donnes jouées (une régression), en partant de l’idée que chacun est dans la moyenne tant que les donnes ne disent pas le contraire : avec peu de donnes, on reste près de zéro. Le chiffre est en points par donne, par rapport à la moyenne du groupe.',
    example:
      'Un point à +12 et une bande de +4 à +20 : avec lui dans l’équipe, une donne rapporte en moyenne 12 points de plus à son équipe qu’avec un joueur moyen du groupe à sa place ; la vraie valeur est entre +4 et +20 dans huit cas sur dix.',
    reading:
      'Ce n’est pas une boîte à moustaches : chaque joueur n’a qu’une estimation, et la bande dit son incertitude, pas l’étalement de ses donnes. Elle couvre 80 % des valeurs plausibles et se resserre à mesure qu’il joue. Tant que deux bandes se chevauchent largement, rien ne permet encore de départager les deux joueurs : il faut plus de parties.',
  },
  qualite: {
    principle:
      'La justesse de chacun aux cartes, sur les parties analysées : chaque carte est jugée avec ce que le joueur savait au moment de la jouer, pas à cartes ouvertes.',
    calcul: `Pour chaque carte jouée, on tire ${SAMPLES} répartitions des cartes cachées compatibles avec ce que le joueur savait (sa main, les cartes tombées, les couleurs où chacun a montré qu’il n’avait plus rien), plus souvent celles qui collent aux enchères, on les résout à cartes ouvertes et on compare les chances que le contrat passe avec chaque carte permise. La carte jouée est meilleure (!), bonne (✓), imprécise (?!), une erreur (?) ou une gaffe (??) selon les chances qu’elle a coûtées à son camp par rapport à la meilleure. Justes : la part des meilleures et des bonnes. Perte : les points de chances perdus par carte, en moyenne. Une carte forcée (la seule permise) ne compte pas.`,
    reading: `Le bouton analyse, une à une, les parties de la sélection qui ne le sont pas encore (environ ${Math.round((10 * DEAL_SECONDS) / 60)} minutes pour dix donnes). Une partie dont toutes les donnes sont analysées depuis sa propre vue entre seule dans le tableau. Le tableau et le bouton suivent les interrupteurs du haut, comme les autres sections.`,
  },
  details: {
    principle:
      'Ce qui se compte joueur par joueur, hors du tableau : belotes annoncées, étoiles de la honte et temps de réflexion moyens. Les impasses sont dans l’onglet Jeu, la répartition des temps dans Enchères et Jeu.',
    calcul:
      'Belote annoncée : roi et dame d’atout déclarés. Étoile de la honte : un capot fait sans l’avoir annoncé ; elle va aux deux joueurs de l’équipe. Temps pour annoncer, temps pour jouer : la moyenne de ses temps de réflexion, de l’instant où c’est à lui jusqu’à sa décision, pauses exclues.',
  },
  tiersDuo: {
    principle: 'Jusqu’où chaque duo ose monter, et avec quel succès, palier par palier.',
    calcul: [
      'Chaque contrat pris par l’un des deux joueurs du duo est rangé à son palier : 80 à 170, capot, générale. Une case est la part de tous les contrats du duo pris à ce palier : la ligne fait 100 %.',
      'Réussis, chutés : la case garde la même base, tous les contrats du duo. Réussis et chutés font tous, case par case, et la ligne des réussis fait au total son taux de réussite (colonne RÉUSSIS).',
      'En fin de ligne : ★, les capots faits sans les avoir annoncés (une étoile par capot de l’équipe) ; COINCHÉS, le nombre de ses contrats que l’adversaire a coinchés (hors coinches de désespoir) ; SURCOINCHÉS, le nombre de surcoinches que ses joueurs ont posées en retour. Leurs infobulles disent combien ont été réussis quand même, et combien de surcoinches gagnées.',
    ],
    reading: GRID_READING,
  },
  tiersPlayer: {
    principle: 'Jusqu’où chacun ose monter, et avec quel succès, palier par palier.',
    calcul: [
      'Chaque contrat pris par le joueur est rangé à son palier : 80 à 170, capot, générale. Une case est la part de tous ses contrats pris à ce palier : la ligne fait 100 %.',
      'Réussis, chutés : la case garde la même base, tous ses contrats. Réussis et chutés font tous, case par case, et la ligne des réussis fait au total son taux de réussite (colonne RÉUSSIS).',
      'En fin de ligne : ★, les capots faits sans les avoir annoncés ; COINCHÉS, le nombre de ses contrats que l’adversaire a coinchés (hors coinches de désespoir) ; SURCOINCHÉS, le nombre de surcoinches qu’il a posées en retour d’une coinche. Leurs infobulles disent combien ont été réussis quand même, et combien de surcoinches gagnées.',
    ],
    example:
      'Une case à 20 % sous 110 : un contrat sur cinq de ce joueur était à 110. En réussis, 15 % : trois quarts de ces 110 ont été faits.',
    reading: GRID_READING,
  },
  tiersCoinche: {
    principle: 'À quelle hauteur on ose coincher l’adversaire, et avec quel succès.',
    calcul: [
      'Chaque coinche est rangée au palier du contrat adverse qu’elle double : 80 à 170, capot, générale. Une case est la part de toutes les coinches de la ligne (un duo réunit celles de ses deux joueurs) : la ligne fait 100 %.',
      'Une coinche est gagnée quand le contrat chute. Gagnées et perdues gardent la même base : ensemble, elles font toutes.',
      'Les coinches de désespoir (posées quand le preneur gagnait la partie en faisant son contrat) n’y sont pas : elles ne coûtaient rien. Les surcoinches non plus : elles sont en fin de ligne de la grille du dessus.',
    ],
    reading: GRID_READING,
  },
  repartition: {
    principle:
      'À quelle hauteur chacun parle quand il annonce : pas seulement l’annonce finale, toutes les prises de parole.',
    calcul: [
      'Chaque annonce chiffrée (80 à 170, capot, générale) est comptée à son palier ; une case est la part de ses annonces chiffrées faites à ce palier : la ligne fait 100 %.',
      'En tête de ligne : PASSE, la part de ses prises de parole où il a passé ; MOY., son annonce moyenne entre 80 et 170. « Laisser jouer » après une coinche n’est pas une passe : les enchères sont closes, ce n’est plus un choix d’annonce.',
      'En bout de ligne : COINCHES et SURCOINCHES, gagnées / posées. Une coinche est gagnée quand le contrat chute, une surcoinche quand il tient ; les coinches de désespoir (posées quand le preneur gagnait la partie en faisant son contrat) n’y sont pas. Elles se lisent dans le résumé des donnes : une partie qui n’en a pas est laissée de côté.',
    ],
    example:
      'Une case à 25 % sous 100 : une annonce chiffrée sur quatre de ce joueur était à 100. COINCHES 3/5 : sur cinq coinches posées, trois contrats ont chuté.',
    reading: GRID_READING,
  },
  situations: {
    principle:
      'Ses propres prises, selon qu’il a lancé la couleur de son contrat ou qu’il est monté sur celle de son partenaire : les réussit-il, et annonce-t-il plus haut ou plus bas que les autres avec une main de même force ? On ne compte que ce qu’il annonce de lui-même : monter à 150 parce que l’adversaire a dit 140 n’a rien d’audacieux, et monter sur son partenaire ne mesure que ce qu’on ajoute à sa parole.',
    calcul: [
      'On regarde la couleur du contrat final, et le preneur seulement. À l’ouverture : il l’a annoncée sans que son partenaire l’ait dite avant lui. En soutien : son partenaire l’avait dite avant sa première annonce dans cette couleur. Les relances n’y changent rien : « A 80♠, B 90♠, A 100♠ », si A prend, c’est à l’ouverture ; si B prend, en soutien.',
      'PRISES et RÉUSSITE : ses contrats dans chaque situation, et la part réussie. Le trait clair est la réussite de tout le groupe dans la même situation.',
      'COMPARÉES (COMP. sur téléphone) : celles de ses prises qui ont servi au panache, moins nombreuses que ses prises. Une prise n’est comparée que si sa main est connue, si ce n’est ni un capot ni une générale, et si un autre joueur a pris dans la même situation avec une main de même force.',
      'PANACHE (toutes les parties) : le minimum est 80, ou 10 de plus que la plus haute annonce adverse ; en soutien, aussi 10 de plus que la dernière annonce du partenaire dans la couleur. On mesure ce qu’il a annoncé au-delà, et la force de sa main (+1 par atout, +3 pour le valet, +2 pour le neuf, +2 par as extérieur, +1 par atout au-delà du quatrième, +2 par chicane). Chaque prise est comparée à la médiane de ce que les autres annoncent au-delà du minimum, dans la même situation, avec une main de même force (bande de 3 points) ; le panache est la moyenne de ces écarts sur ses prises comparées, et une barre en demande 10 : avec 12 prises dont 8 comparées, pas de barre. Capots et générales à part.',
      'Calculé sur le résumé des donnes : une partie qui n’en a pas est laissée de côté, et le bloc dit combien.',
    ],
    example:
      'Viv ouvre à 80 cœur, Benel dit 100 pique, Romain monte à 120 cœur et prend : une prise en soutien pour Romain, rien pour Viv. Son minimum est 110 (le 100 de Benel + 10 ; le 80 de Viv + 10 donne moins) : il a annoncé 10 au-delà.',
    reading:
      'Une réussite bien sous le trait à l’ouverture : il ouvre peut-être trop haut seul. Panache positif : plus audacieux que le groupe, négatif : plus prudent. Les titres (le panache, le kamikaze, le comptable) et la prise du siècle se lisent à l’ouverture, la main seule.',
  },
  ecart: {
    principle:
      'Quand il prend, de combien il dépasse son annonce, ou la manque, et à quel point c’est régulier.',
    calcul: [
      'Pour chaque contrat chiffré qu’il a pris : points faits par son équipe (cartes, dix de der, belote) moins la valeur annoncée. Positif : il a fait plus que son annonce ; négatif : il manquait des points. Capots et générales à part : ils se jouent aux plis.',
      'Une boîte par joueur : elle va du premier au troisième quartile (la moitié centrale de ses contrats), le trait est la médiane, le point la moyenne, sa valeur écrite au-dessus ; les moustaches vont du plus petit au plus grand écart. Le nombre de contrats est en bout de ligne.',
      'Tous, réussis, chutés : les contrats qui entrent dans la boîte. L’axe ne change pas d’une vue à l’autre, pour les comparer.',
    ],
    example:
      'Une boîte de +4 à +22, médiane +12 : la moitié de ses contrats a été faite avec 4 à 22 points de marge, et la moitié avec plus de 12.',
    reading:
      'Une boîte loin à droite du zéro en réussis : il aurait pu annoncer plus haut. Une boîte étroite : il annonce juste et régulier ; large : ses marges varient beaucoup.',
  },
  reflexion: {
    principle: 'Le rythme de chacun : vite ou longtemps, pour annoncer et pour jouer une carte.',
    calcul: [
      'Mesuré sur l’écran de chacun, de l’instant où c’est à lui jusqu’à sa décision ; une pause n’y compte pas, la dernière carte (jouée d’office) non plus, la coinche (hors tour) non plus, ni « laisser jouer » après une coinche. Chaque décision est rangée dans sa tranche de temps.',
      'Compter le temps passé (à l’ouverture) : une case est la part de tout son temps de réflexion passée dans cette tranche, si bien que quatre réflexions de 30 s pèsent ce qu’elles coûtent. Compter les décisions : une case est la part de ses décisions prises dans ce temps-là. Dans les deux cas, la ligne fait 100 %.',
      'MOY. : le temps moyen d’une décision. Le temps pour annoncer est dans l’onglet Enchères, le temps pour jouer dans l’onglet Jeu.',
    ],
    example:
      'Huit décisions : quatre d’une seconde, quatre de 30 s. En décisions, moitié moins de 2 s, moitié entre 20 et 40 s ; en temps passé, 3 % moins de 2 s et 97 % entre 20 et 40 s : c’est là que passe son temps.',
    reading: GRID_READING,
  },
  tempsDeJeu: {
    principle: 'Combien de temps dure une partie, et une donne.',
    calcul:
      'De la distribution de la première donne de la partie à sa fin, donne par donne : le temps passé au salon avant la première donne n’y est pas, les enchères de la première donne y sont. Plus de 20 minutes entre deux donnes, c’est une pause (une partie reprise le lendemain) : elle compte pour une donne de durée médiane.',
  },
  soirees: {
    principle: 'Les parties enchaînées le même soir.',
    calcul:
      'Les parties lancées avec « Rejouer » forment une soirée ; pour chacune, les victoires de chaque duo et la durée de chaque partie. Une soirée dépliée montre chaque partie, le duo gagnant en vert, le perdant en rouge ; un clic sur une partie l’ouvre comme la partie en cours (score, enchères, jeu, donnes), vue de ton équipe si tu y as joué.',
  },
  momentum: {
    principle: 'Qui a pris l’ascendant, et quand.',
    calcul:
      'Une barre par donne, de la hauteur des points marqués, qui part de la fin de la précédente : vers le haut pour nous, vers le bas pour eux. La dernière barre arrive à l’écart actuel.',
  },
  prises: {
    principle: 'Qui a pris, et avec quel succès, dans cette partie.',
    calcul:
      'Prises, réussies et enchère moyenne de chacun, sur ses contrats chiffrés (capots et générales à part, comme pour son équipe). Le bilan est ce que son équipe a marqué en le laissant prendre, moins ce qu’elle a offert quand il a chuté.',
  },
  impasses: {
    principle:
      'Garder l’as de la couleur entamée pour le sortir plus tard, en espérant piquer le dix adverse.',
    calcul: [
      'Tentée : un joueur fournit une autre carte de la couleur entamée alors qu’il tient l’as et que personne n’a coupé. L’entameur n’en fait jamais, et l’atout entamé ne compte pas.',
      'L’issue se lit au pli où l’as tombe. Passée : l’as ramène ce pli. Dont dix piqué : dans ce pli, un adversaire a joué le dix de la couleur (le dix du partenaire, ou celui d’une autre couleur, laisse l’impasse passée). Ratée : l’as est coupé, ou part en défausse.',
      'La barre et la part des passées se lisent sur les impasses tentées. La part des dix piqués s’écrit avec sa base, « 20 % (4 sur 20) » : les impasses dont on a le compte des dix, moins nombreuses que les tentées tant que d’anciennes parties ne l’ont pas.',
    ],
    example:
      'Viv garde l’as de pique sur le roi entamé par Benel. Deux plis plus tard, elle le joue et Roux, son adversaire, fournit le dix : passée, dix piqué. Si c’était Romain, son partenaire, qui avait fourni le dix : passée seulement.',
  },
} satisfies Record<string, Help>

export type HelpKey = keyof typeof HELP
