# Les statistiques

Deux onglets, sur téléphone comme sur PC (le PC montre plus de colonnes) :

- **Partie en cours** : calculée en direct depuis le journal de la partie ;
- **Toutes les parties** : calculée depuis les archives, déposées à la fin de chaque partie (voir `docs/MODELE-DONNEES.md`). Accessible aussi depuis l'accueil.

Tout est calculé dans le navigateur, dans `src/game/` : `stats.ts` (partie en cours), `statsGlobal.ts` (toutes les parties), `statsBidding.ts` (répartition des annonces, écarts, temps), `statsBids.ts` (lanceur et suiveur, coinches et surcoinches posées, lus dans le résumé des donnes), `finesses.ts`, `strength.ts`, `gridShade.ts` pour la teinte des grilles colorées et `boxes.ts` pour les boîtes à moustaches.

**Un seul calcul pour la partie en cours et pour les archives.** Ce qui se lit dans le résumé des donnes (`ArchiveDeal`, voir `docs/MODELE-DONNEES.md`) se calcule une fois, sur ce résumé : l'archive le garde (`dealLog`), et la partie en cours le tire de son journal par la même fonction que l'archive (`dealLogOf`, dans `archive.ts`). Les onglets Enchères et Jeu de la partie en cours montrent les mêmes composants que les onglets Enchères et Temps de toutes les parties.

## Les interrupteurs : bot, objectif, blitz

