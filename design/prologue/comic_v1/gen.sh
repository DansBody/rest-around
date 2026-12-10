#!/bin/bash
# Generates the panel art for COMIC_SCRIPT.md pages 1-2 (no text, no borders; type is set in code).
cd "$(dirname "$0")"
G=~/.claude/skills/gpt-image-bridge/bin/gpt-image-2
R=$(cd ../../.. && pwd)
LINE="$R/design/characters/citizens_v1/lineup_v2_street.png"
STREET="$R/proto/prologue/shots/street.jpg"
MACH="$R/proto/prologue/shots/machine.jpg"
LOOK1="$R/proto/prologue/shots/look1.jpg"
STYLE="Black-and-white MANGA panel in a high-fashion manga style: elegant confident G-pen ink lines, flat screentone greys and dot gradients, crisp white highlights, bold solid blacks, cinematic framing. Pure greyscale, absolutely no colour. People are stylish designer-toy chibi humans about 4.5 heads tall (big rounded heads, small calm faces, oversized streetwear, chunky shoes) with the proportions of the attached reference figures. World: near-future city. The ruling AI is called the Order; its symbol is a plain circle with one short horizontal bar inside. IMPORTANT: no text, no letters, no numbers, no speech bubbles, no captions, no panel borders, no frame — one full-bleed illustration only."
gen() { # name size prompt refs...
  local n=$1 s=$2 p=$3; shift 3; local refs=(); for r in "$@"; do refs+=(--ref "$r"); done
  [ -f "$n.png" ] && return
  "$G" "$STYLE Scene: $p" "$(pwd)/$n.png" --size "$s" "${refs[@]}" > "$n.log" 2>&1 && echo "done $n" || echo "FAIL $n"
}
gen p1_1 1536x1024 "Decades ago, a chaotic overcrowded city street at night in heavy rain. People in distress: a girl crying into her sleeve, a man clutching his head, an anxious long queue in front of a shuttered food shop, smoke, flickering broken signs, rain streaks. Low angle, heavy blacks, oppressive mood." "$LINE" &
gen p1_2 1024x1536 "Seen from behind and below: a crowd of people raising their hands and phones toward a gigantic smooth white screen tower in a city plaza. On the screen glows the Order's symbol (a circle with a short horizontal bar). The people are pleading. Vast scale, speed lines radiating from the screen, rain clearing." "$LINE" &
gen p1_3 1024x1024 "Extreme close-up of the AI's face: the Order's symbol (a plain circle with one short horizontal bar inside) glowing softly on a curved white panel, fine scanlines, serene gentle light rays, very minimal and calm, lots of white space." &
gen p1_4 1536x1024 "A long row of identical sleek black vending machines in a spotless white arcade, symmetrical one-point perspective; a slim robotic arm places identical white cups with lids in perfect alignment on a counter. Sterile, orderly, quiet." "$MACH" &
wait
gen p2_1 1536x1024 "Present day morning: a calm spotless near-future city street, an elevated maglev train gliding past, holographic signs, cube-trimmed hedges in concrete planters, citizens walking in lockstep in the same direction, every one holding the same white cup. High angle, everything aligned and repeated." "$STREET" "$LINE" &
gen p2_2 1536x1024 "Fashion lookbook spread: five citizens standing in a straight row facing the viewer on a plain studio backdrop, identical calm blank expressions: beanie kid in oversized sweatshirt and leg warmers, tall girl in a long coat with cap, boy in varsity hoodie with a tie, grandma with curly hair, glasses and cardigan, delivery boy in a utility vest with a box backpack and bucket hat. Each wears a thin band on the wrist. Editorial fashion poses but stiff and uniform." "$LINE" &
gen p2_3 1024x1024 "Close-up product-shot framing: a wrist with a slim smart band held up to the scanner of a black vending machine, a thin beam of light reading it, below it a white cup with a lid slides out of the dispensing slot." "$MACH" &
gen p2_4 1024x1536 "Close-up portrait: a young citizen in a knit beanie and oversized sweatshirt sipping from a white cup through a straw, eyes completely flat and empty, no emotion at all; behind them, a blurred line of identical citizens doing the same." "$LOOK1" &
wait
echo ALL DONE
