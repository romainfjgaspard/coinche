# Modèle de données

## Principe : un journal, et des vues

`games/{code}` décrit l'état courant d'une partie (qui est assis, la phase, les scores) : c'est une **vue**, pratique pour l'affichage en direct. Ce qui s'est joué est dans le journal `games/{code}/events`, **append-only** : les règles Firestore interdisent d'y modifier ou d'y supprimer quoi que ce soit.

N'importe quelle partie peut donc être rejouée carte par carte, et une statistique inventée plus tard se calcule sur tout l'historique.

Deux réglages ne sont **pas** dans le journal : l'objectif et le blitz choisis au salon avant la première donne. Ils vivent dans le document de partie, puis dans l'archive. Le placement, lui, y est : à la création (« Rejouer »), et à chaque changement d'équipes au salon (`seating_set`).

## Identité : des joueurs, pas des comptes

Toutes les statistiques se rattachent au **`playerId`**, jamais au compte Firebase. Le compte anonyme (`uid`) n'est qu'un jeton de session, associé à un siège le temps d'une partie : vider les données du navigateur donne un nouvel `uid`, mais `romain` reste `romain`.

- **Les quatre du départ** — `benel`, `roux`, `viv`, `romain` — sont écrits en dur (`PLAYER_IDS`, `src/game/players.ts`) et n'existent pas en base.
- **Les autres** sont créés depuis l'app dans `players/{playerId}` : `{ name, createdAt }`. L'identifiant vient du nom (minuscules, sans accents, 20 caractères au plus, `playerIdFrom`), et le préfixe `bot` est réservé. Un nom déjà pris est refusé. Les règles permettent de créer un joueur, jamais de le modifier ni de le supprimer.
- **La liste de l'accueil** est propre à chaque navigateur (`localStorage` `coinche.joueurs`). La croix retire un joueur **de cette liste seulement** : ni lui ni ses parties ne sont effacés.
- **Les bots** sont anonymes : `bot-basic-1`, `bot-expert-2`… Le niveau fait partie de l'identifiant (`basic` = bot de base, `expert` = bot ★) et les statistiques regroupent les bots d'un même niveau (`groupBots`). Ils s'affichent « Bot », « Bot ★ », « Bot 2 ».

## Collections

```
joueurs/{playerId}            { nom, creeLe }, création seule

parties/{code}                l'état courant (GameDoc)
  evenements/{id}             le journal : un document par événement, id aléatoire,
                              ordre porté par le champ `seq`. Append-only. Lisible par les
                              joueurs assis, et par tout connecté une fois la partie finie
  mains/{playerId}            { cards } : la main courante, lisible par le seul occupant
                              du siège ; elle s'allège dans la même transaction que la carte posée
  donne/{numero}              { hands, cut, at } : les quatre mains distribuées, scellées
                              jusqu'à la fin de la partie, puis lisibles pour l'analyse
  analyses/{donne}-v{version} { judged, version, by, at } : l'analyse carte par carte d'une
                              donne, une par version de la méthode, calculée une fois, lue par
                              les quatre (par tout connecté une fois la partie finie). Celles
                              de la version 1 peuvent être sous le numéro de la donne seul
  decor/current               { ambiance, felt, edge, deck, back, by, at } : le décor de la
                              table, choisi par n'importe quel joueur assis, lu par les
                              joueurs assis ; à part du document de partie (docs/DECOR.md) ;
                              edge et deck facultatifs (sans bord choisi, celui de l'ambiance)

archives/{code}               le condensé de fin de partie, écrit une fois, jamais retouché

analysisSummaries/{code}-v{version}
                              { code, version, players, deals, byDeal, at } : le bilan des
                              analyses d'une partie finie, écrit une fois (voir « Le bilan
                              d'analyse d'une partie »)

tables/{nom}                  { current, updatedAt } : une table nommée (lien fixe « ?table=potes »)
                              et sa partie en cours ; pointée sur chaque nouvelle partie
  decor/current               { ambiance, felt, edge, deck, back, by, at } : le dernier décor
                              choisi à la table, d'où part une partie créée depuis l'accueil sur elle ;
                              lu et écrit par un joueur assis à sa partie en cours

enculettes/{code}             l'enculette (docs/ENCULETTE.md), avec son décor à part,
  decor/current               comme celui d'une partie de coinche
```

