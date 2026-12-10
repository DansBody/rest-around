#!/bin/bash
# Comic panels v2 in the picked style: I (Y2K streetwear illustration) — style refs I01 / I05 from style_refs/raw.
# Colour tells the story: the painful past is loud and hot, the Order's present is drained silver-blue, waking is matcha.
cd "$(dirname "$0")"
G=~/.claude/skills/gpt-image-bridge/bin/gpt-image-2
R=$(cd ../../.. && pwd); S="$R/design/prologue/style_refs/raw"
LINE="$R/design/characters/citizens_v1/lineup_v2_street.png"; MACH="$R/proto/prologue/shots/machine.jpg"; LOOK1="$R/proto/prologue/shots/look1.jpg"
STYLE="Y2K streetwear comic illustration in the manner of the attached STYLE reference images (bold confident brush-ink linework with thick-thin variation, flat colour fills with minimal shading, graphic poster-like backgrounds: solid colour fields, starburst shapes, halftone dots, print grain; oversized baggy streetwear and chunky sneakers, cool attitude). Characters are stylish chibi-ish humans about 4.5 heads tall with big rounded heads, with the proportions and outfits of the attached CHARACTER reference. The ruling AI is called the Order; its symbol is a plain circle with one short horizontal bar inside. No text, no letters, no logos, no speech bubbles, no panel borders: one full-bleed illustration."
HOT="Palette: hot, saturated and clashing — blood red, orange, acid magenta with deep teal shadows; it feels loud and painful."
COLD="Palette: drained cool monochrome — pale silver-grey, slate blue, ice blue and white with black ink; only the Order's holograms glow a faint cyan; no warm colour anywhere."
gen() { local n=$1 s=$2 p=$3; shift 3; local refs=(); for r in "$@"; do refs+=(--ref "$r"); done
  [ -f "$n.png" ] && return; "$G" "$STYLE $p" "$(pwd)/$n.png" --size "$s" "${refs[@]}" > "$n.log" 2>&1 && echo "done $n" || echo "FAIL $n"; }
lane1() {
gen p1_2 1024x1536 "Palette: hot red and orange crowd and rain, but the screen tower in the sky glows cool clean white with a faint cyan halo — the first cold colour. Scene: seen from behind and below, a desperate crowd raising their hands and phones toward a gigantic smooth white screen tower in a city plaza; on the screen glows the Order's symbol. Vast scale, speed lines radiating from the screen, rain." "$S/I05.jpg" "$S/I01.jpg" "$LINE"
gen p1_4 1536x1024 "$COLD Scene: a long row of identical sleek black vending machines with simple faces on their top panels in a spotless white arcade, symmetrical one-point perspective, a slim robotic arm places identical white lidded cups in perfect alignment. Sterile, orderly, quiet." "$S/I01.jpg" "$MACH"
}
lane2() {
sleep 40
gen p1_3 1024x1024 "Palette: cool white, ice blue and faint cyan on black. Scene: extreme close-up of the AI: the Order's symbol (a plain circle with one short horizontal bar inside) glowing softly on a curved white panel like a calm face, scanlines and soft starburst rays behind; serene and gentle. Centered composition (it will be cropped into a circle)." "$S/I01.jpg"
}
lane1 & lane2 & wait; echo ALL DONE
