#!/bin/bash
# User pick: the outfit of i07_person (middle) with the head of i07_simple (right), on the clean right-hand background.
cd "$(dirname "$0")"
~/.claude/skills/gpt-image-bridge/bin/gpt-image-2 "Combine the two attached drawings of the same barista into one drawing.
- BODY AND OUTFIT: copy them from the FIRST image exactly: the oversized black tee with the matcha green halftone splash print on the back, the matcha green apron tied at the back with its front pocket and pens, the very wide black cargo pants with the big flap pockets and white fold lines, the white socks, the chunky white-and-matcha sneakers, the same pose, the same hand holding the iced matcha latte, the same ink line quality and small halftone patches.
- HEAD: copy it from the SECOND image exactly: the messy black hair drawn as one bold black shape with spikes, the simple manga face with one round eye, a tiny mouth line and the calm expression, no face mask, glancing back over the shoulder.
- BACKGROUND: like the SECOND image: plain speckled off-white paper with grain, one loose matcha green brush scribble behind the upper body, lots of empty space. No graffiti letters, no caption text, no orange square, no text or logos anywhere.
Keep the drawing economical: flat black masses, few lines, 4 colours (ink black, off-white, matcha green, a tiny orange accent)." "$(pwd)/i07_mix.png" --size 1024x1536 --ref "$(pwd)/i07_person.png" --ref "$(pwd)/i07_simple.png"
