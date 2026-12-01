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

## Plan

1. Moteur pur, testé (cette page, `src/enculette/engine.ts`).
2. Partie en ligne : création depuis le salon (trois places), table à trois sur téléphone et PC, feuille de scores. Parties dans une collection Firestore à part.
3. Bots.
4. Archives et statistiques.
