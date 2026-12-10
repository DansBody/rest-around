"""Sprite bake, step 2: SUPER× renders (src/Bake.tsx, PNG sequence) -> pixel sprite strips.

Same method as the Dan RPG (game/dan3d/sprite_tools.py): one palette for the whole character, each sprite pixel
is the majority vote of palette indices in its SUPER×SUPER block (no invented in-between colours), alpha by
coverage, then a 1-px outline in the UI's ink. The palette is picked here by k-means over all frames, because
the game models are textured rather than built from flat materials.

  python -I tools/pixelize.py <bake dir> <out dir> [--colors 18]

Writes <out>/plain/<Clip>_<dir>.png and <out>/sticker/<Clip>_<dir>.png (plus a white die-cut edge), each a
horizontal strip of canvas-sized cells, and <out>/preview.png (6× upscale of every strip).
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
S = json.load(open(os.path.join(HERE, "..", "src", "bake_schedule.json")))
SUPER, CANVAS = S["super"], S["canvas"]
INK = (31, 42, 74)            # the UI's ink (#1F2A4A), so sprite lines match the windows'


def cells():
    out = []
    for d in S["dirs"]:
        for clip, n in S["clips"]:
            for k in range(n):
                out.append((d, clip, k, n))
    return out


def kmeans(px, k, iters=18, seed=1):
    rng = np.random.default_rng(seed)
    c = px[rng.choice(len(px), k, replace=False)].astype(np.float32)
    for _ in range(iters):
        lab = ((px[:, None, :] - c[None]) ** 2).sum(-1).argmin(-1)
        for i in range(k):
            sel = px[lab == i]
            if len(sel):
                c[i] = sel.mean(0)
    return c


def pixelize(rgba, pal):
    h, w = rgba.shape[:2]
    sw, sh = w // SUPER, h // SUPER
    K = len(pal)
    opaque = rgba[..., 3] > 127
    idx = np.full(rgba.shape[:2], K, np.int64)
    px = rgba[opaque][:, :3].astype(np.float32)
    idx[opaque] = ((px[:, None, :] - pal[None]) ** 2).sum(-1).argmin(-1)
    blocks = idx.reshape(sh, SUPER, sw, SUPER).transpose(0, 2, 1, 3).reshape(sh * sw, -1)
    votes = np.bincount((np.arange(sh * sw)[:, None] * (K + 1) + blocks).ravel(), minlength=sh * sw * (K + 1)).reshape(sh * sw, K + 1)
    out = pal[votes[:, :K].argmax(-1)].reshape(sh, sw, 3).astype(np.uint8)
    cover = np.array(Image.fromarray(rgba[..., 3]).resize((sw, sh), Image.BOX)).astype(float)
    return np.dstack([out, np.where(cover > 110, 255, 0).astype(np.uint8)])


def ring(a, color, width=1):
    m = a[..., 3] > 0
    r = ndimage.binary_dilation(m, iterations=width) & ~m
    a = a.copy()
    a[r] = list(color) + [255]
    return a


def main():
    src, dst = sys.argv[1], sys.argv[2]
    ncol = int(sys.argv[sys.argv.index("--colors") + 1]) if "--colors" in sys.argv else 18
    files = sorted(f for f in os.listdir(src) if f.endswith(".png"))
    cs = cells()
    assert len(files) == len(cs), (len(files), len(cs))
    frames = [np.array(Image.open(os.path.join(src, f)).convert("RGBA")) for f in files]
    sample = np.concatenate([f[f[..., 3] > 200][::37, :3] for f in frames]).astype(np.float32)
    pal = kmeans(sample, ncol)
    sprites = [ring(pixelize(f, pal), INK) for f in frames]
    for kind in ("plain", "sticker"):
        os.makedirs(os.path.join(dst, kind), exist_ok=True)
    strips = {}
    for (d, clip, k, n), spr in zip(cs, sprites):
        key = f"{clip}_{d}"
        strips.setdefault(key, [None] * n)[k] = spr
    rows = []
    for key, frs in strips.items():
        plain = np.concatenate(frs, axis=1)
        sticker = np.concatenate([ring(f, (255, 255, 255), 2) for f in frs], axis=1)
        Image.fromarray(plain, "RGBA").save(os.path.join(dst, "plain", key + ".png"))
        Image.fromarray(sticker, "RGBA").save(os.path.join(dst, "sticker", key + ".png"))
        rows.append((key, plain, sticker))
    # preview: every strip, plain over sticker, 6x, on the board colour
    up = 3
    width = max(r[1].shape[1] for r in rows) * up
    sheet = Image.new("RGBA", (width, len(rows) * 2 * CANVAS * up), (244, 239, 230, 255))
    for i, (key, plain, sticker) in enumerate(rows):
        for j, im in enumerate((plain, sticker)):
            big = Image.fromarray(im, "RGBA").resize((im.shape[1] * up, im.shape[0] * up), Image.NEAREST)
            sheet.alpha_composite(big, (0, (i * 2 + j) * CANVAS * up))
    sheet.convert("RGB").save(os.path.join(dst, "preview.png"))
    json.dump({"palette": pal.round().astype(int).tolist(), "strips": {k: len(v) for k, v in strips.items()}, **S}, open(os.path.join(dst, "sheet.json"), "w"))
    print("strips:", len(strips), "palette:", ncol)


if __name__ == "__main__":
    main()
