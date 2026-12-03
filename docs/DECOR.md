# Le décor de la table

La table prend l'allure que la tablée choisit : trois réglages indépendants, qui se combinent librement.

- **L'ambiance** change le thème complet de la partie (couleurs, bandeaux, panneaux, polices) et la surface de la table.
- **Le tapis** se pose sur la table dans les ambiances qui en ont un (Classique et Poker) ; les autres sont leur propre surface.
- **Le dos** s'imprime au dos de chaque carte vue de dos.

Aujourd'hui, le **Classique** a un rendu (c'est la table d'avant le décor, à l'identique), et les **quatorze tapis et les huit dos** sont dessinés ; les autres ambiances existent au catalogue, leur rendu vient ensuite. Rien ne permet encore de choisir un décor en ligne : le décor affiché est toujours le Classique, sauf dans la vitrine de développement.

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

- **Tapis** : `green` (Vert, par défaut), `burgundy` (Bordeaux), `midnight` (Bleu nuit), `black-gold` (Noir et or) ; quatre tapis de bar imprimés, `bar-green`, `bar-burgundy`, `bar-blue`, `bar-black` ; et cinq pour rire : `football` (Gazon de foot), `leopard` (Léopard), `starry` (Ciel étoilé), `glucksmann`, `melenchon`, `antifascisti`.
- **Dos** : `matching` (Assorti à l'ambiance, par défaut), `red-lattice` (Treillis rouge), `blue-lattice` (Treillis bleu), `art-deco` (Rosace art déco), et quatre pour rire : `table-name` (Au nom de la table), `glucksmann`, `melenchon` et `antifascisti`.
- **Le décor par défaut** (`CLASSIC_DECOR`) : Classique, Vert, Assorti.

### La résolution : d'un décor brut à un décor affichable

`resolveDecor(brut, { namedTable })` accepte n'importe quoi (un document écrit par un écran plus ancien ou plus récent, une adresse mal tapée) et rend `{ choice, ambiance, felt, back }` :

- **un identifiant inconnu** (ou absent, ou d'un mauvais type) retombe sur celui du Classique, champ par champ ;
- **le tapis est gardé dans une ambiance sans tapis** (`choice.felt`), mais n'y pose rien (`felt` vaut `null`) : il revient quand on quitte l'ambiance ;
- **« Au nom de la table » sans table nommée** (partie par code seul) retombe sur « Assorti à l'ambiance » ;
- **« Assorti à l'ambiance »** devient le dos propre de l'ambiance quand le catalogue l'a (le treillis rouge en Classique) ; sinon `back` reste `matching`, et le dos de l'ambiance se dessine à part.

Les tests sont dans `src/decor/__tests__/catalog.test.ts`.

## Les tapis (`src/decor/feltLooks.ts`)

Chaque tapis est une toile (sa couleur, donnée à `--felt-cloth` sur la surface) et des calques posés dessus, en fonds CSS : illustration à plat, ombres douces, grain léger. Les grains (gazon, pelage, voile du ciel, paillettes d'or) sont des filtres SVG (`feTurbulence`, raccordés par `stitchTiles`) dans une petite tuile, une image que le navigateur rastérise une fois et répète : jamais un filtre recalculé sur tout l'écran. Les taches et les étoiles sont tirées au sort avec une graine fixe : les mêmes sur chaque écran.

| Tapis | Toile | Par-dessus |
| --- | --- | --- |
| `green` | celle de l'ambiance (`#15583f` en Classique) | le tissage fin d'aujourd'hui, à l'identique |
| `burgundy`, `midnight` | `#5a1a25`, `#172747` | le même tissage |
| `black-gold` | `#14130f` | le tissage, un reflet doré, des paillettes d'or (grain) |
| `bar-green`, `bar-burgundy`, `bar-blue`, `bar-black` | `#1d6a41`, `#681c29`, `#1c3b74`, `#181817` | le tissage, et l'impression d'un tapis de coinche de café, dans l'encre du tapis (`BarMatPrint.vue`) : double filet, les quatre couleurs aux coins, un médaillon « COINCHE », « BELOTE · REBELOTE » au centre ; sans marque |
| `football` | `#2c7436` | l'herbe (grain), les bandes de tonte, les lignes du terrain (`FootballPitch.vue`) |
| `leopard` | `#74501f` | le pelage (grain), des rosettes et des taches sur deux tuiles de tailles différentes, un assombrissement des bords |
| `starry` | `#0c1733` | un voile (grain), une voie lactée, trois champs d'étoiles sur des tuiles de tailles premières entre elles |
| `glucksmann`, `melenchon` | `#262a44`, `#37202c` | un papier peint de portraits : une tuile de deux visages en médaillon (`public/portraits/*-tile.webp`, crédits dans `public/portraits/LICENCE.md`), un filet clair autour de chaque visage, un voile sombre pour que cartes et textes se lisent |

Le tapis `antifascisti` pose une seule fois, entière et centrée (92 % de la largeur sur téléphone, 62 % de la hauteur ailleurs, pour dégager les blocs à côté du pli), une affiche sur une toile du même noir (`#000000`), sous le tissage : le texte reste entier sur téléphone comme sur PC. Les portraits et les affiches sont les seules images du décor : le navigateur ne charge leur fichier (une dizaine de ko) que quand le tapis est affiché. Le médaillon du tapis de bar garde sa forme ronde, à la taille du petit côté de la surface. Sur la table du PC, dont les blocs (contrat, dernier pli, plis) se posent près des coins du tapis, le double filet longe le bord, arrondi comme lui, à la place de la couture pointillée, et les quatre couleurs se posent sur le filet des petits côtés : rien d'imprimé ne passe sous un bloc. Le terrain de foot suit la surface : debout sur le téléphone (`portrait`), couché sur le PC, le salon et les vignettes (`landscape`). Une ambiance sans tapis montre encore le Vert, en attendant sa surface. Les tests (`feltLooks.test.ts`) gardent le Vert identique à celui d'aujourd'hui.

## Les dos (`CardBack.vue`, `CardBackArt.vue`)

Les deux treillis (rouge et bleu) sont tissés en CSS ; le treillis rouge est celui d'aujourd'hui, à l'identique. Les autres sont dessinés en SVG sur une carte de 100 × 144, mise à la taille du dos, en formes pleines et traits épais, pour se lire sur les plus petits dos (ceux des adversaires sur téléphone, 30 px de large). Couchée dans la pile d'un joueur de côté, la carte tourne d'un quart, le haut vers le centre de la table : une image regarde le milieu des deux côtés (`sideBackTurn.ts`).

- **Rosette art déco** : noir et or, un soleil entre deux éventails.
- **Au nom de la table** : le nom de la table nommée en capitales, ses tirets en espaces, ses mots rangés en trois lignes au plus (`tableNameLines`, `src/decor/tableNameBack.ts`, testé), sur crème, cadre rouge. Sans nom (une partie par code seul, l'enculette), le dos assorti.
- **Glucksmann**, **Mélenchon**, **Siamo tutti antifascisti** : la photo ou l'affiche entière, coupée aux proportions de la carte (`public/portraits/*-card.webp`, crédits dans `public/portraits/LICENCE.md`).

Le téléphone ne montre que la moitié des dos adverses (ceux du partenaire sous le bandeau, les autres hors du bord) : le nom est imprimé dans chaque moitié, comme sur un jeu réversible.

`CardBack` prend le dos du décor affiché, ou celui qu'on lui donne (`back`, et `tableName` pour le nom imprimé) : la vitrine s'en sert pour ses vignettes, le sélecteur s'en servira. `TableSurface` prend de même un `felt`, et sa forme `swatch` remplit sa boîte.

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
| `swatch` | les vignettes du catalogue | un morceau de tapis qui remplit sa boîte |
| `phone` | `GameTable.vue`, `EnculetteTable.vue` sur téléphone | le tapis bord à bord sous le bandeau |
| `pc` | `GameTablePc.vue`, `EnculetteTable.vue` sur grand écran | le tapis plat, son rebord arrondi, son liseré et sa couture, placés par `useTableLayout` |
| `lobby` | l'aperçu de table de `LobbyScreen.vue` | la petite table du salon, avec son rebord |

Elle se dessine en premier dans sa table : tout ce qui est posé ensuite (cartes, noms, boutons) reste au-dessus. À l'intérieur, au-dessus du tapis et sous les cartes, **le calque des objets de l'ambiance** (`data-testid="ambiance-objects"`), qui ne capte aucun clic ; il est vide en Classique. Le grain du tapis est un tissage fin de deux dégradés.

**Le dos des cartes** (`CardBack.vue`) prend le dos du décor affiché ; « Assorti à l'ambiance » dans une ambiance dont le dos n'est pas encore dessiné montre le treillis rouge.

## La vitrine de développement (`src/showcase/`)

La vraie table, téléphone et PC, avec une partie figée et un décor choisi, **sans base de données** : la vitrine remplit elle-même les magasins (`session` ou `enculette`, et `decor`) avant de monter les écrans, qui ne savent pas qu'ils sont en vitrine. Elle n'existe qu'en développement : `main.ts` ne la charge (import dynamique) que si `import.meta.env.DEV` et que l'adresse porte `?vitrine=` ; le site construit (`dist/`) ne la contient pas. Elle ne s'ouvre qu'en **mode émulateur** : avec les clés du vrai projet (`.env.local`), un écran qui lit en passant (les noms des joueurs, au salon) atteindrait la vraie base ; elle affiche alors comment la lancer.

**L'ouvrir** : `npm run dev:emu` (aucun émulateur n'a besoin de tourner), puis `http://localhost:5173/coinche/?vitrine=<ambiance>&moment=<moment>`, par exemple :

- `?vitrine=classic&moment=play` : le jeu de la carte ;
- `?vitrine=classic&moment=coinche&felt=green&back=red-lattice` : un tapis et un dos précis ;
- `?vitrine=classic&moment=deal-end&players=3` : l'enculette ;
- `?vitrine=catalogue` : tous les tapis et tous les dos d'un coup, les dos à la taille du téléphone, couchés et en grand, et le dos au nom de la table avec d'autres noms, et sans.

| Paramètre | Valeurs |
| --- | --- |
| `vitrine` | l'ambiance (un identifiant inconnu montre le Classique), ou `catalogue` |
| `moment` | `lobby` (le salon), `bidding` (les enchères, à moi de parler), `play` (le jeu de la carte, un pli à moitié posé, à moi de jouer), `coinche` (mon contrat coinché, à moi de répondre), `deal-end` (la fin de donne), `game-end` (la fin de partie) ; `play` par défaut |
| `felt`, `back` | un tapis, un dos du catalogue |
| `players` | `3` pour la table de l'enculette, qui n'a ni enchères ni coinche (`lobby`, `play`, `deal-end`, `game-end`) |

Les parties figées (`src/showcase/scenes.ts`, testées) se construisent avec le moteur du jeu : les enchères et les cartes y sont validées comme à une vraie table, les plis et le décompte calculés. On les voit depuis le siège de Romain, avec Viv en face, à une table nommée `potes`, sous le code `VITR` (qu'aucune vraie partie ne peut porter : les codes n'ont ni I ni O). Les boutons qui écriraient en base ne mènent nulle part. Une table figée vit comme une vraie : le rappel « à toi de jouer » clignote au bout de vingt secondes.

## Les captures (`tests/vitrine.mjs`)

`npm run test:vitrine` capture chaque moment de la coinche et de l'enculette, en 390 × 844 et en 1920 × 1080 : `<ambiance>-<moment>-<tel|pc>.png`, `<ambiance>-enculette-<moment>-…`. Pas d'émulateur ; le script lance le serveur de développement, en mode émulateur, si aucun ne répond sur le port 5173.

- `OUT_DIR` : le dossier des captures (`captures/` par défaut) ;
- `AMBIANCES` : les ambiances, séparées par des virgules (`classic` par défaut) ;
- `FELTS`, `BACKS` : des tapis et des dos, séparés par des virgules, capturés tour à tour (`FELT`, `BACK` : un seul) ; ils s'ajoutent au nom du fichier après l'ambiance (`classic-leopard-play-tel.png`) ;
- `MOMENTS`, `TABLES` (`coinche`, `enculette`), `SIZES` (`tel`, `pc`) : ne garder que ceux-là ;
- `CATALOGUE=1` ajoute la page du catalogue (`catalogue-<tel|pc>.png`, la page entière), `CATALOGUE=only` la prend seule.

Les captures sont **déterministes** : deux passages sur le même code donnent les mêmes fichiers. Pour prouver qu'un changement ne touche pas au rendu, capturer avant et après, puis comparer les `sha256sum` des deux dossiers. La version en ligne se compare de même avec `npm run test:apercu` (émulateur, `npm run seed:stats`, `npm run dev:emu`), dont les captures de « Toutes les parties » sont stables d'un passage à l'autre, sauf Parties ; la partie en cours, tirée au hasard, change toujours.

**La stabilité aux clics** de la table se rejoue sur la vitrine avec le script du skill `frontend-interaction-stability`, sur `tests/stabilite-vitrine-tel.json` et `tests/stabilite-vitrine-pc.json` (dernier pli, historique des enchères, bulle du blitz au salon, enculette) : rien ne doit bouger.
