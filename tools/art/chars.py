"""Character sprites: pixelated photo heads + painted-then-pixelated bodies.
Sheet layout per character: 4 rows (down, left, right, up) x 8 cols
  0 idle, 1-4 walk, 5 work (typing), 6 evil (scheming), 7 power pose.
Frame = 36x52 final px. Also writes <id>_power.png (transformed look) where relevant,
portraits/<id>.png (64x64) and chars_meta.json (eye positions etc).
Run: python3 tools/art/chars.py   (needs numpy + pillow; photos in tools/art/photos/, gitignored)"""
import json, math, os, random
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter, ImageOps
from hires import Canvas, S, shrink, quantize, outline, shade

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
PH = os.path.join(os.path.dirname(__file__), 'photos')
OUT = os.path.join(ROOT, 'public', 'assets', 'chars')
POUT = os.path.join(ROOT, 'public', 'assets', 'portraits')
FW, FH = 36, 52
HEAD = 30
FACES = json.load(open(os.path.join(PH, 'faces.json'))) if os.path.exists(os.path.join(PH, 'faces.json')) else {}

# ------------------------------------------------------------------ heads from photos
CROPX = {'5': .95}

def head_crop(n, sx=.55, top=.7, bot=1.08):
    sx = CROPX.get(n, sx)
    im = Image.open(os.path.join(PH, f'{n}.png')).convert('RGBA'); x, y, w, h = FACES[n]
    box = (int(x - sx * w), int(y - top * h), int(x + (1 + sx) * w), int(y + bot * h))
    c = im.crop(box)
    eye = ((x + .3 * w - box[0]) / c.width, (x + .7 * w - box[0]) / c.width, (y + .42 * h - box[1]) / c.height)
    face = ((x + .5 * w - box[0]) / c.width, (y + .62 * h - box[1]) / c.height)
    return c, eye, face

def pixel_head(img, size, colors=14):
    rgb = img.convert('RGB'); a = img.getchannel('A')
    rgb = ImageEnhance.Color(rgb).enhance(1.3); rgb = ImageEnhance.Contrast(rgb).enhance(1.15)
    rgb = rgb.filter(ImageFilter.UnsharpMask(3, 160, 2))
    w = size; h = max(1, round(img.height * size / img.width))
    small = rgb.resize((w, h), Image.LANCZOS); sa = np.array(a.resize((w, h), Image.LANCZOS))
    q = small.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    out = np.zeros((h, w, 4), np.uint8); out[..., :3] = np.array(q); out[..., 3] = (sa > 120) * 255
    out[..., 3] = keep_largest(out[..., 3] > 0) * 255
    return Image.fromarray(out, 'RGBA')

def keep_largest(mask):
    """Drop stray specks: keep only the biggest connected blob."""
    h, w = mask.shape; lab = np.zeros((h, w), int); best = (0, 0); n = 0
    for y in range(h):
        for x in range(w):
            if mask[y, x] and not lab[y, x]:
                n += 1; st = [(y, x)]; lab[y, x] = n; cnt = 0
                while st:
                    cy, cx = st.pop(); cnt += 1
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not lab[ny, nx]:
                            lab[ny, nx] = n; st.append((ny, nx))
                if cnt > best[0]: best = (cnt, n)
    return lab == best[1]

def sample(img, fx0, fy0, fx1, fy1):
    a = np.array(img.convert('RGBA')).astype(float)
    H, W = a.shape[:2]
    reg = a[int(fy0 * H):max(int(fy1 * H), int(fy0 * H) + 1), int(fx0 * W):max(int(fx1 * W), int(fx0 * W) + 1)]
    m = reg[..., 3] > 200
    if m.sum() == 0: return (120, 90, 70)
    return tuple(int(v) for v in np.median(reg[..., :3][m], axis=0))

def back_head(front, hair):
    """Back of the head: the head silhouette filled with hair, with strands."""
    a = np.array(front)[..., 3] > 0
    h, w = a.shape
    out = np.zeros((h, w, 4), np.uint8)
    rnd = random.Random(sum(hair))
    for y in range(h):
        for x in range(w):
            if a[y, x]:
                k = 0.78 + 0.22 * (1 - y / h) + (0.08 if (x + rnd.randrange(2)) % 4 == 0 else 0)
                out[y, x, :3] = shade(hair, min(k, 1.0) if k <= 1 else 1.0) if k <= 1 else shade(hair, 1 + (k - 1))
                out[y, x, 3] = 255
    return Image.fromarray(out, 'RGBA')

