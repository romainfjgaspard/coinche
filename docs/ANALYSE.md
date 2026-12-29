# L'analyse des parties

Trois outils, tous calculés dans le navigateur à partir du journal. Seule l'analyse carte par carte, la plus longue, est gardée en base une fois faite (voir plus bas). Les mains distribuées ne sont lisibles qu'une fois la partie terminée (`deals/{n}`, voir `docs/MODELE-DONNEES.md`) ; pendant la partie, les mains d'une donne finie se reconstituent à partir des huit plis joués (`src/game/review.ts`).

## Revoir une donne

Depuis le décompte (« Revoir la donne ») ou l'onglet Donnes des statistiques : les quatre mains telles que distribuées, les enchères, et les huit plis dans l'ordre, avec les points de chaque pli. Rien n'est calculé : c'est la donne telle qu'elle s'est jouée.

## « Aurait-on pu gagner ? » — à cartes ouvertes (`src/game/analysis.ts`)

On rejoue la donne carte par carte. Avant et après chaque carte, le **solveur** (`src/game/solver.ts`) calcule ce que l'équipe du preneur pouvait encore **garantir** si tout le monde jouait parfaitement, en voyant les quatre mains. Il en sort :

- **faisable ou non** : le contrat était-il garanti dès la première carte ?
- **le tournant** : la première carte après laquelle ce n'est plus assez, qui l'a jouée, et la carte qui gardait le contrat faisable.

C'est un plafond, qui suppose de tout savoir : une indication, pas un reproche. Pour le capot, on compte les plis ; sinon les points de cartes, belote du camp preneur déduite. La générale, le sans-atout, le tout-atout et les donnes blitz ne s'analysent pas.

**Le solveur** est un minimax alpha-bêta : chaque camp joue au mieux, l'un pour maximiser ses points, l'autre pour les minimiser. Les cartes sont des bits (une main = un entier de 32 bits), une table de transposition retient les positions déjà vues au début de chaque pli, et deux cartes équivalentes (même couleur, mêmes points, rien entre elles) ne sont essayées qu'une fois. Les règles de fourniture y sont réécrites sur des bits ; un test vérifie qu'elles donnent exactement les mêmes coups que le moteur.

## L'analyse carte par carte — comme aux échecs (`src/game/cardAnalysis.ts`)

Juger à cartes ouvertes serait injuste : une carte excellente vu ce qu'on savait peut être mauvaise une fois tout dévoilé. Pour chaque carte jouée, on se met donc **à la place du joueur** :

1. on tire au hasard 100 répartitions des cartes cachées **compatibles avec ce qu'il savait** : sa main, les cartes tombées, les couleurs où chacun a montré qu'il n'avait plus rien (ne pas fournir, ne pas couper, ne pas monter), la belote annoncée ; celles qui collent aux enchères reviennent plus souvent (voir « Le tirage des mains cachées ») ;
2. pour chaque carte qu'il pouvait jouer, on résout chaque répartition avec le solveur ;
3. on compare sa carte à la meilleure, sur le critère qui décide du score : **les chances que le contrat passe** (pour le preneur, qu'il passe ; pour la défense, qu'il chute), puis les points de cartes pour départager.

Chaque carte reçoit une qualité, selon les chances perdues par rapport à la meilleure :

| Qualité | Symbole | Chances perdues |
|---|---|---|
| Meilleure | ! | aucune (ou la meilleure elle-même) |
| Bonne | ✓ | moins de 5 points |
| Imprécision | ?! | de 5 à 12 points, ou 10 points de cartes perdus sans enjeu pour le contrat |
| Erreur | ? | de 12 à 30 points |
| Gaffe | ?? | 30 points ou plus |
| Forcée | — | une seule carte possible : non jugée |

Un tirage est déterministe (graine fixe) : la même donne donne toujours la même analyse.

**Le tirage des mains cachées** (`src/game/hiddenHands.ts`) se fait en deux temps :

- **D'abord au hasard, sans préférence.** Toutes les répartitions compatibles avec les cartes connues ont exactement la même chance de sortir. Distribuer les cartes une par une ne le ferait pas : dès qu'un joueur a montré une coupe, les mains déséquilibrées sortiraient trop souvent. Les répartitions sont donc comptées, puis tirées en proportion.
- **Puis selon les enchères** (`src/game/auctionLikelihood.ts`). Pour chaque répartition gardée, cent sont tirées ; celles où chacun a la main de ce qu'il a dit sont gardées plus souvent. Un barème dit jusqu'où une main serait allée dans chaque couleur : d'elle-même (le valet, le neuf, la longueur, la belote, les as à côté), ou en soutien de l'enchère du partenaire. Plus la parole est proche de ce que la main permettait, plus la répartition est vraisemblable : au moins l'enchère faite, moins que la suivante pour qui passe. Les paroles du joueur lui-même ne comptent pas, puisqu'il voit sa main. Ce qui suit une coinche ne compte pas non plus : ce n'est plus une enchère. Une petite part est laissée aux paroles qui ne suivent aucune règle, pour qu'une annonce bizarre n'écarte jamais une main.

