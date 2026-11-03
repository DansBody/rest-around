# Refillit — Asset Guide (3D)

The game renders in real-time 3D with three.js. Every world object is a **glTF model** listed in
[`assets/manifest.json`](assets/manifest.json) → `models`; icons, emotes and surface textures are
**PNG images** listed under `assets`. The UI itself ("liquid glass" panels, buttons, tab bar) is
plain CSS in `src/ui/style.css`, so it needs no images.

* **Missing file → placeholder.** A model that isn't there gets a procedural low-poly stand-in
  (the restroom toilet is a placeholder today); a missing PNG gets a
  generated image. The game is always fully playable.
* **Drop-in replacement.** Put a correctly named `.gltf`/`.glb` or `.png` at the path in the
  manifest and reload — no code changes.
* **Debug:** press <kbd>`</kbd> → *Asset overlay* to tag everything that is still a placeholder.

## Where the current art comes from

| Pack | License | Used for |
|---|---|---|
| [KayKit Restaurant Bits](https://kaylousberg.itch.io/restaurant-bits) by Kay Lousberg | CC0 | round table, chair, door, plate |
| [KayKit Furniture Bits](https://kaylousberg.itch.io/furniture-bits) by Kay Lousberg | CC0 | square table, wooden chair, armchair |
| Refillit's own props, food, drinks and icons | made with Meshy for this game | everything else in the café (see below) |
| Wardrobe accessories from Sketchfab (11 models, listed in `CREDITS` in `src/data.js`) | CC BY 4.0, modified | hats, glasses, bow tie, backpack in `models/wear/`; credited in-game under Settings → Credits |
| [Cubic 11](https://github.com/ACh-K/Cubic-11) by ACh-K | SIL OFL 1.1 | the game's pixel type, UI and overlay alike (`assets/fonts/pixel.woff2`, a subset of the game's own text) |
| VT323, [Courier Prime](https://github.com/quoteunquoteapps/CourierPrime) | SIL OFL 1.1 | LCD digits (`lcd.woff2`) and typed notes (`mono.woff2`) |
| [Archivo](https://github.com/Omnibus-Type/Archivo) by Omnibus-Type, via Fontsource | SIL OFL 1.1 | the start screen's REFILLIT and the privacy page (`assets/fonts/archivo.woff2`) |
| [Phosphor Icons](https://phosphoricons.com) (bold) | MIT | one-colour UI glyphs, inlined in `src/ui/icons.js` |

Each character is saved as `.gltf` + `.bin` + an external texture, with its own rig and clips.
Keep textures external: some hosts block the `blob:` URLs three.js uses for
textures embedded in a `.glb`, and the characters then render untextured (white).

**Own characters.** **Mocha Latte** (`mochalatte`, the house hamster), **Bbaekko** (`bbaekko`,
the little winged white tiger), **Hee Hee** (`heehee`, the brown bear with a petal collar) and
**Cheetie** (`cheetie`, the spotted cheetah with a yellow bow on its tail) and **Oritokki**
(`oritokki`, the fluffy white bunny-eared puffball with a red bow and one little hand) are original
characters made with Meshy. Their source tasks are listed on their `CHARACTERS` entries in
`tools/build_character.py`. All are multi-image-to-3d models made from smooth-vinyl front/side/back
views of the plush photos, remeshed to ~12k triangles. Meshy's auto-rigger only takes humanoids and
rejects their chibi shapes, so `tools/build_character.py` (Python 3 + numpy + Pillow) adds a small
skeleton, skins the mesh and bakes their own clips (idle, waddle, carry, sit, work, sweep, nap,
cheer…; Bbaekko's wings flutter, Cheetie's tail swings, Oritokki's pompom wiggles). Most heads are scaled to one house face width (`FACE_WIDTH`) so the
cast matches. The build can also correct colours and redraw prints (`recolor`, `decals`) and mend
geometry/texture flaws (`repairs`) when a Meshy model needs it. Cheetie's colour fix handles how Meshy
turned the tail's yellow bow brown (the colour of the spots), so a `recolor` limited to the bow's
region (`where`) repaints it. Oritokki is a ball with a single hand, so its entry sets `one_arm`
(only the +x arm is skinned and the game holds props in `hand_l`) and `face_width: 0` (the house
face-width standard would pinch its round body). The
manifest's `animations` map on each entry tells the game which clip to play for each action. **TATA**
(`tata`, red heart-shaped head, blue body with yellow spots) uses user-supplied GPT Image three views,
Meshy 7 multi-image-to-3d and a 12,332-triangle remesh. Its `face_width: 0` preserves the heart silhouette;
the heart lobes stay on the head bone, with no ear weights. Its build cleans pale texture seams while
preserving the eyes and muzzle, and recomputes smooth normals without changing the geometry.
Its texture retains 2048 px resolution and full JPEG chroma resolution; bilinear minification
avoids mipmaps mixing neighbouring UV islands into visible hairlines on the head and suit.
**RJ** (`rj`, cream alpaca with an orange scarf, pink cheeks and brown shoes) uses user-supplied
three views and a 12,414-triangle remesh. Its local rig includes 15 clips; the arm weights stop below
the scarf so the knot follows the chest. The build cleans stray colours on the cream surface,
protects the facial features and scarf, and uses a 2048 px texture with bilinear sampling and clamped
atlas edges to avoid colour bleeding. Its source GLBs and views are in `build/character-source/rj/`.
**Chimmy** (`chimmy`, a fan-made BT21 puppy in a yellow hoodie with black floppy ears and orange
drawstrings) uses three views from `gpt-image-bridge` with the figure photo attached as a reference
(`--ref`), Meshy 7 multi-image-to-3d and a 12,304-triangle remesh. Its `face_width: 0` keeps the head's
shape: the floppy ears stick out past the cheeks, so the house face-width standard would squash it.
The ears hang from bones at the top of the head, with a 2048 px texture and bilinear sampling like RJ.
Its views and remesh GLB are in `build/character-source/chimmy/` (not committed).
**BBOOGYULI** (`bboogyuli`, a fan-made round tangerine with a green leaf stem, a red "BOO" badge and
a wink) follows the same route: `gpt-image-bridge` three views with the artwork as `--ref` (the tool it
holds in the artwork was left out), Meshy 7 multi-image-to-3d and a 12,433-triangle remesh. It has no
ears: the leaf stays on the head bone and `ear_y` sits above the model. `face_width: 0` keeps the round
head. Views and GLB are in `build/character-source/bboogyuli/` (not committed).
**BAMGEUT** (`bamgeut`, a fan-made bear whose head is a big cloud of cream fluff, with little tan
ears and a red heart on its chest) was made the same way, with one more view pass: the artwork holds its
arms out wide, so the views were redrawn with the arms hanging down like the rest of the cast (the clips
lift the arms from that rest pose). Meshy 7 multi-image-to-3d, 12,453-triangle remesh. The ears sit inside
the fluff and stay on the head bone; `face_width: 0` keeps the cloud. Sources in `build/character-source/bamgeut/`.
Source task IDs are recorded in `CHARACTERS`; TATA's downloaded GLB and input views are kept locally in
`build/character-source/heart-character/` (not committed). To
rebuild after changing a model or a clip: download the remesh GLB and run
`python tools/build_character.py <id> <remesh.glb>`. They *are* the staff: every staff member is one of
them, named after it (`UNIQUE_NAMES` in `src/data.js`), one staff member each, so the number of staff
slots tops out at the size of the cast (currently ten). They're never random guests. Guests and passers-by
use **GuestB** (`guest_b`), a plain body recoloured per guest with fur/shirt colours and procedural ears.

**The original cast (2026-10).** The ten staff are now our own chubby animals (design/cast/CAST.md): a hamster,
fox, sheep, rabbit, calico cat, puppy, penguin, raccoon, bear and owl. They keep the old cast's ids (`mochalatte` is
the hamster, `cheetie` the fox, `heehee` the sheep, `bbaekko` the rabbit, `oritokki` the calico, `tata` the puppy,
`rj` the penguin, `chimmy` the raccoon, `bboogyuli` the bear, `bamgeut` the owl), so saves and kits carry over; their
manifest entries point at `Cast*.gltf`. Each was drawn as flat-colour front/side/back views without its signature
accessory (gpt-image-2, `design/cast/prompts/`), made with Meshy 7.1 multi-image-to-3d (remesh 12k in the same task, 30
credits), and rigged by the `cast_*` entries of `tools/build_character.py` (bones from `design/cast/prompts/derive.py`;
`scale` levels the head top across the cast). The player names them and recolours three regions (fur, light, shirt)
from the palette (`src/palette.js`): `python tools/cast_regions.py` writes each model's region map
(`cast_<name>_regions.png`: red fur, green shirt, blue light, from colour plus height so a shirt never takes the
blush) and its `recolor` reference colours and `regions` path into the manifest; `models.js` recolours the 3D model
from the map and the sprite bake keys the same three regions (`spriteColors` 16). After rebuilding a cast model, run
`cast_regions.py` and re-bake its sprite.

**Wardrobe accessories.** `python tools/build_accessory.py <id> <scene.gltf> --slot head|face|neck|back
[--rot X,Y,Z]` turns a downloaded glTF (e.g. a Sketchfab "glTF" zip) into `models/wear/<id>.*`: the hierarchy
is flattened, the origin moved to the attach point for its slot and the width scaled to 1. Add a manifest
entry (`category: "wear"`, `center: false` so the origin stays put), an entry in `WEAR` in `src/data.js`
(slot, fit, sit/at) and, for CC BY models, a line in `CREDITS`. `src/wear.js` fits it to every character
from the shape of their head and body; `tools/wardrobe-sheet.html` (on the dev server) shows every item on
every character. Each model's licence file is collected in `models/wear/LICENSES.txt`. The beret's texture had a
game logo painted out before building.

**Signature accessories (the original cast's own).** Eleven items for the ten cast members (the clock clip,
sweatband, rose, goggles, headscarf, bandana, ice cube, baker's cap, nightcap, and the bunny's whisk and lantern;
concept `design/cast/accessories/accessory_sheet_v1.png`), modelled from code in `tools/blender/signatures.py` (flat
colours, 2.5k-triangle / 150 KB budget each) and built like any wear item: `python tools/build_accessory.py sig_<name>
<out>/sig_<name>.gltf --slot head|neck|hand` (the bandana and lantern are `neck`, the whisk `hand`). They are not in
`WEAR`: `SIGNATURES` in `src/data.js` gives each character's item (or list of items, one per slot) with its fit, and
`CharacterView.setWear` puts each on whenever the player wears nothing on that slot. The sprite bake
(`tools/sprites/bake.html`) fits them the same way and bakes them into the character's sheet, outside every recolour
region, so after changing a fit re-bake that character. A hand-held one (the whisk) is not baked: `SpriteView` holds
it as a small 3D prop at the sprite's hand anchor (`held` = its size) while the hands are free, like the 3D cane.
`design/cast/accessories/preview.html` (dev server) shows the bake's front and back frames of the whole cast, big.

**Café props, drinks, bakes and icons (Refillit's own art).** Everything that makes the place a café
was made with Meshy from text prompts (the concept art only set the mood), then slimmed by
`tools/build_prop.py`. Large models are 2 000–9 000 triangles with a 512–1024 px JPG texture
(`assets/models/cafe/`, ~10 MB in all).

| What | Models (`assets/models/cafe/`) |
|---|---|
| Counter & bar | `espresso_machine` (Blender, `tools/blender/espresso_red.py`, replaced the Meshy one; on `counter_plain` = `m_espresso`, the counter with its till cut off by `tools/strip_till.py`; the stainless `espresso_machine_silver` is its recolour), `grinder` (`m_espresso_deluxe`), `oven` (the baker's bread oven), `pastry_case_empty` (the Pastry Case: empty shelves the game fills from stock, `shelves` in the manifest; the older `pastry_case` has its pastries baked in and is unused), `counter` (cashier) |
| Seating, shelves, plants | `sofa`, `bookshelf` (a stray shelf corner repaired by `tools/fix_bookshelf.py`; also the reading nook and `m_library`), `monstera`, `planter`, `flower_box`, `floor_lamp`, `teddy`, `welcome_sign`, `table_plant` (sits on every table) |
| Hung on the walls | `menu_board`, `wall_frame`, `wall_sconce`, `hanging_plant` |
| Drinks | `cup_espresso`, `cup_americano`, `cup_latte`, `cup_cappuccino`, `cup_mocha`, `mug_cocoa`, `cup_matcha`, `glass_iced` (iced americano and berry lemonade are tinted copies) |
| Bakes | `croissant`, `cookie`, `muffin`, `cheesecake` |
| Garden produce | `strawberry`, `blueberry`, `lemon`, `mint` |
| 2D | `assets/food/ing_*.png` (market goods), `assets/ui/tool_*.png` + `icon_coin.png` (tab bar and coin), `assets/textures/doormat.png` |

The 2D art came from the same text-to-image model with a pure white background; the background is cut
out with a flood fill (see "Icons" below).

Pipeline, with Meshy costs in brackets:

1. **Image** [9]: Meshy text-to-image with **gpt-image-2**. Prompt pattern: *"<the object, every
   feature>. Single game prop in cute stylized soft 3D toy style, smooth glossy materials, warm colours,
   three-quarter front view, centred, plain white background."* Look at it before spending more. (A
   reference crop plus `generate_multi_view` image-to-image [12] gives front/side/back views and a
   tighter model for big furniture; text-to-image cannot do multi-view.)
2. **3D** [30]: image-to-3d (Meshy 7, textured, GLB) from that image, or multi-image-to-3d from the views.
3. **Remesh** [5] to 2 000–9 000 triangles, origin at the bottom, and download the GLB.
4. **Build**: `python tools/build_prop.py <name> <remesh.glb> --fit W,D,H` (world units, 1 tile = 2; add
   `--stretch X,Y,Z` for a too-shallow counter, `--rot DEG` if the front isn't +Z, `--tex` for the texture size).
   It writes `models/cafe/<name>.gltf` + `.bin` + a JPG texture.
   **Seam cracks:** Meshy's atlas packs hundreds of tiny UV islands with no gutter, so thin lines show along
   the seams, and its remesh leaves slits and folded slivers that crease the shading. Fix a prop with
   `blender -b --factory-startup -t 2 --python tools/blender/rebake_texture.py -- <prop.gltf> <out> [<variant.jpg>...]`
   (merges split vertices, fills slits, area-weighted normals, fresh UVs with margins, re-bakes the old
   texture from each face's inside), then `build_prop.py` on the GLB it writes. Done for `counter_plain` and
   `counter` (1024 px textures). The espresso machine kept one crack in its geometry, so it was remodelled
   from code instead: `tools/blender/espresso_red.py` (red + the stainless recolour, flat colours, same size;
   reference sheet in `design/espresso_red/`, shared helpers in `tools/blender/kit.py`).
5. **Register**: a manifest model entry (compose with `parts` when it sits on a counter), then
   `node tools/assets-table.mjs`. Reload.

A model is placed on its tile by the manifest: `footprint`, `surfaceHeight` (where the finished drink
or bake is shown), `cookProp` / `cookScale` (the cup shown while the espresso machine brews), `light`
(evening glow), `tintable` + `tintMode` (`multiply` keeps the model's own colours).

**Icons.** `ing_*.png`, `tool_*.png` and `icon_coin.png` are 3D-looking illustrations from text-to-image.
The four job icons in the hire list (`role_*.png`) came from one `gpt-image-bridge` 2×2 sheet with
`tool_menu.png` attached as the style reference, cut into quadrants and cleaned the same way.
Background removal is a flood fill from the corners (anything near-white that touches the border goes),
a 1 px erode and a soft edge, then a crop to the artwork. A PNG at a manifest path replaces the
vector fallback icon (or the icon rendered from the model) without code changes.

### Adding another own character

The house style: a **smooth soft-vinyl toy** (no fur), about 1.9 units tall in the source (×1.1 ≈
2.1 in game), face width 0.67 × height (applied automatically). Each step's Meshy cost is in brackets.

1. **Three views** [12]: Meshy image-to-image with **gpt-image-2** and `generate_multi_view`, using the
   plush photo as the reference. Prompt pattern: *"Recreate this exact plush … as a smooth soft-vinyl
   toy, keeping its shape, proportions, colours and details exactly: <list every feature>. Only
   change: smooth matte surface instead of fur. No keychain, chain, clasp or tag, no tail. Plain white
   background, front, side and back views."* (≤ 600 characters.) nano-banana drifts off the design
   (adds tails and bellies, moves bows, lengthens arms), so don't use it. Leave "no tail" out when the
   plush has one (Cheetie's does) and name it instead: *"short spotted tail with a yellow bow"*. Check
   that the side and back views agree on the tail's size and shape.
2. **Check the views** with the owner before spending more, and look for transparent holes: enclosed
   alpha < 10, often where a keychain ring was. Fill them with the surrounding colour.
3. **3D** [30]: multi-image-to-3d from those images (Meshy 7, textured, GLB). A started task can't be
   cancelled.
4. **Remesh** [5] to 12 000 triangles, origin at the bottom, and download the GLB.
5. **Measure** the remesh: centre it, then print the x/z extent per 0.05 of height. From that read
   off the hips/legs, the arm band (where x jumps out), the neck (narrowest point), the cheek band
   below the ears, and the ears.
6. **Add a `CHARACTERS` entry**: bones, skin bands, `face` band (copy the closest existing character and
   adjust; a tail is one `tail` bone plus the `tail_z/x/y` bands, copy Cheetie), then run `python tools/build_character.py <id> <remesh.glb>`.
7. **Register it in the game**:
   - a manifest character entry (copy an existing one; `animations` map, `hand`/`handL`/`head`, `trayPos`, `sitForward`)
   - the id in `UNIQUE_MODELS` and display name in `UNIQUE_NAMES` (`src/data.js`; the wardrobe reads these)
   - an empty `KITS` entry when the character has no signature skill yet
   - bump `BALANCE_VERSION` when the cast grows (the staff-slot limit grows with it), rebuild the server
     with `node tools/build_functions.js` and deploy the server before publishing the game
   - this section, then `node tools/assets-table.mjs`
8. **Verify** in the running game. Hard-reload changed files (browsers cache the modules and models).
   Render the new character next to the others, front and back, plus a few clips (Walk, Cheer, Sit,
   Nap, Talk, Carry). Check that nothing pokes out or tears (collars, wings, bows).

### Pixel sprites (pixel-art mode)

With Settings → Display → Pixel art on, every character is drawn as a baked 64-px sprite on a card
(`src/spriteview.js`) instead of its 3D model: all ten staff (`assets/sprites/<id>/`) and the guests and
passers-by, who share one recoloured body sheet (`assets/sprites/guest_b/`). A character without a `sprite`
field in its manifest entry stays 3D. Held things (tray, broom, wrench, shaker cup, bat) stay small 3D props
at the baked hand and tray anchors: the pixel pass draws and inks them like everything else, and they turn
with the character. Worn accessories are hidden on sprites for now. To bake one (or re-bake after changing a
model or a clip), from the repo root:

```
node tools/sprites/bake.mjs <id>
```

It needs Node, Chrome or Edge (or `CHROME=<path>`), and Python 3 with numpy, scipy and Pillow; it takes
about 20 seconds (the guest body about 40). `tools/sprites/bake.html` renders every clip the manifest's
`animations` map uses, in two directions (`f` front-diagonal, `b` back-diagonal; the game mirrors them for the
left), at 10× on the fixed grid of `tools/sprites/schedule.json` (cells 64 px wide and 80 tall so a seated or
jumping character stays inside, 24 px per unit, feet on row 74, 18° elevation, body turned 0.5 rad, toon
shading under the preview's lights and Neutral tone mapping). `tools/sprites/pixelize.py` turns the frames
into pixels (one 11-colour k-means palette per character, majority vote per block, 1-px `#1F2A4A` outline, no
white edge) and writes `<id>.png` (indexed, every frame in a 16-wide grid) and `<id>.json`: the grid, the
palette, and per clip its frame count, `fps` (frames over the clip's length, so it plays at the 3D speed), the
frame rects per direction and per-frame anchors measured from the bones: `head`, `hand` and `tray` as
`[x, y, d]` (sprite px in the cell, and world units out toward the camera; negative is behind the body) and
`top`, the first filled row, for bubbles. Frame counts per clip are in `schedule.json`. `--keep` leaves the
raw frames and a 4× `<id>_preview.png` in `%TEMP%/refillit-bake/`; opening `tools/sprites/bake.html?c=<id>`
from the dev server shows the raw frames. Then add `"sprite": "sprites/<id>/<id>.json"` to the character's
manifest entry.

The original 3-head paper-doll bodies (design/paper_doll/) are taller than the plush cast (about 72 px against
54), so they bake on the `doll` grid of `schedule.json`: cells 64 × 96 with the feet on row 90, same ppu, camera
and 6 px under the feet, so they stand on the same floor at the same scale. Give such a character
`"spriteGrid": "doll"` in its manifest entry; the game reads each sheet's own grid. To try a grid without
touching the game's sheet: `node tools/sprites/bake.mjs <id> --grid doll --out <dir>`.

- **Lost details.** k-means picks colours by how many pixels have them, so a small dark eye on a pale body
  can lose its colour. List the colours a sheet must keep in the manifest entry's `spriteKeep` (sRGB hex,
  as they look lit; Oritokki keeps its eyes and beak, the guest body the pink inside its ears) and re-bake.
