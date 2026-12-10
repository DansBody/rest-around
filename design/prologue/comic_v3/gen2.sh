#!/bin/bash
# v3 fixes (2026-12-09 review): a believable cleaning brush (was a toilet brush), the whisk bowl for the ink-style
# first-person whisk, a reflection that faces us (was the back), and the coworker as a woman for players who pick 男.
cd "$(dirname "$0")"
source <(sed -n '/^G=/,/^panel()/p' gen.sh)   # STYLE, palettes, gen(), panel()
BRUSH="$(pwd)/brush.png"
BRUSHD="a technician's nozzle-cleaning brush: a short slim black handle and a round dense bundle of very fine pale bristles flaring out at the tip like a shaving brush, hand sized"
redraw() { local n=$1 s=$2; gen "${n}_f" "$s" "Redraw the FIRST attached image exactly: same composition, same framing, same poses, same background, same ink style and the same colours. Change ONE thing: the coworker (the person in the light grey bucket hat) is now the young woman from the attached CHARACTER sheet, with her face and hair. The technician in the black cap stays exactly as he is. No text." --ref "$(pwd)/$n.png" --ref "$(pwd)/chars_f.png" --ref "$SREF"; }
lane1() {
gen brush 1024x1024 "$STYLE $NOW Object study, nothing else: $BRUSHD, lying diagonally on plain off-white paper, drawn in a few clean ink lines with flat light grey bristles. Lots of empty paper."
gen p4c 1536x1024 "$STYLE $NOW $TECH Scene: Close-up: a black-gloved hand lifting $BRUSHD (exactly like the attached BRUSH image) out of an open metal toolbox; in the toolbox also a small round stainless steel parts bowl and a few simple tools; no whisk anywhere." --ref "$SREF" --ref "$BRUSH"
gen bowl 1024x1024 "$STYLE $AWAKE Top-down first-person view straight down: a small round stainless steel parts bowl fills most of the frame, sitting on the open lid of a metal toolbox; in the bowl, water with matcha powder not yet mixed: a smooth flat matcha green surface with a few darker powder clumps floating; a couple of screws beside it. The bowl's rim is a clean circle centred in the frame. Nothing else." --ref "$SREF"
panel reflect 1024x1536 "$AWAKE" "The dark glass front of a dead vending machine, seen straight on. In the glass, the technician's reflection FACING US: a soft blurred dark silhouette of the front of the body, black cap, tool belt, the face completely hidden behind a bright white glare streak across the glass. In front of the glass, the technician's own black-gloved hand (first person, from the bottom of the frame) holds up the small round metal bowl of frothy matcha, bright matcha green, the only colour."
}
lane2() {
sleep 30
gen chars_f 1536x1024 "Redraw the attached character sheet exactly (same style, same layout, same technician on the left seen from behind), but the coworker on the right is now a young woman: shoulder-length black hair under the same light grey bucket hat, a calm blank shorthand face, the same oversized black work jacket, wide black cargo pants and chunky white sneakers. Keep both very simple. No text." --ref "$(pwd)/chars.png"
[ -f chars_f.png ] || { echo "no chars_f"; return; }
redraw p6a 1536x1024; redraw p6c 1024x1536; redraw p6d 1536x1024; redraw p7a 1536x1024
}
lane3() {
sleep 60; for i in $(seq 90); do [ -f chars_f.png ] && break; sleep 20; done; [ -f chars_f.png ] || return
redraw p7b 1536x1024; redraw p7c 1536x1024; redraw p8a 1536x1024; redraw p8c 1024x1024
}
lane1 & lane2 & lane3 & wait; echo ALL DONE