### Le document de partie (`GameDoc`, `src/firebase/game.ts`)

| Champ | Sens |
|---|---|
| `seats` | `playerId → Seat` (voir plus bas) |
| `seatedUids` | les comptes assis, dénormalisés pour les règles Firestore |
| `seating` | le placement, qui fait les équipes : nul tant que la table n'est pas complète, puis tiré au sort par le quatrième arrivé, ou choisi au salon |
| `dealer` | le donneur de la donne en cours |
| `phase` | `lobby`, `bidding`, `playing`, `scoring`, `finished`, `cancelled` |
| `dealNumber`, `scores` | numéro de la donne, scores cumulés `[équipe 0, équipe 1]` |
| `eventSeq` | le prochain `seq` du journal |
| `moveSeq` | le nombre de décisions écrites : la garde contre deux coups simultanés (erreur `ConcurrentWrite`) |
| `createdAt`, `creatorId` | création, et qui peut proposer « Rejouer » |
| `target`, `blitz` | choisis au salon ; `target` absent = 1000 |
| `nextGame` | « Rejouer » : le code de la partie suivante, où chacun est rebasculé |
| `evening` | le code de la première partie d'une chaîne de « Rejouer » (absent sur la première) |
| `pause` | `{ by, since }` pendant une pause, absent ou nul sinon |
| `lastSeat` | le siège touché par le dernier changement de siège : les règles Firestore en ont besoin pour le contrôler |

Un **siège** (`Seat`) : `{ uid, bot?, level?, replaced?, formerUid?, botAssisted? }`.

- `bot`, `level` : le siège est tenu par un bot, de ce niveau.
- `replaced`, `formerUid` : un bot a pris la place d'un joueur qui ne répondait plus. Le siège garde le `playerId` du joueur (les coups du bot sont attribués à son nom) et, dans `formerUid`, son compte : lui seul peut reprendre sa place.
- `botAssisted` : le joueur a repris sa place ; un bot a joué pour lui, la partie comptera « avec bot ».

Les bots tournent dans l'onglet de celui qui les a ajoutés, **avec sa session** : leurs sièges portent son compte. Si cet onglet se ferme, l'onglet d'un autre joueur assis reprend leurs sièges (`takeOverBotSeat`) au bout de 15 s de silence, 45 s pour le donneur entre deux donnes. Voir `docs/BOTS.md` et `docs/SECURITE.md`.

## Le journal (`src/game/events.ts`)

Chaque événement porte `seq` (ordre), `at` (horodatage) et, pour une décision de joueur, `thinkMs` : le temps de réflexion, mesuré par le client qui agit. `thinkMs` est absent quand il est inconnu, et sur la huitième carte, jouée d'office.

