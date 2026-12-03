/**
 * The help bubbles of the statistics: for each one, the principle (what it means) and the
 * calculation (how it is obtained), sometimes an example and a reading key. The technical
 * detail lives in docs/STATISTIQUES.md; here, enough to understand without reading it.
 */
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
  'Toucher ou survoler une case dit sa part, son nombre et, par palier, la réussite. Couleur à l’échelle du tableau : plus la case est soutenue, plus la part est grande, pour comparer les lignes. Par colonne : chaque colonne fait 100 %, ce qui montre qui « tient » un palier.'

/** Les colonnes des tableaux des duos et des joueurs, groupe par groupe. */
const TABLE_CALCUL = [
  'Parties : jouées, gagnées, pourcentage ; score moyen (une partie gagnée compte pour l’objectif + 10, soit 1010 en 1000 : le surplus de la dernière donne n’est que du hasard) ; pire score.',
  'Séries : victoires (+) ou défaites (−) d’affilée jusqu’à la dernière partie ; la plus longue série de victoires, et de défaites.',
  'Donnes gagnées : son contrat tenu, ou celui de l’adversaire chuté. Prises et réussies : ses contrats.',
  'Bilan : valeur des contrats réussis moins celle des contrats chutés (offerte à la défense), divisée par les donnes jouées.',
  'Enchère moyenne : sur les contrats chiffrés pris (capots et générales à part).',
  'Coinches gagnées / tentées : sans les coinches de désespoir, posées quand le preneur gagnait la partie en faisant son contrat. Capots et générales : réussis / annoncés.',
  'Étoiles (★) : capots faits sans les avoir annoncés. Une étoile va aux deux joueurs de l’équipe : un joueur compte les siennes, un duo une seule par capot de l’équipe.',
  'Plis par donne : plis ramassés, ramenés à une donne de 8 plis (2 en moyenne pour un joueur, 4 pour un duo).',
  'Soutien : sur les donnes où son partenaire avait annoncé une couleur avant qu’il parle, la part de celles où il a annoncé cette même couleur à son tour (une couleur qu’il avait ouverte lui-même ne compte pas).',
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
      '« +12 ± 8 » : avec lui dans l’équipe, une donne rapporte en moyenne 12 points de plus à son équipe qu’avec un joueur moyen du groupe à sa place ; la vraie valeur est entre +4 et +20 dans huit cas sur dix.',
    reading:
      'Le trait couvre 80 % des valeurs plausibles. Tant que deux traits se chevauchent largement, rien ne permet encore de départager les deux joueurs : il faut plus de parties.',
  },
  details: {
    principle:
      'Ce qui se compte joueur par joueur, hors du tableau : belotes, impasses, étoiles de la honte et temps de réflexion.',
    calcul:
      'Belote annoncée : roi et dame d’atout déclarés. Belote oubliée : tenus par le camp du preneur sans être annoncés (une belote en défense ne compte pas). Impasse : garder l’as de la couleur entamée quand personne n’a coupé, en fournissant une autre carte. Passée si l’as ramène le pli où il tombe ; dont dix piqué si, dans ce pli, un adversaire a joué le dix de la couleur ; ratée si l’as est coupé ou part en défausse. Passées et dix piqués en % des impasses tentées. Étoile de la honte : un capot fait sans l’avoir annoncé ; elle va aux deux joueurs de l’équipe. Temps pour annoncer, temps pour jouer : la moyenne de ses temps de réflexion, de l’instant où c’est à lui jusqu’à sa décision, pauses exclues.',
    reading:
      'Les dix piqués ne se comptent que depuis le 02/12/2026 : une partie d’avant, pas encore recalculée, n’a que ses impasses tentées, passées et ratées. Leur part se lit alors sur les impasses des parties qui les comptent (« 20 % (4 sur 20) »), et le bloc dit combien de parties manquent.',
  },
  tiersDuo: {
    principle: 'Jusqu’où chaque duo ose monter, et avec quel succès, palier par palier.',
    calcul: [
      'Chaque contrat pris par l’un des deux joueurs du duo est rangé à son palier : 80 à 170, capot, générale. Une case est la part de tous les contrats du duo pris à ce palier : la ligne fait 100 %.',
      'Réussis, chutés : la case garde la même base, tous les contrats du duo. Réussis et chutés font tous, case par case, et la ligne des réussis fait au total son taux de réussite (colonne RÉUSSIS).',
      'En fin de ligne : ★, les capots faits sans les avoir annoncés (une étoile par capot de l’équipe) ; coinchés, ses contrats que l’adversaire a coinchés, sur tous ses contrats (hors coinches de désespoir) ; surcoinches, gagnées / tentées.',
    ],
    reading: GRID_READING,
  },
  tiersPlayer: {
    principle: 'Jusqu’où chacun ose monter, et avec quel succès, palier par palier.',
    calcul: [
      'Chaque contrat pris par le joueur est rangé à son palier : 80 à 170, capot, générale. Une case est la part de tous ses contrats pris à ce palier : la ligne fait 100 %.',
      'Réussis, chutés : la case garde la même base, tous ses contrats. Réussis et chutés font tous, case par case, et la ligne des réussis fait au total son taux de réussite (colonne RÉUSSIS).',
      'En fin de ligne : ★, les capots faits sans les avoir annoncés ; coinchés, ses contrats que l’adversaire a coinchés, sur tous ses contrats (hors coinches de désespoir) ; surcoinches, gagnées / tentées.',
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
  panache: {
    principle:
      'Le tempérament aux enchères : à main égale, annonce-t-il plus haut ou plus bas que les autres ? On ne compte que ce qu’il annonce de lui-même : monter à 150 parce que l’adversaire a dit 140 n’a rien d’audacieux, et monter sur son partenaire ne mesure que ce qu’on ajoute à sa parole. D’où deux panaches.',
    calcul: [
      'Chaque contrat chiffré pris est rangé dans une situation, comme les rôles : à l’ouverture, il a lancé la couleur du contrat (son partenaire ne l’avait pas dite avant sa première annonce dans cette couleur) ; en soutien, son partenaire l’avait dite avant lui.',
      'Le minimum : 80, ou 10 de plus que la plus haute annonce adverse ; en soutien, aussi 10 de plus que la dernière annonce du partenaire dans la couleur. On mesure ce qu’il a annoncé au-delà, et la force de sa main (un barème : atouts, valet et neuf d’atout, as extérieurs, coupes franches).',
      'Chaque prise est comparée à la médiane de ce que les autres annoncent au-delà du minimum, dans la même situation, avec une main de même force (bande de 3 points). Le panache est la moyenne de ces écarts ; une barre demande 10 prises comparées. Capots et générales à part ; une partie sans le résumé des donnes aussi.',
    ],
    example:
      'Viv ouvre à 80 cœur, Benel dit 100 pique, Romain monte à 120 cœur : en soutien, son minimum est 110 (le 100 de Benel + 10 ; le 80 de Viv + 10 donne moins). Il a donc annoncé 10 au-delà.',
    reading:
      'Positif : plus audacieux que le groupe. Négatif : plus prudent. Les titres (le panache, le kamikaze, le comptable) et la prise du siècle se lisent à l’ouverture, la main seule.',
  },
  repartition: {
    principle:
      'À quelle hauteur chacun parle quand il annonce : pas seulement l’annonce finale, toutes les prises de parole.',
    calcul: [
      'Chaque annonce chiffrée (80 à 170, capot, générale) est comptée à son palier ; une case est la part de ses annonces chiffrées faites à ce palier : la ligne fait 100 %.',
      'En tête de ligne : PASSE, la part de ses prises de parole où il a passé ; MOY., son annonce moyenne entre 80 et 170.',
      'En bout de ligne : COINCHES et SURCOINCHES, gagnées / posées. Une coinche est gagnée quand le contrat chute, une surcoinche quand il tient ; les coinches de désespoir (posées quand le preneur gagnait la partie en faisant son contrat) n’y sont pas. Elles se lisent dans le résumé des donnes : une partie qui n’en a pas est laissée de côté.',
    ],
    example:
      'Une case à 25 % sous 100 : une annonce chiffrée sur quatre de ce joueur était à 100. COINCHES 3/5 : sur cinq coinches posées, trois contrats ont chuté.',
    reading: GRID_READING,
  },
  roles: {
    principle:
      'Quand son équipe a le contrat, a-t-il lancé la couleur, ou monté sur celle de son partenaire ? Et ces contrats, ont-ils été réussis ?',
    calcul: [
      'On regarde la couleur du contrat final. Lanceur : il l’a annoncée sans que son partenaire l’ait dite avant lui, que le partenaire suive ensuite ou non. Suiveur : son partenaire l’avait dite avant sa première annonce dans cette couleur. Les relances n’y changent rien : « A 80♠, B 90♠, A 100♠ », A lance et B suit.',
      'Pour chaque rôle : le nombre de contrats, la part de ses contrats (lanceur et suiveur font 100 %), et la part de ces contrats réussis (avec le compte, réussis / contrats).',
      'Calculé sur le résumé des donnes : une partie qui n’en a pas est laissée de côté, et le bloc dit combien.',
    ],
    reading:
      'Comparer la réussite quand il lance à celle quand il suit : un joueur qui chute souvent en lanceur ouvre peut-être trop haut seul.',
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
      'Mesuré sur l’écran de chacun, de l’instant où c’est à lui jusqu’à sa décision ; une pause n’y compte pas, la dernière carte (jouée d’office) non plus, la coinche (hors tour) non plus. Chaque décision est rangée dans sa tranche de temps.',
      'Compter le temps passé (à l’ouverture) : une case est la part de tout son temps de réflexion passée dans cette tranche, si bien que quatre réflexions de 30 s pèsent ce qu’elles coûtent. Compter les décisions : une case est la part de ses décisions prises dans ce temps-là. Dans les deux cas, la ligne fait 100 %.',
      'MOY. : le temps moyen d’une décision.',
    ],
    example:
      'Huit décisions : quatre d’une seconde, quatre de 30 s. En décisions, moitié moins de 2 s, moitié entre 20 et 40 s ; en temps passé, 3 % moins de 2 s et 97 % entre 20 et 40 s : c’est là que passe son temps.',
    reading: GRID_READING,
  },
  tempsDeJeu: {
    principle: 'Combien de temps dure une partie, et une donne.',
    calcul:
      'De la première annonce de la partie à sa fin, donne par donne. Plus de 20 minutes entre deux donnes, c’est une pause (une partie reprise le lendemain) : elle compte pour une donne de durée médiane.',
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
      'Prises, réussies et enchère moyenne de chacun. Le bilan est ce que son équipe a marqué en le laissant prendre, moins ce qu’elle a offert quand il a chuté.',
  },
  impasses: {
    principle:
      'Garder l’as de la couleur entamée pour le sortir plus tard, en espérant piquer le dix adverse.',
    calcul: [
      'Tentée : un joueur fournit une autre carte de la couleur entamée alors qu’il tient l’as et que personne n’a coupé. L’entameur n’en fait jamais, et l’atout entamé ne compte pas.',
      'L’issue se lit au pli où l’as tombe. Passée : l’as ramène ce pli. Dont dix piqué : dans ce pli, un adversaire a joué le dix de la couleur (le dix du partenaire, ou celui d’une autre couleur, laisse l’impasse passée). Ratée : l’as est coupé, ou part en défausse.',
    ],
    example:
      'Viv garde l’as de pique sur le roi entamé par Benel. Deux plis plus tard, elle le joue et Roux, son adversaire, fournit le dix : passée, dix piqué. Si c’était Romain, son partenaire, qui avait fourni le dix : passée seulement.',
  },
} satisfies Record<string, Help>

export type HelpKey = keyof typeof HELP