# ------------------------------------------------------------------ drawn heads (NPCs w/o photos)
def drawn_head(spec, size=HEAD):
    """spec: skin, hair, style, extras(list). Painted at hi-res then pixelated."""
    c = Canvas(size, size + 2)
    sk = spec['skin']; hr = spec.get('hair', (60, 40, 30)); st = spec.get('style', 'short'); ex = spec.get('extras', [])
    cx = size / 2
    if st in ('long', 'bob', 'curly'):
        if st == 'long': c.rrect(cx - 12, 4, 24, 27, 8, shade(hr, .85))
        elif st == 'bob': c.rrect(cx - 12, 4, 24, 20, 8, shade(hr, .85))
        else:
            for k in range(14): a = k / 14 * math.tau; c.ellipse(cx - 4 + math.cos(a) * 10, 9 + math.sin(a) * 9, 8, 8, shade(hr, .9))
    c.ellipse(cx - 9, 7, 18, 21, sk)                                   # face
    c.ellipse(cx - 11, 15, 4, 5, shade(sk, .9)); c.ellipse(cx + 7, 15, 4, 5, shade(sk, .9))  # ears
    if st == 'bald':
        c.ellipse(cx - 9.5, 5, 19, 14, sk); c.ellipse(cx - 5, 6, 6, 3, shade(sk, 1.25))
        c.rect(cx - 10, 13, 2.5, 5, shade(hr, 1)); c.rect(cx + 7.5, 13, 2.5, 5, shade(hr, 1))
    elif st == 'beanie':
        c.ellipse(cx - 10, 3, 20, 13, spec.get('hat', (220, 80, 60))); c.rect(cx - 10, 10, 20, 4, shade(spec.get('hat', (220, 80, 60)), .8))
    elif st == 'toque':
        c.ellipse(cx - 10, 2, 20, 14, spec.get('hat', (200, 40, 40))); c.rect(cx - 10, 10, 20, 4, (240, 240, 240)); c.ellipse(cx - 2, 0, 4, 4, (240, 240, 240))
    elif st == 'slick':
        c.ellipse(cx - 9.5, 4, 19, 11, hr); c.poly([(cx - 9, 10), (cx + 9, 8), (cx + 9, 12), (cx - 9, 13)], hr)
    elif st == 'bun':
        c.ellipse(cx - 9.5, 4, 19, 11, hr); c.ellipse(cx - 4, 0, 8, 7, hr)
    elif st == 'curly':
        for k in range(9): c.ellipse(cx - 10 + k * 2.4, 3 + (k % 2) * 2, 6, 6, hr)
    else:
        c.ellipse(cx - 9.5, 4, 19, 11, hr)
        if st in ('long', 'bob'): c.rect(cx - 10, 8, 3, 12, hr); c.rect(cx + 7, 8, 3, 12, hr)
        if st == 'fringe': c.rect(cx - 8, 8, 16, 4, hr)
    # eyes / brows / mouth
    ey = 17
    c.rect(cx - 5.5, ey, 2.5, 3, (30, 26, 30)); c.rect(cx + 3, ey, 2.5, 3, (30, 26, 30))
    c.rect(cx - 5, ey, 1, 1, (255, 255, 255)); c.rect(cx + 3.5, ey, 1, 1, (255, 255, 255))
    c.rect(cx - 6, ey - 2.5, 3.5, 1, shade(hr, .8)); c.rect(cx + 2.5, ey - 2.5, 3.5, 1, shade(hr, .8))
    mouth = spec.get('mouth', 'smile')
    if mouth == 'smile': c.arc(cx - 3, 20, 6, 4, 20, 160, (150, 60, 60), .9)
    elif mouth == 'smirk': c.line([(cx - 2, 23.5), (cx + 3, 22.5)], (150, 60, 60), .9)
    elif mouth == 'flat': c.line([(cx - 2.5, 23.5), (cx + 2.5, 23.5)], (150, 60, 60), .9)
    c.ellipse(cx - 7, 20, 3, 2, (240, 150, 150, 120)); c.ellipse(cx + 4, 20, 3, 2, (240, 150, 150, 120))
    if 'glasses' in ex or 'bigglasses' in ex:
        r = 4.5 if 'bigglasses' in ex else 3.5
        col = spec.get('glasscol', (40, 40, 40))
        c.ellipse(cx - 4.2 - r, ey + 1.5 - r, 2 * r, 2 * r, None, col, .9); c.ellipse(cx + 4.2 - r, ey + 1.5 - r, 2 * r, 2 * r, None, col, .9)
        c.line([(cx - 4.2 + r, ey + 1.5), (cx + 4.2 - r, ey + 1.5)], col, .8)
    if 'shades' in ex:
        c.rrect(cx - 8, ey - 1, 7, 4, 1.5, (20, 20, 24)); c.rrect(cx + 1, ey - 1, 7, 4, 1.5, (20, 20, 24)); c.rect(cx - 1, ey, 2, 1, (20, 20, 24))
    if 'beard' in ex:
        c.poly([(cx - 8, 19), (cx + 8, 19), (cx + 6, 27), (cx, 30), (cx - 6, 27)], spec.get('beardcol', hr))
        c.ellipse(cx - 3, 22, 6, 3, shade(sk, .8))
    if 'mustache' in ex: c.rrect(cx - 4.5, 21, 9, 2, 1, hr)
    if 'earbuds' in ex:
        c.rect(cx - 11, 17, 2, 2.5, (250, 250, 250)); c.rect(cx + 9, 17, 2, 2.5, (250, 250, 250))
        c.line([(cx - 10, 19.5), (cx - 9, 31)], (250, 250, 250), .7); c.line([(cx + 10, 19.5), (cx + 9, 31)], (250, 250, 250), .7)
    if 'wrinkles' in ex: c.line([(cx - 7, 15), (cx - 4, 15)], shade(sk, .75), .5); c.line([(cx + 4, 15), (cx + 7, 15)], shade(sk, .75), .5)
    if 'scarf' in ex: c.rect(cx - 8, 26, 16, 4, spec.get('scarfcol', (200, 60, 90)))
    img = outline(quantize(c.shrink(), 20), darken=0.3)
    return img

