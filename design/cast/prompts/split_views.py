"""Split design/cast/<name>_views_v1.png into meshy_views/<name>_{front,side,back}.png (square, white)."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
D = Path(__file__).resolve().parent.parent
for name in sys.argv[1:]:
    im = Image.open(D / f'{name}_views_v1.png').convert('RGB'); a = np.asarray(im).astype(int)
    fg = a.min(axis=2) < 235
    cols = fg.any(axis=0); runs = []; s = None
    for x, v in enumerate(cols):
        if v and s is None: s = x
        if not v and s is not None: runs.append((s, x)); s = None
    if s is not None: runs.append((s, len(cols)))
    runs = [r for r in runs if r[1] - r[0] > 40]
    rows = np.where(fg.any(axis=1))[0]; y0, y1 = rows[0], rows[-1]
    print(name, runs, 'OK' if len(runs) == 3 else 'CHECK: expected 3 figures')
    for view, (x0, x1) in zip(['front', 'side', 'back'], runs):
        pad = 40; c = im.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad)))
        S = max(c.size); sq = Image.new('RGB', (S, S), (255, 255, 255)); sq.paste(c, ((S - c.width) // 2, (S - c.height) // 2))
        sq.save(D / 'meshy_views' / f'{name}_{view}.png')