Les statistiques globales se filtrent par des interrupteurs indépendants : les parties **sans bot** et les parties **avec bot** (au moins un siège tenu ou aidé par un bot) ; l'objectif de la partie (une puce par objectif joué, dès qu'il y en a deux) ; les parties **normales** et les parties **blitz** (dès qu'il y a eu un blitz). Tous les bots d'un même niveau y comptent pour un seul joueur, « Bot » ou « Bot ★ ».

Par défaut, seules les parties comparables comptent : **sans bot, en 1000, normales**. Le reste s'ajoute d'un clic.

## Toutes les parties, sous-onglet par sous-onglet

| Sous-onglet | Contenu |
|---|---|
| Duos | les trois premiers duos (parties gagnées) ; le tableau duo par duo (voir plus bas) ; juste dessous, deux grilles colorées : « jusqu'où chaque duo peut monter » et « jusqu'où on coinche » (voir plus bas) |
| Joueurs | les quatre premiers joueurs (parties gagnées) ; le tableau joueur par joueur, le même que celui des duos ; juste dessous, « jusqu'où chacun peut monter » et « jusqu'où on coinche » ; **ce que chacun apporte** ; belotes, impasses, étoiles, temps pour annoncer et temps pour jouer de chacun ; le **panache** |
| Enchères | la répartition des annonces (grille colorée, avec la passe, l'annonce moyenne, les coinches et les surcoinches) ; lanceur ou suiveur, avec la réussite ; l'écart à l'annonce (boîtes à moustaches). Comme pour la partie en cours, sur toutes les parties ; tout en pleine largeur sur PC |
| Temps | la distribution des temps de réflexion, pour annoncer et pour jouer (grilles colorées), en temps passé ou en décisions ; pleine largeur sur PC |
| Parties | le **temps de jeu**, les **soirées** (parties enchaînées avec « Rejouer », chacune avec sa durée ; dépliée, chaque partie montre le duo gagnant en vert et le perdant en rouge) et les **parties non finies** |

Les tableaux des duos et des joueurs ont les mêmes colonnes, triables d'un clic ; sur téléphone, ils glissent de côté, le nom restant fixé :

- **Parties** : jouées, gagnées, %, score moyen (une partie gagnée compte pour l'objectif + 10, soit 1010 en 1000 : le surplus de la dernière donne n'est que le hasard du contrat qui a fini la partie), pire score ;
- **Séries** : en cours (+3 : trois victoires d'affilée jusqu'à la dernière partie, −2 : deux défaites), meilleure et pire série ;
- **Donnes** : jouées, gagnées (son contrat tenu, ou celui de l'adversaire chuté), %, prises, réussies, %, **bilan**, enchère moyenne (contrats chiffrés), coinches gagnées / tentées (hors coinches de désespoir, voir plus bas), capots et générales réussis / annoncés, **étoiles** (★, voir plus bas) ;
- **Plis** : plis ramassés par donne de 8 plis — par le joueur (2 en moyenne) ou par le duo (4). Comptés depuis le 29/10/2026, et pour les parties d'avant depuis le recalcul des archives ;
- **Soutien** : la part des occasions où il a repris la couleur annoncée par son partenaire (voir plus bas). Pour un duo, c'est la façon dont les deux « se trouvent ».

Pour un duo, prises, coinches, capots, plis et soutien sont ceux de ses deux joueurs réunis ; les étoiles, elles, se comptent une fois par capot de l'équipe (chaque étoile est donnée aux deux joueurs).

## Les grilles colorées

Toutes les distributions se lisent dans le même composant (`DistributionGrid.vue`) : une ligne par joueur ou par duo, une colonne par catégorie (palier d'annonce, tranche de temps), et dans chaque case sa part de la ligne, écrite (`12 %`, `<1 %` sous 1 %) et teintée. La grille prend la largeur de son bloc ; sur téléphone elle glisse de côté, le nom et les colonnes de synthèse restant fixés à gauche, lisibles sans glisser.

- **Couleur : à l'échelle du tableau | par colonne.** À l'échelle du tableau, la teinte d'une case est sa part divisée par la plus grande case du tableau : on compare les lignes. Par colonne, c'est sa part divisée par la somme de sa colonne : chaque colonne fait 100 %, ce qui montre qui « tient » un palier. L'encre, sombre ou claire, est celle qui contraste le mieux avec le fond de la case (calcul WCAG dans `gridShade.ts`).
- **Compter : les décisions | le temps passé**, pour les temps de réflexion seulement (voir plus bas) ; la grille s'ouvre sur le temps passé.
- **Contrats : tous | réussis | chutés** (« Coinches : toutes | gagnées | perdues »), là où la donnée a une issue : or pour tous, vert pour réussis, rouge pour chutés. **Une case vaut toujours une part de tous les contrats de la ligne** : réussis + chutés = tous, case par case, et la ligne des réussis fait au total le taux de réussite. L'interrupteur de couleur garde son sens dans les trois vues.
- **Colonnes de synthèse** juste après le nom, en gras (le nombre, le taux) ; **colonnes de compte** en fin de ligne quand le sujet s'y prête.
- **L'infobulle** d'une case (au survol sur PC, au toucher sur téléphone) dit sa part, son nombre (`3 sur 25`) et, s'il y a une issue, la réussite du palier ; celle d'une colonne de synthèse ou de compte dit ce qu'elle compte. Elle s'ouvre par-dessus la grille, sans rien pousser.
- Les interrupteurs sont dans une barre au-dessus de la grille, qui garde sa place et sa hauteur ; basculer ne change ni la hauteur de la grille ni rien autour (parcours `npm run test:grilles`, et ceux de `tests/stabilite-stats.json`).

**Jusqu'où chaque duo (chacun) peut monter** : chaque contrat pris est rangé à son palier, 80 à 170, capot, générale (une générale vaut plus de 170 : `isBigTake`) ; un duo réunit les contrats de ses deux joueurs. Synthèse : PRIS (contrats pris, la même chose que PRISES dans le tableau) et RÉUSSIS (taux de réussite). En fin de ligne : **★**, les étoiles de la ligne (comme dans le tableau) ; **coinchés**, ses contrats coinchés par l'adversaire sur tous ses contrats, sans les coinches de désespoir, et dans l'infobulle combien ont été réussis quand même ; **surcoinches**, gagnées / tentées (gagnée quand le contrat est fait). Les paliers viennent du condensé de chaque joueur (toutes les archives l'ont) ; coinchés et surcoinches, du résumé des donnes.

**Jusqu'où on coinche** : chaque coinche est rangée au palier du contrat adverse coinché, en part de toutes les coinches de la ligne (un duo réunit celles de ses deux joueurs) ; elle est gagnée quand le contrat chute. Synthèse : POSÉES et GAGNÉES. Les coinches de désespoir n'y sont pas, comme dans le tableau ; les surcoinches non plus (elles sont en fin de ligne de la grille du dessus). Le calcul lit le résumé des donnes (`dealLog`) : une archive sans résumé est laissée de côté, et le bloc dit combien quand il y en a. Les bots y sont relus sous le placement de leur partie (`rawSeating`, posé par `groupBots`), pour qu'un bot de chaque côté ne mélange pas les deux équipes une fois regroupés.

Calcul : `tierGrids` dans `statsGlobal.ts`, testé dans `statsGlobal.test.ts`.

**Répartition des annonces** (onglet Enchères) : une ligne par joueur, une colonne par palier annoncé. Synthèse : PASSE (part de ses prises de parole où il a passé) et MOY. (son annonce moyenne entre 80 et 170). En fin de ligne : **coinches** et **surcoinches** posées, gagnées / posées (une coinche est gagnée quand le contrat chute, une surcoinche quand il tient), sans les coinches de désespoir. Pas d'interrupteur de contrats : une annonce n'a pas d'issue. Les coinches et surcoinches se lisent dans le résumé des donnes (`biddingOf` et `globalBidding`, testés dans `statsBids.test.ts` et `statsGlobal.test.ts`) : une archive sans résumé y est laissée de côté, et le bloc dit combien.

**Temps pour annoncer, temps pour jouer** (onglet Temps, et Jeu de la partie en cours) : une ligne par joueur, une colonne par tranche de temps (moins de 2 s, 2 à 5, 5 à 10, 10 à 20, 20 à 40, plus de 40 s : des tranches égales écraseraient tout dans la première). L'interrupteur **Compter** choisit ce qu'une case pèse : **le temps passé** (à l'ouverture), la part de tout son temps de réflexion passée dans la tranche, si bien que quatre réflexions de 30 s pèsent ce qu'elles coûtent ; ou **les décisions**, la part de ses décisions prises dans ce temps-là. Synthèse : MOY., le temps moyen d'une décision (l'infobulle donne aussi le total). L'interrupteur de couleur s'applique ; celui des contrats n'a pas de sens ici. Calcul : `timeSpread` dans `statsBidding.ts`.

## L'écart à l'annonce en boîtes à moustaches

Pour chaque contrat chiffré pris : les points faits par l'équipe du preneur (cartes, dix de der, belote) moins la valeur annoncée. Une boîte par joueur, sur un axe commun où le zéro est marqué : la boîte va du premier au troisième quartile, un trait pour la médiane, un point pour la moyenne, sa valeur écrite au-dessus ; les moustaches vont jusqu'au plus petit et au plus grand écart ; le nombre de contrats est en bout de ligne. L'infobulle (survol sur PC, toucher sur téléphone) donne tous ces chiffres.

- **Contrats : tous | réussis | chutés** (or, vert, rouge) : les contrats qui entrent dans la boîte. L'axe est construit sur tous les écarts de tous les joueurs affichés, si bien qu'il garde son échelle d'une vue à l'autre ; un joueur sans contrat dans une vue garde sa ligne (« aucun contrat »), rien ne bouge.
- Quartiles par interpolation linéaire entre les deux rangs voisins (la méthode `QUARTILE.INC` des tableurs) ; l'axe s'arrondit vers l'extérieur au plus petit pas (5, 10, 20, 25, 50…) qui lui laisse au plus neuf graduations. Calcul dans `boxes.ts`, testé dans `boxes.test.ts`.
- Capots et générales à part : ils se jouent aux plis.

## Les définitions

Chaque titre de stat porte un bouton ⓘ : il ouvre une bulle qui en dit le principe et le calcul, parfois un exemple chiffré et une clé de lecture (textes dans `src/components/statsHelp.ts`, à tenir à jour avec cette page). Un toucher, pas un survol : elle marche aussi sur téléphone.

**La règle des bulles** : la bulle n'a pas de largeur à elle, elle prend celle du conteneur de son titre ; et un titre partage toujours le conteneur de son visuel, à la largeur du visuel (sur PC, le titre du panache est dans le bloc de 720 px de ses barres). Ainsi la bulle ouverte couvre exactement ce qu'elle commente, et ne pousse que ce qui est dessous. Tout visuel ajouté suit cette règle.


- **Bilan** : ce qu'un joueur a rapporté en prenant — la valeur de ses contrats réussis, moins celle de ses contrats chutés (offerte à la défense). Par donne jouée, pour comparer des joueurs qui n'ont pas joué autant.
- **Répartition des annonces** : chaque prise de parole, pas seulement l'annonce finale, en part des annonces chiffrées (80 à 170, capot, générale). Une grille colorée joueur × palier (voir « Les grilles colorées ») : la passe et la moyenne en colonnes de synthèse, coinches et surcoinches posées en fin de ligne.
- **Lanceur ou suiveur** : quand son équipe a le contrat, son rôle dans la couleur du contrat final. **Lanceur** : il l'a annoncée sans que son partenaire l'ait dite avant sa première annonce dans cette couleur, que le partenaire suive ensuite ou non (l'ancien « seul » est un lanceur ; ce que le partenaire en dit se lit dans son soutien). **Suiveur** : le partenaire l'avait dite avant lui. Les relances n'y changent rien (« A 80♠, B 90♠, A 100♠ » : A lance, B suit). Pour chaque rôle : le nombre de contrats, la part de ses contrats et le taux de réussite (contrats réussis / contrats). Calculé à la lecture depuis le résumé des donnes (`statsBids.ts`), pas stocké : une archive sans résumé est laissée de côté, et le bloc dit combien. La même règle range chaque prise **à l'ouverture** ou **en soutien** (`takeSituation`), selon le rôle de son preneur.
- **Écart à l'annonce** : pour le preneur, les points faits moins la valeur annoncée, en boîtes à moustaches (voir plus haut).
- **Temps de réflexion** : mesuré sur l'écran de chacun, de l'instant où c'est à lui jusqu'à sa décision ; une pause n'y compte pas, la dernière carte (jouée d'office) non plus. Les grilles se lisent en temps passé ou en décisions (voir plus haut) ; les cartes de l'onglet Joueurs en donnent la moyenne : « Temps pour annoncer » et « Temps pour jouer ».
- **Impasse** : garder l'as de la couleur entamée alors que personne n'a coupé. Réussie si l'as ramasse ensuite un dix, ratée s'il se fait couper (détail dans `docs/MODELE-DONNEES.md`).
- **Coinche de désespoir** : posée quand le preneur gagnait la partie en faisant son contrat (son score avant la donne plus le contrat dépasse l'objectif). Elle ne coûtait rien : elle n'entre pas dans les coinches tentées ni gagnées.
- **Étoile de la honte** : un capot fait sans l'avoir annoncé (DEC-8) ; trois dans une partie, c'est la honte complète. L'étoile va aux deux joueurs de l'équipe : dans la colonne ★, un joueur compte les siennes, un duo une seule par capot de l'équipe. Les bots d'un même niveau, regroupés en un seul joueur, additionnent les étoiles de chacun ; pour leur duo, les étoiles de chaque équipe sont comptées avant le regroupement (`teamShameStars`), si bien qu'un bot de chaque côté ne mélange pas celles des deux équipes.
- **Force de main** (`strength.ts`) : un barème simple sur la main du preneur au moment de l'enchère, à l'atout choisi — 1 par atout, +3 pour le valet, +2 pour le neuf, +2 par as extérieur, +1 par atout au-delà du quatrième, +2 par coupe franche.
- **Soutien du partenaire** (`statsDealLog.ts`) : sur une donne, un joueur a une occasion de soutenir quand il parle (passe, annonce ou coinche) alors que la dernière couleur annoncée par son partenaire est en jeu ; il soutient s'il annonce ensuite cette couleur. Une couleur qu'il avait ouverte lui-même ne compte pas (c'est le partenaire qui l'a soutenu). Une occasion au plus par donne.
- **Ce que chacun apporte** (ex-« niveau estimé », `statsDealLog.ts`) : l'écart de points d'une donne (points d'une équipe moins ceux de l'autre) est modélisé comme la somme des niveaux des deux partenaires moins celle des deux adversaires, plus un bruit gaussien. Chaque niveau suit a priori une loi normale centrée d'écart type 20 points (un joueur qui a peu joué reste près de la moyenne) ; la variance du bruit est estimée par EM. On affiche le niveau par rapport à la moyenne du groupe, en points par donne, avec un intervalle à 80 % (± 1,28 écart type a posteriori). Les bots d'un même niveau regroupés ne font qu'un joueur. Exemple : « +12 ± 8 » veut dire qu'avec lui dans l'équipe, une donne rapporte en moyenne 12 points de plus à son équipe qu'avec un joueur moyen du groupe à sa place, et que la vraie valeur est entre +4 et +20 dans huit cas sur dix.
- **Temps de jeu** (`statsDealLog.ts`) : de la première annonce de la partie à sa fin, donne par donne. Plus de 20 minutes entre deux donnes, c'est une pause (une partie reprise le lendemain) : elle compte pour une donne de durée médiane.
- **Panache** : l'écart moyen entre ce qu'un joueur annonce **au-delà du minimum** et ce que **les autres** annoncent au-delà du minimum avec une main de force comparable (même bande de 3 points de force ; on prend la médiane des autres). Le minimum est 80, ou 10 de plus que la plus haute annonce adverse avant son annonce finale (`floorOf`) : monter à 150 parce que l'adversaire a dit 140 n'a rien d'audacieux. Capots et générales à part. Positif : plus audacieux que le groupe ; négatif : plus prudent.
- **Soirée** : une partie et toutes celles enchaînées avec « Rejouer » derrière elle. Dépliée, chaque partie écrit le duo gagnant en vert (`#52a884`) et le perdant en rouge (`#cc6b4a`), en demi-gras pour rester lisibles sur le tapis ; le score à côté le dit aussi sans la couleur. Le résumé de la soirée garde son ordre (victoires décroissantes).
- **Partie non finie** : commencée (au moins une donne) mais jamais terminée. « En cours » les six premières heures, « abandonnée » ensuite, « annulée » si un joueur l'a arrêtée. Elle ne compte dans aucune autre statistique.
