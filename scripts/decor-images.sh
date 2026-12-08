#!/usr/bin/env bash
# Converts the decor pictures generated with ChatGPT (docs/DECOR.md, "Les images") into
# the WebP files the app serves from public/decor/, one folder per kind: felts, edges,
# backs, chips, foyer, tiles (the ambiances' thumbnails), strike (the coinche's fist), the
# Jungle's (`jungle-images.sh`); and
# the pictured decks made with ChatGPT into public/cards/<deck>/ (docs/DECOR.md, "Les jeux
# de cartes"). The originals are never touched.
#
#   [JUNGLE=<folder>] scripts/decor-images.sh <folder of the originals> [<output folder, public/decor>] [<cards folder, public/cards>]
#
# Textures (felts, edges) are made to repeat without a visible tile: the large-scale
# changes of light are flattened (the picture minus its blur, taken on the picture tiled
# three by three so that the blur wraps around), then each seam is cross-faded with the
# picture rolled by half along it. A quilted leather keeps its pattern: it is flattened
# only, since its diamonds already repeat exactly. A rail texture has a copy turned a
# quarter for the left and right sides, so that its grain runs along every side.
# Everything is scaled to twice the size it is shown at, for dense screens.
set -euo pipefail

SRC=${1:?usage: scripts/decor-images.sh <folder of the originals> [<output folder>]}
OUT=${2:-public/decor}
CARDS=${3:-public/cards}
mkdir -p "$OUT"/{felts,edges,backs,chips,foyer,tiles,strike} "$CARDS"/canopee

ff() { ffmpeg -v error -y "$@"; }
webp() { echo -c:v libwebp -quality "$1" -compression_level 6; }

# The mean of each plane of a picture, in gbrp order (green, blue, red).
plane_means() {
  ffmpeg -v error -i "$1" -vf "scale=1:1:flags=area,format=gbrp" -f rawvideo - | od -An -tu1 | xargs
}

# A texture made to repeat: flattened, its seams cross-faded (`x`, `y`, `xy` or none),
# scaled to <size> square, then given the filters <extra> if any. Writes a lossless PNG
# for the next steps.
texture() {
  local in=$1 out=$2 size=$3 seams=$4 extra=${5:-}
  read -r g b r < <(plane_means "$in")
  local f="[0:v]format=gbrp,split=2[a][b];"
  f+="[b]split=3[b1][b2][b3];[b1][b2][b3]hstack=3,split=3[r1][r2][r3];"
  f+="[r1][r2][r3]vstack=3,gblur=sigma=150,crop=iw/3:ih/3:iw/3:ih/3[blur];"
  f+="[a][blur]blend=c0_expr='clip(A-B+$g,0,255)':c1_expr='clip(A-B+$b,0,255)':c2_expr='clip(A-B+$r,0,255)'"
  local fade="clip(min(X,W-1-X)/160,0,1)"
  local fadey="clip(min(Y,H-1-Y)/160,0,1)"
  if [[ $seams == *x* ]]; then
    f+=",split=3[s0][s1][s2];[s1]crop=iw/2:ih:0:0[sl];[s2]crop=iw/2:ih:iw/2:0[sr];[sr][sl]hstack[rx];"
    f+="[s0][rx]blend=all_expr='A*$fade+B*(1-$fade)'"
  fi
  if [[ $seams == *y* ]]; then
    f+=",split=3[t0][t1][t2];[t1]crop=iw:ih/2:0:0[tt];[t2]crop=iw:ih/2:0:ih/2[tb];[tb][tt]vstack[ry];"
    f+="[t0][ry]blend=all_expr='A*$fadey+B*(1-$fadey)'"
  fi
  f+=",scale=$size:$size:flags=lanczos${extra:+,$extra},format=rgb24"
  ff -i "$in" -filter_complex "$f" "$out"
}

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# Felts: a tile shown 320 px wide.
declare -A FELTS=(
  [green]='Texture de feutre vert émeraude uniforme.png'
  [burgundy]='Texture feutrée bordeaux uniforme.png'
  [midnight]='Texture de feutre bleu marine profond.png'
  [black-gold]='Feutre noir scintillant de paillettes dorées.png'
)
for id in "${!FELTS[@]}"; do
  texture "$SRC/${FELTS[$id]}" "$tmp/$id.png" 640 xy
  ff -i "$tmp/$id.png" $(webp 78) "$OUT/felts/$id.webp"
done

# The medallion of each bar mat, on a transparent ground, cut to its outer ring.
declare -A MEDALLIONS=(
  [bar-green]=medaillon_coinche_jaune_paille.png
  [bar-burgundy]=medaillon_coinche_dore_chaud.png
  [bar-blue]=medaillon_coinche_blanc_bleute.png
  [bar-black]=medaillon_coinche_or_ancien.png
)
for id in "${!MEDALLIONS[@]}"; do
  ff -i "$SRC/${MEDALLIONS[$id]}" -vf "crop=922:922:51:51,scale=512:512:flags=lanczos" \
    -pix_fmt yuva420p $(webp 82) "$OUT/felts/$id-medallion.webp"
