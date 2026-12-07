#!/usr/bin/env bash
# Converts the Jungle's pictures generated with ChatGPT (docs/DECOR.md, "Les images") into
# the WebP files the app serves: public/decor/jungle/ (its cloth, its rail, its objects),
# its back in public/decor/backs/, its thumbnail in public/decor/tiles/. The originals are
# never touched. Called by decor-images.sh; runs alone as well:
#
#   scripts/jungle-images.sh <folder of the Jungle's originals> [<output folder, public/decor>]
#
# Everything is scaled to twice the size it is shown at, for dense screens. The pieces on a
# transparent ground are cut to their outline.
set -euo pipefail

SRC=${1:?usage: scripts/jungle-images.sh <folder of the originals> [<output folder>]}
OUT=${2:-public/decor}
mkdir -p "$OUT"/{jungle,backs,tiles}

ff() { ffmpeg -v error -y "$@"; }
webp() { echo -c:v libwebp -quality "$1" -compression_level 6; }
alpha() { echo -pix_fmt yuva420p; }

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# The madras of the cloth: it already repeats without a seam. Warmed a little, as on
# ChatGPT's style board (a touch of red and yellow, a touch less blue), and shown 640 px
# wide: large checks, as on the board. Scaled to 800 px: its weave is all fine detail,
# which twice the size would only make three times as heavy.
ff -i "$SRC/madras_jungle_seamless_1024.png" \
  -vf "eq=saturation=0.95:brightness=0.01,colorbalance=rm=0.06:gm=0.02:bm=-0.08,scale=800:800:flags=lanczos" \
  $(webp 74) "$OUT/jungle/madras.webp"

# The bamboo rail: three canes across, cut to their band and laid along the side; its
# seam is cross-faded over 48 px with the band rolled by half (no node lies there). A copy
# turned a quarter for the left and right sides.
fade="clip(min(X,W-1-X)/48,0,1)"
ff -i "$SRC/Bandeau horizontal de bambou réaliste.png" -filter_complex \
  "[0:v]crop=1536:341:0:363,format=gbrap,split=3[s0][s1][s2];[s1]crop=iw/2:ih:0:0[sl];[s2]crop=iw/2:ih:iw/2:0[sr];[sr][sl]hstack[rx];[s0][rx]blend=all_expr='A*$fade+B*(1-$fade)',scale=576:128:flags=lanczos,format=rgba" \
  "$tmp/bamboo.png"
ff -i "$tmp/bamboo.png" $(alpha) $(webp 80) "$OUT/jungle/bamboo-x.webp"
ff -i "$tmp/bamboo.png" -vf transpose=1 $(alpha) $(webp 80) "$OUT/jungle/bamboo-y.webp"

# The three leaves leaning in from the edges, their stem at the bottom.
declare -A LEAVES=(
  [monstera]='Feuille de Monstera tropicale isolée.png'
  [palm]='Frond de palmier photoréaliste isolée.png'
  [banana]='Feuille de bananier tropicale brillante.png'
)
for id in "${!LEAVES[@]}"; do
  ff -i "$SRC/${LEAVES[$id]}" -vf "scale=400:600:flags=lanczos" $(alpha) $(webp 78) "$OUT/jungle/leaf-$id.webp"
done

# The empty coconut, cut to its round shell (the app draws its milk), and the straw.
ff -i "$SRC/Demi-noix de coco détaillée.png" -vf "crop=1080:1080:81:106,scale=192:192:flags=lanczos" \
  $(alpha) $(webp 82) "$OUT/jungle/coconut.webp"
ff -i "$SRC/Paille en papier rayée verte et blanche.png" -vf "crop=1190:1196:36:40,scale=192:-2:flags=lanczos" \
  $(alpha) $(webp 82) "$OUT/jungle/straw.webp"

# The parrot at rest and crying, wings open: the same frame, the same perch, laid one on
# the other. A smudge of shade under the open wings' tail, far from the bird, is cleared.
ff -i "$SRC/Ara écarlate sur perchoir de bambou.png" -vf "scale=240:360:flags=lanczos" \
  $(alpha) $(webp 82) "$OUT/jungle/parrot-rest.webp"
ff -i "$SRC/Ara rouge aux ailes déployées sur bambou.png" \
  -vf "format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(gt(X,560)*gt(Y,1340),0,alpha(X,Y))',scale=240:360:flags=lanczos" \
  $(alpha) $(webp 82) "$OUT/jungle/parrot-wings.webp"

# The fruits, three pieces of one picture: the mango, the two halves of the lime, the
# hibiscus.
fruits="$SRC/Mangue, citrons verts et hibiscus tropical.png"
ff -i "$fruits" -vf "crop=392:550:25:210,scale=136:-2:flags=lanczos" $(alpha) $(webp 82) "$OUT/jungle/mango.webp"
ff -i "$fruits" -vf "crop=536:280:423:382,scale=180:-2:flags=lanczos" $(alpha) $(webp 82) "$OUT/jungle/lime.webp"
ff -i "$fruits" -vf "crop=552:544:972:246,scale=160:-2:flags=lanczos" $(alpha) $(webp 82) "$OUT/jungle/hibiscus.webp"

# The painted sign, blank (the app paints the score on it).
ff -i "$SRC/Panneau en bois blanc patiné.png" -vf "crop=1474:764:30:143,scale=360:-2:flags=lanczos" \
  $(alpha) $(webp 80) "$OUT/jungle/sign.webp"

# Its back, full bleed, scaled to the card's proportions like the other backs.
ff -i "$SRC/Motif tropical symétrique en feuilles de monstera.png" -vf "scale=200:288:flags=lanczos" \
  $(webp 80) "$OUT/backs/foliage.webp"

# Its thumbnail in the decor panel, cut to 5:3 like the others.
ff -i "$SRC/Ambiance jungle au coco et hibiscus.png" -vf "crop=1536:922:0:51,scale=400:240:flags=lanczos" \
  $(webp 80) "$OUT/tiles/jungle.webp"

du -b "$OUT"/jungle/* "$OUT"/backs/foliage.webp "$OUT"/tiles/jungle.webp
