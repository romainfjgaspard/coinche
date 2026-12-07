# Le décor de la table

La table prend l'allure que la tablée choisit : cinq réglages indépendants, qui se combinent librement.

- **L'ambiance** change le thème complet de la partie (couleurs, bandeaux, panneaux, polices) et la surface de la table.
- **Le tapis** se pose sur la table dans les ambiances qui en ont un (Classique et Poker) ; les autres sont leur propre surface.
- **Le bord** court autour du tapis, dans ces mêmes ambiances : un bois, un cuir matelassé, du laiton, ou rien.
- **Le jeu de cartes** dessine les faces des 32 cartes : le Classique (dessiné par l'app, le portrait français pour les figures), le Présidentiel ou Canopée (32 images chacun).
- **Le dos** s'imprime au dos de chaque carte vue de dos.

Aujourd'hui, quatre ambiances ont un rendu : le **Classique**, le **Poker**, le **Foyer** et **l'Arcade** ; les **douze tapis, les six bords et les dix dos** existent, plus le dos propre du Poker, celui du Foyer et celui de l'Arcade, **dessinés par l'app ou en images faites avec ChatGPT** (« Les images », plus bas) ; **trois jeux de cartes**, le Classique, le Présidentiel et Canopée. Les trois autres ambiances existent au catalogue sans rendu, cachées : un décor qui en nomme une s'affiche en Classique. **La coinche tape la table** (un poing, un sursaut, un tampon, la réaction de l'ambiance) et **chaque ambiance a ses sons** (le coup, une boucle). **Le décor est un réglage partagé de la table** : n'importe quel joueur assis le choisit, à tout moment, et les quatre écrans le suivent (« Le décor partagé », plus bas) ; l'accueil reste en Classique.

## Le catalogue (`src/decor/catalog.ts`)

Pur et typé. Les identifiants sont courts et stables (`^[a-z0-9-]{1,24}$`), parce qu'ils seront enregistrés ; les libellés sont ce que lisent les joueurs.

| Ambiance | Identifiant | Tapis | Bord propre | Dos assorti |
| --- | --- | --- | --- | --- |
| Classique | `classic` | oui | `walnut` | le treillis rouge |
| Poker | `poker` | oui | `black-leather` | le sien : `casino` |
| Foyer | `foyer` | non | aucun | le sien : `coaster` |
| Chez mamie | `grandma` | non | aucun | le sien, à dessiner |
| Arcade | `neon` | non | aucun | le sien : `arcade` |
| Guinguette | `guinguette` | non | aucun | le sien, à dessiner |
| Chalet | `chalet` | non | aucun | le sien, à dessiner |