- **Guests and the cast (palette swap).** A body with a manifest `recolor` is baked once with its fur and shirt
  (and, for the cast, light) painted grey, plus a flat mask render per frame saying which pixels are which (the cast's
  from its region map, `regions`). Those pixels become
  key slots in the palette (3 shades each, stored as marker colours `255,0,b` and `0,255,b`); the JSON's
  `keys` gives the light each shade caught relative to the grey. Each guest's card gets its own palette strip
  with those slots set to its `look.fur` / `look.shirt` times that light. The ears (`src/ears.js`, every
  style) are baked one ear at a time in the same key grey and packed in a band under the frames (`ears` in
  the JSON: rect and the ear bone's point per style, direction and side); the frames carry `earL` / `earR`
  anchors, and the game hangs each ear on its own small card just behind the body. `look.scale` scales the
  card; `look.tint` multiplies it.
- **Memory.** The game uploads a sheet as one byte per pixel (palette indices, `RedFormat`) plus a 32×1
  palette strip, about 1 MB a sheet: a full café (ten staff and the guest body) is 11.2 MB on the GPU. Sheets
  load the first time a character who needs one appears.

## Conventions for models

| Rule | Value |
|---|---|
| Units | **1 floor tile = 2 world units** (KayKit's grid). A 1-tile item fits in 2×2 units. |
| Up / front | +Y is up. The item's **front faces +Z** (use `rotY` in the manifest to fix models that face another way — KayKit models already face +Z). |
| Origin | The loader centres the model on X/Z and puts its lowest point on the floor (`center: false` keeps the file's own origin, used for the door hinge). |
| Size | `scale` in the manifest; `surfaceHeight` (where dishes sit) and `seatHeight` are in world units. |
| Tinting | `tintable: true` models can be recoloured per shop item. Furniture is re-coloured (the texture is greyed, then tinted); food is lightly multiplied. |
| Multi-tile | `footprint: [w, h]` in tiles for the "front" orientation (e.g. the 2×1 library wall). |
| Composites | `parts` builds one item from several models (salad = bowl + lettuce + tomato slices). |
| Characters | A rigged glTF from `tools/build_character.py` (bones `hips`, `chest`, `head`, `hand_l/r`, `ear_l/r`). The entry names its hand/head bones and maps the game's animation keys to its own clip names in `animations` (idle, walk, carry, sit, cook, sweep, nap, …). |

**To add a different character pack** (e.g. casual townsfolk from Kenney or Quaternius): add an
entry to `models` with `category: "character"`, point `file` at the `.gltf`, and — if its rig or
clip names differ — map the game's animation keys to its clips in the entry's `animations`. Then add
the id to `CHARACTER_MODELS` in `src/data.js`.

## Conventions for images

* Food & ingredient icons are **rendered from the 3D model with the same id** at load time; a
  PNG at the listed path overrides that.
* Surface textures (`tex_*`) are square, seamless, 256×256 (or a multiple), drawn light grey where
  marked *tintable* (floor and wallpaper colours come from the shop item's tint).
* UI icons and emotes (`icon_*`, `tool_*`, `emote_*`) fall back to built-in vector glyphs
  (`src/ui/icons.js`) instead of a generated placeholder, both in the UI and in the in-world
  speech bubbles. A PNG at the listed path still replaces them.
* Staff snacks (`snack_*`) are rendered from small procedural 3D models (cookie, sandwich,
  bento), so no 2D art is needed for them. The Baseball Club's bat is made in code too (`charview.js`).

## Asset tables (generated)

Regenerate with `node tools/assets-table.mjs` after editing the manifest.

<!-- ASSET-TABLE:START -->

### 3D models (86)

**Furniture**

| id | source | notes |
|---|---|---|
| `m_table_round` | `models/restaurant/table_round_A_small.gltf` | surface 1; tintable |
| `m_table_square` | `models/furniture/table_medium.gltf` | surface 1; tintable |
| `m_chair_a` | `models/restaurant/chair_A.gltf` | seat 0.55; tintable |
| `m_chair_wood` | `models/furniture/chair_A_wood.gltf` | seat 0.55; tintable |
| `m_armchair` | `models/furniture/armchair.gltf` | seat 0.55; scale 0.8; tintable |

**Kitchen**

| id | source | notes |
|---|---|---|
| `m_espresso_machine` | `models/cafe/espresso_machine.gltf` |  |
| `m_counter_cafe` | `models/cafe/counter.gltf` | surface 0.72 |
| `m_counter_plain` | `models/cafe/counter_plain.gltf` | surface 0.72 |
| `m_espresso` | composite: `m_counter_plain` + `m_espresso_machine` | surface 0.72; tintable |
| `m_espresso_machine_silver` | `models/cafe/espresso_machine_silver.gltf` |  |
| `m_lever_machine` | `models/cafe/lever_machine.gltf` |  |
| `m_espresso_lever` | composite: `m_counter_plain` + `m_lever_machine` | surface 0.72 |
| `m_espresso_silver` | composite: `m_counter_plain` + `m_espresso_machine_silver` | surface 0.72 |
| `m_espresso_deluxe` | composite: `m_counter_plain` + `m_espresso_machine` + `m_grinder` | surface 0.72 |
| `m_oven` | `models/cafe/oven.gltf` | surface 1.4 |
| `m_pastry_case` | `models/cafe/pastry_case.gltf` | surface 1.5 |
| `m_pastry_case_empty` | `models/cafe/pastry_case_empty.gltf` | surface 1.9 |

**Fun**

| id | source | notes |
|---|---|---|
| `m_toilet` | _procedural placeholder_ (`toilet`) |  |
| `m_bookshelf` | `models/cafe/bookshelf.gltf` |  |
| `m_library` | composite: `m_bookshelf` + `m_bookshelf` | footprint 2×1 |

**Decor**

| id | source | notes |
|---|---|---|
| `m_sofa` | `models/cafe/sofa.gltf` | footprint 2×1 |
| `m_monstera` | `models/cafe/monstera.gltf` |  |
| `m_monstera_big` | `models/cafe/monstera.gltf` | scale 1.22 |
| `m_planter` | `models/cafe/planter.gltf` | footprint 2×1 |
| `m_flower_box` | `models/cafe/flower_box.gltf` |  |
| `m_floor_lamp` | `models/cafe/floor_lamp.gltf` | tintable |
| `m_teddy` | `models/cafe/teddy.gltf` |  |
| `m_welcome_sign` | `models/cafe/welcome_sign.gltf` |  |

**Props**

| id | source | notes |
|---|---|---|
| `m_door` | `models/restaurant/door_A.gltf` |  |
| `m_plate` | `models/restaurant/plate.gltf` |  |
| `m_plate_dirty` | `models/restaurant/plate_dirty.gltf` |  |
| `m_trash` | _procedural placeholder_ (`trash`) |  |
| `m_tray` | _procedural placeholder_ (`tray`) |  |
| `m_broom` | _procedural placeholder_ (`broom`) |  |
| `m_wrench` | _procedural placeholder_ (`wrench`) |  |
| `m_mug` | `models/cafe/mug_cocoa.gltf` | scale 0.62 |
| `m_grinder` | `models/cafe/grinder.gltf` |  |
| `m_table_plant` | `models/cafe/table_plant.gltf` |  |
| `m_baristahat` | _procedural placeholder_ (`baristacap`) |  |

**Food & ingredients**

| id | source | notes |
|---|---|---|
| `dish_espresso` | `models/cafe/cup_espresso.gltf` |  |
| `dish_americano` | `models/cafe/cup_americano.gltf` |  |
| `dish_latte` | `models/cafe/cup_latte.gltf` |  |
| `dish_cappuccino` | `models/cafe/cup_cappuccino.gltf` |  |
| `dish_mocha` | `models/cafe/cup_mocha.gltf` |  |
| `dish_hotchoc` | `models/cafe/mug_cocoa.gltf` |  |
| `dish_matcha` | `models/cafe/cup_matcha.gltf` |  |
| `dish_icedlatte` | `models/cafe/glass_iced.gltf` |  |
| `dish_icedamericano` | `models/cafe/glass_iced.gltf` | tintable |
| `dish_berrylemonade` | `models/cafe/glass_iced.gltf` | tintable |
| `dish_croissant` | `models/cafe/croissant.gltf` |  |
| `dish_cookie` | `models/cafe/cookie.gltf` |  |
| `dish_muffin` | `models/cafe/muffin.gltf` |  |
| `dish_cheesecake` | `models/cafe/cheesecake.gltf` |  |
| `ing_strawberry` | `models/cafe/strawberry.gltf` |  |
| `ing_blueberry` | `models/cafe/blueberry.gltf` |  |
| `ing_lemon` | `models/cafe/lemon.gltf` |  |
| `ing_mint` | `models/cafe/mint.gltf` |  |

**Characters**

| id | source | notes |
|---|---|---|
| `guest_b` | `models/characters/GuestB.gltf` | own rig + clips |
| `mochalatte` | `models/characters/CastHamster.gltf` | own rig + clips |
| `bbaekko` | `models/characters/CastRabbit.gltf` | own rig + clips |
| `heehee` | `models/characters/CastSheep.gltf` | own rig + clips |
| `cheetie` | `models/characters/CastFox.gltf` | own rig + clips |
| `oritokki` | `models/characters/CastCalico.gltf` | own rig + clips |
| `tata` | `models/characters/CastDog.gltf` | own rig + clips |
| `rj` | `models/characters/CastPenguin.gltf` | own rig + clips |
| `chimmy` | `models/characters/CastRaccoon.gltf` | own rig + clips |
| `bboogyuli` | `models/characters/CastBear.gltf` | own rig + clips |
| `bamgeut` | `models/characters/CastOwl.gltf` | own rig + clips |
| `doll` | `models/characters/Doll.gltf` | own rig + clips |

### 2D images (77)

| id | file | size (px) | notes |
|---|---|---|---|
| `tex_floor_wood` | `textures/tex_floor_wood.png` | 256×256 | tintable |
| `tex_floor_checker` | `textures/tex_floor_checker.png` | 256×256 | tintable |
| `tex_floor_carpet` | `textures/tex_floor_carpet.png` | 256×256 | tintable |
| `tex_wall_plain` | `textures/tex_wall_plain.png` | 256×256 | tintable |
| `tex_wall_stripe` | `textures/tex_wall_stripe.png` | 256×256 | tintable |
| `tex_grass` | `textures/tex_grass.png` | 256×256 |  |
| `tex_path` | `textures/tex_path.png` | 256×256 |  |
| `tex_road` | `textures/tex_road.png` | 256×256 |  |
| `tex_soil` | `textures/tex_soil.png` | 256×256 |  |
| `tex_doormat` | `textures/doormat.png` | 512×512 |  |
| `ui_bubble` | `ui/ui_bubble.png` | 64×60 |  |
| `emote_heart` | `ui/emote_heart.png` | 40×40 |  |
| `emote_angry` | `ui/emote_angry.png` | 40×40 |  |
| `emote_sad` | `ui/emote_sad.png` | 40×40 |  |
| `emote_zzz` | `ui/emote_zzz.png` | 40×40 |  |
| `emote_wait` | `ui/emote_wait.png` | 40×40 |  |
| `emote_sparkle` | `ui/emote_sparkle.png` | 40×40 |  |
| `emote_note` | `ui/emote_note.png` | 40×40 |  |
| `emote_broken` | `ui/emote_broken.png` | 40×40 |  |
| `emote_menu` | `ui/emote_menu.png` | 40×40 |  |
| `icon_coin` | `ui/icon_coin.png` | 40×40 |  |
| `icon_points` | `ui/icon_points.png` | 40×40 |  |
| `icon_star` | `ui/icon_star.png` | 40×40 |  |
| `icon_star_empty` | `ui/icon_star_empty.png` | 40×40 |  |
| `icon_energy` | `ui/icon_energy.png` | 40×40 |  |
| `icon_clock` | `ui/icon_clock.png` | 40×40 |  |
| `icon_gift` | `ui/icon_gift.png` | 40×40 |  |
| `icon_patience` | `ui/icon_patience.png` | 40×40 |  |
| `icon_rotate` | `ui/icon_rotate.png` | 40×40 |  |
| `icon_move` | `ui/icon_move.png` | 40×40 |  |
| `icon_sell` | `ui/icon_sell.png` | 40×40 |  |
| `icon_lock` | `ui/icon_lock.png` | 40×40 |  |
| `icon_water` | `ui/icon_water.png` | 40×40 |  |
| `icon_seed` | `ui/icon_seed.png` | 40×40 |  |
| `icon_harvest` | `ui/icon_harvest.png` | 40×40 |  |
| `icon_level` | `ui/icon_level.png` | 40×40 |  |
| `tool_build` | `ui/tool_build.png` | 64×64 |  |
| `tool_staff` | `ui/tool_staff.png` | 64×64 |  |
| `role_waiter` | `ui/role_waiter.png` | 64×64 |  |
| `role_chef` | `ui/role_chef.png` | 64×64 |  |
| `role_cleaner` | `ui/role_cleaner.png` | 64×64 |  |
| `role_bartender` | `ui/role_bartender.png` | 64×64 |  |
| `tool_menu` | `ui/tool_menu.png` | 64×64 |  |
| `tool_garden` | `ui/tool_garden.png` | 64×64 |  |
| `tool_market` | `ui/tool_market.png` | 64×64 |  |
| `tool_settings` | `ui/tool_settings.png` | 64×64 |  |
| `dish_espresso` | `food/dish_espresso.png` | 64×64 | rendered from model `dish_espresso` unless the PNG exists |
| `dish_americano` | `food/dish_americano.png` | 64×64 | rendered from model `dish_americano` unless the PNG exists |
| `dish_latte` | `food/dish_latte.png` | 64×64 | rendered from model `dish_latte` unless the PNG exists |
| `dish_cappuccino` | `food/dish_cappuccino.png` | 64×64 | rendered from model `dish_cappuccino` unless the PNG exists |
| `dish_mocha` | `food/dish_mocha.png` | 64×64 | rendered from model `dish_mocha` unless the PNG exists |
| `dish_hotchoc` | `food/dish_hotchoc.png` | 64×64 | rendered from model `dish_hotchoc` unless the PNG exists |
| `dish_matcha` | `food/dish_matcha.png` | 64×64 | rendered from model `dish_matcha` unless the PNG exists |
| `dish_icedamericano` | `food/dish_icedamericano.png` | 64×64 | rendered from model `dish_icedamericano` unless the PNG exists |
| `dish_icedlatte` | `food/dish_icedlatte.png` | 64×64 | rendered from model `dish_icedlatte` unless the PNG exists |
| `dish_berrylemonade` | `food/dish_berrylemonade.png` | 64×64 | rendered from model `dish_berrylemonade` unless the PNG exists |
| `dish_croissant` | `food/dish_croissant.png` | 64×64 | rendered from model `dish_croissant` unless the PNG exists |
| `dish_cookie` | `food/dish_cookie.png` | 64×64 | rendered from model `dish_cookie` unless the PNG exists |
| `dish_muffin` | `food/dish_muffin.png` | 64×64 | rendered from model `dish_muffin` unless the PNG exists |
| `dish_cheesecake` | `food/dish_cheesecake.png` | 64×64 | rendered from model `dish_cheesecake` unless the PNG exists |
| `ing_beans` | `food/ing_beans.png` | 48×48 |  |
| `ing_milk` | `food/ing_milk.png` | 48×48 |  |
| `ing_sugar` | `food/ing_sugar.png` | 48×48 |  |
| `ing_flour` | `food/ing_flour.png` | 48×48 |  |
| `ing_butter` | `food/ing_butter.png` | 48×48 |  |
| `ing_egg` | `food/ing_egg.png` | 48×48 |  |
| `ing_chocolate` | `food/ing_chocolate.png` | 48×48 |  |
| `ing_cream` | `food/ing_cream.png` | 48×48 |  |
| `ing_matcha` | `food/ing_matcha.png` | 48×48 |  |
| `ing_strawberry` | `food/ing_strawberry.png` | 48×48 | rendered from model `ing_strawberry` unless the PNG exists |
| `ing_blueberry` | `food/ing_blueberry.png` | 48×48 | rendered from model `ing_blueberry` unless the PNG exists |
| `ing_lemon` | `food/ing_lemon.png` | 48×48 | rendered from model `ing_lemon` unless the PNG exists |
| `ing_mint` | `food/ing_mint.png` | 48×48 | rendered from model `ing_mint` unless the PNG exists |
| `snack_cookie` | `food/snack_cookie.png` | 48×48 | rendered from model `dish_cookie` unless the PNG exists |
| `snack_sandwich` | `food/snack_sandwich.png` | 48×48 | rendered from model `dish_croissant` unless the PNG exists |
| `snack_bento` | `food/snack_bento.png` | 48×48 | rendered from model `dish_cheesecake` unless the PNG exists |
| `tool_decor` | `ui/tool_decor.png` | 64×64 |  |

<!-- ASSET-TABLE:END -->