Le barème ne dit pas comment bien annoncer : il décrit comment on annonce à cette table. Il est réglé sur 1 731 paroles de vrais joueurs, en 267 donnes. Essayé sur des parties qui n'ont pas servi à le régler, il rend les vraies mains environ quinze fois plus vraisemblables que le hasard.

**La belote** vaut 20 points seulement si le roi et la dame d'atout sont tous les deux annoncés. Quand une même main du camp du preneur les a tous les deux, l'analyse compte ces points tant qu'aucun des deux n'est tombé en silence ; dès que l'un tombe sans son annonce, elle est perdue pour toute la suite. L'oubli se voit sur la courbe, à cette carte-là, et n'est pas reproché à la carte : ce n'est pas un choix de jeu.

**La courbe d'une donne** (`src/game/oddsCurve.ts`) part des chances qu'avait le contrat avec la meilleure entame du premier joueur, puis donne les chances après chaque carte. Une bonne entame laisse donc la courbe plate, qui que ce soit qui entame.

**Ce que l'analyse voit juste, et à combien près.**

- **Le hasard du tirage.** À 100 répartitions, des chances proches de 50 % sont justes à 5 points près environ (un écart-type) ; près de 0 ou de 100 %, l'erreur est bien plus petite. D'un tirage à l'autre, 82 % des cartes gardent leur catégorie, et 96 % restent du même côté, juste ou pas (`npm run analysis:noise`, 480 cartes de 24 donnes). Une perte de 4 ou de 6 points, de part et d'autre d'une limite, ne veut donc pas dire grand-chose. Un test court (`src/game/__tests__/analysisNoise.test.ts`) échoue si les jugements deviennent plus instables.
- **Les chances affichées contre les contrats passés.** Sur 256 donnes de vraies parties, avec un barème réglé sur les autres parties, les chances après une carte du premier pli valent 78 % en moyenne et 76 % des contrats passent : un écart de +1,7 point, à 4,9 près. Avec la version 1, qui n'écoutait pas les enchères, il était de −25,9 points sur les mêmes donnes. L'écart qui reste ne se distingue pas du hasard.

**Ce qu'elle ne sait pas.**

- **Après la carte jugée, tout le monde voit tout.** Le solveur joue chaque répartition à cartes ouvertes, des deux côtés. La vraie défense se trompe parfois, le vrai preneur aussi ; et une carte qui sert à découvrir où sont les autres ne vaut rien pour lui, puisqu'il le sait déjà.
- **Seules les enchères parlent des mains.** Ce que dit une carte jouée (une défausse, un appel, un atout gardé) ne sert qu'à exclure ce que les règles rendent impossible.
- **Le barème est celui des joueurs de cette table.** Un joueur qui annonce tout autrement est moins bien deviné : sur des parties enchéries par des bots, les chances du premier pli sont trop hautes d'une douzaine de points.

**À l'écran** :

- dans la revue d'une donne (`CardAnalysis.vue`) : un bilan par joueur, la courbe des chances du contrat au fil des cartes, puis le détail pli par pli, avec pour chaque carte la meilleure option ;
- dans l'onglet Donnes des statistiques, « Analyser les N donnes » (`GameAnalysis.vue`) : toutes les donnes de la partie, puis pour chaque joueur sa **perte par carte à enjeu**, le nombre de cartes de chaque qualité et sa **justesse** (part de cartes meilleures ou bonnes), et les cinq plus gros tournants de la partie ;
- dans l'onglet Joueurs des statistiques de toutes les parties, « Qualité du jeu » (`StatsQuality.vue`) : les joueurs comparés sur toutes les parties analysées (voir « Comparer les joueurs »).

**Comparer les joueurs** (`src/game/playQuality.ts`). La justesse ne suffit pas à comparer : quatre cartes jugées sur dix n'ont aucun enjeu pour le contrat (toutes les cartes permises lui donnent les mêmes chances) et sont alors « justes » presque à tous les coups ; une carte posée au hasard est « juste » près de quatre fois sur cinq ; et le preneur ou l'entameur, qui ont les choix les plus durs, sont moins souvent justes avec le même jeu. « Qualité du jeu » compare donc sur la **perte de chances par carte à enjeu** : la somme des chances perdues sur les cartes où il y avait un choix, divisée par leur nombre. Elle vient avec une **bande** à 80 %, calculée d'une donne à l'autre, et le tableau ne donne un rang qu'aux joueurs dont la bande ne touche celle de personne, à partir de 100 cartes à enjeu ; les autres sont « pas encore départagés ». La **part de la perte évitable évitée** rapporte la perte à celle d'une carte tirée au hasard sur les mêmes décisions, ce qui retire la difficulté des choix. Les formules et la règle exacte du rang sont dans `docs/STATISTIQUES.md` (« Qualité du jeu »). Quatre joueurs qui posent leurs cartes avec le même programme ne sont pas classés ; un joueur qui pose au hasard se retrouve seul, derrière (`src/game/__tests__/playMeasure.test.ts`).

