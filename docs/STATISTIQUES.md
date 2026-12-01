# Les statistiques

Deux onglets, sur téléphone comme sur PC (le PC montre plus de colonnes) :

- **Partie en cours** : calculée en direct depuis le journal de la partie ;
- **Toutes les parties** : calculée depuis les archives, déposées à la fin de chaque partie (voir `docs/MODELE-DONNEES.md`). Accessible aussi depuis l'accueil.

Tout est calculé dans le navigateur, dans `src/game/` : `stats.ts` (partie en cours), `statsGlobal.ts` (toutes les parties), `statsBidding.ts` (enchères, écarts, temps), `finesses.ts`, `strength.ts`.

## Les interrupteurs : bot, objectif, blitz

Les statistiques globales se filtrent par des interrupteurs indépendants : les parties **sans bot** et les parties **avec bot** (au moins un siège tenu ou aidé par un bot) ; l'objectif de la partie (une puce par objectif joué, dès qu'il y en a deux) ; les parties **normales** et les parties **blitz** (dès qu'il y a eu un blitz). Tous les bots d'un même niveau y comptent pour un seul joueur, « Bot » ou « Bot ★ ».

Par défaut, seules les parties comparables comptent : **sans bot, en 1000, normales**. Le reste s'ajoute d'un clic.

## La partie en cours

| Sous-onglet | Contenu |
|---|---|
| Duos | les trois premiers duos (parties gagnées) ; le tableau duo par duo (voir plus bas) ; « jusqu'où chaque duo peut monter » (contrats pris et réussis à chaque palier, duo par duo) |
| Joueurs | les quatre premiers joueurs (parties gagnées) ; le tableau joueur par joueur, le même que celui des duos ; **ce que chacun apporte** ; belotes, impasses, étoiles et temps de réflexion de chacun ; « jusqu'où chacun peut monter » (contrats pris et réussis à chaque palier, joueur par joueur) ; le **panache** |
| Enchères | la répartition des annonces (tableau coloré), lanceur / suiveur / seul, l'écart à l'annonce (barres), comme pour la partie en cours, sur toutes les parties |
| Temps | la distribution des temps de réflexion, pour annoncer et pour jouer (tableaux colorés) |
| Parties | le **temps de jeu**, les **soirées** (parties enchaînées avec « Rejouer », chacune avec sa durée) et les **parties non finies** |

Les tableaux des duos et des joueurs ont les mêmes colonnes, triables d'un clic ; sur téléphone, ils glissent de côté, le nom restant fixé :

- **Parties** : jouées, gagnées, %, score moyen (une partie gagnée compte pour l'objectif + 10, soit 1010 en 1000 : le surplus de la dernière donne n'est que le hasard du contrat qui a fini la partie), pire score ;
- **Séries** : en cours (+3 : trois victoires d'affilée jusqu'à la dernière partie, −2 : deux défaites), meilleure et pire série ;
- **Donnes** : jouées, gagnées (son contrat tenu, ou celui de l'adversaire chuté), %, prises, réussies, %, **bilan**, enchère moyenne (contrats chiffrés), coinches gagnées / tentées (hors coinches de désespoir, voir plus bas), capots et générales réussis / annoncés ;
- **Plis** : plis ramassés par donne de 8 plis — par le joueur (2 en moyenne) ou par le duo (4). Comptés depuis le 29/10/2026, et pour les parties d'avant depuis le recalcul des archives ;
- **Soutien** : la part des occasions où il a repris la couleur annoncée par son partenaire (voir plus bas). Pour un duo, c'est la façon dont les deux « se trouvent ».

Pour un duo, prises, coinches, capots, plis et soutien sont ceux de ses deux joueurs réunis.

## Les définitions

Chaque titre de stat porte un bouton ⓘ : il ouvre une bulle qui en dit le principe et le calcul (textes dans `src/components/statsHelp.ts`, à tenir à jour avec cette page). Un toucher, pas un survol : elle marche aussi sur téléphone.


- **Bilan** : ce qu'un joueur a rapporté en prenant — la valeur de ses contrats réussis, moins celle de ses contrats chutés (offerte à la défense). Par donne jouée, pour comparer des joueurs qui n'ont pas joué autant.
- **Répartition des annonces** : chaque prise de parole, pas seulement l'annonce finale, en part des annonces chiffrées (80 à 170, capot, générale) ; la passe à part. Un tableau joueur × palier, chaque case teintée d'or d'autant plus que la part est grande (à l'échelle de tout le tableau) ; la passe et la moyenne de chacun en fin de ligne. Les courbes lissées d'avant inventaient des bosses entre deux paliers.
- **Lanceur, suiveur, seul** : quand son équipe a le contrat, qui a ouvert la couleur finale. Le premier de l'équipe à l'avoir annoncée est le lanceur, quelles que soient les relances ; celui qui a monté dans la couleur de son partenaire est le suiveur ; celui dont le partenaire n'a jamais suivi a pris seul.
- **Écart à l'annonce** : pour le preneur, les points faits (cartes, dix de der, belote) moins la valeur annoncée, séparément pour les contrats réussis et chutés : une barre verte à droite (en plus), une orange à gauche (ce qui manquait), avec le nombre de contrats. Capots et générales à part : ils se jouent aux plis.
- **Temps de réflexion** : mesuré sur l'écran de chacun, de l'instant où c'est à lui jusqu'à sa décision ; une pause n'y compte pas, la dernière carte (jouée d'office) non plus.
- **Impasse** : garder l'as de la couleur entamée alors que personne n'a coupé. Réussie si l'as ramasse ensuite un dix, ratée s'il se fait couper (détail dans `docs/MODELE-DONNEES.md`).
- **Coinche de désespoir** : posée quand le preneur gagnait la partie en faisant son contrat (son score avant la donne plus le contrat dépasse l'objectif). Elle ne coûtait rien : elle n'entre pas dans les coinches tentées ni gagnées.
- **Étoile de la honte** : un capot fait sans l'avoir annoncé (DEC-8) ; trois dans une partie, c'est la honte complète.
- **Force de main** (`strength.ts`) : un barème simple sur la main du preneur au moment de l'enchère, à l'atout choisi — 1 par atout, +3 pour le valet, +2 pour le neuf, +2 par as extérieur, +1 par atout au-delà du quatrième, +2 par coupe franche.
- **Soutien du partenaire** (`statsDealLog.ts`) : sur une donne, un joueur a une occasion de soutenir quand il parle (passe, annonce ou coinche) alors que la dernière couleur annoncée par son partenaire est en jeu ; il soutient s'il annonce ensuite cette couleur. Une couleur qu'il avait ouverte lui-même ne compte pas (c'est le partenaire qui l'a soutenu). Une occasion au plus par donne.
- **Ce que chacun apporte** (ex-« niveau estimé », `statsDealLog.ts`) : l'écart de points d'une donne (points d'une équipe moins ceux de l'autre) est modélisé comme la somme des niveaux des deux partenaires moins celle des deux adversaires, plus un bruit gaussien. Chaque niveau suit a priori une loi normale centrée d'écart type 20 points (un joueur qui a peu joué reste près de la moyenne) ; la variance du bruit est estimée par EM. On affiche le niveau par rapport à la moyenne du groupe, en points par donne, avec un intervalle à 80 % (± 1,28 écart type a posteriori). Les bots d'un même niveau regroupés ne font qu'un joueur.
- **Temps de jeu** (`statsDealLog.ts`) : de la première annonce de la partie à sa fin, donne par donne. Plus de 20 minutes entre deux donnes, c'est une pause (une partie reprise le lendemain) : elle compte pour une donne de durée médiane.
- **Panache** : l'écart moyen entre ce qu'un joueur annonce **au-delà du minimum** et ce que **les autres** annoncent au-delà du minimum avec une main de force comparable (même bande de 3 points de force ; on prend la médiane des autres). Le minimum est 80, ou 10 de plus que la plus haute annonce adverse avant son annonce finale (`floorOf`) : monter à 150 parce que l'adversaire a dit 140 n'a rien d'audacieux. Capots et générales à part. Positif : plus audacieux que le groupe ; négatif : plus prudent.
- **Soirée** : une partie et toutes celles enchaînées avec « Rejouer » derrière elle.
- **Partie non finie** : commencée (au moins une donne) mais jamais terminée. « En cours » les six premières heures, « abandonnée » ensuite, « annulée » si un joueur l'a arrêtée. Elle ne compte dans aucune autre statistique.