| Type | Charge utile |
|---|---|
| `game_created` | `seats` (playerId → uid, le créateur seul), `seating` (nul, sauf après « Rejouer »), `rules` (copie des règles), `engineVersion` |
| `player_joined` | `player` |
| `seating_set` | `player`, `seating`, `dealer` : les équipes changées au salon, avant la première donne |
| `deal_started` | `dealNumber`, `dealer`, `cut` |
| `bid` | `player`, `round`, `entry` : `{ kind: 'pass' \| 'contract' \| 'capot' \| 'generale', player, value?, suit?, declaration? }` |
| `deal_ack` | `player`, `dealNumber` : le joueur a vu le décompte ; la donne suivante part quand tous les humains l'ont dit (ou quand le donneur passe outre, après 30 s) |
| `coinche`, `surcoinche` | `player` |
| `undo_requested` | `player`, `bidSeq` : demande à reprendre sa dernière enchère, tant que seules des passes l'ont suivie — ou, pendant le jeu (depuis le 29/10/2026), sa dernière carte, tant que le suivant n'a pas joué. `bidSeq` est le numéro de l'événement visé, enchère ou carte |
| `undo_answered` | `player`, `accept` : le vote de chacun des trois autres ; un refus fait tomber la demande, et le demandeur la retire en répondant non |
| `bid_undone` | `of`, `by`, `bidSeq` : l'enchère `bidSeq` ne compte plus (écrit par le dernier à accepter). Le moteur, les statistiques et l'archive la retirent à la lecture (`withoutUndone`) |
| `card_undone` | `of`, `by`, `cardSeq`, `card` : la carte `cardSeq` ne compte plus, ni le pli qu'elle a pu fermer, ni la belote annoncée avec elle (`withoutUndone`). Seul `of` peut écrire dans sa main : c'est son client qui y remet `card`, et les règles n'acceptent qu'une carte de la main qu'on lui a distribuée |
| `contract_set` | `taker`, `value`, `trump`, `declaration` (absent avant le 24/09), `multiplier` (1, 2, 4), `capot`, `generale` |
| `deal_cancelled` | `dealNumber`, `reason: 'four_passes'` |
| `card_played` | `player`, `card`, `trickNumber`, `position` |
| `belote_declared` | `player`, `half` (`belote` puis `rebelote`) |
| `trick_done` | `trickNumber`, `winner`, `cards`, `points`, `cut`, `overcut` |
| `deal_done` | `dealNumber`, `status` (`made`, `down`, `capot`, `generale`), `cardPoints`, `compared`, `scores`, `beloteDeclaredBy`, `beloteForgottenBy`, `shameStar`, `blitz?` |
| `full_shame` | `player`, `stars` : troisième étoile de la honte dans la partie |
| `pause`, `resume` | `player` |
| `game_over` | `scores`, `winner`, `deals` |
| `game_cancelled` | `player` : la partie n'est pas archivée |

`player_left` et `chat_message` sont déclarés dans les types mais jamais écrits : il n'y a ni suivi des déconnexions ni chat.

> **Lexique** — « annonce » chez nous = **enchère**. Le déroulé complet des enchères est conservé : qui a parlé, dans quel ordre, ce qu'il a dit, combien de temps il a hésité, et les passes.

## Trois décisions prises pour les statistiques

**1. Une copie des règles dans `game_created`.** Le jour où une règle change, les parties d'avant restent interprétables.

