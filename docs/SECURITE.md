# Sécurité

L'app n'a **pas de serveur** : le site est statique (GitHub Pages) et parle directement à Firestore. Les règles Firestore (`firestore.rules`) sont donc la seule barrière entre un joueur et les données. Elles sont déployées par la CI à chaque merge dans `main`, et testées sur l'émulateur (`tests/firestore-rules.test.ts`, `npm run test:rules`).

Chaque joueur se connecte avec un **compte anonyme** Firebase, créé à la première visite et gardé par le navigateur. Ce compte n'est qu'un jeton : l'identité de joueur (`romain`, `viv`…) se choisit dans l'app, et un siège associe le temps d'une partie un joueur à un compte.

## Ce que les règles garantissent

- **Personne ne lit la main d'un autre.** Une main (`games/{code}/hands/{player}`) n'est lisible que par le compte assis à ce siège. Les quatre mains de chaque donne (`deals/{n}`) restent scellées jusqu'à la fin de la partie.
- **Personne ne s'ajoute de cartes.** Un joueur ne peut que retirer une carte de sa main, celle qu'il pose. Seul le donneur écrit les mains, et seulement dans l'écriture qui ouvre une nouvelle donne.
- **Personne n'usurpe un siège.** Un inconnu ne peut que prendre un siège libre — ou, une fois la partie commencée, reprendre un siège humain depuis un autre appareil (session perdue) : l'ancienne session perd alors l'accès à la main. En cours de partie, seul un joueur assis peut reprendre un bot muet ou remplacer par un bot un joueur absent, et seul le joueur remplacé (le même compte, donc le même appareil) peut reprendre sa place.
- **Personne n'écrit au nom d'un autre.** Un événement du journal qui nomme un joueur doit venir du compte assis à ce siège, et prendre le numéro que la partie vient d'allouer.
- **La partie ne se réécrit pas librement.** Un joueur assis ne peut changer que ce qu'une action de jeu change : le numéro du journal, la phase, le donneur, la pause, et des scores qui ne font que monter, d'au plus une donne à la fois. Le placement et les options ne changent qu'au salon, avant la première donne. Une partie ne se termine que sur un objectif dépassé.
- **Rien ne se détruit.** Aucune partie, aucun événement, aucune archive, aucun joueur ne peut être supprimé ni réécrit. Une partie existante n'est jamais écrasée par une nouvelle. L'archive ne s'écrit qu'une fois, par un joueur de la partie, une fois celle-ci terminée.
- **Une partie en cours reste fermée.** Son journal (`games/{code}/events`) et ses analyses (`games/{code}/analyses`) ne se lisent que par les appareils assis à la partie. **Une fois la partie finie**, comme les mains de ses donnes, ils se lisent par tout appareil connecté : un joueur revoit sa partie depuis un autre appareil, un cinquième la regarde (onglet Parties des statistiques). Une partie annulée reste fermée.
- **Les analyses** s'écrivent une fois par donne et par version de la méthode, et ne se réécrivent jamais. L'identifiant porte la version (`{donne}-v{version}`), que le document doit répéter ; le numéro de la donne seul n'est accepté que pour la version 1, que des onglets restés ouverts écrivent encore ainsi, et jamais en double de l'autre forme. Pendant la partie, seul un appareil assis en écrit, au nom d'un siège qu'il tient ; une fois la partie finie, tout appareil connecté peut écrire celles qui manquent, pour que l'analyse de toutes les parties se lance depuis un seul appareil (statistiques, onglet Joueurs).
- **Les bilans d'analyse** (`analysisSummaries/{code}-v{version}`) se lisent par tout appareil connecté et s'écrivent une fois, pour une partie finie, avec cinq champs connus et un sixième facultatif, le détail par donne (une entrée par donne comptée) ; ils ne se réécrivent pas.
- **Les tables nommées** (`tables/{nom}`) ne pointent que sur une partie encore au salon, et seulement par son créateur : on ne détourne pas le lien d'une table vers une partie en cours.
- **Le décor de la table** (`games/{code}/decor/current`, `enculettes/{code}/decor/current`, `tables/{nom}/decor/current`) ne se lit et ne s'écrit que par un joueur assis (à la partie, à l'enculette, ou à la partie en cours de la table nommée), en son propre nom (`by` est un siège qu'il tient), avec cinq champs, un bord et un jeu de cartes facultatifs, rien d'autre, des identifiants courts vérifiés par motif et l'heure du serveur ; il ne se supprime pas. Il vit à part du document de partie, dont les règles ne changent pas, et le document `tables/{nom}` garde les siennes.
- **Les joueurs ajoutés** ne se créent qu'une fois (nom unique), jamais modifiés ; le préfixe `bot` est réservé.

## Les limites connues

Sans serveur pour rejouer chaque coup, certaines choses restent possibles à quelqu'un qui ouvre la console de son navigateur :

- **un joueur assis peut fausser la partie en cours** : poser une carte qui n'était pas permise, écrire un faux décompte, ou gonfler les scores pour finir la partie et desceller la donne en cours. Les règles bornent ce qu'il peut faire (scores qui montent d'au plus une donne, fin sur objectif dépassé), pas plus ;
- **l'hôte des bots peut lire leurs mains** : les bots tournent dans son onglet, avec sa session. Les bots eux-mêmes ne trichent pas (voir `docs/BOTS.md`) ;
- **le donneur connaît la donne** au moment où il distribue : c'est son navigateur qui mélange et écrit les quatre mains. Le journal, lu par tous les joueurs assis, ne dit pas où le paquet a été coupé : avec les plis de la donne précédente, cela suffirait à recalculer les quatre mains ;
- **annuler une enchère ou une carte** suppose le vote des trois autres, mais rien n'empêche un joueur de la console d'écrire lui-même l'événement `bid_undone` ou `card_undone`, ni de remettre dans sa main une carte qu'il a reçue et déjà jouée ; de même, une analyse ou un bilan d'analyse gardé pourrait être falsifié par celui qui l'écrit en premier ;
- **reprendre sa place depuis un autre appareil** suppose seulement de connaître le code : quelqu'un qui l'a pourrait prendre le siège d'un autre (et voir sa main) une fois la partie commencée. C'est le prix d'une reprise sans compte ;
- **le décor** peut être changé à tout moment par n'importe quel joueur assis, depuis la console comme depuis le panneau : c'est voulu (le décor ne change rien au jeu) ;
- **remplacer un absent** donne au joueur qui le fait (et qui héberge alors le bot) l'accès à la main du remplacé.

Aucune de ces limites ne permet à un inconnu d'entrer dans une partie, ni de toucher aux parties des autres. Les lever demanderait une Cloud Function qui distribue et valide chaque coup : un serveur, et un projet Firebase payant.

## Les clés

Les clés Firebase du site (`VITE_FIREBASE_*`) sont publiques par nature : elles finissent dans le code publié. Le compte de service qui déploie les règles, lui, est secret : il ne vit que dans les secrets GitHub (`FIREBASE_SERVICE_ACCOUNT`), n'est écrit sur le disque de la CI que le temps de la commande, et `service-account.json` est dans `.gitignore`. Voir `docs/FIREBASE.md`.