done

# Edges: the rail's tile, and its copy turned a quarter. A leather tile is four diamonds
# wide; a wood or the brass, wide enough for its grain.
declare -A EDGES=(
  [walnut]='Texture de noyer foncé aux veines ondulées.png'
  [oak]='Texture bois de chêne clair homogène.png'
  [black-leather]='Texture matelassée en cuir noir.png'
  [burgundy-leather]='Texture cuir bordeaux capitonné en losanges.png'
)
for id in "${!EDGES[@]}"; do
  case $id in
    # The black leather comes with a green cast: made neutral.
    black-leather) texture "$SRC/${EDGES[$id]}" "$tmp/$id.png" 256 '' 'hue=s=0' ;;
    *leather) texture "$SRC/${EDGES[$id]}" "$tmp/$id.png" 256 '' ;;
    *) texture "$SRC/${EDGES[$id]}" "$tmp/$id.png" 384 x ;;
  esac
  ff -i "$tmp/$id.png" $(webp 80) "$OUT/edges/$id-x.webp"
  ff -i "$tmp/$id.png" -vf transpose=1 $(webp 80) "$OUT/edges/$id-y.webp"
done
# The brass of the brass edge's frame, a thin ring around the felt: one copy.
texture "$SRC/Texture en laiton brossé doré.png" "$tmp/brass.png" 256 x
ff -i "$tmp/brass.png" $(webp 80) "$OUT/edges/brass.webp"

# Backs: full bleed, scaled to the card's proportions (1.44), the size of Marianne's. The
# two lattices keep their drawing: at an opponent's size, the retouched lattice reads as a
# plain pink card.
declare -A BACKS=(
  [art-deco]=dos_coinche_rosace_art_deco.png
  [table-name]=dos_coinche_cartouche_vert.png
  [casino]=dos_coinche_casino_reversible.png
  [coaster]='Médaillon rétro de brasserie française.png'
)
for id in "${!BACKS[@]}"; do
  ff -i "$SRC/${BACKS[$id]}" -vf "scale=200:288:flags=lanczos" $(webp 80) "$OUT/backs/$id.webp"
done
# Chips: the SVGs, kept as they are.
for chip in 10_bleu:10 50_rouge:50 100_noir:100 500_violet:500; do
  cp "$SRC/jetons_club/jeton_${chip%%:*}.svg" "$OUT/chips/${chip##*:}.svg"
done

# The foyer's demi: the full glass laid on the empty one (scaled 1.035, its centre moved
# by 1 px and -12 px, fitted on their outlines), both cut to the same box, so that the
# app lowers the beer by cutting the full glass over the empty one.
box='crop=540:985:350:100,scale=192:-2:flags=lanczos'
ff -i "$SRC/Verre de bière vide avec lacing de mousse.png" -vf "$box" -pix_fmt yuva420p $(webp 82) "$OUT/foyer/beer-empty.webp"
ff -f lavfi -i color=c=black@0:s=1254x1254,format=rgba -i "$SRC/Image ChatGPT 4 déc. 2026, 10_54_12-2.png" \
  -filter_complex "[1]scale=1298:1298:flags=lanczos[f];[0][f]overlay=-21:-34:format=auto,$box" \
  -frames:v 1 -pix_fmt yuva420p $(webp 82) "$OUT/foyer/beer-full.webp"
# The slate, seen in slight perspective in its picture (its top narrower, its front edge
# showing), is straightened once for all: the top face of its frame (corners fitted on its
# outline) is mapped onto a rectangle the size of the old framing, its front edge left out,
# and its four corners rounded alike (52 px), as the top ones are drawn.
slate_corner=52
slate_mask="clip($slate_corner-hypot(max(max(8+$slate_corner-X,X-(821-$slate_corner)),0),max(max(9+$slate_corner-Y,Y-(544-$slate_corner)),0))+0.5,0,1)"
ff -i "$SRC/Image ChatGPT 4 déc. 2026, 10_54_11-1.png" -vf "crop=830:560:212:362,\
perspective=x0=27.1:y0=9:x1=799.2:y1=9:x2=7.4:y2=523:x3=820.2:y3=523:sense=source:interpolation=cubic,\
scale=814:536:flags=lanczos,format=rgba,pad=830:560:8:9:color=black@0,\
geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='alpha(X,Y)*$slate_mask',scale=560:-2:flags=lanczos" \
  -frames:v 1 -pix_fmt yuva420p $(webp 82) "$OUT/foyer/slate.webp"