- **Tapis** : `green` (Vert, par défaut), `burgundy` (Bordeaux), `midnight` (Bleu nuit), `black-gold` (Noir et or) ; quatre tapis de bar imprimés, `bar-green`, `bar-burgundy`, `bar-blue`, `bar-black` ; et quatre pour rire : `glucksmann`, `melenchon`, `antifascisti` (Siamo tutti antifascisti) et `antifa-poster` (Affiche antifasciste). Gazon de foot, Léopard et Ciel étoilé (`football`, `leopard`, `starry`) ont quitté le catalogue le 04/12/2026 : un décor enregistré qui en nomme un se lit avec le Vert, comme tout identifiant inconnu.
- **Bords** : `walnut` (Bois verni, du noyer), `oak` (Bois clair, du chêne), `black-leather` (Cuir noir matelassé), `burgundy-leather` (Cuir bordeaux matelassé), `brass` (Laiton : un fin cadre doré sur un bois sombre), `none` (Sans bord : le tapis jusqu'au bout, coins arrondis).
- **Jeux de cartes** : `classic` (Classique, par défaut), `presidentiel` (Présidentiel, avec son dos propre, `marianne`) et `canopee` (Canopée, avec son dos propre, `canopee`).
- **Dos** : `matching` (Assorti, par défaut), `red-lattice` (Treillis rouge), `blue-lattice` (Treillis bleu), `art-deco` (Rosace art déco), et six pour rire : `table-name` (Au nom de la table), `glucksmann`, `melenchon`, `antifascisti`, `marianne` (le dos du jeu Présidentiel) et `canopee` (le dos du jeu Canopée), ces deux-là choisissables avec n'importe quel jeu.
- **Le décor par défaut** (`CLASSIC_DECOR`) : Classique, Vert, aucun bord choisi (donc le noyer du Classique), jeu Classique, Assorti.

### La résolution : d'un décor brut à un décor affichable

`resolveDecor(brut, { namedTable })` accepte n'importe quoi (un document écrit par un écran plus ancien ou plus récent, une adresse mal tapée) et rend `{ choice, ambiance, felt, edge, deck, back }` :

- **un identifiant inconnu** (ou absent, ou d'un mauvais type) retombe sur celui du Classique, champ par champ ; **une ambiance pas encore dessinée** aussi (`drawn` faux au catalogue : Chez mamie, Néon arcade, Guinguette, Chalet), qu'elle vienne d'un document ou d'une adresse ;
- **le tapis est gardé dans une ambiance sans tapis** (`choice.felt`), mais n'y pose rien (`felt` vaut `null`) : il revient quand on quitte l'ambiance ;
- **un bord absent ou inconnu** reste « pas de bord choisi » (`choice.edge` vaut `null`) : chaque ambiance à tapis montre alors le sien (`ownEdge` : le noyer au Classique, le cuir noir au Poker) ; **un bord choisi** vaut pour le Classique et le Poker ; dans une ambiance sans tapis, le bord est gardé (`choice.edge`) mais n'y pose rien (`edge` vaut `null`) : le Foyer garde sa table ;
- **un jeu inconnu, ou absent** (un décor écrit avant les jeux) est le jeu Classique ;
- **« Au nom de la table » sans table nommée** (partie par code seul) écrit « COINCHE » dans son cartouche ;
- **« Assorti »** suit l'ambiance (`matchingBack`) : il devient le dos propre de l'ambiance (`ownBack` : `casino` au Poker, `coaster` au Foyer, `arcade` à l'Arcade, `foliage` à la Jungle), même avec un jeu qui a le sien ; en Classique, dont le treillis rouge n'est que le dos par défaut, le dos propre du jeu s'il en a un (`marianne` pour le Présidentiel, `canopee` pour Canopée), sinon le treillis rouge (décision de Romain, 06/12/2026 : avant, le jeu primait partout et le dos ne changeait plus avec l'ambiance) ; une ambiance sans dos propre montre celui du jeu, sinon `back` reste `matching`. La vignette « Assorti » du panneau montre le même. Les dos propres des ambiances (`AMBIANCE_BACKS`) ne se choisissent pas : un `casino` brut redevient « Assorti ».

Les tests sont dans `src/decor/__tests__/catalog.test.ts`.

## Les tapis (`src/decor/feltLooks.ts`)

Chaque tapis est une toile (sa couleur, donnée à `--felt-cloth` sur la surface) et des calques posés dessus, en fonds CSS. Les quatre tapis unis sont leur image (`FELT_LOOKS`, « Les images ») : une tuile de feutre de 320 px répétée sur la couleur moyenne de l'image. Les autres sont dessinés par l'app, en fonds CSS et en SVG, jamais un filtre recalculé sur tout l'écran.

| Tapis | Toile | Par-dessus |
| --- | --- | --- |
| `green`, `burgundy`, `midnight`, `black-gold` | `#005d26`, `#49130f`, `#0d203c`, `#0c130a` (la couleur moyenne de l'image) | l'image du feutre (`public/decor/felts/`) |
| `bar-green`, `bar-burgundy`, `bar-blue`, `bar-black` | `#1d6a41`, `#681c29`, `#1c3b74`, `#181817` | le tissage, et l'impression d'un tapis de coinche de café, dans l'encre du tapis (`BarMatPrint.vue`) : double filet et les quatre couleurs aux coins, dessinés ; au centre le médaillon « COINCHE », « BELOTE · REBELOTE », une image (`public/decor/felts/*-medallion.webp`, portée par le tapis dans `markings`) ; sans marque |
| `glucksmann`, `melenchon` | `#262a44`, `#37202c` | un papier peint de portraits : une tuile de deux visages en médaillon (`public/portraits/*-tile.webp`, crédits dans `public/portraits/LICENCE.md`), un filet clair autour de chaque visage, un voile sombre pour que cartes et textes se lisent |

Le tapis `antifascisti` est dessiné par l'app (`slogan`, SVG) : un poing levé, « Siamo tutti », « ANTIFASCISTI ! » en lettres de machine à écrire (la police à chasse fixe du système), sans trait (il se lisait comme un « | » égaré, décision de Romain, 06/12/2026), en blanc cassé sur une toile noire, posé une seule fois au centre (80 % de la largeur sur téléphone, où le second mot se coupe en « ANTIFA- / SCISTI ! », 56 % de la hauteur ailleurs, pour dégager les blocs à côté du pli). Le tapis `antifa-poster` pose l'affiche du dos « Siamo tutti antifascisti » (le poing qui serre le serpent) comme une feuille au centre (62 % de la largeur sur téléphone, 84 % de la hauteur ailleurs), sur le bleu profond de la photo d'où elle vient (`#0d4257`) : la feuille est blanche, mais les noms et les annonces autour de la table restent sur du sombre. Le navigateur ne charge le fichier d'un portrait ou d'une affiche (une dizaine de ko) que quand le tapis est affiché. Le médaillon du tapis de bar garde sa forme ronde, à la taille du petit côté de la surface. Sur la table du PC, dont les blocs (contrat, dernier pli, plis) se posent près des coins du tapis, le double filet longe le bord, arrondi comme lui, à la place de la couture pointillée, et les quatre couleurs se posent sur le filet des petits côtés : rien d'imprimé ne passe sous un bloc. Une ambiance sans tapis pose sa propre surface (le vieux bois du Foyer), ou le Vert en attendant la sienne.

## Les bords (`src/decor/edgeLooks.ts`, `TableEdge.vue`)

Le bord est le rail qui court autour du tapis. `TableEdge` le pose en quatre côtés coupés en onglet dans les coins, comme un cadre (la coupe passe à 45° dans l'arrondi), chacun peint de tuiles qui courent le long du côté (`--rim`, l'épaisseur du rail, est donnée par la surface). Les rails sont des images (`EDGE_LOOKS`, « Les images ») : leur tuile pour le haut et le bas, et la même tournée d'un quart pour les côtés : le fil court le long de chaque côté ; une tuile de bois fait huit rails de côté, une tuile de cuir quatre, si bien qu'un rang de losanges, boutons aux croisements, court le long du rail. Le bois sombre du Laiton est dessiné : de petites tuiles SVG d'une épaisseur de rail, un bruit fractal étiré le long du côté, rastérisées une fois et répétées, jamais un filtre recalculé sur l'écran. Chaque côté a la couleur du rail sous ses tuiles, pour cacher celui qu'il chevauche à l'onglet.

| Bord | Ce qui se voit |
| --- | --- |
| `walnut` | le noyer foncé, veiné, en image (`#431f0c` dessous) |
| `oak` | le chêne clair, en image (`#cc8d4c`) |
| `black-leather` | le cuir noir capitonné, en image (`#1f1f1f`), sa dominante verte retirée à la conversion |
| `burgundy-leather` | le cuir bordeaux capitonné, en image (`#44131d`) |
| `brass` | le cadre de laiton brossé en image, une bande de 0,3 rail contre le tapis (`data-edge-frame`), sur un bois sombre dessiné (`#1e140e`) |

**Le relief** : sur tout le rail, des ombres intérieures qui suivent ses coins arrondis (`bevel`) : la lumière sur l'arête extérieure, le vernis qui l'attrape (les bois), le rail qui s'arrondit vers ses bords (plus profond pour les cuirs rembourrés) ; à la frontière du tapis, la marche qui descend vers lui (`lip`, des ombres portées par le bord du tapis, vers l'extérieur, sur le rail) ; le laiton y ajoute son cadre doré, une bande de laiton brossé en image. Le liseré doré et la couture restent sur le tapis.

**L'épaisseur** : sur PC, celle d'aujourd'hui (`L.rim`, 16 u) ; le rail est peint sur une bordure transparente de cette épaisseur : le tapis, ce qui y est imprimé et les blocs posés près de ses coins ne bougent pas, quel que soit le bord. Seule exception, le rail rembourré du Poker, plus de deux fois plus épais (36 u, choix de Romain, 07/12/2026 : le rail fin ne faisait pas table de casino) : il déborde de 8 u dans la pièce, tout l'espace libre entre la table, le nom du partenaire et le mien, et de 12 u sur le tapis, qu'il rétrécit d'autant sans toucher au filet (`rail` du kit, `RailPadding`, et `pcRail` dans `ambiances/kit.ts`, testés) ; le cadre d'un tapis de bar rentre d'autant. Il vaut pour l'ambiance Poker, quel que soit son bord ; sans bord, le tapis va jusqu'au bout de la table comme ailleurs. Sur téléphone, où le tapis allait bord à bord, un rail fin de 12 px encadre le tapis, arrondi de 12 px à l'intérieur ; le tapis, peint depuis le coin de la surface comme avant, garde son motif à la même place, et ce qui y est imprimé (tapis de bar, ovale du casino) reste dedans. Sur l'aperçu du salon, 7 px.

**Sans bord** (`none`) : le tapis va jusqu'au bout de la table, coins arrondis, son liseré au bord ; sur téléphone, la surface d'avant le bord. **Le Foyer**, qui n'a pas de bord, garde le rebord uni d'aujourd'hui (`--color-rim`). Les tests sont dans `src/decor/__tests__/edgeLooks.test.ts`.

## Les dos (`CardBack.vue`, `CardBackArt.vue`)

**Les deux treillis** (rouge, le dos par défaut, et bleu) sont dessinés : tissés en CSS, des filets crème sur un fond plein, qui se lisent de loin sur les plus petits dos (ceux des adversaires sur téléphone, 30 px de large). Leur version retouchée par ChatGPT, un treillis fin sur crème, se lisait à cette taille comme une carte rose presque unie : écartée au tour 7.

**Tous les autres dos sont des images**, montrées par `CardBackArt` sur une carte de 100 × 144 mise à la taille du dos, sur leur couleur moyenne tant que l'image n'est pas là :

- les dos faits avec ChatGPT (« Les images »), déjà coupés à la carte : la **rosace art déco** ; **Canopée**, le dos du jeu du même nom ; **« Au nom de la table »**, le nom écrit par l'app en or dans le cartouche de l'image, une seule fois, au milieu (le nom de la table nommée en capitales, ses tirets en espaces, ses mots rangés en trois lignes au plus, `tableNameLines`, `src/decor/tableNameBack.ts`, testé ; sans nom, une partie par code seul, la plupart, « COINCHE ») ; le **casino**, dos propre du Poker, et le **sous-bock**, dos propre du Foyer ; l'**arcade**, dos propre de l'Arcade, dessiné par l'app (`arcadeBackSvg`, `src/decor/arcadeArt.ts`) : un double néon rose et cyan sur du verre noir, le monstre au milieu ;
- **Glucksmann**, **Mélenchon**, **Siamo tutti antifascisti**, **Marianne** : la photo, l'affiche ou le dessin entier, coupée aux proportions de la carte (`public/portraits/*-card.webp`, crédits dans `public/portraits/LICENCE.md`).

Dans la main d'un autre joueur, la carte a le haut vers le centre de la table : couchée d'un quart de tour chez un joueur de côté, retournée d'un demi-tour chez mon partenaire, en face (décision de Romain, 06/12/2026) ; une image regarde le milieu de partout (`backTurn.ts`).

`CardBack` prend le dos du décor affiché, ou celui qu'on lui donne (`back`, et `tableName` pour le nom imprimé) : la vitrine s'en sert pour ses vignettes, le sélecteur s'en servira. `TableSurface` prend de même un `felt`, et sa forme `swatch` remplit sa boîte.

## Les jeux de cartes (`src/decor/decks.ts`, `PlayingCard.vue`)

Le jeu **Classique** est dessiné par l'app : les pointes et les index en vectoriel, les figures en portrait français (`public/cards/*.svg`). Un **jeu en images** a ses 32 cartes en WebP, `public/cards/<jeu>/<rang>-<couleur>.webp` (`king-hearts.webp`, `7-spades.webp`, `ace-clubs.webp`) : 400 × 576, environ 18 à 22 ko chacune, 712 ko pour le Présidentiel, 569 ko pour Canopée, **chargées seulement quand le jeu est choisi** (`preloadDeck`, lancé par le magasin `decor`, qui les décode d'avance pour qu'une carte posée ne reste pas blanche).

- **Le Présidentiel** : les figures sont des personnalités politiques en caricature, les cartes à points et les as dans le même style, sur un papier crème ; son dos, Marianne. Les images ont été générées par Romain (ChatGPT, d'après la note « Demander un jeu de figures à ChatGPT » du vault), crédits dans `public/cards/LICENCE.md`.
- **La préparation des images** : chaque PNG d'origine (1024 × 1536) dessine sa propre carte, un contour sombre entre 24 et 32 px du bord. On garde la carte entière et on peint le contour au papier de la carte (`#f8f0e4`), sur 44 px de chaque bord, coins arrondis compris : les index commencent à 53 px du bord, et garder cette marge les éloigne de l'arrondi de la carte de l'app. Puis on complète les côtés au même papier jusqu'aux proportions de la carte de l'app (1,44), sans rien étirer ; enfin WebP qualité 82 :

  ```
  ffmpeg -i <carte>.png -vf "drawbox=x=0:y=0:w=iw:h=44:color=0xF8F0E4:t=fill,drawbox=x=0:y=ih-44:w=iw:h=44:color=0xF8F0E4:t=fill,drawbox=x=0:y=0:w=44:h=ih:color=0xF8F0E4:t=fill,drawbox=x=iw-44:y=0:w=44:h=ih:color=0xF8F0E4:t=fill,pad=1066:1536:21:0:0xF8F0E4,scale=400:576:flags=lanczos" -c:v libwebp -quality 82 <rang>-<couleur>.webp
  ```

  Le dos, Marianne : `crop=972:1484:26:26,scale=200:288`, qualité 78, dans `public/portraits/marianne-card.webp`.
- **Canopée** (« Canopée tropicale royale ») : des animaux de la jungle pour les figures (singes hurleurs, anacondas, ocelots, aras…), un arbre ou un fruit pour les as, les cartes à points dans le même style, sur un papier crème (`#ffefd2`) ; son dos, des aras et des feuillages dans un cadre crème. Générées par ChatGPT pour Romain le 04/12/2026, crédits dans `public/cards/LICENCE.md`. **Préparé par `scripts/decor-images.sh`**, comme le Présidentiel : chaque carte a un filet fin arrondi, entre 12 et 17 px du bord, peint au papier sur 44 px de chaque bord (les index commencent à 65 px du bord, la marge reste), puis les côtés complétés au même papier jusqu'à 1,44, sans rien étirer, WebP qualité 82. Le dos est coupé à la carte (5 px de noir autour), le noir hors de ses coins arrondis (105 px de rayon) rempli de la crème de son cadre, puis mis aux proportions de la carte comme les autres dos (200 × 288, `public/decor/backs/canopee.webp`, 22,9 ko).
- **`PlayingCard`** prend le jeu du décor affiché, ou celui qu'on lui donne (`deck`, pour les vignettes du panneau). Une carte d'un jeu en images est son image entière, sur le papier du jeu (`DECK_PAPER`) ; en vignette (moins de 44 px, le dernier pli sur téléphone), une carte à points reprend la mini-carte de l'app (le rang en grand), sur le même papier, car les index de l'image ne s'y liraient pas ; une figure garde son image, comme dans le jeu Classique.
- **Le panneau** montre trois figures de chaque jeu en éventail ; sur téléphone, deux jeux par rangée (« Présidentiel » ne tiendrait pas sur une ligne dans un tiers du panneau), trois sur PC. **La page catalogue** de la vitrine montre les 32 cartes de chaque jeu en images, et ses figures et as à la taille du dernier pli sur téléphone.
- **Ajouter un jeu** : ses 32 images au format ci-dessus, une ligne dans `DECKS` (et son dos propre dans `BACKS` s'il en a un), son papier dans `DECK_PAPER`. Les règles n'ont pas à changer : l'identifiant est vérifié par motif.

## Les images (`src/decor/pictures.ts`, `public/decor/`)

Le 04/12/2026, Romain a fait retoucher une partie du décor par ChatGPT ; ces images ont remplacé le dessin de leur pièce, **Classique par défaut compris** (le Vert, le noyer), validées pièce par pièce au tour 7 : les deux treillis gardent leur dessin, toutes les autres pièces sont leur image, sans dessin de secours. Un second lot, le même jour, a remplacé les vignettes des ambiances, le vieux bois du Foyer et le poing de la coinche, validé au tour 8 : leur dessin est retiré du code. Origine et contenu : `public/decor/LICENCE.md`.

- **Où** : `public/decor/`, un dossier par sorte : `felts/` (les quatre tapis unis, les médaillons des tapis de bar), `edges/` (les rails, `-x` et `-y`, et le laiton du cadre), `backs/`, `chips/`, `foyer/` (ses objets et son bois), `jungle/` (sa nappe, son rail, ses objets), `tiles/` (les vignettes des ambiances), `strike/` (le poing).
- **Qui les montre** : `pictures.ts` dit, pièce par pièce, quelle image elle est (`FELT_PICTURES`, `MEDALLIONS`, `RAIL_PICTURES`, `BRASS_FRAME`, `BACK_PICTURES`, `CHIP_PICTURES`, `FOYER_PICTURES`, `FOYER_WOOD`, `AMBIANCE_TILES`, `STRIKE_FIST`). `picturesOf(décor)` liste ce qu'une table affiche (testé).
- **Chargées à la demande, jamais blanches** : le magasin `decor` précharge et décode les images du décor dès qu'il est choisi (`preloadPictures`, `src/decor/preload.ts`, comme les cartes d'un jeu en images) ; le kit du Poker ou du Foyer n'arrive qu'avec les images de ses objets (2,5 s au plus d'attente) : un jeton ou un demi ne s'affiche jamais vide. En attendant son image, un tapis, un rail ou un dos montre sa couleur moyenne. Les trois vignettes des ambiances se préchargent dès que le bouton du décor s'affiche (`DecorButton`), le poing dès qu'une table de coinche s'ouvre (`useCoincheStrikes`) : le panneau ne s'ouvre jamais sur une vignette vide, la première frappe ne montre jamais un poing vide.
- **Ce qui reste dessiné** : le relief des bords (`bevel`, `lip`), le bois sombre du bord Laiton, le double filet et les couleurs aux coins des tapis de bar, le liseré crème et l'arrondi des dos, l'empilement des jetons, le pot et ses mouvements, le sous-bock des demis, la mousse qui déborde, les mégots, la cigarette et sa fumée, la craie de l'ardoise ; la lumière de la lampe sur le bois du Foyer et ses bords dans l'ombre ; l'ombre du poing, l'onde du choc, le tampon et le sursaut ; et tout ce qui n'a pas d'image : les tapis portrait et antifascistes, les deux treillis, les dos Glucksmann, Mélenchon, antifascisti et Marianne (déjà des images), le bord « Sans bord », le bouton « D ».

**La conversion** : `scripts/decor-images.sh <dossier des originaux>` (ffmpeg) refait tout `public/decor/` depuis les originaux de Romain (le dossier `images_ameliorées` de son vault, qu'il ne modifie pas) :

- les textures (tapis, rails) sont rendues raccordables : les variations lentes de lumière aplanies (l'image moins son flou, pris sur l'image répétée trois fois trois pour que le flou boucle), puis chaque couture fondue avec l'image décalée de moitié (les cuirs, dont les losanges se répètent déjà exactement, ne sont qu'aplanis) ; un rail a sa copie tournée d'un quart ;
- tout est mis à deux fois sa taille d'affichage, en WebP : tapis 640 px (tuile de 320), rails 384 px (bois) et 256 px (cuirs, laiton), médaillons 512 px, dos 200 × 288 (les proportions de la carte), demis 192 px de large, ardoise 560, cendrier 400 ; les jetons restent les SVG de ChatGPT ;
- le demi plein est recalé sur le vide (agrandi de 3,5 %, ajusté sur leurs contours), puis les deux coupés à la même boîte ;
- le bois du Foyer (1254 px) se raccordait déjà en haut et en bas ; à gauche et à droite, une légère marche de lumière, fondue sur 48 px avec l'image décalée de moitié (les joints des planches ne bougent pas) ; une tuile de 1200 px montrée sur 600 (une planche fait environ 100 px), et sa copie tournée d'un quart pour la table debout du téléphone ;
- les vignettes, coupées en 5:3 et mises à 400 × 240 (deux fois leur taille sur PC), celle du Foyer depuis `Vignette du Foyer.png` (la table entière, son vrai bord, un demi et le cendrier, 07/12/2026), qui montrent toutes la table entière de leur ambiance vue de dessus, dans sa pièce, avec deux choses posées au milieu, sans cartes hors du Classique (celle de l'Arcade, dessinée par l'app, `arcadeTileSvg`, y pose sa pile de pièces et son monstre) ; le poing, coupé à son contour et mis à 200 px de large (deux fois sa taille sur PC).
- **la Jungle** a ses originaux dans un dossier à elle (`jungle/` parmi les originaux, ou celui que nomme `JUNGLE`), convertis par `scripts/jungle-images.sh`, qu'appelle `decor-images.sh` et qui tourne aussi seul : le madras, déjà raccordable, réchauffé comme sur la planche de style de ChatGPT (saturation 0,95, une pointe de rouge et de jaune, un peu moins de bleu) et mis à 800 px (tuile de 640 : les grands carreaux de la planche ; deux fois la taille l'aurait rendu trois fois plus lourd pour un tissage tout en détail fin) ; le bambou, une seule canne (`bambou_144px_raccordable.png`, déjà raccordable, un nœud tous les tiers), coupée à sa bande (ses nœuds débordent un peu de la tige) et mise à 1024 × 96, et sa copie tournée d'un quart ; le nœud de corde du coin du haut à gauche (`Cadre d’angle en bambou tressé.png`), coupé où finit la corde, les bouts de canne au-delà fondus sur 20 px, 176 × 196 ; les feuilles et l'héliconia à 400 × 600 ; la noix, coupée à la coque, 192 px ; les deux perroquets sans perchoir, au même cadrage (240 × 360) ; la mangue, le citron et l'hibiscus coupés dans la même nature morte ; la pancarte à 360 px de large.

**Le poids** (octets, mesuré le 04/12/2026, la Jungle et la vignette du Foyer le 07/12/2026) :

| Pièce | Poids |
| --- | --- |
| tapis Vert, Bordeaux, Bleu nuit, Noir et or | 15 414, 6 990, 4 374, 5 720 |
| médaillons des tapis de bar (chacun) | 43 744 à 44 372 |
| rails noyer, chêne, cuir noir, cuir bordeaux (`-x` + `-y`) | 12 226, 30 756, 13 874, 11 880 |
| laiton du cadre | 3 830 |
| dos art déco, au nom de la table, casino, sous-bock | 15 582, 3 146, 13 044, 18 216 |
| jetons 10, 50, 100, 500 (SVG) | 3 854, 4 290, 4 546, 4 982 |
| demi plein, demi vide, ardoise, cendrier | 11 606, 14 308, 23 152, 20 558 |
| bois du Foyer (PC, téléphone) | 87 530, 84 192 |
| vignettes Classique, Poker, Foyer | 9 378, 8 778, 12 052 |
| poing de la coinche | 11 714 |
| Jungle : madras, bambou (`-x` + `-y`), nœud | 99 398, 12 344 + 13 052, 13 908 |
| Jungle : feuilles monstera, palmier, bananier, héliconia | 47 594, 76 946, 42 640, 42 406 |
| Jungle : noix, paille, perroquet (repos, ailes), pancarte | 15 348, 3 776, 12 998 + 20 618, 21 040 |
| Jungle : mangue, citron vert, hibiscus | 7 812, 8 188, 8 064 |
| Jungle : dos aux feuilles, vignette | 11 402, 12 192 |
| dos Canopée | 22 936 |
| jeu Canopée, 32 cartes | 568 984 en tout |

Le **Classique par défaut** charge 27 640 octets d'images (le Vert, le noyer ; son treillis rouge est dessiné), une fois, puis le navigateur les garde ; le Poker ajoute 17,7 ko de jetons, le Foyer 241,3 ko (ses objets et son bois, dans les deux sens : le salon montre la table couchée, le téléphone la table debout), la Jungle 457,5 ko (toutes ses images, préchargées avec elle, et son dos). Toute table de coinche charge en plus le poing (11,7 ko) et le panneau ses quatre vignettes en image (42,4 ko, celle de la Jungle comprise ; celle de l'Arcade est dessinée). **En tout**, 637 ko d'images de décor et 569 ko pour le jeu Canopée, dont une table n'affiche jamais que quelques-unes. Le code ne grossit presque pas : au tour 8, le paquet principal passe de 352,55 à 352,91 ko compressés, le Foyer de 4,77 à 4,53 ko (son bois n'est plus dessiné).

## Le magasin `decor` (`src/stores/decor.ts`)

Il fournit le décor affiché, `shown` (le résultat de la résolution), à partir d'un décor brut, `chosen` : rien par défaut, donc le Classique. La résolution ne dépend que du décor brut. `impose(brut)` le remplace : l'écoute du décor de la table le fait à chaque changement (magasin `tableDecor`, plus bas), la vitrine une fois pour sa scène.

Il marque la racine de la page avec l'ambiance : `<html data-ambiance="classic">`, et écrit le thème de l'ambiance (une feuille `<style id="ambiance-theme">`, tirée de `themes.ts` ; aucune en Classique). Il charge à la demande **le kit de l'ambiance** (`kit`, `src/decor/ambiances/`) : ses objets, son dos, sa surface et la forme de sa table ; `null` en Classique et tant que le kit arrive. Il précharge les images du décor affiché (« Les images »). Il est lancé une fois, dans `App.vue` (et dans la vitrine).

## Le décor partagé (`src/firebase/decor.ts`, `src/stores/tableDecor.ts`)

Le décor est un réglage de la table, pas de l'appareil : n'importe quel joueur assis le choisit, au salon comme en pleine donne, et les quatre écrans le suivent tout de suite. Il vit **dans un document à part**, jamais dans le document de partie : le chemin du jeu de la carte (ses écritures, ses règles, ses transactions) ne le voit pas.

| Document | Ce qu'il porte | Qui le lit, qui l'écrit |
| --- | --- | --- |
| `games/{code}/decor/current` | le décor de la partie de coinche | un joueur assis à la partie |
| `enculettes/{code}/decor/current` | celui de l'enculette | un joueur assis à l'enculette |
| `tables/{nom}/decor/current` | le dernier décor choisi à une table nommée | un joueur assis à la partie en cours de la table |

Cinq champs, le bord et le jeu, rien d'autre : `ambiance`, `felt`, `edge`, `deck`, `back` (des identifiants courts, vérifiés par motif, `^[a-z0-9-]{1,24}$`, jamais par liste : un tapis ajouté plus tard ne demande pas de redéployer les règles, et un identifiant qu'un écran ne connaît pas s'y affiche en Classique), `by` (le joueur qui a choisi, dont l'écrivain doit tenir le siège) et `at` (l'heure du serveur). Le jeu est facultatif : un écran plus ancien que les jeux écrit un décor sans, qui se lit avec le jeu Classique. Le bord aussi : il ne s'écrit qu'une fois choisi par un joueur ; sans lui, chaque ambiance montre le sien. Il n'y a pas de bouton pour revenir à « pas de bord choisi » : on choisit le bord voulu. Les règles sont dans `firestore.rules` (`validDecor`), leurs tests dans `tests/decor-rules.test.ts`. Le document `tables/{nom}` garde ses propres règles : le décor ne les élargit pas.

**Qui le reprend** (toujours une écriture à part, après celle du jeu, par `copyDecor`, au nom de celui qui recopie ; rien de choisi, rien de recopié) :

- **« Rejouer »** recopie le décor de la partie finie dans la suivante (`session.replay`), après la transaction de replay ; si deux joueurs rejouent en même temps, celui qui a créé la partie recopie ; l'autre, pas encore assis à la nouvelle partie, se voit refuser la sienne, sans conséquence ;
- **une partie créée depuis l'accueil sur une table nommée** part du décor de la table (`session.create`, après `pointTable`) ; **une partie par code seul** part du Classique ;
- **le salon basculé** entre la coinche et l'enculette garde son décor (`gameSwitch`) ;
- **chaque choix** écrit aussi le décor de la table nommée, si l'adresse en porte une : la prochaine partie créée à la table en part.

**L'écoute** (magasin `tableDecor`, lancé par `App.vue`, jamais par la vitrine) : une écoute du document de décor de la partie où l'écran est assis, la coinche ou l'enculette, qui alimente le magasin `decor` par `impose`. Hors de toute partie (l'accueil, les stats ouvertes par un lien sans partie), aucune écoute : le Classique. Le thème suit donc toute la partie, salon, table, panneau d'enchères, fin de donne, règles et stats ouvertes depuis la table comprises. **D'une partie à la suivante sans passer par l'accueil** (« Rejouer », le salon basculé), le décor en place reste jusqu'à ce que celui de la nouvelle partie arrive : le Classique ne clignote pas entre les deux.

**Le coût** : une lecture à l'ouverture de l'écoute, une par changement, et une lecture par recopie. Mesuré sur l'émulateur (`npm run test:decor`, `?mesure`) sur une partie entière jouée avec deux bots, un changement de décor au salon et un en pleine donne : 5 à 6 lectures pour le décor sur l'écran de Benel (3 ou 4 par l'écoute, 2 par les recopies), pour 514 à 595 lectures en tout selon les passages, soit environ 1 %.

### Le sélecteur

- **Dans le bandeau de la table** : un pinceau sur téléphone, à côté de « ? » (`DecorButton`, `look="icon"`), le mot « Décor » sur PC, à côté de Règles. Pour que le bandeau du téléphone tienne à 360 px, « Stats » y est devenu une icône (des barres), comme la pause et les règles avant lui, et les écarts se sont resserrés d'un cran (décision de Romain, 03/12/2026) ; de même « Scores » sur la table de l'enculette au téléphone. Au-delà de 999 points, le bandeau de la coinche dépasse de 10 px à 360 px, comme avant le décor.
- **Au salon** : un bloc « Décor » à côté du blitz, qui montre l'ambiance en place (`look="block"`) ; le pinceau dans l'en-tête du salon de l'enculette et sur sa table.
- **Le panneau** (`DecorPanel`, une `ModalDialog` au voile léger, pour voir le choix derrière) : cinq rangées de vignettes, l'ambiance (Classique, Poker, Foyer : les seules dessinées ; chacune une image, sa table vue de dessus, `DecorAmbianceTile`, aussi montrée par le bloc « Décor » du salon), le tapis (grisé dans une ambiance qui est sa propre surface, le choix gardé), le bord (six vignettes, un coin de table avec son bord sur le tapis choisi, `TableSurface` en forme `corner` ; grisé au Foyer ; sans bord choisi, celui de l'ambiance est entouré), les cartes (trois figures de chaque jeu en éventail ; deux jeux par rangée sur téléphone), le dos (dix vignettes) ; chaque choix s'applique tout de suite, chez tous ; seul un anneau change autour de la vignette choisie, les titres tiennent sur une ligne : rien ne bouge dans le panneau. Dessous, « Sur cet appareil », les deux interrupteurs de son (« Coups », « Ambiance »), propres à l'appareil.
- **La mention** (`DecorMention`, dans `App.vue`) : « Roux a choisi le Foyer » (ou « le tapis Bordeaux », « le bord Bois clair », « la table sans bord », « le dos Treillis bleu »), quatre secondes, en surimpression sous le bandeau, chez les autres seulement, sans capter de clic ; un choix plus récent la remplace. Ce qui est déjà là à l'arrivée d'un écran n'est pas une nouvelle : seul un changement vu après la première réponse du serveur se dit. Le calcul (`mentionOf`, `nextChoice`) est pur et testé (`src/decor/shared.ts`).
- **Dans la vitrine**, qui n'écoute rien, un choix du panneau ne change que le décor de son écran.

**Le parcours réel** (`npm run test:decor`, `tests/decor-live.mjs` ; émulateur et `npm run dev:emu`) joue une partie à une table nommée, Benel avec deux bots contre Roux : l'accueil en Classique, le choix au salon vu chez l'autre avec la mention, un changement d'ambiance puis de bord en pleine donne sans que rien ne bouge chez l'autre, la coinche d'un bot qui frappe la table sans bouger la main ni les boutons (mesuré image par image), le premier pli d'une donne posé face cachée sur un seul tas, devant celui qui l'a pris, sur les deux écrans (« Nos plis » chez l'un, « Leurs plis » chez l'autre), « Rejouer » qui garde le décor sans clignoter, la table nommée, le salon basculé en enculette, l'enculette à trois, le retour à l'accueil en Classique, une partie créée à la table qui part de son décor et une partie par code seul en Classique.

## Le thème en variables (`src/style.css`)

Les couleurs du thème Tailwind (`@theme`) pointent sur des variables dont l'ambiance donne les valeurs : les composants qui écrivent `bg-felt-dark` ou `text-sage` n'ont rien à savoir de l'ambiance.

| Suivent l'ambiance | Variable de l'ambiance | Classique |
| --- | --- | --- |
| `felt`, `felt-dark` (fonds) | `--ambiance-felt`, `--ambiance-felt-dark` | `#0f3d2e`, `#0a2a1f` |
| `ivory`, `mist`, `sage`, `dusk` (textes) | `--ambiance-ivory`… | `#faf9f5`, `#cfe0d8`, `#8fb3a4`, `#6f8f82` |
| `table` (la pièce autour de la table) | `--ambiance-table` | `#071d15` |
| `rim` (le rebord uni d'une table sans bord dessiné : le Foyer) | `--ambiance-rim` | `#33241a` |
| polices `display` et `sans` | `--ambiance-font-display`, `--ambiance-font-sans` | DM Serif Display, Outfit |
| largeur de la police des titres face à celle de l’app (`font-width`) | `--ambiance-font-width` | `1` |
| le liseré or du tapis, sa couture | `--ambiance-felt-edge`, `--ambiance-stitch` | or à 22 %, or à 30 % |
| la toile du tapis | `--felt-cloth` | `#15583f` (le Vert) |

**Ne suivent jamais l'ambiance** les couleurs qui portent un sens, écrites en dur dans `@theme` : `gold` (Nous), `them` (Eux), `red-card` (les couleurs rouges), `good` et `bad` (réussi, chuté). Un graphique, un score se lisent pareil partout.

Le Classique est déclaré sur `:root`. **Une autre ambiance** donne ses valeurs sous `:root[data-ambiance='<identifiant>']`, qui l'emporte sur `:root` quel que soit l'ordre de chargement des feuilles : une ambiance chargée à la demande peut arriver après.

Les valeurs de chaque ambiance vivent dans `src/decor/themes.ts` (`AMBIANCE_THEMES`, `CLASSIC_THEME` qui recopie `style.css`). **Un test calcule les contrastes** (`themes.test.ts`, WCAG, `contrast.ts`) sur les trois fonds de chaque thème (`felt`, `felt-dark`, `table`) : texte courant (ivoire, brume, sauge, Nous, Eux) à 4,5:1 au moins, grands chiffres et traits (réussi, chuté, les couleurs des joueurs, `dusk`) à 3:1 ; ivoire sur les pastilles rouges et le fond sur les boutons or à 4,5:1. Un thème sous le seuil échoue.

| Ambiance | Fonds | Textes | Table, rebord | Liseré, couture |
| --- | --- | --- | --- | --- |
| Poker | `#211a1e`, `#151114` (noir de salle) | `#f6f1e7`, `#ddd5c6`, `#b3a68e`, `#857b6a` | `#0b090a`, `#141012` | or à 34 %, filet or plein |
| Foyer | `#2e2017`, `#20160f` (brun de bistrot) | `#fbf2e2`, `#ead7bb`, `#c2a682`, `#957c60` | `#130d09`, `#2a1a10` | lueur chaude, sans couture |
| Arcade | `#171a38`, `#0f1128` (nuit bleu-noir) | `#f5f3ff`, `#d6d8f7`, `#a3a9e0`, `#7a80b8` | `#05060f`, `#0b0c1a` | néon rose à 35 %, filet néon rose plein |

**Une police propre** : une ambiance peut apporter la police de ses titres (`AMBIANCE_FONTS`, fichiers dans `public/fonts/`, licences dans son `LICENCE.md`) ; `themeCss` la déclare (`@font-face`, `font-display: swap`) avec le thème, et le navigateur ne la télécharge que quand un texte de l'ambiance s'y affiche. L'Arcade écrit ses titres (`--ambiance-font-display` : le score du bandeau, « Contrat réussi », « Partie gagnée ») en **Silkscreen**, une police en pixels sous licence OFL (32 ko), à sa taille ; plus large que la police des titres de l'app, elle le dit dans son thème (`font-width`, 1,57 ; 1 partout ailleurs) : les lignes les plus serrées (le score du bandeau du téléphone, ceux de l'enculette, le titre et le code de son salon, le code de la partie au salon de la coinche, la parole des joueurs sur PC) divisent leur taille par ce facteur (`--ambiance-font-width`), sans quoi le bouton des stats sortirait de l'écran d'un téléphone de 360 px, ce que `npm run test:objets` vérifie (les boutons du bandeau et tous les textes restent dans l'écran) ; le texte courant reste celui de l'app.

## Une seule surface de table (`src/components/TableSurface.vue`)

Le seul endroit qui dessine la table, aux quatre places qui la montrent :

| Forme | Où | Ce qu'elle dessine |
| --- | --- | --- |
| `swatch` | les vignettes des tapis | un morceau de tapis qui remplit sa boîte |
| `corner` | les vignettes des bords | un coin de table et son bord, vu de haut, dans la pièce (`edge`, `rim`) |
| `phone` | `GameTable.vue`, `EnculetteTable.vue` sur téléphone | le tapis bord à bord sous le bandeau, dans un rail fin |
| `pc` | `GameTablePc.vue`, `EnculetteTable.vue` sur grand écran | le tapis plat dans son rail arrondi, son liseré et sa couture, placés par `useTableLayout` |
| `lobby` | l'aperçu de table de `LobbyScreen.vue` | la petite table du salon, dans son rail |

Elle se dessine en premier dans sa table : tout ce qui est posé ensuite (cartes, noms, boutons) reste au-dessus. À l'intérieur, au-dessus du tapis et sous les cartes, **le calque des objets de l'ambiance** (`data-testid="ambiance-objects"`), qui ne capte aucun clic ; il est vide en Classique. Le grain du tapis est un tissage fin de deux dégradés.

**Le dos des cartes** (`CardBack.vue`) prend le dos du décor affiché ; le dos propre d'une ambiance est une image (le casino, le sous-bock) ; « Assorti » dans une ambiance qui n'a pas de dos propre montre le treillis rouge.

**La forme de la table** vient du kit (`table`) : au Poker (`POKER_TABLE`, `src/decor/poker.ts`), l'ovale de casino, coins arrondis à 160 u sur PC, un rail rembourré de 36 u (« L'épaisseur », plus haut), un filet or plein à 20 u du rebord, un ovale imprimé sur le téléphone ; les blocs proches des coins (contrat, historique, dernier pli, plis, atout de l'enculette) rentrent de `blockInset` (100 u) pour rester dans le filet, arrondi compris. L'ovale porte tous les tapis, impressions de bar et images comprises ; un tapis de bar garde son propre filet. À la Jungle (`JUNGLE_TABLE`, `src/decor/jungle.ts`), une table carrée (`corner: 0`) dans une seule canne de bambou par côté, aussi épaisse que le rail du Poker (36 u : 8 vers la pièce, 12 sur la nappe ; choisie par Romain sur deux épaisseurs, 07/12/2026), ses coins liés d'un nœud de corde (`knot` de son `EdgeLook`, l'image du coin du haut à gauche, retournée pour les autres, posée par `TableEdge` sur une table carrée, `knots`), qui déborde un peu dans la pièce ; sans filet à elle (`line` absent), la table garde sa couture, à angles droits, rentrée à 18 u (`stitch`) pour rester hors de la canne ; les blocs posés sur la nappe ne bougent pas.

## Les mains des autres et les tas des plis (`src/decor/handsPiles.ts`, `src/game/trickPiles.ts`)

Le dos du décor se voit autour des cartes. Tout se lit dans l'état déjà lu de la partie (les plis faits et qui les a pris, `CompletedTrick.winner`) : rien de nouveau n'est écrit.

- **Les mains des autres, sur PC** (`BackFan.vue`) : un éventail de dos, plus petit que ma main (92 px de large en 1920 × 1080, `fanW`, `fanStep`, `fanVisible` de `useTableLayout`), coupé par l'en-tête pour mon partenaire, par le bord de l'écran pour les adversaires, couchés ; environ 80 px s'en voient. L'éventail garde une place par carte d'une main entière (`fanSlots`) : une carte jouée vide une place à un bout, les autres ne bougent pas. Le nom et le bouton du donneur sont sous l'éventail. **Sur téléphone**, les mains restent les petits dos d'avant (tranché le 04/12/2026).
- **Les tas des plis** (`TrickPile.vue`), sur téléphone et PC : un par camp à la coinche, un par joueur à l'enculette (`trickPiles`, testé). Face cachée, chaque pli décalé du précédent (`pileCardAt`, 3 px sur téléphone, 5 et 4 px sur PC) et un peu tourné (`pileTilt`), pour qu'on les compte d'un coup d'œil. Un tas se pose devant le joueur de son camp qui a pris son premier pli de la donne (`pileOwner`), grandit pli après pli et se vide à la donne suivante. Sa boîte tient les huit plis d'une donne, vide ou pleine : le tas grandit dedans sans rien pousser.
  - téléphone, coinche : le mien à droite, au-dessus du compte des plis ; celui de l'adversaire de gauche au-dessus de son nom ; ceux de mon partenaire et de l'adversaire de droite côte à côte sous le contrat. Enculette : le mien de même, ceux des deux autres sous leur carte du pli, au bord de l'écran ;
  - PC : en moulinet autour de la croix du pli, chacun à côté de la carte de son joueur.
- **Le geste** (`useTrickMotion`, `gatherFrames`) : le pli ramassé (`GATHER_MS`, 520 ms) file vers le tas du camp qui l'a pris, se retourne en route (le dos du décor sous chaque carte) et se pose dessus ; pendant le vol, le tas montre un pli de moins (`landing`). Avec `prefers-reduced-motion`, le pli apparaît sur son tas. Rien ne bouge dans la main ni dans les boutons pendant ce temps.
- Les objets des ambiances contournent les tas ; sur téléphone, les demis du Foyer devant les autres prennent la taille du PC (une fois et demie), le mien reste petit.

## Les ambiances et leurs objets (`src/decor/ambiances/`)

Chaque ambiance dessinée est **un kit chargé à la demande** (`KIT_LOADERS`, un import dynamique par ambiance) : ses objets (`Objects`, un composant Vue), sa surface (`surface`, un `FeltLook`, s'il n'a pas de tapis) et la forme de sa table (`table`). Le Classique n'a pas de kit. Poids construit : Poker 7,0 ko de JS et 0,4 ko de CSS, Foyer 11,1 ko et 0,5 ko, Arcade 9,2 ko et 0,8 ko, Jungle 14,4 ko et 1,0 ko (et ses 446 ko d'images, chargées avec elle) ; le paquet principal prend 11,5 ko (thèmes, calculs, branchements), 2,6 ko compressés de plus pour l'Arcade (sa police pixel, son dos et sa vignette dessinés, son thème), et 3,7 ko compressés de plus pour la Jungle (son thème et ses marges ; Rollup sort au passage `tableScene.ts` et les règles du jeu dans un morceau partagé, préchargé avec la page).

**Ce que voient les objets** (`src/decor/tableScene.ts`, pur, testé) : chaque table construit une scène, `{ spots, facts }`, et la donne à `TableSurface` (`scene`), qui monte les objets du kit dans son calque.

- `facts` : les faits du jeu vus de mon siège (`coincheFacts`, `enculetteFacts`) : phase, numéro de donne, chaque place autour de la table et son siège, les camps (Nous et Eux, ou chaque joueur de l'enculette) et leur score, la mise (valeur, ×1, ×2 ou ×4, preneur) une fois le contrat tombé ou coinché, le camp qui a marqué une fois la donne comptée.
- `spots` : **les places libres de la mise en page**, où ne passent jamais une carte, le pli, un bouton ou un texte : devant chaque joueur (`seats`), le score de chaque camp (`sides`), un tableau (`board`), le pot près du contrat (`pot`), d'autres places (`free`), et **les marges** (`margins`) : des places libres au bord de l'écran, d'où une chose peut entrer depuis hors de l'écran (les feuilles de la Jungle), chacune avec le coin ou le côté de l'écran qu'elle touche (`from`) et les côtés de sa boîte qui sont le bord même de l'écran (`open`, `openSides` : par défaut ceux de son coin ; au-delà des autres, sous le bandeau du PC, ce qui entre est coupé). Sur PC, le tour de la pièce (`roomMargins`, la même chose à la coinche et à l'enculette) : son pied, sous le tapis de part et d'autre de ma main, large de huit cartes ; ses coins et ses côtés du haut, à gauche et à droite du tapis, du bandeau jusqu'aux mains des joueurs de côté ; et son haut, sous le bandeau (`from: 'top'`, qui coupe ce qui en entre), de ces coins jusqu'à la main de mon partenaire ; aucune sur téléphone, trop petit pour qu'une chose y entre sans encombrer (décision de Romain, 06/12/2026). Chaque table les calcule depuis sa propre mise en page (`GameTable.vue`, `GameTablePc.vue`, `EnculetteTable.vue`), dans le repère du tapis. Des places de sortes différentes peuvent se chevaucher : une ambiance pose ses objets dans des places qui ne se chevauchent pas.
- `fitIn` : un objet prend la taille voulue, réduite à sa place, et ne se pose pas quand il serait trop petit ; `firstClear` : la première de plusieurs places qui ne chevauche aucune de celles déjà prises ; `sideOfSeat` : le camp d'un siège (partagé par le Foyer, l'Arcade et la Jungle).

