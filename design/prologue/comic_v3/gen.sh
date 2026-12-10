#!/bin/bash
# Prologue comic v3 (2026-12-09): the whole story, beginning to end, in the user's picked style
# (style_test/i07/i07_mix.png: detailed streetwear clothes, simplified head, clean background) — KEPT SIMPLE.
# Colour carries the story: the past = black + paper + hot orange; the Order's present = black + paper + grey only;
# after waking = matcha green on the drink and what it touches.
cd "$(dirname "$0")"
G=~/.claude/skills/gpt-image-bridge/bin/gpt-image-2
SREF="$(cd .. && pwd)/style_test/i07/i07_mix.png"; CHAR="$(pwd)/chars.png"
STYLE="One comic panel drawn in the style of the attached STYLE reference (the barista drawing): confident black ink outlines with slight hand-drawn weight variation, big flat solid black clothing masses with only a few white fold strokes, a couple of small halftone dot patches, minimal manga shorthand faces (one or two round dot eyes, a tiny mouth line), hair as one bold black shape, off-white grainy paper. KEEP IT SIMPLE: very few lines, no gradients, no soft shading, no rendered lighting, no texture inside shapes. Backgrounds are only suggested with a handful of clean lines and lots of empty paper, never a busy detailed scene. Clothes and sneakers may keep a little streetwear detail; faces and backgrounds stay minimal. People are slim fashion-illustration figures in oversized streetwear. No text, no letters, no numbers, no logos, no speech bubbles, no panel borders: one single illustration."
PAST="Colours: only ink black, off-white paper and ONE accent, hot orange, used for the burning sky and glow. Nothing else."
NOW="Colours: ONLY ink black, off-white paper and flat light grey. No other colour at all: the world has been drained."
AWAKE="Colours: ink black, off-white paper and flat light grey, plus matcha green ONLY on the matcha drink and on what it touches. Nothing else."
ORDER="The ruling AI is called the Order; its symbol is a plain circle with one short horizontal bar inside."
TECH="THE TECHNICIAN (the player) is never seen from the front: only from behind or just the hands; black cap worn low, oversized black work jacket with one thin light stripe across the back, wide black cargo pants, a tool belt, black work gloves, chunky white sneakers, as on the attached CHARACTER sheet."
MATE="THE COWORKER: a lanky young technician in the same black work jacket and a light grey bucket hat, shorthand face, as on the attached CHARACTER sheet."
gen() { local n=$1 s=$2 p=$3; shift 3; [ -f "$n.png" ] && return
  for t in 1 2; do "$G" "$p" "$(pwd)/$n.png" --size "$s" "$@" > "$n.log" 2>&1 && { echo "done $n"; return; }; sleep 70; done; echo "FAIL $n"; }
panel() { local n=$1 s=$2 pal=$3 p=$4; gen "$n" "$s" "$STYLE $pal $ORDER $TECH $MATE Scene: $p" --ref "$SREF" --ref "$CHAR"; }
# crowd panels without our two (long ago / the city at large): style ref only, and say so
crowd() { local n=$1 s=$2 pal=$3 p=$4; gen "$n" "$s" "$STYLE $pal $ORDER Do NOT draw any technicians in black work jackets: these are ordinary people. Scene: $p" --ref "$SREF"; }

# 1. a character sheet first, so every panel draws the same two people
gen chars 1536x1024 "Character sheet in the style of the attached drawing (black ink, flat black masses, few lines, shorthand faces, off-white grainy paper, lots of empty space; only black, off-white and light grey). Two characters standing side by side, full body, plain paper background, no text: LEFT, the technician, seen from BEHIND only (face never shown): black cap worn low, oversized black work jacket with one thin light stripe across the back, wide black cargo pants, a tool belt with a few tools, black work gloves, chunky white sneakers. RIGHT, his coworker, front three-quarter view: a lanky young technician in the same black work jacket and wide pants, a light grey bucket hat, messy black hair, a calm blank shorthand face, chunky white sneakers. Keep both very simple." --ref "$SREF"
[ -f chars.png ] || { echo "no character sheet"; exit 1; }

