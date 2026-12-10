"""Print a Meshy GLB's width profile (per 0.05 of height) and dominant texture colours, for a CHARACTERS entry."""
import sys
from collections import Counter
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'tools'))
import build_character as bc
for f in sys.argv[1:]:
    P, N, UV, IDX, img = bc.read_glb(f)
    P = P - np.array([(P[:, 0].min() + P[:, 0].max()) / 2, P[:, 1].min(), (P[:, 2].min() + P[:, 2].max()) / 2])
    print(Path(f).name, 'tris', len(IDX) // 3, 'extent', P.min(0).round(2), P.max(0).round(2))
    for y in np.arange(0, P[:, 1].max(), 0.05):
        m = (P[:, 1] >= y) & (P[:, 1] < y + 0.05)
        if m.sum(): q = P[m]; print(f'  {y:.2f} x {q[:, 0].min():+.2f}..{q[:, 0].max():+.2f}  z {q[:, 2].min():+.2f}..{q[:, 2].max():+.2f}')
    a = np.asarray(img.convert('RGB').resize((256, 256))).reshape(-1, 3) // 12 * 12
    print('  colours', [('#%02x%02x%02x' % tuple(int(v) for v in k), n) for k, n in Counter(map(tuple, a)).most_common(10)])
