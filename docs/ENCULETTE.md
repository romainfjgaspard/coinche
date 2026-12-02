# L'enculette

Un second mode de jeu, à **trois**, chacun pour soi. Règles données par Romain le 01/12/2026 ; les points laissés ouverts ont été tranchés le même jour (marqués ✱). Le moteur est dans `src/enculette/engine.ts`.

## Préparation et donne

- **Trois joueurs**, sans équipe.
- **24 cartes** : le jeu de 32 sans les quatre 7 ni les quatre 8 (As, Roi, Dame, Valet, 10, 9).
- Le donneur distribue tout : **8 cartes chacun**, par 3, puis 2, puis 3, en commençant par le joueur à sa gauche. La donne tourne vers la gauche.
- **But** : faire **le moins de points** possible au fil des donnes. La partie s'arrête dès qu'un joueur **dépasse** la limite fixée (500 ou 1000).

## Le jeu : sans atout, puis la première coupe

- Pas d'enchères. La donne commence **sans atout** (As > 10 > Roi > Dame > Valet > 9). Le joueur à gauche du donneur entame.
- Tant que tout le monde peut fournir la couleur demandée, on continue ainsi.
- Le premier joueur qui **ne peut pas fournir** joue la carte de son choix : sa couleur devient **l'atout jusqu'à la fin de la donne**.
- ✱ Cette carte est le seul atout du pli : elle le **gagne**, sauf si un joueur suivant, qui ne peut pas fournir non plus, **surcoupe**.
- Ensuite, comme à la coinche : fournir la couleur demandée ; à l'atout, **monter** si on le peut ; sans la couleur, **couper**, **surcouper** si on le peut (sinon sous-couper) ; sans atout en main, jouer ce qu'on veut. Il n'y a pas de partenaire : on n'est jamais dispensé de couper.

## Le décompte

- Pas de contrat, pas de chute : chacun marque les points des plis qu'il a ramassés, **+ 10 de der** pour le dernier pli.
- ✱ Les cartes se comptent à **l'atout final** (Valet 20, 9 14, As 11, 10 10, Roi 4, Dame 3 à l'atout ; As 11, 10 10, Roi 4, Dame 3, Valet 2, 9 0 ailleurs), **plis d'avant la coupe compris** : 162 points par donne. Si personne n'a coupé de toute la donne, tout se compte sans atout : 130 points.
- ✱ Pas de belote-rebelote.
- **Capot** : celui qui a ramassé les huit plis marque **0** ; les deux autres prennent **50** chacun.

## La fin de partie

- Dès qu'un joueur dépasse la limite à la fin d'une donne, la partie s'arrête.
- Le joueur qui a **le moins de points** gagne. ✱ À égalité, la victoire est **partagée**.

## En ligne

- **Le choix du jeu se fait au salon**, comme le blitz (depuis le 02/12/2026) : on crée une partie depuis l'accueil, puis la ligne « Jeu » du salon passe de la coinche à l'enculette, et retour. Tout le salon suit : celui qui choisit crée l'autre partie, les autres y sont assis d'eux-mêmes, et les bots restent derrière. L'enculette n'est pas proposée quand quatre joueurs sont à table. L'objectif suit (1500 et 2000 deviennent 1000).
- **Rejoindre** : avec le code, comme une coinche (l'accueil reconnaît le jeu au code). L'ancien code d'un salon qui a changé de jeu, comme le lien d'une table (`?table=potes`), mène à la partie qui l'a remplacé. Le troisième arrivé fixe les places, tirées au sort, et le premier donneur.
- **Salon** : le jeu, la limite (500 ou 1000), le lien à partager, « Distribuer ».
- **Table** (`EnculetteTable.vue`), dans le style de la coinche : le tapis, les deux autres de part et d'autre avec leurs cartes de dos, ma main coupée par le bas de l'écran. Le pli se pose en triangle, chaque carte devant celui qui l'a jouée ; complet, il reste un instant sur le tapis puis part vers celui qui le ramasse. Le dernier pli en vignette (une touche l'agrandit), les plis de chacun sous son nom, l'atout (ou « sans atout ») en haut à droite, les trois totaux dans le bandeau. Quand je ne peux pas fournir et qu'il n'y a pas encore d'atout, l'écran prévient que ma carte va le choisir.
- **Décompte** par-dessus la table une fois le dernier pli ramassé, puis « Donne suivante » ; **fin de partie** avec le ou les gagnants ; **feuille de scores** (bouton « Scores ») ; quitter demande confirmation, puisque la partie est annulée pour tous.

### Données (`src/firebase/enculette.ts`)

Collection `enculettes/{code}`, à part de la coinche (`games`), avec ses propres règles dans `firestore.rules`. Les codes ne se chevauchent pas : une enculette n'en prend qu'un libre dans les deux collections.

| Champ | Contenu |
|---|---|
| `seats`, `seatedUids` | joueur → compte anonyme qui l'occupe ; trois au plus |
| `seating`, `dealer` | les trois places et le donneur, fixés à l'arrivée du troisième |
| `phase` | `lobby`, `playing`, `scoring`, `finished`, `cancelled` |
| `plays` | les cartes posées dans la donne en cours, dans l'ordre : l'état de la donne, atout compris, s'en déduit |
| `totals`, `history`, `winners` | les points de chacun, le résumé de chaque donne, les gagnants |
| `target`, `eventSeq` | la limite ; le dernier numéro du journal |
| `switchedTo` | le salon est passé à la coinche : le code de la partie qui le remplace |

Sous-collections : `hands/{joueur}` (lisible par son seul occupant, qui ne peut qu'en retirer une carte), `deals/{n}` (la donne distribuée, scellée jusqu'à la fin), `events` (journal append-only : `created`, `joined`, `seating_set`, `deal_started`, `card_played`, `deal_done`, `game_over`, `cancelled`).

**Changer de jeu au salon** (`switchLobbyToEnculette`, `switchLobbyToCoinche`, et `src/stores/gameSwitch.ts` pour suivre) : le salon quitté passe en `cancelled` avec `switchedTo`, le code de la partie qui le remplace, des deux côtés (`games` et `enculettes`). Vers l'enculette, une seule transaction crée l'enculette et annule la coinche. Vers la coinche, la coinche est créée d'abord (sa création compte plusieurs écritures), puis l'enculette annulée ; si c'est devenu impossible, la coinche créée est annulée à son tour. Les règles n'acceptent un `switchedTo` que vers un salon créé par le même compte, avant la première donne.

Une carte se pose en **une seule transaction** : relire la partie et sa main, vérifier le tour et le coup avec le moteur, retirer la carte, fermer le pli et au huitième la donne (décompte, totaux, fin de partie), écrire le journal. Deux joueurs en même temps : la transaction du second se rejoue sur l'état neuf.

## Plan

1. Moteur pur, testé (`src/enculette/engine.ts`).
2. Partie en ligne (ci-dessus).
3. Archives et statistiques.

Pas de bots : Romain n'en veut pas (décision du 01/12/2026). On joue à trois humains.
