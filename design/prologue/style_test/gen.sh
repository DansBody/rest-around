#!/bin/bash
# One prologue panel (comic page 2, panel 4) in four candidate art styles, for the user to pick from.
cd "$(dirname "$0")"
G=~/.claude/skills/gpt-image-bridge/bin/gpt-image-2
R=$(cd ../../.. && pwd)
LOOK1="$R/proto/prologue/shots/look1.jpg"; LINE="$R/design/characters/citizens_v1/lineup_v2_street.png"
SCENE="Comic panel, portrait framing. A young citizen in a knit beanie and an oversized grey sweatshirt (exactly the character in the first reference image: designer-toy proportions about 4.5 heads, big rounded head) sips from a white lidded cup through a straw, eyes completely flat and empty, no emotion. Behind them on a clean near-future city sidewalk, a line of identical citizens does exactly the same thing in lockstep; an elevated maglev rail and a floating hologram sign with a plain circle-with-a-bar symbol. Morning. No text, no letters, no speech bubbles, no panel border."
gen() { [ -f "$1.png" ] || "$G" "$2 $SCENE" "$(pwd)/$1.png" --size 1024x1536 --ref "$LOOK1" --ref "$LINE" > "$1.log" 2>&1 && echo "done $1" || echo "FAIL $1"; }
gen A_3d_toy "STYLE: a cinematic 3D render of matte vinyl designer-toy figures (Pop Mart / art-toy look, soft subsurface skin, felt-like fabric), shot like a still from a stylish animated film, soft overcast light, shallow depth of field, palette almost monochrome cool greys with off-white, very slight blue."
gen B_webtoon "STYLE: Korean full-colour webtoon panel, clean thin lineart, soft cel shading with gentle gradients, polished digital colouring, but the palette is deliberately drained: cool greys, pale slate blue, off-white, no warm colours."
gen C_flat "STYLE: bold flat graphic illustration like a streetwear poster: flat vector shapes, chunky silhouettes, no outlines or very few, limited palette of slate grey, warm off-white and ink black, risograph grain and halftone dot texture, strong graphic composition with big negative space."
gen D_anime "STYLE: high-end anime film key art, painterly backgrounds, cinematic cold morning light with soft bloom and atmospheric haze, detailed but desaturated (cool grey-blue grade), the figures keep their chibi designer-toy proportions."
wait; echo ALL DONE