Rien ne bouge pendant qu'on joue une carte : les objets ne suivent que la donne, le score et la mise. Les mouvements lents sont coupés par `prefers-reduced-motion`.

**Poker** (`ambiances/poker/`, calculs dans `src/decor/poker.ts`, testés) :

- le score de chaque camp en piles de jetons (`chipStacks` : 500 violet, 100 noir, 50 rouge, 10 bleu, arrondi à la dizaine du dessous), chaque jeton l'image de sa valeur (le style « Club », `public/decor/chips/*.svg`), posée une épaisseur de jeton au-dessus du précédent (`ChipPile`), le chiffre au-dessus, en or pour Nous, en bleu pour Eux, en ivoire à l'enculette ;
- le pot de la mise (`stakeOf`, `potPiles`) posé quand le contrat tombe, une pile par mise : deux à la coinche, quatre à la surcoinche, les nouvelles tombant après les premières ; le chiffre de la mise et une pastille rouge ×2 ou ×4 ;
- la donne comptée, le pot glisse vers le camp qui marque (1,1 s), les piles prennent leur nouveau total quand il arrive ; sans mouvement, il s'efface ;
- le bouton « D » du donneur, blanc cerclé de noir (`DealerChip.vue`) ;
- le pot se pose sous le contrat sur PC, à droite sous la pastille du contrat sur téléphone ; pas de pot à l'enculette.