lane1() {
crowd p1a 1536x1024 "$PAST" "Long ago: a crowded old city street under a burning orange sky, ordinary people in loose everyday clothes of many kinds hurrying and bumping, one person in the middle holding their head in pain, another crying; simple shapes, a few buildings as outlines."
crowd p1d 1536x1024 "$PAST" "A long tidy row of identical tall black vending machines with the Order's symbol on top, each person in a queue receiving the same plain white lidded cup; the orange glow is fading behind them."
panel p2c 1024x1536 "$NOW" "Front view, waist up: a calm citizen in an oversized grey hoodie drinking from a plain white lidded cup through a straw, eyes completely blank dots, no expression, plain empty background."
panel p3c 1024x1024 "$NOW" "Close-up, straight on: a plain square metal maintenance hatch on the side of a vending machine fills the middle of the frame, its edges at roughly 18% and 82% of the width and height, with one round screw head at each of its four corners; a black-gloved hand holding a screwdriver comes in from the bottom right edge."
panel reflect 1024x1536 "$AWAKE" "Close-up of the dark glass front of a dead vending machine; in the glass, a faint blurred reflection of the technician's silhouette (no face), and in front of the glass a black-gloved hand holds up a cup of frothy matcha, bright matcha green, the only colour."
panel p6c 1024x1536 "$AWAKE" "Close-up: the coworker sipping a cup of matcha, his round dot eyes suddenly wide open in surprise for the first time, a few tiny matcha green sparkles around his face; the matcha is the only colour."
panel p7c 1536x1024 "$AWAKE" "The technician and the coworker, small figures seen from behind, running into a narrow gap between two tall blank buildings, each holding a cup of matcha green; lots of empty paper."
panel p8c 1024x1024 "$AWAKE" "The technician seen from behind pulling a rusty metal shutter half way up with both hands, the coworker beside him holding his matcha; under the shutter, an empty little shop counter; a small matcha green mark painted on the shutter."
}
lane2() {
sleep 50
crowd p1b 1024x1024 "$PAST" "Seen from behind: a crowd of people raising their hands toward a gigantic smooth white screen tower in the distance with the Order's symbol on it; orange sky behind; pleading."
crowd p2a 1536x1024 "$NOW" "The present: a clean quiet near-future street with a maglev rail line drawn in a few lines; identical calm citizens in oversized grey clothes all walking the same direction in a neat line, each holding the same plain white lidded cup; lots of empty space."
panel p3a 1536x1024 "$NOW" "Night: the technician seen from behind, half inside the open side of a tall vending machine, a small headlamp beam, a few tools scattered on the ground; a dark empty street around him drawn with a few lines."
panel p4b 1024x1024 "$NOW" "Close-up straight on: the square maintenance hatch of the vending machine has sprung open; inside, a clear tank of fine grey-green powder labelled with nothing, a big milk tank, and a small unlit cartridge slot; simple shapes."
panel p6a 1536x1024 "$AWAKE" "Dawn after the outage: the coworker sitting on an overturned crate next to a dead vending machine, staring at nothing, holding an empty plain white cup; everything grey."
panel p6d 1536x1024 "$AWAKE" "Seen from behind: the technician and the coworker sitting side by side on the crate, both holding cups of matcha green, a small relaxed moment; the coworker's bucket hat tilted; lots of empty paper."
panel p8a 1536x1024 "$AWAKE" "An empty lot between tall blank buildings with a few weeds; a tiny old abandoned stall with a rolled-down metal shutter; the technician and the coworker, seen from behind, standing and looking at it, cups of matcha in their hands."
}
lane3() {
sleep 100
panel p1c 1024x1536 "$PAST" "Close-up of the top of a gigantic smooth white screen tower: a huge calm glowing Order symbol (a circle with one short horizontal bar) fills the screen, the orange sky around it."
panel p2b 1536x1024 "$NOW" "Close-up: a citizen's wrist with a thin band held up to a black vending machine's scan window, a plain white lidded cup sliding out of the slot below; simple shapes."
panel p3b 1536x1024 "$NOW" "Early morning: in the background a neat queue of citizens getting their white cups from a vending machine and a simple round street clock whose hands point to six o'clock; in the foreground the technician, seen from behind, still crouched working at an open machine, missing it."
panel p4c 1536x1024 "$NOW" "Close-up: a black-gloved hand pulling a plain long cleaning brush out of an open metal toolbox full of simple tools; no whisk anywhere."
panel p6b 1024x1536 "$AWAKE" "Close-up: two black-gloved hands holding out a clear cup of frothy matcha latte, bright matcha green, toward the viewer; plain background."
panel p7a 1536x1024 "$AWAKE" "A round security drone with a single lens hovering over the empty street, turning toward two small figures below, a pale grey scan beam sweeping across the ground; the figures hold cups of matcha green."
panel p7b 1536x1024 "$AWAKE" "Close-up of the technician (from the side and behind, face hidden by the cap brim) and the coworker pulling black maintenance goggles down over their eyes; a pale grey scan beam passes across them; a cup of matcha green in a hand."
panel p8b 1536x1024 "$AWAKE" "Close-up of an old rusty rolled-down metal shutter; somebody painted a small hand-drawn mark on it: a simple matcha green leaf inside a circle, slightly faded; a gloved hand reaches toward it."
}
if [ "$1" = redo ]; then
  ( crowd p1a 1536x1024 "$PAST" "$(grep -o 'Long ago: [^"]*' "$0" | head -1)"; crowd p1d 1536x1024 "$PAST" "$(grep -o 'A long tidy row[^"]*' "$0" | head -1)" ) &
  ( sleep 50; crowd p1b 1024x1024 "$PAST" "$(grep -o 'Seen from behind: a crowd[^"]*' "$0" | head -1)"; crowd p2a 1536x1024 "$NOW" "$(grep -o 'The present: [^"]*' "$0" | head -1)" ) &
  wait; echo REDO DONE; exit; fi
lane1 & lane2 & lane3 & wait; echo ALL DONE
