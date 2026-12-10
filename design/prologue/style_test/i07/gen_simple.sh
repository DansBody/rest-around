#!/bin/bash
# Same barista, but with explicit simplification rules (AI art over-renders: too many lines, too much shading).
# Style only from I07: background/layout are specified here so the reference's composition is not copied.
cd "$(dirname "$0")"
REF="$(cd ../.. && pwd)/style_refs/raw/I07.jpg"
~/.claude/skills/gpt-image-bridge/bin/gpt-image-2 "Take ONLY the drawing style of the attached reference (ink line quality, flat black masses, grainy paper). Do NOT copy its background, graffiti, caption block, corner square or composition.

The drawing must be SIMPLE and economical, like a confident 15-minute marker drawing by a fashion illustrator, not a rendered illustration:
- very few lines: the whole outfit has at most about 10 interior lines; big clothing shapes are one solid flat black silhouette with 3 to 5 white fold strokes, nothing more
- no gradients, no soft shading, no rim light, no texture inside shapes; at most two small halftone dot patches in the whole picture
- the face is minimal manga shorthand: a round eye or two, a tiny line for the mouth, hair as one bold black shape with a few spikes; no detailed eyelashes, no nose shading
- hands are simple shapes, few fingers drawn
- sneakers are drawn with a handful of clean lines, not every stitch and lace
- only 4 colours in total: ink black, off-white paper, matcha green, one small orange accent
- lots of empty paper around the figure; the background is just the plain speckled off-white paper with ONE loose matcha-green brush scribble behind the figure, no letters anywhere

The figure: a young barista from a near-future drink shop, full body, three-quarter back view glancing over the shoulder, short messy hair, oversized black boxy tee, very wide cropped black pants, a matcha green apron tied at the back with long strings, one hand in a pocket, the other holding a tall clear cup of iced matcha latte with a straw, chunky white sneakers. No logos, no text." "$(pwd)/i07_simple.png" --size 1024x1536 --ref "$REF"
