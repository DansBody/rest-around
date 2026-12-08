"""Cut the ink-style cast sheets: python -I ink/cut_ink.py [cast_sheet|cast_chubby]   (run from kit/)
cast_sheet -> cut/ink_*.png, cast_chubby -> cut/chub_*.png, cast_mid -> cut/mid_*.png (plus *_head.png crops).
White-ground sheets with a black outline: background = near-pure-white regions (connected to the border, or large
enclosed pockets like the gap between arm and body). Cream clothes (~240,230,210) stay opaque."""
import sys
import numpy as np, cv2
from PIL import Image

PFX = sys.argv[1] if len(sys.argv) > 1 else 'cast_sheet'
OUT, HEAD = {'cast_sheet': ('ink', 0.42), 'cast_chubby': ('chub', 0.5), 'cast_mid': ('mid', 0.46), 'cast_tall': ('tall', 0.44)}[PFX]
jobs = [(f'ink/{PFX}_1.png', 2, ['boy', 'barista']), (f'ink/{PFX}_2.png', 3, ['girl_a', 'boy_b', 'girl_c'])]
for src, n, names in jobs:
    sh = Image.open(src).convert('RGB'); w, h = sh.size
    for i, name in enumerate(names):
        im = np.array(sh.crop((i * w // n, 0, (i + 1) * w // n, h)))
        white = (im.min(axis=2) >= 244).astype(np.uint8)
        k, lab, st, _ = cv2.connectedComponentsWithStats(white, connectivity=4)
        bg = np.zeros_like(white)
        H, W = white.shape
        for j in range(1, k):
            x, y, ww, hh, area = st[j]
            touches = x == 0 or y == 0 or x + ww == W or y + hh == H
            if touches or area > 900: bg[lab == j] = 1
        a = (1 - bg) * 255
        a = cv2.GaussianBlur(a.astype(np.float32), (3, 3), 0).clip(0, 255).astype(np.uint8)
        out = Image.fromarray(np.dstack([im, a]).astype(np.uint8), 'RGBA')
        out = out.crop(out.getbbox())
        out.save(f'cut/{OUT}_{name}.png')
        W2, H2 = out.size; out.crop((0, 0, W2, int(H2 * HEAD))).save(f'cut/{OUT}_{name}_head.png')
        print(name, out.size)
