#!/bin/bash
# Page 1 (很久以前) redrawn in the grammar of style_refs/raw/J07: sketchy pencil-and-ink, painterly textured colour,
# one light source colouring everything (fire orange vs night teal; the Order's screen = cold white-cyan), embers,
# light streaks; close-ups first, the wide reveal last.
cd "$(dirname "$0")"
G=~/.claude/skills/gpt-image-bridge/bin/gpt-image-2
R=$(cd ../../.. && pwd); J="$R/design/prologue/style_refs/raw/J07.jpg"; LINE="$R/design/characters/citizens_v1/lineup_v2_street.png"
STYLE="Comic panel in the manner of the attached STYLE reference (the multi-panel page): loose sketchy pencil-and-ink linework with visible construction lines, painterly textured digital gouache colour, cinematic lighting where ONE light source colours everything, strong rim light, glowing ember particles and horizontal light streaks, atmospheric depth, like keyframes from an indie animated film. Palette: deep teal-navy night shadows against hot orange-red firelight. People are chibi-ish humans about 4.5 heads tall with big rounded heads and oversized streetwear, like the attached CHARACTER reference. The ruling AI is called the Order; its symbol is a plain circle with one short horizontal bar inside. No text, no letters, no speech bubbles, no panel borders: one illustration only."
gen() { local n=$1 s=$2 p=$3; [ -f "$n.png" ] || "$G" "$STYLE Scene: $p" "$(pwd)/$n.png" --size "$s" --ref "$J" --ref "$LINE" > "$n.log" 2>&1 && echo "done $n" || echo "FAIL $n"; }
lane1() {
gen a1 1024x1024 "Extreme close-up of a girl in a knit beanie in heavy rain at night, eyes squeezed shut, tears and rain on her cheeks, the side of her face lit hot orange by fires off-screen, teal darkness behind, embers drifting."
gen a3 1024x1024 "Close-up of the same girl in a knit beanie lifting her face, eyes wide open now, a cold white-cyan light from above falling on her face for the first time, the orange firelight still on the back of her head; rain streaks."
gen c1 1536x1024 "The big reveal, wide establishing shot: a city in crisis burning at night, orange flames and smoke over the skyline, and rising above it all a gigantic smooth white screen tower glowing cold white-cyan with the Order's symbol on it, its cold light cutting through the smoke; in the foreground, the small dark silhouette of one girl in a beanie standing alone on a rain-soaked street, looking up."
}
lane2() {
sleep 40
gen a2 1024x1024 "Close-up of the same girl in a knit beanie pressing both hands over her ears, shoulders hunched, red and orange firelight and sirens' glow, rain, embers, teal shadows."
gen b1 1536x1024 "Wide cinematic strip: a crowd of people in oversized streetwear packed together in the rain, all faces turned up toward the sky, their faces lit by a cold white-cyan glow from above while the fires behind them glow orange; quiet, pleading, a few hands raised."
gen d1 1536x1024 "Dawn after: the fires are out, everything cold and pale teal-grey; a long tidy row of identical black vending machines with simple faces on their top panels along a clean street, calm citizens in a straight queue each receiving the same white lidded cup; quiet, still, the light now flat and cold."
}
lane1 & lane2 & wait; echo ALL DONE
