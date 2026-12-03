# Le décor de la table

La table prend l'allure que la tablée choisit : trois réglages indépendants, qui se combinent librement.

- **L'ambiance** change le thème complet de la partie (couleurs, bandeaux, panneaux, polices) et la surface de la table.
- **Le tapis** se pose sur la table dans les ambiances qui en ont un (Classique et Poker) ; les autres sont leur propre surface.
- **Le dos** s'imprime au dos de chaque carte vue de dos.

Aujourd'hui, seul le **Classique** a un rendu : c'est la table d'avant le décor, à l'identique. Les autres entrées existent au catalogue, leur rendu vient ensuite. Rien ne permet encore de choisir un décor en ligne : le décor affiché est toujours le Classique, sauf dans la vitrine de développement.

## Le catalogue (`src/decor/catalog.ts`)

Pur et typé. Les identifiants sont courts et stables (`^[a-z0-9-]{1,24}$`), parce qu'ils seront enregistrés ; les libellés sont ce que lisent les joueurs.

| Ambiance | Identifiant | Tapis | Dos assorti |
| --- | --- | --- | --- |
| Classique | `classic` | oui | le treillis rouge |
| Poker | `poker` | oui | le sien, à dessiner |
| Foyer | `foyer` | non | le sien, à dessiner |
| Chez mamie | `grandma` | non | le sien, à dessiner |
| Néon arcade | `neon` | non | le sien, à dessiner |
| Guinguette | `guinguette` | non | le sien, à dessiner |
| Chalet | `chalet` | non | le sien, à dessiner |