**Foyer** (`ambiances/foyer/`, calculs dans `src/decor/foyer.ts`, testés) :

- la surface : le vieux bois en image (ses fibres, ses rayures et quelques cernes de verres sont dans l'image), une tuile de 600 px répétée, les planches couchées sur PC, debout sur téléphone, sous le halo chaud de la suspension et les bords dans l'ombre, dessinés (`surface.ts`) ;
- un demi sur son sous-bock devant chaque joueur, de la même taille sur PC et sur téléphone (le mien, sur téléphone, plus petit, coincé contre ma main), qui baisse à chaque donne, chacun à son rythme, jusqu'à un fond (`beerLevel`), plein à la partie suivante ; le verre est en images : le demi plein posé sur le demi vide (même cadrage), découpé au niveau de la bière, et sa mousse, tirée du plein, descendue sur la bière, rétrécie au verre, qui se resserre vers le pied, et amincie à mesure qu'il se vide (`beerCut`, `src/decor/pictures.ts`, testé) ; le sous-bock reste dessiné ; à la frappe, le verre entier tangue ;
- le cendrier, une image (deux mégots y sont déjà), large d'un demi et demi environ, un mégot dessiné de plus par donne jusqu'à douze (`buttCount`), une cigarette dessinée qui fume dans l'encoche de droite (fumée coupée par `prefers-reduced-motion`) ;
- le score à la craie sur une ardoise (une image, ses proportions fixes ; trois lignes plus petites à l'enculette), Nous et Eux dans leurs couleurs ;
- la table réagit au jeu (`glassOf`, testé) : le preneur qui chute vide son demi d'un coup au décompte (il est resservi à la donne suivante), et en fin de partie les perdants paient leur tournée, les demis des gagnants remplis à ras bord, la mousse qui déborde (à l'enculette aussi, pour chacun de ses gagnants).

**Arcade** (`ambiances/neon/`, calculs dans `src/decor/arcade.ts` et `src/decor/pixels.ts`, dessins dans `src/decor/arcadeArt.ts`, testés ; **tout est dessiné par l'app**, aucune image à charger) :

- la surface : une table cocktail vue de dessus, son plateau de verre noir sur un écran qui luit faiblement dessous, de fines lignes de balayage, un reflet et des bords dans l'ombre (`surface.ts`) ; au lieu de la couture, un néon rose qui luit, doublé d'un fin néon cyan, qui respire lentement (`neon-breathe`, `style.css`, coupé par `prefers-reduced-motion`) ; la table du PC garde ses coins d'aujourd'hui (le kit déclare `lineStyle`, `phoneRadius` et `breathes` en plus de la forme : `AmbianceTable`, `kit.ts`) ; sous le verre, les étoiles pixel de l'écran d'attente défilent très lentement (`starField`, `StarField.vue`, ni objet ni obstacle) ;
- les dessins en pixels : chaque sprite est une liste de lignes de caractères, un caractère par couleur (`ARCADE_INK`), tracé net en rectangles (`spriteRuns`, `PixelArt.vue`) ; les chiffres et les lettres du score viennent d'une police pixel 3 × 5 de l'app (`pixelText`), pas de la police des titres ;
- une pile de jetons d'arcade devant chaque joueur, vue un peu de dessus : chaque jeton montre sa tranche sous celui du dessus, le dernier sa face et son trou (`COIN`, `coinPile`, dans une boîte qui tient les dix et ne bouge jamais) ; un jeton dépensé à chaque donne, de dix à un (`coinsLeft`) ; en fin de partie, des étincelles montent au-dessus des piles des gagnants ;
- le score sous la vitre, comme en haut d'un écran d'arcade : « NOUS 0340 », « EUX 0260 » dans leurs couleurs (les initiales de chaque joueur à l'enculette), les chiffres qui défilent quand le score monte (`rollScore`) ; « INSERT COIN » clignote un instant quand une donne commence sous les yeux (`newDealSeen`) ; en fin de partie, « HIGH SCORE », les initiales des gagnants (`initialsOf`, trois lettres sans accent par joueur, `Side.initials` de `tableScene.ts`) et leur score ;
- le monstre, une créature de l'app (un œil, deux cornes, en cyan), et ses trois vies au-dessus de lui : il perd une vie à chaque chute d'un preneur dans la partie (`livesLeft`, les chutes comptées dans le journal, `falls` de `TableFacts`), en clignotant, avec son petit son (`cue('life')`) ; à zéro, il est KO jusqu'à la partie suivante ;
- à la frappe de la coinche, le néon flashe autour du verre, le monstre saute, et le combo s'allume à la place du score : « ×2 », « ×4 COMBO » à la surcoinche (`comboOf`).

**Jungle** (`ambiances/jungle/`, calculs dans `src/decor/jungle.ts`, testés ; images faites avec ChatGPT, préparées par `scripts/jungle-images.sh`, la nappe, la lumière, le lait et les chiffres de la pancarte dessinés par l'app) :

- la surface : un madras chaud aux grands carreaux, comme sur la planche de style (choix de Romain, 06/12/2026 : l'adouci d'avant était trop terne), une tuile raccordable de 640 px, sous l'ombre des feuilles sur ses bords (`surface.ts`) ; son rail en bambou (`bamboo` : un bord propre à l'ambiance, hors du catalogue, `AMBIANCE_EDGES` et `surfaceEdge` dans `catalog.ts`, dessiné par `TableEdge`), une seule canne par côté, ses nœuds partis du milieu du côté pour tomber pareil aux deux bouts (`centred`), les coins liés de corde, sur PC (36 u) comme sur téléphone (12 px, les nœuds du haut sous le bandeau), autour d'une table carrée sur PC ; la lumière du soleil à travers les feuilles, des taches chaudes qui dérivent très lentement sur la nappe (`dappleSpots`, `Dapples.vue`, ni objet ni obstacle) ;
- une demi-noix de coco devant chaque joueur, sa paille plantée dedans (images), le creux et le lait dessinés : le lait baisse à chaque donne, chacun à son rythme, jusqu'à un fond (`coconutLevel`), sa surface plus étroite à mesure qu'il descend dans la coque (`milkSurface`), bordée d'un ménisque clair, le creux brun qui se découvre ;
- la table réagit au jeu (`coconutOf`) : le preneur qui chute vide sa noix d'un trait au décompte ; en fin de partie, des noix fraîches sont posées devant les perdants, et le perroquet vient se poser sur celle d'un gagnant (`parrotLandings`, la mienne d'abord) ;
- le perroquet, sans perchoir (deux images au même cadrage, au repos et ailes ouvertes) : sur PC, pendant la partie, perché sur la canne de droite, les pattes au pied du nœud du coin du haut, comme sur la planche, là où ni feuille, ni fruit, ni texte ne va (`parrotPerch`, plus petit si sa queue atteignait la noix de droite) ; sa boîte est l'oiseau au repos, ses ailes en débordent quand elles s'ouvrent ; à la frappe de la coinche, il s'envole ailes ouvertes en criant et revient ; en fin de partie, sur la noix d'un gagnant. Sur téléphone, le rail longe les bords de l'écran, ses coins sous le bandeau et sous ma main : pas de place, il ne vient qu'en fin de partie. À la frappe, les noix sautent, la plus proche du poing d'abord ;
- le score peint à la main sur une pancarte de bois (l'image vierge, les mots et les chiffres peints par l'app, `signLines`, Nous en or, Eux en bleu, chaque joueur de l'enculette en vert sombre) : un chiffre qui change sous les yeux est repeint d'un coup de pinceau (`repainted`) ;
- sur PC, des fruits et une fleur sur le rail, un peu à l'écart des coins (pas pile dedans, remarque de Romain) : la mangue sur le rail de gauche sous le coin du haut, l'hibiscus au-dessus de celui du bas, le citron vert sur le rail du bas à gauche du coin de droite (`CORNER_FRUITS`), au-dessus du rail et de la pièce, hors du tapis, où sont l'historique des enchères et le contrat ; les deux du bas attendent la fin des enchères, dont le panneau en cacherait la moitié sur un petit écran ;
- sur PC, les grandes feuilles qui entrent depuis hors de l'écran, tout le long des bords libres de la pièce (`roomMargins`), en petits groupes rythmés comme sur la planche (« tout dans les coins, c'est moche », Romain, 07/12/2026 ; il a choisi l'alternance sur deux dispositions) : un groupe de trois dans chaque coin, entre ses deux bords, puis le long des bords, tous les 230 u, une touffe de trois et une paire plus petite à tour de rôle, penchées d'un côté puis de l'autre (55°, ce qui les allonge sous le bandeau), les groupes comptés depuis l'autre bout en miroir (`leafLayout`, `LEAF_RHYTHM`) ; les trois sortes à tour de rôle, et l'héliconia dans le groupe voisin de chaque coin du bas ; chacune la plus longue possible sans sortir de sa marge, sinon par le bord d'où elle entre et ceux de l'écran (`Leaf.vue` la coupe à sa marge : sous le bandeau, elle en sort) ; sous les noms des joueurs de côté, rien, le panneau des enchères y touche les bords de l'écran sur un grand écran. Elles sont le fond de la pièce, dessinées sous tout le reste, et se balancent à peine ;
- pas d'averse : elle a été faite puis retirée à la validation (décision de Romain, 06/12/2026) ; son code, son magasin `weather` et son son de pluie sont dans le commit `d358f2b` de la branche `decor-jungle`, à reprendre de là si on la veut un jour.
- Sans mouvement (`prefers-reduced-motion`) : ni balancement, ni dérive de la lumière, ni saut, ni envol ; le lait change d'un coup.

**Le placement se vérifie** avec `npm run test:objets` (`tests/decor-objets.mjs`) : pour chaque ambiance, chaque moment, la coinche et l'enculette, en 390 × 844, 360 × 640, 1920 × 1080, 1366 × 768, 1536 × 864 et 2560 × 1440, aucun objet (`[data-ambiance-object]`) sous une carte, une place du pli (`[data-trick-spot]`, en développement seulement), un tas de plis (`[data-trick-pile]`, qui porte la place de son joueur : `me`, `left`, `top`, `right` ; sa boîte entière, même vide), un bouton ou un texte, ni hors de l'écran (ce qui entre depuis hors de l'écran, `[data-ambiance-overhang]`, comme les feuilles de la Jungle, est jugé sur ce qui s'en voit) ; deux objets jamais l'un sur l'autre, sauf sur le décor de fond de la pièce (`[data-ambiance-backdrop]`, les feuilles de la Jungle), où les autres feuilles, un fruit ou le perroquet peuvent se poser ; le panneau propre de la vitrine (`[data-showcase-controls]`), posé au-dessus de tout, n'est pas du jeu et n'est pas gardé libre ; aucun tas sous une carte, une place du pli, un bouton ou un texte ; un panneau posé sur la table (`[data-overlay]`) peut cacher un objet entier, jamais à moitié ; les boutons du bandeau et les textes restent dans l'écran, quelle que soit la police des titres de l'ambiance ; et rien ne bouge quand une carte est jouée. Sur PC, rien de ce qui est posé sur le tapis (textes, boutons, cartes) ne croise le filet imprimé (`[data-table-line]` : la couture, le filet d'un tapis de bar, celui du casino), droit ou arrondi : une table aux coins plus ronds doit rentrer ses blocs. `FELTS` essaie des tapis tour à tour, `DUMP=1` liste ce que chaque écran garde libre.

## La coinche qui tape la table

Quand une coinche ou une surcoinche arrive, chaque écran la voit : un poing arrive du côté de celui qui a parlé (bot compris) et frappe la table à côté de sa place ; la surface de la table sursaute ; un tampon « COINCHE ! » s'imprime près du contrat (là où se pose la mise) ; la surcoinche frappe deux fois, plus fort, « SURCOINCHE ! ». Environ une seconde (1,1 s, 1,4 s pour la surcoinche), et rien n'attend la fin : on peut parler, surcoincher, jouer.

- **Le détecteur** (`src/decor/coincheStrikes.ts`, pur, testé) compare deux états successifs du journal de la partie (`wordsState`, `newCalls`) : une coinche ou une surcoinche qu'il n'avait pas vue. Jamais au premier état vu (une partie chargée déjà coinchée), jamais pour une parole qu'un vote a retirée (le journal lu les écarte), jamais quand l'écran rattrape des paroles alors que les cartes se jouent déjà (un appareil qui se reconnecte), jamais dans une partie terminée. Aucune écriture : tout vient des paroles déjà au journal.
- **Le branchement** : `useCoincheStrikes` (`src/composables/`) regarde l'état de la table dans `GameTable.vue` et `GameTablePc.vue` et joue la frappe du côté de celui qui a parlé ; un onglet en arrière-plan ne joue rien, et prend ce qu'il trouve à son retour pour déjà vu. Le magasin `strike` (`src/stores/strike.ts`) tient la frappe en cours (`current`), qui s'efface seule ; il ne joue rien tant que `live` est faux : l'app l'allume (`App.vue`), la vitrine aussi. Chacun des quatre écrans voit la coinche arriver par l'écoute de la partie, celle d'un bot comprise.
- **Le dessin** : `CoincheStrike.vue` (le poing, une image faite avec ChatGPT, un poing vu de dessus sortant d'une manche de pull côtelée, sous l'ombre dessinée par l'app ; l'onde du coup, le tampon), posé dans `TableSurface` au-dessus des objets et sous les cartes, sans capter un clic ; `TableSurface` fait sursauter **sa seule surface** (`data-table-surface`), par une transformation, jamais une mise en page : la main, les boutons, le panneau d'enchères et les bandeaux ne bougent pas d'un pixel. Sur téléphone, la surface gonfle un peu en sautant pour qu'aucun bord ne découvre le fond.
- **Où et quand** (`src/decor/strike.ts`, pur, testé) : les instants d'impact (`impactsOf`) et la durée (`durationOf`), partagés par l'image et le son ; le point d'impact (`fistImpact`), à côté de la place de celui qui frappe (vers le milieu à côté de la mienne, vers le tapis sous celle de mon partenaire, au-dessus de celles des côtés, dont le nom est dessous) ; le bord d'où vient le poing (`approachFrom`, le plus proche) ; le centre du tampon (`stampCenter`, près du contrat, toujours entier sur la table).
- **La réaction de l'ambiance** : les objets du kit reçoivent la frappe (`strike`) ; au Poker, les jetons sautent, pile après pile, les plus hauts plus haut ; au Foyer, les demis tanguent et leur mousse déborde, le plus proche du poing d'abord ; à la Jungle, le perroquet s'envole et les noix de coco sautent ; le Classique n'a que le sursaut et le tampon.
- **Moins d'animations demandé** (`prefers-reduced-motion`) : ni poing, ni onde, ni sursaut, ni réaction ; le tampon apparaît et s'efface en fondu.
- Chaque mouvement est une animation Web dont l'identifiant commence par `strike` : une capture peut les arrêter toutes à l'impact.

## Les sons (`src/sound/`)

Un coup par ambiance, joué à chaque impact du poing (deux fois, plus fort, à la surcoinche), qui mêle le poing sur la table et le bruit de l'ambiance (les jetons au Poker, les demis qui trinquent au Foyer, un bip de borne à l'Arcade, le cri du perroquet à la Jungle) ; une boucle d'ambiance discrète (un murmure de salle en Classique, une salle de casino, un bar, une salle d'arcade, la forêt tropicale) ; et les petits sons propres d'une ambiance (`cues`), joués une fois quand sa table réagit au jeu : la vie perdue du monstre de l'Arcade (`cue('life')`, avec les coups : l'interrupteur « Coups » les coupe aussi). Les fichiers sont dans `public/sounds/`, chacun de moins de 100 ko, tous dans le domaine public (CC0), avec leur source dans `public/sounds/LICENCE.md`.

- **Le catalogue** (`sounds.ts`, pur, testé) : les fichiers de chaque ambiance (`SOUNDS` ; aucune autre ambiance n'a de son), et les deux interrupteurs de l'appareil, « Coups » (activé par défaut) et « Ambiance » (coupé par défaut), retenus dans `localStorage` (`coinche.sons`), jamais partagés avec la table (`readSoundSettings`).
- **Le gestionnaire** (`soundManager.ts`, testé avec un faux contexte audio) : rien avant le premier geste sur la page (ni contexte audio, ni fichier chargé) ; chaque fichier chargé quand il sert pour la première fois ; la boucle à un volume bas fixé (`AMBIANCE_VOLUME`), sans curseur ; tout en pause quand l'onglet passe en arrière-plan.
- **Le magasin** `sound` (`src/stores/sound.ts`) : les interrupteurs, et le gestionnaire, qui suit l'ambiance affichée ; rien n'est installé avant `start()`, qu'appellent l'app (`App.vue`) et la vitrine. Les interrupteurs se règlent dans le panneau du décor, sous « Sur cet appareil ».

## La vitrine de développement (`src/showcase/`)

La vraie table, téléphone et PC, avec une partie figée et un décor choisi, **sans base de données** : la vitrine remplit elle-même les magasins (`session` ou `enculette`, et `decor`) avant de monter les écrans, qui ne savent pas qu'ils sont en vitrine. Elle n'existe qu'en développement : `main.ts` ne la charge (import dynamique) que si `import.meta.env.DEV` et que l'adresse porte `?vitrine=` ; le site construit (`dist/`) ne la contient pas. Elle ne s'ouvre qu'en **mode émulateur** : avec les clés du vrai projet (`.env.local`), un écran qui lit en passant (les noms des joueurs, au salon) atteindrait la vraie base ; elle affiche alors comment la lancer.

**L'ouvrir** : `npm run dev:emu` (aucun émulateur n'a besoin de tourner), puis `http://localhost:5173/coinche/?vitrine=<ambiance>&moment=<moment>`, par exemple :

- `?vitrine=classic&moment=play` : le jeu de la carte ;
- `?vitrine=classic&moment=coinche&felt=green&back=red-lattice` : un tapis et un dos précis ;
- `?vitrine=poker&moment=play&deck=presidentiel` : un jeu de cartes ;
- `?vitrine=classic&moment=play&edge=oak` : un bord ;
- `?vitrine=classic&moment=deal-end&players=3` : l'enculette ;
- `?vitrine=catalogue` : tous les tapis, tous les bords (un coin de table, à l'épaisseur du téléphone et du PC) et tous les dos d'un coup, les dos à la taille du téléphone, couchés et en grand, et le dos au nom de la table avec d'autres noms, et sans.

| Paramètre | Valeurs |
| --- | --- |
| `vitrine` | l'ambiance (un identifiant inconnu montre le Classique), ou `catalogue` |
| `moment` | `lobby` (le salon), `bidding` (les enchères, à moi de parler), `play` (le jeu de la carte, un pli à moitié posé, à moi de jouer), `coinche` (mon contrat coinché, à moi de répondre), `deal-end` (la fin de donne), `game-end` (la fin de partie) ; `play` par défaut |
| `felt`, `edge`, `deck`, `back` | un tapis, un bord, un jeu, un dos du catalogue |
| `players` | `3` pour la table de l'enculette, qui n'a ni enchères ni coinche (`lobby`, `play`, `deal-end`, `game-end`) |
| `then` | joue un changement 1,5 s après l'ouverture : `next-card` (je joue une carte), `gather` (la dernière carte d'un pli, pris par Viv, puis le pli qui file vers notre tas), `coinche`, `surcoinche`, `deal-end` (la dernière carte et le décompte), `fall` (la même, sur un contrat de 140 qui chute), `next-deal` (la donne suivante), `game-end` (la dernière carte de la partie) ; le moment est alors celui d'avant le changement. L'enculette ne joue que `game-end` |
| `strike` | `coinche` ou `surcoinche` : rejoue la frappe sur la table 1,5 s après l'ouverture, sans rien changer à la partie |
| `tricks` | `0` à `7` : le jeu de la carte arrêté au début d'un pli, ce nombre de plis ramassés (les tas en début, milieu et fin de donne), à la coinche et à l'enculette |
| `as` | un joueur de la coinche (`viv`, `benel`, `roux`) : la table vue de son siège, avec sa main (les tas devant mon partenaire ou un adversaire) |

La vitrine allume la frappe de la coinche et les sons. **Au moment `coinche`, sur PC**, un petit panneau de la vitrine, dans le coin bas droit de la pièce, hors de la table, rejoue la frappe à la demande (« Coinche ! », « Surcoinche ! »), avec le son, et porte les deux interrupteurs « Coups » et « Ambiance » (ceux du panneau du décor). Le navigateur ne joue un son qu'après un premier geste sur la page : un clic sur le panneau suffit.

Les parties figées (`src/showcase/scenes.ts`, testées) se construisent avec le moteur du jeu : les enchères et les cartes y sont validées comme à une vraie table, les plis et le décompte calculés. On les voit depuis le siège de Romain, avec Viv en face, à une table nommée `potes`, sous le code `VITR` (qu'aucune vraie partie ne peut porter : les codes n'ont ni I ni O). Les boutons qui écriraient en base ne mènent nulle part. Une table figée vit comme une vraie : le rappel « à toi de jouer » clignote au bout de vingt secondes.

## Les captures (`tests/vitrine.mjs`)

`npm run test:vitrine` capture chaque moment de la coinche et de l'enculette, en 390 × 844 et en 1920 × 1080 : `<ambiance>-<moment>-<tel|pc>.png`, `<ambiance>-enculette-<moment>-…`. Pas d'émulateur ; le script lance le serveur de développement, en mode émulateur, si aucun ne répond sur le port 5173.

- `OUT_DIR` : le dossier des captures (`captures/` par défaut) ;
- `AMBIANCES` : les ambiances, séparées par des virgules (`classic` par défaut) ;
- `FELTS`, `EDGES`, `BACKS` : des tapis, des bords et des dos, séparés par des virgules, capturés tour à tour (`FELT`, `EDGE`, `BACK` : un seul) ; ils s'ajoutent au nom du fichier après l'ambiance (`classic-burgundy-play-tel.png`, `classic-green-oak-play-pc.png`) ;
- `PHONE_RIM` : le rail du téléphone à cette épaisseur, en pixels, au lieu de la sienne (un choix à peser ; `-rim<N>` dans le nom) ;
- `PANEL=1` : le panneau du décor ouvert sur chaque table (`…-panel-<taille>.png`) ;
- `MOMENTS`, `TABLES` (`coinche`, `enculette`), `SIZES` (`tel`, `pc`, et `tel360`, le téléphone à 360 × 740, pris seulement quand on le nomme) : ne garder que ceux-là ;
- `CATALOGUE=1` ajoute la page du catalogue (`catalogue-<tel|pc>.png`, la page entière, les 32 cartes de chaque jeu en images comprises), `CATALOGUE=only` la prend seule ;
- `TRICKS=1,4,7` reprend le jeu de la carte au début de chacun de ces plis (`…-play-t4-<taille>.png`), `AS=viv` voit la coinche depuis ce siège (`<décor>-as-viv-…`) ;
- `STRIKES=coinche,surcoinche` ajoute la frappe arrêtée juste après son impact (le second, pour la surcoinche) : `<ambiance>-<coinche|surcoinche>-impact-<tel|pc>.png` ; toutes les animations de la page sont arrêtées, celles de la frappe à cet instant, les autres à leur début : la capture est la même à chaque passage.

Avant chaque capture, le script attend toutes les images du décor (les `<img>`, et les fonds CSS et les `<image>` SVG, décodés une fois de plus), puis fait repeindre toute la page : Chromium ne sait une image opaque qu'une fois décodée, et peint ou non la couleur dessous selon le cas, ce qui change les pixels adoucis d'un bord arrondi (le rail, les coins du tapis) d'un passage à l'autre. Les animations sans fin (la fumée du cendrier) sont arrêtées à leur début avant chaque capture : leur phase dépendrait sinon du temps de chargement de la page. Les captures sont **déterministes** : deux passages sur le même code donnent les mêmes fichiers. Pour prouver qu'un changement ne touche pas au rendu, capturer avant et après, puis comparer les `sha256sum` des deux dossiers. La version en ligne se compare de même avec `npm run test:apercu` (émulateur, `npm run seed:stats`, `npm run dev:emu`), dont les captures de « Toutes les parties » sont stables d'un passage à l'autre, sauf Parties ; la partie en cours, tirée au hasard, change toujours.

**Les vidéos** des mouvements : `npm run test:videos` (`tests/decor-videos.mjs`) enregistre en WebM, sur téléphone et PC, la coinche et la surcoinche qui tapent la table dans chaque ambiance (`classic-coinche`, `poker-surcoinche`…, vues arriver par le détecteur de la table), le pot qui glisse (`poker-deal-end`), le demi qui baisse entre deux donnes (`foyer-next-deal`), le demi du preneur vidé à la chute (`foyer-fall`), la tournée des perdants (`foyer-game-end`, `foyer-enculette-game-end`), le pli qui file vers son tas (`classic-gather`, `foyer-gather`), à la Jungle le perroquet à la coinche (`jungle-coinche`, `jungle-surcoinche`), le lait qui baisse (`jungle-next-deal`), la noix vidée à la chute (`jungle-fall`) et la fin de partie (`jungle-game-end`, `jungle-enculette-game-end`) ; `OUT_DIR`, `CLIPS`, `SIZES`, et `REDUCED=1` pour les voir comme un appareil qui demande moins d'animations (fichiers en `-reduit`).

**La stabilité aux clics** de la table se rejoue sur la vitrine avec le script du skill `frontend-interaction-stability`, sur `tests/stabilite-vitrine-tel.json` et `tests/stabilite-vitrine-pc.json` (dernier pli, historique des enchères, bulle du blitz au salon, enculette, et la frappe de la coinche et de la surcoinche, mesurée pendant qu'elle joue : sur PC par les boutons de la vitrine, sur téléphone par `strike=`), en Classique, au Poker, au Foyer, à l'Arcade et à la Jungle, et le choix de l'Arcade et de la Jungle dans le panneau : rien ne doit bouger. `npm run test:objets` vérifie en plus, image après image pendant chaque frappe, que rien hors de la surface de la table ne bouge d'un pixel, et que la surface, elle, sursaute.
