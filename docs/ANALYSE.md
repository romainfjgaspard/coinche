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

1. on tire au hasard 40 répartitions des cartes cachées **compatibles avec ce qu'il savait** : sa main, les cartes tombées, et les couleurs où chacun a montré qu'il n'avait plus rien (ne pas fournir, ne pas couper, ne pas monter) ;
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

**À l'écran** :

- dans la revue d'une donne (`CardAnalysis.vue`) : un bilan par joueur, la courbe des chances du contrat au fil des cartes, puis le détail pli par pli, avec pour chaque carte la meilleure option ;
- dans l'onglet Donnes des statistiques, « Analyser les N donnes » (`GameAnalysis.vue`) : toutes les donnes de la partie, puis pour chaque joueur le nombre de cartes de chaque qualité et sa **justesse** (part de cartes meilleures ou bonnes), et les cinq plus gros tournants de la partie.

**Gardée pour les quatre.** Une donne analysée l'est une fois pour toutes : le résultat est écrit dans `games/{code}/analyses/{donne}-v{version}` (`src/firebase/analyses.ts`) et suivi en direct par les quatre joueurs. Rouvrir la donne, ou l'ouvrir depuis un autre téléphone, l'affiche aussitôt ; « Analyser la partie » ne calcule que les donnes qui manquent. Une partie finie, relue depuis l'onglet Parties des statistiques, montre à tout le monde les analyses déjà gardées, et tout appareil connecté peut y lancer celles qui manquent. L'écran ne montre comme gardée qu'une analyse que la base a prise. Une écriture refusée est relue : si l'analyse d'un autre appareil est déjà là, c'est elle qui compte et qui s'affiche ; sinon l'écran dit que l'analyse n'a pas pu être gardée. Dans la revue d'une donne, un bouton réessaie de garder le résultat affiché, sans refaire le calcul ; dans l'analyse de la partie, le calcul des donnes suivantes s'arrête, et le bouton reprend à celle qui manque. Une écriture sans réponse au bout de 30 secondes (hors réseau, ou quota du jour épuisé) le dit aussi : Firestore, lui, la retente tant que la page est ouverte.

**Le bilan d'une partie.** Quand la dernière donne analysable d'une partie finie est analysée, l'appareil écrit son bilan (`analysisSummaries/{code}-v{version}`, `src/composables/useAnalysisSummaries.ts`), que l'analyse soit partie de la vue de la partie, de la table ou du bouton de « Qualité du jeu » : la partie entre aussitôt dans ce tableau, qui ne lit que les bilans. Le bouton analyse les parties de la sélection qui n'ont pas de bilan, et dit combien. Une partie dont toutes les donnes sont déjà gardées sans que son bilan existe (dernière donne analysée avant la fin de la partie, analyse partagée entre deux appareils) lui coûte la lecture de la partie, sans rien à recalculer. Le bilan garde, donne par donne et par joueur, de quoi recalculer un autre indicateur sans refaire les analyses (`tallyDeal`, `src/game/playQuality.ts`) ; ses champs sont dans `docs/MODELE-DONNEES.md`.

**Les versions de la méthode** (`src/game/analysisMethod.ts`). Chaque analyse et chaque bilan portent la version de la méthode qui les a calculés (`ANALYSIS_VERSION`), et seuls ceux de la version en cours sont lus. Une nouvelle version s'écrit à côté de l'ancienne, qui reste en base : les parties se réanalysent à la demande. La version 1 se lit aussi sous l'ancien identifiant, le numéro de la donne seul (`src/game/keptAnalyses.ts`).

Un test (`src/game/__tests__/analysisMethod.test.ts`) empêche de changer la méthode sans changer sa version : il analyse quatre donnes fixes et compare l'empreinte de ce qui en sort, réglages compris (tirages, graine, seuils), à celle qui est gardée à côté du numéro. S'il échoue :

- **le changement est voulu** : ajouter 1 à `ANALYSIS_VERSION` et une ligne à `FINGERPRINTS` avec l'empreinte que donne le test, sans toucher aux lignes des versions d'avant ;
- **il ne l'est pas** : le code vient de changer des jugements sans le dire, c'est lui qu'il faut reprendre.

**Le calcul** est réparti entre plusieurs fils (Web Workers, `useCardAnalysis`) : un par cœur du processeur moins un, au plus six. Une partie de dix donnes prend une à deux minutes.

Le bot ★ utilise exactement la même méthode pour choisir ses cartes pendant la partie (voir `docs/BOTS.md`).