**2. Les mains ne circulent jamais dans le journal.** Le journal est lisible par les quatre joueurs pendant la partie (et par tout connecté une fois la partie finie, pour la revoir depuis l'onglet Parties des statistiques) : y mettre les mains, c'était montrer à chacun le jeu des autres. Les mains distribuées vivent dans `deals/{number}`, scellé jusqu'à la fin de la partie. La main d'un joueur à n'importe quel moment se reconstitue en retirant les cartes qu'il a déjà posées.

**3. Le temps de réflexion partout.** Gratuit à capter, et l'hésitation est une donnée.

## L'archive (`src/game/archive.ts`)

Déposée par le client qui pose la dernière carte, une seule fois ; s'il disparaît avant, un autre joueur assis l'écrit à sa place (voir « Quand le téléphone qui clôt la partie disparaît »). Elle porte :

- `code`, `seating`, `scores`, `winner`, `deals` ;
- `finishedAt` : l'heure d'**écriture de l'archive**. Ce n'est pas la date de la partie : une archive rattrapée par un autre appareil, ou à une visite du lendemain, est écrite bien après la fin. Elle sert à la requête qui lit les archives (toutes l'ont) et au recalcul, qui la garde ;
- `bots` : les sièges tenus ou aidés par un bot (d'où le bouton « bots » du réglage « Qui joue » des statistiques) ;
- `evening`, `target` (seulement s'il diffère de 1000), `blitz` ;
- `players` : par joueur, prises, réussies, chutes, points marqués et offerts, coinches (celles posées contre l'adversaire), surcoinches, belotes annoncées et oubliées, étoiles, impasses, et le détail de chaque prise avec la force de la main (barème dans `src/game/strength.ts`) ;
- ajoutés au fil du temps, donc absents des archives plus anciennes : `coinchesWon` et `thinkTime` (24/09), `calls`, `roles` (plus écrit, voir plus bas), `gaps`, `times` (25/09), `tricks` par joueur et `tricksPlayed` pour la partie (29/10 : plis ramassés, plis joués), `startedAt` et `endedAt` (première donne distribuée, fin de la partie : voir plus bas), `dealLog` (chaque donne jouée : heure, donneur, toutes les paroles, contrat, résultat, coinche de désespoir) et `desperateCoinches` par joueur (16/11), `finessesTenTaken` par joueur (02/12 : les impasses où un adversaire a laissé tomber le dix de la couleur sous l'as), `surcoinches` et `surcoinchesWon` par joueur (28/12 : voir « Coinches et surcoinches »).

**Quand la partie s'est finie : `endedAt`, lue par `endOf`.** `endedAt` est l'heure du décompte de la dernière donne (son `deal_done`), pas celle de l'événement `game_over` : c'est une écriture à part, qu'un autre téléphone peut faire plus tard quand celui qui a décompté la donne a disparu entre les deux. Tout ce qui range ou date une partie (séries, ordre et jour des soirées, heure d'une partie, « depuis le », la prise du siècle, l'ordre de la liste lue par `readArchives`) passe par une seule fonction, `endOf(archive)` (`src/game/archive.ts`) : `endedAt`, et `finishedAt` seulement pour une archive d'avant le 16/11/2026, qui n'a pas `endedAt`. Aucun écran ne lit `finishedAt` directement.

**`roles` n'est plus écrit ni lu** (depuis le 02/12/2026) : lanceur, suiveur ou seul y étaient comptés sans l'issue du contrat. Les statistiques calculent maintenant les rôles à la lecture depuis `dealLog` (`statsBids.ts`), avec la réussite des contrats ; le champ reste optionnel dans le type pour les archives déjà déposées qui le portent, sans recalcul nécessaire. Une archive sans `dealLog` n'a donc plus de rôles : les statistiques la laissent de côté et le disent.

Le résumé des donnes se construit par `dealLogOf(events, seating, target)`, la fonction que `buildArchive` appelle : la partie en cours l'appelle aussi sur son journal, si bien qu'une statistique lue dans `dealLog` se calcule une seule fois, pour une partie en cours comme pour une archive.

**`finessesWon` n'est plus écrit ni lu** (depuis le 02/12/2026) : il comptait les impasses dont l'as ramassait un pli contenant n'importe quel dix, celui du partenaire ou d'une autre couleur compris. Les impasses se comptent maintenant en `finesses` (tentées), `finessesFailed` (ratées : l'as ne ramène pas son pli, la même définition qu'avant) et `finessesTenTaken` (dont dix piqués) ; les passées valent tentées − ratées, juste sur toutes les archives. Une archive d'avant, sans `finessesTenTaken`, garde ses autres chiffres ; les statistiques comptent les dix piqués sur les seules archives qui les portent, et disent combien n'en ont pas. Le recalcul des archives (plus bas) les ajoute.

Quelques champs du type ne sont **jamais écrits** : les statistiques les calculent à la lecture. `floor` (le minimum de chaque prise), `situation` (à l'ouverture ou en soutien, la règle des rôles) et `support` (le soutien du partenaire) viennent de `dealLog` (`withDealLog`) ; `teamShameStars` (les étoiles de chaque équipe, une par capot non annoncé) est posé par `groupBots` avant de regrouper les bots d'un même niveau, qui mélangerait sinon les étoiles des deux équipes ; `rawSeating` (le placement d'avant ce regroupement) aussi, parce que `dealLog` nomme chaque bot par son siège et que seul ce placement dit dans quelle équipe il jouait ; `teamPlayers` (les joueurs de chaque équipe, les bots d'un niveau regroupés à l'intérieur de chacune) de même : `players` réunit alors tous les bots d'un niveau sous une clé, les deux camps ensemble quand il y en a de chaque côté, et tout ce qui se compte pour un camp se lit dans `teamPlayers` (`teamPlayersOf`, voir « Les bots » dans `docs/STATISTIQUES.md`).

**Coinches et surcoinches.** Par joueur, le condensé garde quatre comptes, tirés du résumé des donnes par la fonction que lisent les blocs Enchères (`biddingOf`, `statsBids.ts`) :

| Champ | Ce qu'il compte |
|---|---|
| `coinches` | ses coinches posées sur un contrat adverse, hors coinches de désespoir |
| `coinchesWon` | celles qu'il a gagnées : le contrat a chuté |
| `surcoinches` | ses surcoinches, posées en réponse à une coinche sur le contrat de son camp |
| `surcoinchesWon` | celles qu'il a gagnées : le contrat a tenu |

Une archive sans `surcoinches` a été écrite quand `coinches` et `coinchesWon` additionnaient les deux. Les statistiques n'en sont pas faussées : dès qu'une archive a son `dealLog`, elles y relisent ces quatre comptes (`withDealLog`) au lieu de ceux du condensé. Une archive sans `coinchesWon` et sans `dealLog` ne dit pas combien de ses coinches ont été gagnées : la colonne « coinches gagnées / tentées » la laisse de côté, au numérateur comme au dénominateur.

Une **coinche de désespoir** est posée quand le preneur gagnait la partie en faisant son contrat (score avant la donne + contrat > objectif) : elle ne coûtait rien. Elle est comptée dans `desperateCoinches`, plus dans `coinches` ni `coinchesWon`.

**`calls`, `times` et `thinkTime` ne comptent pas « laisser jouer ».** Après une coinche, le preneur et son partenaire répondent chacun par une passe (laisser jouer) ou une surcoinche : les enchères sont closes, cette passe n'est ni une prise de parole de la répartition (`calls`), ni un temps pour annoncer (`times.bids`, `thinkTime.bids`). Le journal la garde ; c'est le condensé qui l'écarte (`withoutCoincheAnswers`, `stats.ts`), comme le soutien du partenaire, calculé à la lecture.

### Recalculer les archives

L'archive n'est qu'un condensé du journal, qui garde tout. Quand elle apprend à compter quelque chose de nouveau, `npm run archives:recalcul` (`scripts/archives.rebuild.ts`, avec `firebase-admin`) la reconstruit pour toutes les parties avec le code de l'app, en gardant ce que le journal ne contient pas (placement, bots, objectif, blitz, soirée, heure d'écriture de l'archive). `endedAt` vient du journal, donc se recalcule : sur une archive écrite quand `endedAt` était l'heure de `game_over`, le recalcul la ramène une fraction de seconde plus tôt, au décompte de la dernière donne (une ligne `~ endedAt` par archive, sans effet sur l'ordre des parties). Par défaut il n'écrit rien et affiche les changements ; une archive dont le journal ne redonne pas le score, le vainqueur et le nombre de donnes est laissée de côté. `ECRIRE=coinche-e708b` écrit, après une copie de toutes les archives dans `archives-sauvegarde-<date>.json` (ignoré par git). Il se lance depuis Google Cloud Shell, connecté au compte du projet : pas de clé à gérer. Sur l'émulateur, `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 PROJECT=demo-coinche` en plus, et `ECRIRE=demo-coinche` pour écrire (voir l'en-tête du script).

Le recalcul du 02/12/2026 (impasses) remplace `finessesWon` par `finessesTenTaken` dans chaque joueur, sans rien changer d'autre : essayé sur l'émulateur, 8 parties semées, 32 lignes `- finessesWon` et 32 lignes `+ finessesTenTaken`, puis une seconde simulation sans aucun changement.

Le recalcul du 28/12/2026 (surcoinches à part, « laisser jouer » hors des prises de parole) montre, par archive : `+ surcoinches` et `+ surcoinchesWon` pour chaque joueur ; `~ coinches` à la baisse pour qui a surcoinché, et `~ coinchesWon` avec lui quand sa surcoinche était gagnée ; `~ calls`, `~ times` et `~ thinkTime` pour qui a laissé jouer une coinche (ses passes et ses temps en moins). Aucun score, vainqueur ni nombre de donnes ne bouge. Essayé sur l'émulateur, 12 parties semées par le code d'avant : 48 lignes `+ surcoinches` et 48 `+ surcoinchesWon`, 9 `~ coinches`, 5 `~ coinchesWon`, 34 de chacune des trois autres ; puis, après écriture, une seconde simulation sans aucun changement. Avant comme après ce recalcul, les tableaux affichent les mêmes coinches, relues dans `dealLog`.

### Le bilan d'analyse d'une partie

Écrit quand toutes les donnes analysables d'une partie finie ont leur analyse (`docs/ANALYSE.md`), un par partie et par version de la méthode : le tableau « Qualité du jeu » lit un document par partie au lieu d'un par donne. Les joueurs y sont sous leur identifiant brut, chaque bot sous le sien.

| Champ | Sens |
|---|---|
| `code`, `version` | la partie, et la version de la méthode |
| `players` | par joueur, sur toute la partie : le nombre de cartes de chaque qualité (`best`, `good`, `inaccuracy`, `mistake`, `blunder`) et `oddsLost`, la somme des chances perdues |
| `deals` | le nombre de donnes additionnées |
| `byDeal` | une entrée par donne, `{ deal, players }`. Par joueur, les mêmes comptes, plus ceux du tableau suivant. Facultatif : un bilan écrit par une version plus ancienne du site ne l'a pas |

| Champ de `byDeal[].players` | Sens |
|---|---|
| `judged` | les cartes jugées (toutes sauf les forcées) |
| `atStake` | parmi elles, les cartes à enjeu : leurs options n'ont pas toutes les mêmes chances |
| `lostAtStake` | les chances perdues sur ces cartes. Égal à `oddsLost` : une carte dont les options se valent ne perd rien |
| `lostAtRandom` | ce qu'aurait perdu, sur les mêmes décisions, une carte permise tirée au hasard |

Un bilan ne se réécrit jamais : celui qui n'a pas `byDeal` le reste jusqu'à la version suivante de la méthode.

### Mesurer la base, sans rien y écrire

`npm run measure:prod` (`scripts/prod.measure.ts`) lit toute la base et dit ce que valent les données sur lesquelles reposent les statistiques et l'analyse carte par carte. Il se lance comme le recalcul, depuis Google Cloud Shell ; sur l'émulateur, avec `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 PROJECT=demo-coinche` en plus. **Il ne peut rien écrire en base** : il n'accède à Firestore que par `scripts/firestoreReads.ts`, qui ne fait que lire, et un test (`scripts/__tests__/readOnly.test.ts`) échoue si le nom d'une écriture de `firebase-admin` apparaît dans l'un des deux. Le résultat s'affiche et part dans `prod-measures-<date>.json` (ignoré par git : ce sont de vraies parties), avec les chances de chaque carte jugée, de quoi refaire un autre découpage sans relire la base.

**La calibration** répond à une question : quand l'analyse annonce 50 % de chances, un contrat sur deux passe-t-il vraiment ? Pour chaque carte jugée d'une donne décomptée, elle compare les chances du contrat après la carte au résultat de la donne (`src/game/calibration.ts`). Un tableau par version de l'analyse, les cartes forcées exclues.

| Colonne | Ce qu'elle dit |
|---|---|
| Cartes, donnes | les cartes jugées de la ligne, et les donnes dont elles viennent |
| Chances affichées | la moyenne des chances du contrat après ces cartes |
| Contrats passés | la part de ces cartes dont le contrat est passé |
| Écart | affichées moins passés, en points : négatif, l'analyse est trop pessimiste pour le preneur |
| Marge | l'intervalle à 95 % autour de l'écart. Un écart plus petit que sa marge peut n'être que du hasard |

La marge se compte sur les donnes, pas sur les cartes : toutes les cartes d'une donne partagent le même résultat, dix cartes d'une même donne ne prouvent pas plus qu'une. Le premier tableau va pli par pli (tous, puis preneur, partenaire, défense) ; le second range les cartes des quatre premiers plis par tranche de chances affichées. Le huitième pli n'y est pas : ses cartes sont toutes forcées. Les donnes où le camp du preneur a **oublié sa belote** sont à part : l'analyse lui compte les 20 points jusqu'à ce que le roi ou la dame d'atout tombe sans son annonce, et personne ne pouvait prévoir l'oubli. Ses chances y sont donc trop hautes avant cette carte. En version 1, elles le restaient jusqu'au bout. Repères au premier pli. Sur 256 donnes de vraies parties : 25,9 points de moins que la réalité en version 1, 1,7 de plus en version 2, à 5 près. Sur 12 parties semées (124 donnes, dont 40 à belote oubliée) : 15 points de moins en version 1, 12,6 de plus en version 2, à 10 près ; ces parties-là sont enchéries par des bots, et la version 2 écoute les enchères comme celles de vrais joueurs.

**Les archives** (`src/game/dataChecks.ts`) : celles écrites plus d'une minute après la fin de leur partie (`finishedAt` moins `endedAt`), donc par un autre téléphone que celui qui l'a finie ; celles à qui il manque un champ que lisent les statistiques, qu'un recalcul complète ; à part, celles qui n'ont ni `surcoinches` ni `dealLog`, dont la colonne des coinches additionne encore les surcoinches sans moyen de les séparer.

**Les parties** : celles restées en phase « jeu » alors que le journal dépasse l'objectif, et celles qui sont finies sans archive. Aucune des deux n'est dans les statistiques. Il suffit qu'un de ses joueurs rouvre la partie, sur un appareil qui y tenait un siège, et la laisse affichée une quinzaine de secondes (voir « Quand le téléphone qui clôt la partie disparaît »).

**Les analyses** : combien d'analyses et de bilans sont gardés pour chaque version, quels documents d'analyse sont illisibles (identifiant inconnu, version différente de celle de l'identifiant, cartes jugées absentes), et combien de donnes l'analyse peut juger dans les parties finies, avec le temps d'un recalcul complet à 100 tirages sur un seul appareil.

**Les donnes elles-mêmes** : `npm run journals:export` (`scripts/journals.export.ts`) se lance de la même façon et sort, dans `prod-journals-<date>.json` (ignoré par git), les enchères, les cartes et le décompte de chaque donne commencée, sans la discussion ni les temps de réflexion. C'est ce qu'il faut pour régler ou vérifier l'analyse sur de vrais joueurs, dont les mains se retrouvent par les cartes jouées. Il passe par le même module de lecture, et le même test vérifie qu'il ne peut rien écrire.

Les **parties non finies** (commencées, jamais terminées) ne sont pas archivées. Les statistiques les listent à part, en lisant seulement leur document de partie.

### Quand le téléphone qui clôt la partie disparaît

Clore une donne prend plusieurs écritures, faites par le téléphone qui pose la dernière carte : le décompte (`deal_done`), puis, si l'objectif est dépassé, la fin de partie (`game_over` et la phase « terminée », ensemble), puis l'archive. Un téléphone qui perd la base entre deux écritures (onglet fermé, réseau coupé, quota épuisé) laisse la partie dans l'un de trois états, que les autres joueurs assis réparent sans rien toucher, depuis le magasin de session (`src/stores/session.ts`) :

| Ce qui manque | À quoi on le voit | Qui répare | Délai |
| --- | --- | --- | --- |
| Le décompte de la donne | phase « jeu », huit plis joués, pas de `deal_done` | `recoverDeal` : écrit le décompte, et la fin de partie avec lui si l'objectif est dépassé | 4 à 5,5 s |
| La fin de partie | phase « jeu », `deal_done` de la donne en cours au journal, scores du journal au-dessus de l'objectif, pas de `game_over` | `recoverDeal` : écrit `game_over`, la phase « terminée » et les scores, puis l'archive | 4 à 5,5 s |
| L'archive | phase « terminée », pas de document `archives/{code}` | `recoverArchive` : écrit l'archive | 8 à 12 s |

- **Les scores d'une fin de partie rattrapée viennent du journal** (`journalScores`, la somme des `deal_done`) : le document de la partie n'a jamais reçu ceux de la dernière donne, puisque hors fin de partie le décompte et les scores partent dans la même écriture, et qu'en fin de partie les scores partent avec `game_over`.
- **Une seule écriture gagne à chaque fois**, même si les quatre téléphones se présentent ensemble : le décompte n'est écrit que si le journal n'a pas bougé depuis sa lecture, la fin de partie que si la phase est encore « jeu » (le téléphone d'origine, s'il n'était que lent, trouve alors la partie finie et n'écrit rien), l'archive que si elle n'existe pas.
- **Le filet d'archive vérifie chaque partie une fois par onglet**, quand il la voit finie sous son propre code : pendant la bascule de « Rejouer », le code de la partie suivante est déjà posé alors que le document en mémoire est encore celui de la partie finie, et c'est le code du document qui compte.
- Une partie rattrapée garde sa vraie date : `endedAt` est l'heure du décompte de sa dernière donne, pas celle du rattrapage.
- Les deux délais laissent au téléphone d'origine le temps de finir : dans une partie saine, ces états existent un instant entre deux de ses écritures, et le minuteur s'annule dès que la table avance.

## L'impasse, telle qu'on la compte

Une **impasse** est tentée quand un joueur garde l'as de la couleur entamée alors que **personne n'a coupé** avant lui dans ce pli : il fournit une autre carte de la couleur et espère sortir son as plus tard, en piquant le dix adverse. Son issue se lit au pli où l'as tombe :

| Ce qui arrive à l'as, dans le pli où il tombe | Issue | Compteur de l'archive |
|---|---|---|
| Il ne ramène pas le pli : coupé, ou parti en défausse | **ratée** | `finessesFailed` |
| Il ramène le pli | **passée** | tentées − ratées |
| Il ramène le pli, et un adversaire y a joué le dix de la couleur | **passée, dont dix piqué** | `finessesTenTaken` |

Le dix du partenaire, ou un dix d'une autre couleur, laisse l'impasse « passée ». Le calcul (`src/game/finesses.ts`) ne lit que le journal : on sait qu'un joueur tenait l'as **parce qu'il finit par le jouer**. L'entameur n'en fait jamais, et l'atout entamé ne compte pas. Dans un pli, les quatre jouent à tour de rôle autour de la table : un adversaire est à un nombre impair de cartes du joueur.

## Stockage dans le navigateur

| Clé | Contenu |
|---|---|
| `localStorage` `coinche.session` | `{ playerId, code }` : la partie à rouvrir |
| `localStorage` `coinche.joueurs` | la liste de joueurs de l'accueil |
| `localStorage` `coinche.dernierCode` | le dernier code saisi |
| `sessionStorage` `coinche.bots` | les bots que cet onglet fait tourner |
| `localStorage` `coinche.sons` | les deux interrupteurs de son de l'appareil, « Coups » et « Ambiance » (docs/DECOR.md) |

Ces clés restent en français, contrairement au reste du code : les renommer ferait perdre à chacun sa liste de joueurs et sa partie en cours.

## Coût

Une partie fait environ 600 événements. Les **écritures** restent modestes (≈ 5 400 pour la soirée du 13/10/2026, quota gratuit : 20 000 par jour). Ce sont les **lectures** qui coûtent : chaque document renvoyé par le serveur est facturé, et chaque appareil connecté reçoit chaque événement.

Le 13/10/2026, le quota gratuit de lectures (50 000 par jour) a été épuisé en pleine partie : 85 000 lectures dans la soirée, deux longues parties, jusqu'à sept appareils connectés, et des téléphones qui rechargeaient la page en sortant de veille — chaque rechargement relisait le journal entier, deux fois. Le projet est depuis sur l'offre Blaze (paiement à l'usage, ≈ 0,03 € les 100 000 lectures).

Mesuré sur l'émulateur avec `npm run test:lectures` (compteur `src/firebase/meter.ts`, actif par `?mesure`), une partie complète à quatre :

| | Lectures | Par donne |
|---|---|---|
| Sans rechargement, avant | 8 565 (13 donnes) | ≈ 660 |
| Une page rechargée toutes les deux donnes, avant | 16 467 (16 donnes) | ≈ 1 030 |
| Idem, avec le cache local et le journal nourri par l'écoute | 7 231 (15 donnes) | ≈ 480 |

**Le décor de la table** ajoute une écoute par partie ouverte : une lecture à l'ouverture, une par changement de décor, et une par recopie (« Rejouer », partie créée à une table nommée, salon basculé). Sur une partie entière jouée sur l'émulateur (`npm run test:decor`), 5 à 6 lectures pour le décor sur un écran, pour 514 à 595 en tout : environ 1 %.

Deux parades : le **cache local de Firestore** (`persistentLocalCache`, `src/firebase/app.ts`) — une page rechargée reprend ses écoutes là où elle les avait laissées, et le serveur n'envoie que ce qui a changé ; et le journal des écritures **nourri par l'écoute** (`primeJournal`) — après un rechargement, poser une carte ne relit plus le journal.

Chaque appareil ou onglet de plus ouvert sur la partie ajoute environ 160 lectures par donne : fermer les onglets oubliés compte.
