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
gen p1_1 1536x1024 "$HOT Scene: decades ago, a chaotic overcrowded city street at night in heavy rain. People in distress: a girl crying into her oversized sleeve, a boy clutching his head, an anxious queue in front of a shuttered food shop, broken flickering signs, smoke. Dramatic low angle." "$S/I05.jpg" "$S/I01.jpg" "$LINE"
gen p2_2 1536x1024 "$COLD Scene: a fashion lookbook spread: five citizens standing in a straight row facing the viewer, identical blank expressions: beanie kid in oversized sweatshirt and leg warmers, tall girl in a long coat with cap, boy in varsity hoodie with a tie, curly-haired grandma with glasses and cardigan, delivery boy in a utility vest with a box backpack and bucket hat. Each wears a thin band on the wrist. Plain flat background with a big pale starburst." "$S/I01.jpg" "$S/I04.jpg" "$LINE"
gen p2_4 1024x1536 "$COLD Scene: close-up of a young citizen in a knit beanie and oversized sweatshirt sipping from a white lidded cup through a straw, eyes completely flat and empty; behind, a line of identical citizens doing the same in lockstep." "$S/I01.jpg" "$S/I03.jpg" "$LOOK1"
}
lane2() {
sleep 40
gen p2_1 1536x1024 "$COLD Scene: a calm, spotless near-future city street in the morning, an elevated maglev train gliding past, holographic signs with the Order's symbol, cube-trimmed hedges in concrete planters, citizens walking in lockstep in the same direction, every one holding the same white cup. High angle, everything aligned and repeated." "$S/I01.jpg" "$S/I03.jpg" "$LINE"
gen p2_3 1024x1024 "$COLD Scene: close-up of a wrist with a slim smart band held up to the scanner of a black vending machine with a simple face on its top panel, a thin beam of light reading it; a white lidded cup slides out of the slot below." "$S/I01.jpg" "$MACH"
}
lane1 & lane2 & wait; echo ALL DONE