- **Tapis** : `green` (Vert, par défaut), `burgundy` (Bordeaux), `midnight` (Bleu nuit), `black-gold` (Noir et or), et trois pour rire : `football` (Gazon de foot), `leopard` (Léopard), `starry` (Ciel étoilé).
- **Dos** : `matching` (Assorti à l'ambiance, par défaut), `red-lattice` (Treillis rouge), `blue-lattice` (Treillis bleu), `art-deco` (Rosace art déco), `tartan` (Écossais), et deux pour rire : `table-name` (Au nom de la table) et `moustache` (Moustache).
- **Le décor par défaut** (`CLASSIC_DECOR`) : Classique, Vert, Assorti.

### La résolution : d'un décor brut à un décor affichable

`resolveDecor(brut, { namedTable })` accepte n'importe quoi (un document écrit par un écran plus ancien ou plus récent, une adresse mal tapée) et rend `{ choice, ambiance, felt, back }` :

- **un identifiant inconnu** (ou absent, ou d'un mauvais type) retombe sur celui du Classique, champ par champ ;
- **le tapis est gardé dans une ambiance sans tapis** (`choice.felt`), mais n'y pose rien (`felt` vaut `null`) : il revient quand on quitte l'ambiance ;
- **« Au nom de la table » sans table nommée** (partie par code seul) retombe sur « Assorti à l'ambiance » ;
- **« Assorti à l'ambiance »** devient le dos propre de l'ambiance quand le catalogue l'a (le treillis rouge en Classique) ; sinon `back` reste `matching`, et le dos de l'ambiance se dessine à part.

Les tests sont dans `src/decor/__tests__/catalog.test.ts`.

## Le magasin `decor` (`src/stores/decor.ts`)

Il fournit le décor affiché, `shown` (le résultat de la résolution), à partir d'un décor brut, `chosen` : rien par défaut, donc le Classique. `impose(brut)` le remplace ; seule la vitrine s'en sert pour l'instant, l'écoute du réglage partagé de la table le fera plus tard. La table nommée vient de la session (`session.tableName`).

Il marque la racine de la page avec l'ambiance : `<html data-ambiance="classic">`. Il est lancé une fois, dans `App.vue` (et dans la vitrine).

## Le thème en variables (`src/style.css`)

Les couleurs du thème Tailwind (`@theme`) pointent sur des variables dont l'ambiance donne les valeurs : les composants qui écrivent `bg-felt-dark` ou `text-sage` n'ont rien à savoir de l'ambiance.

| Suivent l'ambiance | Variable de l'ambiance | Classique |
| --- | --- | --- |
| `felt`, `felt-dark` (fonds) | `--ambiance-felt`, `--ambiance-felt-dark` | `#0f3d2e`, `#0a2a1f` |
| `ivory`, `mist`, `sage`, `dusk` (textes) | `--ambiance-ivory`… | `#faf9f5`, `#cfe0d8`, `#8fb3a4`, `#6f8f82` |
| `table` (la pièce autour de la table) | `--ambiance-table` | `#071d15` |
| `rim` (le rebord de bois du tapis) | `--ambiance-rim` | `#33241a` |
| polices `display` et `sans` | `--ambiance-font-display`, `--ambiance-font-sans` | DM Serif Display, Outfit |
| le liseré or du tapis, sa couture | `--ambiance-felt-edge`, `--ambiance-stitch` | or à 22 %, or à 30 % |
| la toile du tapis | `--felt-cloth` | `#15583f` (le Vert) |

**Ne suivent jamais l'ambiance** les couleurs qui portent un sens, écrites en dur dans `@theme` : `gold` (Nous), `them` (Eux), `red-card` (les couleurs rouges), `good` et `bad` (réussi, chuté). Un graphique, un score se lisent pareil partout.

Le Classique est déclaré sur `:root`. **Une autre ambiance** donne ses valeurs sous `:root[data-ambiance='<identifiant>']`, qui l'emporte sur `:root` quel que soit l'ordre de chargement des feuilles : une ambiance chargée à la demande peut arriver après.

## Une seule surface de table (`src/components/TableSurface.vue`)

Le seul endroit qui dessine la table, aux quatre places qui la montrent :

| Forme | Où | Ce qu'elle dessine |
| --- | --- | --- |
| `phone` | `GameTable.vue`, `EnculetteTable.vue` sur téléphone | le tapis bord à bord sous le bandeau |
| `pc` | `GameTablePc.vue`, `EnculetteTable.vue` sur grand écran | le tapis plat, son rebord arrondi, son liseré et sa couture, placés par `useTableLayout` |
| `lobby` | l'aperçu de table de `LobbyScreen.vue` | la petite table du salon, avec son rebord |

Elle se dessine en premier dans sa table : tout ce qui est posé ensuite (cartes, noms, boutons) reste au-dessus. À l'intérieur, au-dessus du tapis et sous les cartes, **le calque des objets de l'ambiance** (`data-testid="ambiance-objects"`), qui ne capte aucun clic ; il est vide en Classique. Le grain du tapis est un tissage fin de deux dégradés.

**Le dos des cartes** (`CardBack.vue`) prend le dos du décor affiché ; un dos pas encore dessiné montre le treillis rouge.

## La vitrine de développement (`src/showcase/`)

La vraie table, téléphone et PC, avec une partie figée et un décor choisi, **sans base de données** : la vitrine remplit elle-même les magasins (`session` ou `enculette`, et `decor`) avant de monter les écrans, qui ne savent pas qu'ils sont en vitrine. Elle n'existe qu'en développement : `main.ts` ne la charge (import dynamique) que si `import.meta.env.DEV` et que l'adresse porte `?vitrine=` ; le site construit (`dist/`) ne la contient pas. Elle ne s'ouvre qu'en **mode émulateur** : avec les clés du vrai projet (`.env.local`), un écran qui lit en passant (les noms des joueurs, au salon) atteindrait la vraie base ; elle affiche alors comment la lancer.

**L'ouvrir** : `npm run dev:emu` (aucun émulateur n'a besoin de tourner), puis `http://localhost:5173/coinche/?vitrine=<ambiance>&moment=<moment>`, par exemple :

- `?vitrine=classic&moment=play` : le jeu de la carte ;
- `?vitrine=classic&moment=coinche&felt=green&back=red-lattice` : un tapis et un dos précis ;
- `?vitrine=classic&moment=deal-end&players=3` : l'enculette.

| Paramètre | Valeurs |
| --- | --- |
| `vitrine` | l'ambiance (un identifiant inconnu montre le Classique) |
| `moment` | `lobby` (le salon), `bidding` (les enchères, à moi de parler), `play` (le jeu de la carte, un pli à moitié posé, à moi de jouer), `coinche` (mon contrat coinché, à moi de répondre), `deal-end` (la fin de donne), `game-end` (la fin de partie) ; `play` par défaut |
| `felt`, `back` | un tapis, un dos du catalogue |
| `players` | `3` pour la table de l'enculette, qui n'a ni enchères ni coinche (`lobby`, `play`, `deal-end`, `game-end`) |

Les parties figées (`src/showcase/scenes.ts`, testées) se construisent avec le moteur du jeu : les enchères et les cartes y sont validées comme à une vraie table, les plis et le décompte calculés. On les voit depuis le siège de Romain, avec Viv en face, à une table nommée `potes`, sous le code `VITR` (qu'aucune vraie partie ne peut porter : les codes n'ont ni I ni O). Les boutons qui écriraient en base ne mènent nulle part. Une table figée vit comme une vraie : le rappel « à toi de jouer » clignote au bout de vingt secondes.

## Les captures (`tests/vitrine.mjs`)

`npm run test:vitrine` capture chaque moment de la coinche et de l'enculette, en 390 × 844 et en 1920 × 1080 : `<ambiance>-<moment>-<tel|pc>.png`, `<ambiance>-enculette-<moment>-…`. Pas d'émulateur ; le script lance le serveur de développement, en mode émulateur, si aucun ne répond sur le port 5173.

- `OUT_DIR` : le dossier des captures (`captures/` par défaut) ;
- `AMBIANCES` : les ambiances, séparées par des virgules (`classic` par défaut) ;
- `FELT`, `BACK` : un tapis et un dos pour toutes les captures.

Les captures sont **déterministes** : deux passages sur le même code donnent les mêmes fichiers. Pour prouver qu'un changement ne touche pas au rendu, capturer avant et après, puis comparer les `sha256sum` des deux dossiers. La version en ligne se compare de même avec `npm run test:apercu` (émulateur, `npm run seed:stats`, `npm run dev:emu`), dont les captures de « Toutes les parties » sont stables d'un passage à l'autre, sauf Parties ; la partie en cours, tirée au hasard, change toujours.

**La stabilité aux clics** de la table se rejoue sur la vitrine avec le script du skill `frontend-interaction-stability`, sur `tests/stabilite-vitrine-tel.json` et `tests/stabilite-vitrine-pc.json` (dernier pli, historique des enchères, bulle du blitz au salon, enculette) : rien ne doit bouger.
