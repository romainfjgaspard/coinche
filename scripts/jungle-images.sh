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

# The bamboo rail: one cane along each side, cut to its band (its nodes stand a little
# proud of it), which already repeats without a seam, a node every third of it. Shown a
# rail thick; a copy turned a quarter for the left and right sides.
ff -i "$SRC/bambou_144px_raccordable.png" -vf "crop=1536:144:0:440,scale=1024:96:flags=lanczos" \
  $(alpha) $(webp 82) "$OUT/jungle/bamboo-x.webp"
ff -i "$SRC/bambou_144px_raccordable.png" -vf "crop=1536:144:0:440,scale=1024:96:flags=lanczos,transpose=1" \
  $(alpha) $(webp 82) "$OUT/jungle/bamboo-y.webp"

# The rope tying the canes at a corner: the knot of the top left corner, cut where its
# rope ends; the stubs of cane beyond it fade out over the rail's own canes.
ff -i "$SRC/Cadre d’angle en bambou tressé.png" \
  -vf "crop=350:390:30:30,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='alpha(X,Y)*clip((345-X)/20,0,1)*clip((385-Y)/20,0,1)',scale=176:-2:flags=lanczos" \
  $(alpha) $(webp 82) "$OUT/jungle/knot.webp"

# The leaves leaning in from the edges, their stem at the bottom, and the heliconia among
# them.
declare -A LEAVES=(
  [monstera]='Feuille de Monstera tropicale isolée.png'
  [palm]='Frond de palmier photoréaliste isolée.png'
  [banana]='Feuille de bananier tropicale brillante.png'
  [heliconia]='Héliconia tropicale rouge et verte.png'
)
for id in "${!LEAVES[@]}"; do
  ff -i "$SRC/${LEAVES[$id]}" -vf "scale=400:600:flags=lanczos" $(alpha) $(webp 78) "$OUT/jungle/leaf-$id.webp"
done

# The opened coconut, seen in three quarters, its milk and its straw in the picture: cut to
# its outline (692 × 906 from 280, 150), the colour under its transparent ground made the
# shell's green, that scaling does not bleed it into the edge. The app paints its milk in
# the opening (`Coconut.vue`), then the straw over it: the same pixels, cut from the same
# picture along the straw's two edges (x = 848 - 0.461 (y - 236) and 816 - 0.467 (y - 446)
# on the original), down to where it enters the milk.
coconut="$SRC/Noix de coco ouverte et sa paille.png"
coco_box="crop=692:906:280:150"
coco_ground="geq=r='if(lt(alpha(X,Y),1),104,r(X,Y))':g='if(lt(alpha(X,Y),1),134,g(X,Y))':b='if(lt(alpha(X,Y),1),48,b(X,Y))':a='alpha(X,Y)'"
straw_band="between(X+280,848-0.461*(Y+150-236)-2,816-0.467*(Y+150-446)+2)*lte(Y+150,548)"
ff -i "$coconut" -vf "format=rgba,$coco_box,$coco_ground,scale=192:-2:flags=lanczos" \
  $(alpha) $(webp 82) "$OUT/jungle/coconut.webp"
ff -i "$coconut" -vf "format=rgba,$coco_box,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='alpha(X,Y)*$straw_band',scale=192:-2:flags=lanczos" \
  $(alpha) $(webp 82) "$OUT/jungle/straw.webp"

# The fruits and the flower, one picture each, cut to their outline.
ff -i "$SRC/jungle_mangue.png" -vf "crop=603:623:210:201,scale=128:-2:flags=lanczos" $(alpha) $(webp 82) "$OUT/jungle/mango.webp"
ff -i "$SRC/jungle_citrons_verts.png" -vf "crop=719:428:152:297,scale=144:-2:flags=lanczos" $(alpha) $(webp 82) "$OUT/jungle/lime.webp"
ff -i "$SRC/jungle_hibiscus.png" -vf "crop=684:622:169:200,scale=128:-2:flags=lanczos" $(alpha) $(webp 82) "$OUT/jungle/hibiscus.webp"

# The painted sign, blank (the app paints the score on it).
ff -i "$SRC/Panneau en bois blanc patiné.png" -vf "crop=1474:764:30:143,scale=360:-2:flags=lanczos" \
  $(alpha) $(webp 80) "$OUT/jungle/sign.webp"

# Its back, full bleed, scaled to the card's proportions like the other backs.
ff -i "$SRC/Motif tropical symétrique en feuilles de monstera.png" -vf "scale=200:288:flags=lanczos" \
  $(webp 80) "$OUT/backs/foliage.webp"

# Its thumbnail in the decor panel, cut to 5:3 like the others: the table as it is, one
# thick cane a side, lashed with rope at the corners.
ff -i "$SRC/Nature morte tropicale au coco et hibiscus.png" -vf "crop=1536:922:0:51,scale=400:240:flags=lanczos" \
  $(webp 80) "$OUT/tiles/jungle.webp"

du -b "$OUT"/jungle/* "$OUT"/backs/foliage.webp "$OUT"/tiles/jungle.webp