ff -i "$SRC/Image ChatGPT 4 déc. 2026, 10_54_13-3.png" -vf "crop=784:572:232:370,scale=400:-2:flags=lanczos" \
  -pix_fmt yuva420p $(webp 82) "$OUT/foyer/ashtray.webp"


# The foyer's table: old planks, a tile shown 600 px wide (a plank about 100 px). Its top
# and bottom already meet; its left and right sides are cross-faded over 48 px with the
# picture rolled by half, which keeps the planks' joints in place. A copy turned a quarter
# for the phone's upright table, whose planks run along it.
wood="$SRC/Texture de bois brun vieilli.png"
fade="clip(min(X,W-1-X)/48,0,1)"
ff -i "$wood" -filter_complex "[0:v]format=gbrp,split=3[s0][s1][s2];[s1]crop=iw/2:ih:0:0[sl];[s2]crop=iw/2:ih:iw/2:0[sr];[sr][sl]hstack[rx];[s0][rx]blend=all_expr='A*$fade+B*(1-$fade)',scale=1200:1200:flags=lanczos,format=rgb24" "$tmp/wood.png"
ff -i "$tmp/wood.png" $(webp 76) "$OUT/foyer/wood-x.webp"
ff -i "$tmp/wood.png" -vf transpose=1 $(webp 76) "$OUT/foyer/wood-y.webp"

# The ambiances' thumbnails in the decor panel, cut to 5:3, shown about 200 x 120 px.
declare -A TILES=(
  [classic]='Cartes sur table de poker en feutre vert.png'
  [poker]='Jetons de poker et bouton D sur feutre vert.png'
  [foyer]='Vignette du Foyer.png'
)
for id in "${!TILES[@]}"; do
  ff -i "$SRC/${TILES[$id]}" -vf "crop=1536:922:0:51,scale=400:240:flags=lanczos" $(webp 80) "$OUT/tiles/$id.webp"
done

# The coinche's fist, cut to its outline on its transparent ground, shown about 100 px wide.
ff -i "$SRC/Poing serré réaliste avec manche côtelée.png" -vf "crop=776:1426:110:110,scale=200:-2:flags=lanczos" \
  -pix_fmt yuva420p $(webp 82) "$OUT/strike/fist.webp"

# The Canopée deck (docs/DECOR.md, "Les jeux de cartes"): each card drawn on its own cream
# paper, a thin rounded rule 12 to 17 px from its edge. The rule is painted over with the
# paper on 44 px from each edge, which keeps the margin around the indices (they start
# 65 px in); then the sides are padded with the same paper to the app's proportions (1.44),
# nothing stretched.
CANOPEE="$SRC/canopee_royale_32_cartes"
paper=0xFFEFD2
band="drawbox=x=0:y=0:w=iw:h=44:color=$paper:t=fill,drawbox=x=0:y=ih-44:w=iw:h=44:color=$paper:t=fill"
band+=",drawbox=x=0:y=0:w=44:h=ih:color=$paper:t=fill,drawbox=x=iw-44:y=0:w=44:h=ih:color=$paper:t=fill"
declare -A RANKS=([7]=7 [8]=8 [9]=9 [10]=10 [V]=jack [D]=queen [R]=king [A]=ace)
declare -A SUITS=([pique]=spades [coeur]=hearts [carreau]=diamonds [trefle]=clubs)
for rank in "${!RANKS[@]}"; do
  for suit in "${!SUITS[@]}"; do
    ff -i "$CANOPEE/${rank}_${suit}.png" -vf "$band,pad=1066:1536:21:0:$paper,scale=400:576:flags=lanczos" \
      $(webp 82) "$CARDS/canopee/${RANKS[$rank]}-${SUITS[$suit]}.webp"
  done
done
# Its back, cut to the card (5 px of black around it); the black outside its rounded
# corners (a radius of 105 px) is filled with the cream of its frame, then it is scaled to
# the card's proportions like the other backs.
corner="clip((hypot(max(max(105-X,X-(W-106)),0),max(max(105-Y,Y-(H-106)),0))-101)/4,0,1)"
ff -i "$CANOPEE/Dos de Canopée tropicale royale.png" -vf "crop=1014:1524:5:5,format=rgb24,geq=r='r(X,Y)*(1-$corner)+252*$corner':g='g(X,Y)*(1-$corner)+226*$corner':b='b(X,Y)*(1-$corner)+155*$corner',scale=200:288:flags=lanczos" \
  $(webp 80) "$OUT/backs/canopee.webp"

# The Jungle's pictures, in a folder of their own: by default `jungle/` among the
# originals, or the folder JUNGLE names.
"$(dirname "$0")/jungle-images.sh" "${JUNGLE:-$SRC/jungle}" "$OUT"

du -b "$OUT"/*/* | sort -k2
du -bc "$CARDS"/canopee/* | tail -1
