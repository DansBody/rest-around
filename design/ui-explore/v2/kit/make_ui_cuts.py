"""UI stickers for proto/loop (YOU pin, 今日 sticker, 研習券, reward bag, done stamp, binder clip) from
kit/props/today_sheet.png (gpt-image, props_sheet.png as the style ref): python -I ui-explore/v2/kit/make_ui_cuts.py  (run from design/)."""
import numpy as np, cv2
from PIL import Image
from rembg import remove, new_session
OUT = 'ui-explore/v2/kit/cut'
sheet = Image.open('ui-explore/v2/kit/props/today_sheet.png').convert('RGB')
W, H = sheet.size
names = ['ui_today', 'ui_ticket', 'ui_bag', 'ui_pin', 'ui_stamp', 'ui_clip']
sess = new_session('isnet-general-use')
for i, n in enumerate(names):
    c, r = i % 3, i // 3
    im = sheet.crop((c * W // 3, r * H // 2, (c + 1) * W // 3, (r + 1) * H // 2))
    if n == 'ui_stamp':   # ink on white: darkness is the alpha, the colour is the ink
        g = np.asarray(im.convert('L')).astype(np.float32)
        a = np.clip((235 - g) / 150, 0, 1)
        out = Image.new('RGBA', im.size, (23, 18, 15, 0)); out.putalpha(Image.fromarray((a * 255).astype(np.uint8)))
    else:
        out = remove(im, session=sess)
        a = np.array(out.split()[3])
        k, lab, st, _ = cv2.connectedComponentsWithStats((a > 40).astype(np.uint8))
        if k > 1:
            big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
            a = a * (lab == big)
        if n == 'ui_pin':   # the cream face is as light as the paper: keep the whole disc inside the rim
            cs, _ = cv2.findContours((a > 40).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
            fill = np.zeros_like(a, dtype=np.uint8); cv2.drawContours(fill, cs, -1, 255, -1)
            a = np.maximum(a, cv2.erode(fill, np.ones((5, 5), np.uint8)))
        if n == 'ui_today':   # the white die-cut edge melts into the paper: redraw it round the green disc
            hsv = cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2HSV)
            green = ((hsv[..., 1] > 70) & (hsv[..., 2] > 60)).astype(np.uint8)
            cs, _ = cv2.findContours(green, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
            (cx, cy), rad = cv2.minEnclosingCircle(max(cs, key=cv2.contourArea))
            disc = np.zeros_like(a, dtype=np.uint8); cv2.circle(disc, (int(cx), int(cy)), int(rad * 1.055), 255, -1, cv2.LINE_AA)
            a = np.maximum(a, disc)
        out = im.convert('RGBA'); out.putalpha(Image.fromarray(a.astype(np.uint8)))   # colour from the photo, shape from the mask
    out = out.crop(out.getbbox())
    out.thumbnail((360, 360), Image.LANCZOS)   # shown at 50-90 css px: 360 covers 3x screens
    out.save(f'{OUT}/{n}.png', optimize=True); print(n, out.size)

# ---- the MAKE lid (kit/props/make_sticker.png): the white die-cut edge is redrawn from the coloured shape,
# and a coral copy is made for the inspector's order (same shape, the green recoloured)
im = Image.open('ui-explore/v2/kit/props/make_sticker.png').convert('RGB')
rgb = np.asarray(im)
hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
ink = ((hsv[..., 1] > 60) | (hsv[..., 2] < 120)).astype(np.uint8)
k, lab, st, _ = cv2.connectedComponentsWithStats(ink)
ink = (lab == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))).astype(np.uint8)
ker = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * 27 + 1, 2 * 27 + 1))
edge = cv2.dilate(ink, ker)
cs, _ = cv2.findContours(edge, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
a = np.zeros(edge.shape, np.uint8); cv2.drawContours(a, cs, -1, 255, -1, cv2.LINE_AA)
a = cv2.GaussianBlur(a, (3, 3), 0)
def save(arr, name):
    out = Image.fromarray(arr).convert('RGBA'); out.putalpha(Image.fromarray(a))
    out = out.crop(out.getbbox()); out.thumbnail((640, 640), Image.LANCZOS)
    out.save(f'{OUT}/{name}.png', optimize=True); print(name, out.size)
save(rgb, 'ui_make')
h = hsv.astype(np.int16)
green = (h[..., 0] > 22) & (h[..., 0] < 50) & (h[..., 1] > 50)
coral = h.copy()
coral[..., 0][green] = 7                                           # coral hue (OpenCV 0-180)
coral[..., 1][green] = np.clip(h[..., 1][green] * 1.6, 0, 255)     # a bit more saturated, like --coral
coral[..., 2][green] = np.clip(h[..., 2][green] * 1.3, 0, 255)
save(cv2.cvtColor(coral.astype(np.uint8), cv2.COLOR_HSV2RGB), 'ui_make_hot')