# ------------------------------------------------------------------ bodies
def torso_shape(c, x, y, w, h, col, r=4): c.rrect(x, y, w, h, r, col)

def pattern_layer(kind, colors, w, h, rnd):
    """Returns a hi-res RGBA pattern image (final-size w x h)."""
    p = Canvas(w, h)
    base = colors[0]
    p.rect(0, 0, w, h, base)
    if kind == 'polka':
        for yy in range(-2, h, 4):
            for xx in range(-2, w, 4):
                off = 2 if (yy // 4) % 2 else 0
                p.ellipse(xx + off, yy, 1.6, 1.6, colors[1])
    elif kind == 'wavy':
        for k in range(-2, w + 4, 4):
            col = colors[1 + (k // 4) % (len(colors) - 1)]
            pts = [(k + 1.2 * math.sin(yy / 2.2), yy) for yy in range(0, h + 1)]
            p.line(pts, col, 1.8)
    elif kind == 'mesh':
        for k in range(-h, w + h, 3):
            p.line([(k, 0), (k + h, h)], colors[1], .5); p.line([(k + h, 0), (k, h)], colors[1], .5)
    elif kind == 'print':
        for _ in range(9):
            p.ellipse(rnd.uniform(-2, w), rnd.uniform(-2, h), rnd.uniform(3, 6), rnd.uniform(2, 4), rnd.choice(colors[1:]))
    elif kind == 'knit':
        for yy in range(0, h, 2): p.rect(0, yy, w, .5, shade(base, .85))
        for xx in range(0, w, 3): p.rect(xx, 0, .4, h, shade(base, .9))
    elif kind == 'plaid':
        for k in range(0, w, 5): p.rect(k, 0, 2, h, colors[1])
        for k in range(0, h, 5): p.rect(0, k, w, 2, colors[1])
        for k in range(0, w, 5): p.rect(k + 3, 0, .5, h, colors[2])
    elif kind == 'stripe':
        for k in range(0, h, 2): p.rect(0, k, w, 1, colors[1])
    return p.im

def masked(c, pat_img, x, y, shape_fn):
    """Paint pat_img into c clipped by shape drawn with shape_fn(canvas)."""
    m = Canvas(c.w, c.h); shape_fn(m)
    full = Image.new('RGBA', c.im.size, (0, 0, 0, 0)); full.alpha_composite(pat_img, (int(x * S), int(y * S)))
    alpha = m.im.getchannel('A')
    fa = full.getchannel('A'); full.putalpha(Image.fromarray(np.minimum(np.array(fa), np.array(alpha))))
    c.im.alpha_composite(full)

def body(c, spec, direction, frame, skin):
    """Paint a body into canvas c (frame coords). direction 0 down,1 left,2 right,3 up."""
    top = spec.get('top', (120, 120, 120)); pants = spec.get('pants', (60, 60, 70)); shoes = spec.get('shoes', (40, 36, 40))
    sleeves = spec.get('sleeves', 'long'); kind = spec.get('kind', 'normal')
    rnd = random.Random(7)
    walk = frame in (1, 2, 3, 4)
    ph = {1: 1, 2: 0, 3: -1, 4: 0}.get(frame, 0)  # leg phase
    bob = -1 if frame in (1, 3) else 0
    sway = spec.get('sway', 0) * ({1: 1, 2: 0, 3: -1, 4: 0}.get(frame, 0))
    side = direction in (1, 2)
    ty = 27 + bob
    if kind == 'potato':
        c.ellipse(5, 14 + bob, 26, 30, (176, 132, 80)); c.ellipse(8, 17 + bob, 12, 8, (200, 160, 104))
        for (px, py) in ((12, 26), (22, 30), (15, 36), (24, 22)): c.ellipse(px, py + bob, 2.5, 2, (130, 92, 56))
        if direction != 3:
            ex = 0 if not side else (2 if direction == 2 else -2)
            c.ellipse(11 + ex, 24 + bob, 5, 6, (255, 255, 255)); c.ellipse(20 + ex, 24 + bob, 5, 6, (255, 255, 255))
            c.ellipse(12.5 + ex, 26 + bob, 2.5, 3, (20, 20, 20)); c.ellipse(21.5 + ex, 26 + bob, 2.5, 3, (20, 20, 20))
            c.arc(14 + ex, 31 + bob, 7, 4, 20, 160, (90, 50, 30), .8)
        lph = ph * 2
        c.rect(12, 42, 3, 6 - max(0, lph), (176, 132, 80)); c.rect(21, 42, 3, 6 - max(0, -lph), (176, 132, 80))
        c.ellipse(10, 46 - max(0, lph), 6, 4, (230, 230, 230)); c.ellipse(20, 46 - max(0, -lph), 6, 4, (230, 230, 230))
        return
    if kind == 'dress':  # Dead Wife: floating bridal gown + veil
        c.poly([(12, ty), (24, ty), (31, 49), (5, 49)], (250, 250, 252))
        c.poly([(12, ty), (24, ty), (26, 36), (10, 36)], (240, 240, 246))
        for k in range(5): c.line([(10 + k * 4, 38), (7 + k * 5.5, 49)], (226, 226, 236), .6)
        c.ellipse(4, 46, 28, 5, (240, 240, 248))
        if direction != 3:
            c.ellipse(15, 34 + bob, 6, 5, (240, 120, 150)); c.ellipse(16, 33 + bob, 3, 3, (250, 200, 210))  # bouquet
            c.rect(12, 33 + bob, 4, 3, skin); c.rect(20, 33 + bob, 4, 3, skin)
        return
    # legs
    if kind != 'trench':
        if side:
            a = ph * 3
            c.rrect(14 + a, 41, 5, 7, 1.5, shade(pants, .85)); c.rrect(16 - a, 41, 5, 7, 1.5, pants)
            c.ellipse(13 + a + (1 if direction == 2 else -1), 46.5, 7, 4, shoes); c.ellipse(15 - a + (1 if direction == 2 else -1), 46.5, 7, 4, shade(shoes, 1.2))
        else:
            l = max(0, ph) * 2; r = max(0, -ph) * 2
            c.rrect(11.5, 41, 6, 7 - l, 1.5, pants); c.rrect(18.5, 41, 6, 7 - r, 1.5, pants)
            c.ellipse(10.5, 46 - l, 7.5, 4, shoes); c.ellipse(18, 46 - r, 7.5, 4, shoes)
    # arms (behind torso for side view far arm)
    def arm(x, y, swing, sleeve_col):
        if sleeves == 'none': sc = skin
        else: sc = sleeve_col
        c.rrect(x, y + swing, 4, 11, 2, sc)
        if sleeves == 'short': c.rrect(x, y + 5 + swing, 4, 6, 2, skin)
        c.ellipse(x - .3, y + 9.5 + swing, 4.6, 4, skin)
    sleeve_col = spec.get('sleeve', top)
    pose = 'walk'
    if frame == 5: pose = 'work'
    if frame == 6: pose = 'evil'
    if frame == 7: pose = 'power'
    # torso
    tx, tw = (11, 14) if side else (9.5, 17)
    tx += sway
    th = 15 if kind != 'trench' else 21
    def torso(m): m.rrect(tx, ty, tw, th, 4, (255, 255, 255))
    if pose == 'power' and not side:
        c.rrect(1, ty + 1, 9, 4, 2, sleeve_col if sleeves != 'none' else skin); c.rrect(26, ty + 1, 9, 4, 2, sleeve_col if sleeves != 'none' else skin)
        c.ellipse(-0.5, ty, 4.5, 5, skin); c.ellipse(32, ty, 4.5, 5, skin)
    elif side and pose not in ('work', 'evil'):
        sw = ph * 2.5 if walk else 0
        if direction == 2: arm(tx + 4 + sw * 0, ty + 1, 0, shade(sleeve_col, .85))
    patt = spec.get('pattern')
    if patt:
        masked(c, pattern_layer(patt, [top] + spec.get('pcolors', [shade(top, .7)]), tw + 2, th + 2, rnd), tx - 1, ty - 1, torso)
    else:
        torso(c) if False else c.rrect(tx, ty, tw, th, 4, top)
    c.rrect(tx, ty, tw, 2.5, 2, shade(top, 1.12)) if not patt else None
    # torso details
    if direction != 3:
        if kind == 'trench':
            c.poly([(tx + tw / 2, ty + 8), (tx + 2, ty), (tx + 6, ty)], shade(top, .9)); c.poly([(tx + tw / 2, ty + 8), (tx + tw - 2, ty), (tx + tw - 6, ty)], shade(top, .9))
            c.rect(tx + tw / 2 - 2, ty, 4, 3, (40, 50, 90)); c.rect(tx + tw / 2 - 2, ty + 1, 4, .8, (240, 240, 240))
            c.rect(tx, ty + 10, tw, 2, shade(top, .8)); c.rrect(tx + tw / 2 - 1.5, ty + 9.5, 3, 3, .8, (150, 130, 90))
            c.rect(tx + tw / 2 - .3, ty + 12, .6, 9, shade(top, .75))
        for acc in spec.get('acc', []):
            if acc == 'pearls':
                for k in range(7): c.ellipse(tx + 3.5 + k * 1.5, ty + 1 + abs(3 - k) * -.6 + 3, 1.4, 1.4, (250, 248, 236))
                c.rect(tx + tw / 2 - 1, ty + 6, 2, 2, (230, 190, 70))
            elif acc == 'chain': c.arc(tx + 3, ty - 4, tw - 6, 10, 20, 160, (210, 210, 220), .6)
            elif acc == 'pendant': c.arc(tx + 4, ty - 6, tw - 8, 14, 20, 160, (210, 210, 220), .5); c.poly([(tx + tw / 2 - 1.5, ty + 7), (tx + tw / 2 + 1.5, ty + 7), (tx + tw / 2, ty + 10)], (60, 90, 220))
            elif acc == 'catpin': c.ellipse(tx + 2, ty + 3, 4, 4, (250, 250, 250)); c.rect(tx + 3.2, ty + 4.5, .6, .6, (20, 20, 20)); c.rect(tx + 4.5, ty + 4.5, .6, .6, (20, 20, 20))
            elif acc == 'key': c.line([(tx + 4, ty), (tx + tw / 2, ty + 7), (tx + tw - 4, ty)], (30, 30, 30), .5); c.rect(tx + tw / 2 - .6, ty + 7, 1.2, 3.5, (60, 60, 60))
            elif acc == 'turtleneck': c.rrect(tx + tw / 2 - 4, ty - 1.5, 8, 4, 1.5, spec.get('neckcol', shade(top, .85)))
            elif acc == 'opencoat':
                c.rect(tx + tw / 2 - 2.5, ty, 5, th, spec.get('inner', (30, 30, 34)))
            elif acc == 'vneck': c.poly([(tx + tw / 2 - 3, ty), (tx + tw / 2 + 3, ty), (tx + tw / 2, ty + 7)], spec.get('inner', (245, 245, 245)))
            elif acc == 'cardigan':
                c.rrect(tx - 1, ty - .5, tw + 2, 4, 2, spec.get('cardcol', (220, 200, 160)))
                c.rrect(tx + 2, ty + 2, 3, 8, 1.5, spec.get('cardcol', (220, 200, 160))); c.rrect(tx + tw - 5, ty + 2, 3, 8, 1.5, spec.get('cardcol', (220, 200, 160)))
            elif acc == 'oneshoulder': c.poly([(tx, ty), (tx + 6, ty), (tx, ty + 5)], skin)
            elif acc == 'hoodie': c.rrect(tx + tw / 2 - 5, ty - 1.5, 10, 4, 2, shade(top, .8)); c.rect(tx + tw / 2 - 1.8, ty + 2, .6, 4, (230, 230, 230)); c.rect(tx + tw / 2 + 1.2, ty + 2, .6, 4, (230, 230, 230)); c.rrect(tx + 3, ty + 9, tw - 6, 4, 1.5, shade(top, .85))
            elif acc == 'tie': c.poly([(tx + tw / 2 - 1, ty), (tx + tw / 2 + 1, ty), (tx + tw / 2 + 1.5, ty + 9), (tx + tw / 2, ty + 11), (tx + tw / 2 - 1.5, ty + 9)], spec.get('tiecol', (180, 30, 40)))
            elif acc == 'badge': c.rect(tx + tw - 5, ty + 4, 3, 4, (250, 250, 250)); c.rect(tx + tw - 5, ty + 4, 3, 1, spec.get('badgecol', (64, 184, 180)))
    # trench skirt over legs
    if kind == 'trench':
        l = max(0, ph) * 2; r = max(0, -ph) * 2
        if side:
            a = ph * 3
            c.ellipse(13 + a, 46.5, 7, 4, shoes); c.ellipse(16 - a, 46.5, 7, 4, shoes)
        else:
            c.rect(12.5, 46, 4.5, 2, (60, 50, 60)); c.rect(19, 46, 4.5, 2, (60, 50, 60))
            c.ellipse(10.5, 47 - l, 7.5, 4, shoes); c.ellipse(18, 47 - r, 7.5, 4, shoes)
    # front arms
    if pose == 'power' and not side: pass
    elif pose == 'work':
        if side:
            c.rrect(tx + (6 if direction == 2 else 2), ty + 3, 4, 8, 2, sleeve_col if sleeves != 'none' else skin)
            c.ellipse(tx + (8 if direction == 2 else 0), ty + 8, 5, 4, skin)
        else:
            c.rrect(tx - 2, ty + 1, 4, 9, 2, sleeve_col if sleeves != 'none' else skin); c.rrect(tx + tw - 2, ty + 1, 4, 9, 2, sleeve_col if sleeves != 'none' else skin)
            if direction == 0: c.ellipse(tx + 2, ty + 8, 5, 4, skin); c.ellipse(tx + tw - 7, ty + 8 - (1 if frame % 2 else 0), 5, 4, skin)
    elif pose == 'evil':
        if not side:
            c.rrect(tx - 1.5, ty + 1, 4, 8, 2, sleeve_col if sleeves != 'none' else skin); c.rrect(tx + tw - 2.5, ty + 1, 4, 8, 2, sleeve_col if sleeves != 'none' else skin)
            if direction == 0: c.ellipse(tx + tw / 2 - 4.5, ty + 6, 5, 4.5, skin); c.ellipse(tx + tw / 2 - .5, ty + 6, 5, 4.5, shade(skin, .92))
        else:
            c.ellipse(tx + (9 if direction == 2 else 0), ty + 5, 5, 4.5, skin)
    elif side:
        sw = ph * 2.5 if walk else 0
        if direction == 1: arm(tx + 5, ty + 1, 0, sleeve_col)
        else: arm(tx + 5 - sw * 0, ty + 1, 0, sleeve_col)
    else:
        s1 = ph * 1.5 if walk else 0
        arm(tx - 3.5, ty + 1, s1, sleeve_col); arm(tx + tw - .5, ty + 1, -s1, sleeve_col)
    # held items
    if spec.get('cup') and direction != 3 and pose == 'walk' and not side:
        c.rrect(tx + tw - 1, ty + 9, 4, 5, 1, (250, 250, 250)); c.rect(tx + tw - 1, ty + 10.5, 4, 1.5, (150, 100, 60))
    if spec.get('pot') and direction != 3 and not side:
        c.rrect(tx + tw - 1, ty + 7, 6, 7, 2, (220, 236, 248, 230)); c.rect(tx + tw, ty + 10, 4, 4, (100, 58, 32)); c.rect(tx + tw + 4, ty + 8, 1.5, 4, (40, 40, 40))

# ------------------------------------------------------------------ character table
SK = lambda n: None  # placeholder; skin is sampled from photos
CHARS = {
    # playable evil residents
    'jackie':   dict(name='Jackie Bleastern Chan', photo='7', top=(150, 92, 72), pants=(52, 52, 62), shoes=(30, 30, 34), acc=['chain']),
    'bolo':     dict(name='BOLO', photo='23', top=(26, 26, 30), sleeves='short', pants=(54, 54, 62), shoes=(30, 30, 34), acc=['pendant', 'catpin'], sway=1.2),
    'doc':      dict(name='Doctor Ligma Shygma, Ph.D.', photo='12', top=(28, 28, 32), pattern='mesh', pcolors=[(225, 225, 225)], sleeves='short', pants=(30, 30, 36), acc=['key']),
    'papa':     dict(name='Papa', photo='24', kind='trench', top=(244, 230, 150), pattern='polka', pcolors=[(120, 56, 80)], pants=(40, 40, 60), shoes=(110, 70, 50)),
    'mama':     dict(name='D3 Mama', photo='25', top=(30, 30, 40), pattern='wavy', pcolors=[(236, 230, 214), (150, 150, 156), (236, 230, 214)], pants=(48, 48, 56)),
    'jeffonica':dict(name='Jeffonica Joubert', head=dict(skin=(236, 196, 168), hair=(230, 190, 90), style='long', mouth='smile'), top=(240, 140, 180), pants=(70, 90, 160), shoes=(250, 250, 250)),
    'va':       dict(name='VA Du Grupitol', photo='10', top=(246, 244, 238), sleeves='short', acc=['cardigan'], cardcol=(222, 204, 168), pants=(70, 90, 140)),
    'wiggler':  dict(name='Resident Evil (The Wiggler)', photo='9', top=(140, 96, 190), pattern='print', pcolors=[(90, 180, 140), (80, 130, 220), (170, 120, 220)], sleeves='none', acc=['oneshoulder'], pants=(36, 36, 44)),
    'rager':    dict(name='Rager Bannie', photo='5', top=(248, 248, 248), sleeves='short', pants=(80, 110, 160), cup=True),
    'sniper':   dict(name='Sniper Gonzalez', photo='8', top=(200, 44, 52), pattern='knit', pants=(48, 56, 80)),
    'suster':   dict(name='SUSTER-CHAN', photo='11', top=(26, 24, 28), sleeve=(120, 80, 64), pants=(30, 30, 36)),
    # facilitators
    'god':      dict(name='God', photo='1', top=(30, 36, 64), pants=(28, 28, 34), acc=['pearls']),
    'wgj':      dict(name='White Girl Jesus', photo='2', top=(112, 76, 52), pattern='knit', sleeves='none', acc=['turtleneck'], pants=(28, 28, 32)),
    'labaddie': dict(name='La Baddie', photo='3', top=(214, 214, 214), acc=['opencoat', 'turtleneck'], neckcol=(24, 24, 28), inner=(24, 24, 28), pants=(40, 40, 46)),
    # AI-only residents
    'deadwife': dict(name='Dead Wife', photo='4', kind='dress', top=(250, 250, 252)),
    'batman':   dict(name='BATMAN', photo='6', top=(26, 26, 30), acc=['vneck'], inner=(246, 246, 246), pants=(26, 26, 30)),
    'potato':   dict(name='Potato', kind='potato', head=None),
    # NPCs
    'coffeegirl': dict(name='Coffee Pot Girl', head=dict(skin=(232, 200, 176), hair=(20, 18, 22), style='long', extras=['earbuds'], mouth='flat'), top=(150, 150, 160), acc=['hoodie'], pants=(40, 40, 50), pot=True),
    'sugarjeff':  dict(name='Sugar Bush Jeff', head=dict(skin=(226, 180, 150), hair=(170, 160, 150), style='toque', hat=(190, 40, 40), extras=['beard', 'wrinkles'], beardcol=(190, 184, 176)), top=(190, 40, 40), pattern='plaid', pcolors=[(40, 20, 20), (240, 200, 60)], pants=(70, 80, 110), shoes=(110, 70, 40), cup=True),
    'seedguy':    dict(name='Seed Guy', head=dict(skin=(214, 176, 140), hair=(40, 30, 24), style='slick', extras=['shades', 'mustache'], mouth='smirk'), top=(70, 90, 50), kind='trench', pants=(40, 40, 30)),
    'baldcap':    dict(name='Big Bald Capital', head=dict(skin=(232, 196, 170), hair=(90, 70, 60), style='bald', mouth='smirk'), top=(50, 56, 76), acc=['vneck', 'tie'], inner=(240, 240, 245), pants=(50, 56, 76)),
    'dogmom':     dict(name='Dog Moms Inc.', head=dict(skin=(240, 204, 180), hair=(200, 120, 60), style='curly', extras=['glasses'], mouth='smile'), top=(250, 170, 190), pattern='polka', pcolors=[(120, 80, 50)], pants=(60, 60, 90)),
    'paperbros':  dict(name='Paper Bros', head=dict(skin=(236, 206, 186), hair=(150, 140, 130), style='bob', extras=['bigglasses'], glasscol=(200, 40, 140), mouth='smile'), top=(240, 236, 220), pattern='stripe', pcolors=[(120, 160, 210)], pants=(90, 80, 70)),
    'chickenmag': dict(name='Chicken Magazine', head=dict(skin=(236, 200, 176), hair=(170, 110, 70), style='bun', extras=['glasses', 'wrinkles'], mouth='flat'), top=(250, 220, 80), pants=(60, 50, 50)),
    'theater1':   dict(name='Theater Kids', head=dict(skin=(214, 170, 140), hair=(60, 40, 30), style='beanie', hat=(240, 150, 60), extras=['scarf'], mouth='smile'), top=(120, 70, 130), pants=(40, 40, 40)),
    'theater2':   dict(name='Theater Kids', head=dict(skin=(244, 214, 196), hair=(230, 120, 160), style='fringe', extras=['glasses'], mouth='smile'), top=(40, 160, 160), pants=(30, 30, 30)),
    'womanold':   dict(name='Womanhood Inc.', head=dict(skin=(238, 210, 196), hair=(220, 220, 226), style='curly', extras=['glasses', 'wrinkles'], mouth='smile'), top=(170, 120, 200), pants=(110, 100, 130)),
    'womanyoung': dict(name='Womanhood Inc.', head=dict(skin=(200, 150, 120), hair=(40, 26, 20), style='bun', mouth='smile'), top=(240, 120, 90), pants=(240, 240, 240)),
    'staffA':     dict(name='Startup Staff', head=dict(skin=(160, 110, 80), hair=(20, 16, 16), style='short', mouth='smile'), top=(80, 140, 200), acc=['badge'], pants=(50, 50, 60)),
    'staffB':     dict(name='Startup Staff', head=dict(skin=(242, 210, 186), hair=(110, 70, 40), style='fringe', extras=['glasses'], mouth='flat'), top=(110, 180, 110), acc=['badge'], badgecol=(240, 96, 140), pants=(60, 60, 80)),
    'staffC':     dict(name='Startup Staff', head=dict(skin=(210, 160, 120), hair=(30, 20, 16), style='long', mouth='smile'), top=(250, 200, 60), acc=['badge'], pants=(40, 50, 80)),
    'staffD':     dict(name='Startup Staff', head=dict(skin=(236, 196, 160), hair=(200, 160, 90), style='short', extras=['beard'], mouth='smile'), top=(60, 60, 70), acc=['hoodie'], pants=(80, 80, 90)),
}

def lemon_head():
    c = Canvas(HEAD, HEAD + 2)
    c.ellipse(2, 4, 26, 24, (250, 222, 50)); c.ellipse(0, 13, 5, 6, (250, 222, 50)); c.ellipse(25, 13, 5, 6, (250, 222, 50))
    c.ellipse(5, 6, 10, 6, (255, 244, 150)); c.ellipse(16, 1, 6, 4, (80, 170, 60))
    for k in range(10): c.rect(4 + k * 2.3, 10 + (k * 7) % 14, .8, .8, (220, 190, 30))
    # fire eyes + furious mouth
    for ex in (9, 18):
        c.poly([(ex - 1, 18), (ex + 1.5, 11), (ex + 4, 18)], (250, 120, 30)); c.ellipse(ex - .5, 15, 4, 4, (255, 220, 60)); c.rect(ex + .8, 16, 1.4, 1.6, (40, 20, 20))
    c.line([(8, 12), (13, 14)], (60, 30, 20), 1); c.line([(17, 14), (22, 12)], (60, 30, 20), 1)
    c.rrect(10, 21, 10, 4, 1.5, (120, 30, 30)); c.rect(11, 21, 8, 1.2, (250, 250, 250))
    return outline(quantize(c.shrink(), 16), darken=.35)

def compose(spec, head_front, head_back, eyes=None, power=False, cid=''):
    sheet = Image.new('RGBA', (FW * 8, FH * 4), (0, 0, 0, 0))
    for d in range(4):
        for f in range(8):
            c = Canvas(FW, FH)
            skin = spec.get('_skin', (230, 190, 160))
            if spec.get('kind') == 'dress' and d != 3:
                pass
            if spec.get('kind') == 'dress':
                # veil behind the head
                c.ellipse(7, 4 + (0 if f not in (1, 3) else -1), 22, 38, (250, 250, 255, 150))
            body(c, spec, d, f, skin)
            img = outline(quantize(c.shrink(), 40), darken=.32)
            frame = Image.new('RGBA', (FW, FH), (0, 0, 0, 0))
            frame.alpha_composite(img)
            if spec.get('kind') != 'potato':
                hd = head_back if d == 3 else head_front
                if d == 1: hd = ImageOps.mirror(head_front) if spec.get('mirror_left', True) else head_front
                bob = -1 if f in (1, 3) else 0
                if f == 6: bob += 1  # scheming hunch
                hx = (FW - hd.width) // 2 + (1 if d == 2 else -1 if d == 1 else 0)
                hy = 29 + bob - hd.height
                frame.alpha_composite(hd, (hx, max(0, hy)))
                if power and eyes and d != 3:
                    ex0, ex1, ey = eyes
                    col = spec.get('_eyecol', (255, 150, 30))
                    for exx in (ex0, ex1):
                        X = hx + int(exx * hd.width) if d != 1 else hx + int((1 - exx) * hd.width)
                        Y = max(0, hy) + int(ey * hd.height)
                        for dx in (-1, 0, 1):
                            for dy in (-1, 0):
                                if 0 <= X + dx < FW and 0 <= Y + dy < FH: frame.putpixel((X + dx, Y + dy), col + (255,))
                        if 0 <= X < FW and Y - 2 >= 0: frame.putpixel((X, Y - 2), shade(col, 1.3) + (255,))
            sheet.alpha_composite(frame, (f * FW, d * FH))
    return sheet

def main():
    os.makedirs(OUT, exist_ok=True); os.makedirs(POUT, exist_ok=True)
    meta = {}
    only = os.environ.get('ONLY')
    for cid, spec in CHARS.items():
        if only and cid not in only.split(','): continue
        eyes = None
        if spec.get('photo'):
            crop, eyes, face = head_crop(spec['photo'])
            hf = outline(pixel_head(crop, HEAD), color=(30, 24, 34))
            skin = sample(crop, face[0] - .08, face[1] - .05, face[0] + .08, face[1] + .05)
            hair = sample(crop, .35, .02, .65, .12)
            hb = outline(back_head(pixel_head(crop, HEAD), hair), color=(30, 24, 34))
            spec['_skin'] = skin
            pc, _, _ = head_crop(spec['photo'], sx=.6, top=.7, bot=1.35)
            portrait = pixel_head(pc, 56, colors=24)
            P = Image.new('RGBA', (64, 64), (0, 0, 0, 0)); P.alpha_composite(portrait, ((64 - portrait.width) // 2, max(0, 64 - portrait.height)))
            outline(P, color=(30, 24, 34)).save(os.path.join(POUT, f'{cid}.png'))
        elif spec.get('head'):
            hf = drawn_head(spec['head']); spec['_skin'] = spec['head']['skin']
            hb = outline(back_head(drawn_head(spec['head']), spec['head'].get('hair', (60, 40, 30))), color=(30, 24, 34))
            if spec['head'].get('style') in ('bald',): hb = hf
            eyes = (.36, .64, .58)
            P = Image.new('RGBA', (64, 64), (0, 0, 0, 0)); big = hf.resize((hf.width * 2, hf.height * 2), Image.NEAREST); P.alpha_composite(big, ((64 - big.width) // 2, 64 - big.height)); P.save(os.path.join(POUT, f'{cid}.png'))
        else:
            hf = hb = None
            P = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
        sheet = compose(spec, hf, hb)
        sheet.save(os.path.join(OUT, f'{cid}.png'))
        if cid == 'potato':
            P.alpha_composite(sheet.crop((0, 0, FW, FH)), (14, 10)); P.save(os.path.join(POUT, f'{cid}.png'))
        powers = {'jackie': (255, 140, 20), 'bolo': (110, 200, 255), 'god': (255, 220, 90), 'wgj': (255, 255, 255), 'mama': (255, 120, 160), 'sniper': (255, 60, 60), 'va': (200, 40, 40), 'labaddie': (240, 60, 160), 'suster': (180, 120, 255), 'doc': (120, 255, 170), 'papa': (255, 240, 160), 'deadwife': (200, 230, 255)}
        if cid in powers and hf is not None:
            spec['_eyecol'] = powers[cid]
            compose(spec, hf, hb, eyes, power=True).save(os.path.join(OUT, f'{cid}_power.png'))
        if cid == 'rager':
            lh = lemon_head(); compose(spec, lh, lh).save(os.path.join(OUT, 'rager_power.png'))
        meta[cid] = {'name': spec['name'], 'eyes': eyes, 'power': (cid in powers and hf is not None) or cid == 'rager'}
        print('ok', cid)
    mp = os.path.join(ROOT, 'public', 'assets', 'chars_meta.json')
    old = json.load(open(mp)) if (only and os.path.exists(mp)) else {}
    old.update(meta)
    json.dump(old, open(mp, 'w'), indent=1)

if __name__ == '__main__':
    main()