**Gardée pour les quatre.** Une donne analysée l'est une fois pour toutes : le résultat est écrit dans `games/{code}/analyses/{donne}-v{version}` (`src/firebase/analyses.ts`) et suivi en direct par les quatre joueurs. Rouvrir la donne, ou l'ouvrir depuis un autre téléphone, l'affiche aussitôt ; « Analyser la partie » ne calcule que les donnes qui manquent. Une partie finie, relue depuis l'onglet Parties des statistiques, montre à tout le monde les analyses déjà gardées, et tout appareil connecté peut y lancer celles qui manquent. L'écran ne montre comme gardée qu'une analyse que la base a prise. Une écriture refusée est relue : si l'analyse d'un autre appareil est déjà là, c'est elle qui compte et qui s'affiche ; sinon l'écran dit que l'analyse n'a pas pu être gardée. Dans la revue d'une donne, un bouton réessaie de garder le résultat affiché, sans refaire le calcul ; dans l'analyse de la partie, le calcul des donnes suivantes s'arrête, et le bouton reprend à celle qui manque. Une écriture sans réponse au bout de 30 secondes (hors réseau, ou quota du jour épuisé) le dit aussi : Firestore, lui, la retente tant que la page est ouverte.

**L'analyse ne dépend pas de l'écran.** Les donnes demandées, une par une ou par partie, passent l'une après l'autre dans une file commune à toute l'app (`src/composables/useDealAnalysis.ts`). On peut fermer la revue, revenir à la table, jouer la donne suivante ou ouvrir une autre partie : le calcul se poursuit, et le résultat est gardé dans la partie pour laquelle il a été demandé. En revenant, l'écran montre où il en est, ou le résultat. « Arrêter » l'abandonne, et fermer ou recharger la page aussi ; les donnes déjà gardées le restent.

**Le bilan d'une partie.** Quand la dernière donne analysable d'une partie finie est analysée, l'appareil écrit son bilan (`analysisSummaries/{code}-v{version}`, `src/composables/useAnalysisSummaries.ts`), que l'analyse soit partie de la vue de la partie, de la table ou du bouton de « Qualité du jeu » : la partie entre aussitôt dans ce tableau, qui ne lit que les bilans. Le bouton analyse les parties de la sélection qui n'ont pas de bilan, et dit combien. Une partie dont toutes les donnes sont déjà gardées sans que son bilan existe (dernière donne analysée avant la fin de la partie, analyse partagée entre deux appareils) lui coûte la lecture de la partie, sans rien à recalculer. Le bilan garde, donne par donne et par joueur, de quoi recalculer un autre indicateur sans refaire les analyses (`tallyDeal`, `src/game/playQuality.ts`) ; ses champs sont dans `docs/MODELE-DONNEES.md`.

**Les versions de la méthode** (`src/game/analysisMethod.ts`). Chaque analyse et chaque bilan portent la version de la méthode qui les a calculés (`ANALYSIS_VERSION`), et seuls ceux de la version en cours sont lus. Une nouvelle version s'écrit à côté de l'ancienne, qui reste en base : les parties se réanalysent à la demande. La version 1 se lit aussi sous l'ancien identifiant, le numéro de la donne seul (`src/game/keptAnalyses.ts`).

Un test (`src/game/__tests__/analysisMethod.test.ts`) empêche de changer la méthode sans changer sa version : il analyse cinq donnes fixes et compare l'empreinte de ce qui en sort, réglages compris (tirages, graine, seuils), à celle qui est gardée à côté du numéro. S'il échoue :

- **le changement est voulu** : ajouter 1 à `ANALYSIS_VERSION` et une ligne à `FINGERPRINTS` avec l'empreinte que donne le test, sans toucher aux lignes des versions d'avant ;
- **il ne l'est pas** : le code vient de changer des jugements sans le dire, c'est lui qu'il faut reprendre.

**Le calcul** est réparti entre plusieurs fils (Web Workers, `src/composables/analysisWorkers.ts`) : un par cœur du processeur moins un, au plus six. Sur un PC récent, une donne prend 40 secondes en moyenne (de 10 secondes à plus d'une minute), donc une partie de dix donnes six à sept minutes ; un téléphone est plus lent.

Le bot ★ choisit ses cartes de la même façon pendant la partie, avec un tirage plus simple qui ne tient pas compte des enchères (voir `docs/BOTS.md`).
