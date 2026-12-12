"""Renders the office (80s corporate building, spruced up by young people) to public/assets/map.png.
Painted smooth at high res, then pixelated. Final tile = 24px. Run: python3 tools/art/tiles.py"""
import json, os, random, re
from PIL import Image
from hires import Canvas, S, shrink, quantize, outline, soft_shadow, shade

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
F = 24  # final px per tile

def load_map():
    src = open(os.path.join(ROOT, 'public/shared/mapdata.js')).read()
    rows = json.loads(re.search(r'MAP_ROWS = (\[.*?\]);', src, re.S).group(1))
    areas = json.loads(re.search(r'AREAS = (\{.*?\});', src, re.S).group(1))
    return rows, areas

WALKABLE = set('.ktrDhAxybo')
SOLID_OBJ = set('dKSCMFPBRGHVTewoQU')

# ---------- palette: 80s office + young-people colour ----------
CARPET = [(146, 150, 158), (138, 142, 152), (152, 156, 162)]
CARPET_FLECK = [(120, 124, 134), (168, 170, 176), (130, 120, 128)]
ROOMCARPET = [(118, 128, 150), (110, 120, 142)]
LINO = [(238, 228, 200), (200, 128, 96)]
PARQ = [(196, 148, 92), (176, 128, 76), (210, 164, 106)]
WALL = (232, 226, 206); WALL_SH = (212, 204, 180); CAP = (122, 114, 104); CAP_HI = (150, 142, 130); BASEB = (110, 98, 84)
FRAME = (64, 128, 192); FRAME_D = (40, 92, 150); SKY = (176, 220, 248); SKY2 = (226, 242, 252)
TAPE_O = (244, 128, 40); TAPE_P = (240, 84, 150)
LAM = (240, 240, 234); LAM_E = (210, 210, 204); LAM_F = (178, 178, 174); LEG = (80, 80, 88)
BLACK = (40, 40, 46)
POP = [(64, 184, 180), (250, 200, 60), (240, 96, 140), (110, 170, 240), (150, 110, 220), (110, 200, 120), (250, 140, 70)]


def floor(c, x, y, ch, rnd, areas):
    px, py = x * F, y * F
    if ch in '.hAx y'.replace(' ', '') or ch in 'D':
        base = CARPET[(x + y) % 2]
        c.rect(px, py, F, F, base)
        c.rect(px, py, F, 0.5, shade(base, 1.06)); c.rect(px, py, 0.5, F, shade(base, 1.06))
        for _ in range(10):
            c.rect(px + rnd.uniform(0, F - 1), py + rnd.uniform(0, F - 1), 1, 1, rnd.choice(CARPET_FLECK))
    elif ch == 'r':
        base = ROOMCARPET[(x + y) % 2]; c.rect(px, py, F, F, base)
        for _ in range(8): c.rect(px + rnd.uniform(0, F - 1), py + rnd.uniform(0, F - 1), 1, 1, shade(base, 0.85))
    elif ch in 'kb':
        for i in range(2):
            for j in range(2):
                c.rect(px + i * 12, py + j * 12, 12, 12, LINO[(i + j + x + y) % 2])
        c.rect(px, py, F, 0.5, (190, 180, 160))
    elif ch == 't':
        for i in range(4):
            col = PARQ[(i + x + y) % 3]
            if (x + y) % 2 == 0: c.rect(px, py + i * 6, F, 6, col); c.rect(px, py + i * 6 + 5.5, F, 0.5, (140, 96, 56))
            else: c.rect(px + i * 6, py, 6, F, col); c.rect(px + i * 6 + 5.5, py, 0.5, F, (140, 96, 56))


def under_floor(rows, x, y):
    counts = {}
    for dx, dy in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
        yy, xx = y + dy, x + dx
        if 0 <= yy < len(rows) and 0 <= xx < len(rows[0]) and rows[yy][xx] in '.ktr':
            counts[rows[yy][xx]] = counts.get(rows[yy][xx], 0) + 1
    return max(counts, key=counts.get) if counts else '.'


def wall(c, x, y, ch, rows, rnd):
    px, py = x * F, y * F
    H = len(rows); W = len(rows[0])
    get = lambda xx, yy: rows[yy][xx] if 0 <= yy < H and 0 <= xx < W else ' '
    below, above, left, right = get(x, y + 1), get(x, y - 1), get(x - 1, y), get(x + 1, y)
    face = below not in '#WL '
    if ch == 'L':  # glass wall (the Fishbowl): you can see through it
        c.rect(px, py, F, F, (170, 214, 236, 150))
        c.rect(px, py, F, 2, (90, 110, 130)); c.rect(px, py + F - 2, F, 2, (90, 110, 130))
        if above in 'L' or below in 'L': c.rect(px + F / 2 - 1, py, 2, F, (90, 110, 130))
        c.line([(px + 4, py + 18), (px + 12, py + 6)], (240, 250, 255, 200), 1.2)
        if rnd.random() < 0.3: c.ellipse(px + 14, py + 10, 5, 5, rnd.choice(POP))  # stickers on glass
        return
    if face:
        c.rect(px, py, F, 6, CAP); c.rect(px, py, F, 1.5, CAP_HI)
        c.rect(px, py + 6, F, 15, WALL); c.rect(px, py + 18, F, 3, WALL_SH)
        c.rect(px, py + 21, F, 3, BASEB)
        if ch == 'W':
            c.rect(px + 1, py + 6.5, F - 2, 14, FRAME)
            c.rect(px + 2.5, py + 8, F - 5, 11, SKY)
            c.rect(px + 2.5, py + 8, F - 5, 4, SKY2)
            for k in range(6): c.rect(px + 2.5, py + 9 + k * 1.8, F - 5, 0.6, (200, 210, 214))  # venetian blinds
            c.rect(px + F / 2 - 0.75, py + 7, 1.5, 12, FRAME_D)
        elif rnd.random() < 0.28:  # posters the young people taped up
            col = rnd.choice(POP); pw = rnd.choice((9, 11, 13)); ox = rnd.uniform(2, F - pw - 2)
            c.rect(px + ox, py + 8, pw, 10, (250, 248, 240)); c.rect(px + ox + 1, py + 9, pw - 2, 8, col)
            kind = rnd.randrange(3)
            if kind == 0: c.ellipse(px + ox + pw / 2 - 2.5, py + 10, 5, 5, (250, 250, 250))
            elif kind == 1: c.poly([(px + ox + 2, py + 16), (px + ox + pw / 2, py + 10), (px + ox + pw - 2, py + 16)], (40, 40, 46))
            else:
                for k in range(3): c.rect(px + ox + 2, py + 11 + k * 2, pw - 4, 0.8, (255, 255, 255))
    else:
        c.rect(px, py, F, F, CAP)
        c.rect(px + 1, py + 1, F - 2, F - 2, shade(CAP, 1.08))
        if ch == 'W':
            vertical = above in '#W' and below in '#W'
            if vertical:
                inner_right = right in WALKABLE or right in SOLID_OBJ
                gx = px + (F - 10 if inner_right else 2)
                c.rect(gx, py, 8, F, FRAME); c.rect(gx + 1.5, py, 5, F, SKY)
                c.rect(gx + 1.5, py, 2, F, SKY2)
                for k in range(0, F, 3): c.rect(gx + 1.5, py + k, 5, 0.6, (200, 210, 214))
            else:
                c.rect(px, py + 8, F, 8, FRAME); c.rect(px, py + 9.5, F, 5, SKY); c.rect(px, py + 9.5, F, 2, SKY2)


def desk(c, x, y, rows, rnd):
    px, py = x * F, y * F
    get = lambda xx, yy: rows[yy][xx]
    L = get(x - 1, y) == 'd'; Rr = get(x + 1, y) == 'd'; U = get(x, y - 1) == 'd'; D = get(x, y + 1) == 'd'
    x0 = px + (0 if L else 1.5); x1 = px + F - (0 if Rr else 1.5)
    y0 = py + (0 if U else 2); y1 = py + F - (0 if D else 5)
    c.rect(x0, y0, x1 - x0, y1 - y0, LAM)
    if not U: c.rect(x0, y0, x1 - x0, 1, (252, 252, 248))
    if not D:
        c.rect(x0, y1, x1 - x0, 3, LAM_F); c.rect(x0, y1, x1 - x0, 0.6, LAM_E)
        if not L: c.rect(x0 + 0.5, y1 + 3, 1.5, 2, LEG)
        if not Rr: c.rect(x1 - 2, y1 + 3, 1.5, 2, LEG)
    if not L: c.rect(x0, y0, 0.7, y1 - y0, LAM_E)
    if not Rr: c.rect(x1 - 0.7, y0, 0.7, y1 - y0, LAM_E)
    # where is the person sitting? decides which way the monitor faces
    chairN = get(x, y - 1) == 'h'; chairS = get(x, y + 1) == 'h'; chairW = get(x - 1, y) == 'h'; chairE = get(x + 1, y) == 'h'
    k = rnd.random()
    if chairS:  # screen faces us
        if k < 0.7:
            c.rect(px + 5, py + 4, 14, 10, BLACK); c.rect(px + 6, py + 5, 12, 8, (70, 140, 210)); c.rect(px + 6, py + 5, 12, 3, (120, 190, 240))
            c.rect(px + 11, py + 14, 2, 2, BLACK); c.rect(px + 6, py + 16, 12, 2.5, (220, 220, 224))
        else:
            c.rect(px + 6, py + 8, 12, 8, (196, 198, 204)); c.rect(px + 7, py + 9, 10, 6, (150, 200, 240)); c.rect(px + 6, py + 16, 12, 3, (176, 178, 186))
    elif chairN:  # back of monitor
        if k < 0.7: c.rect(px + 5, py + 8, 14, 6, BLACK); c.rect(px + 6, py + 9, 12, 1, (70, 70, 80)); c.rect(px + 6, py + 4, 12, 2.5, (220, 220, 224))
        else: c.rect(px + 6, py + 6, 12, 7, (176, 178, 186)); c.ellipse(px + 10.5, py + 8, 3, 3, (240, 240, 240))
    elif chairW or chairE:
        sx = px + (3 if chairW else F - 11)
        c.rect(sx, py + 6, 8, 10, (196, 198, 204)); c.rect(sx + 1, py + 7, 6, 8, (150, 200, 240))
    # clutter: young-people desk life
    for _ in range(rnd.randrange(1, 3)):
        kind = rnd.randrange(7); cx = px + rnd.choice((2, 17, 19)); cy = py + rnd.choice((3, 12, 14))
        if kind == 0: c.ellipse(cx, cy, 3.5, 3.5, (250, 250, 250)); c.ellipse(cx + 0.8, cy + 0.8, 2, 2, (110, 64, 40))  # mug
        elif kind == 1: c.rrect(cx, cy, 2.5, 5, 1, rnd.choice(POP))  # water bottle
        elif kind == 2: c.rect(cx, cy, 3.5, 3.5, rnd.choice(((250, 236, 120), (250, 170, 200), (150, 230, 200))))  # post-it
        elif kind == 3: c.ellipse(cx, cy, 4, 4, (120, 80, 60)); c.ellipse(cx + 0.5, cy - 1, 3, 3, (90, 180, 90))  # succulent
        elif kind == 4: c.rect(cx - 1, cy, 6, 4, (250, 250, 250)); c.rect(cx, cy + 1, 4, 0.5, (160, 160, 170))  # papers
        elif kind == 5: c.arc(cx - 1, cy - 1, 6, 6, 180, 360, BLACK, 1)  # headphones
        else: c.ellipse(cx, cy, 3, 3, (240, 170, 60))  # orange


def chair(c, x, y, rows, rnd):
    px, py = x * F, y * F
    get = lambda xx, yy: rows[yy][xx]
    col = BLACK if rnd.random() < 0.75 else rnd.choice(((240, 240, 236), (64, 184, 180), (240, 96, 140)))
    hi = shade(col, 1.25) if col == BLACK else shade(col, 1.1)
    c.ellipse(px + 5, py + 6, 14, 13, col); c.ellipse(px + 7, py + 7.5, 9, 5, hi)
    if get(x, y + 1) == 'd': c.rrect(px + 5, py + 17, 14, 4, 2, shade(col, 0.8))      # backrest toward us
    elif get(x, y - 1) == 'd': c.rrect(px + 5, py + 2, 14, 4, 2, shade(col, 0.8))
    elif get(x - 1, y) == 'd': c.rrect(px + 18, py + 6, 4, 13, 2, shade(col, 0.8))
    elif get(x + 1, y) == 'd': c.rrect(px + 2, py + 6, 4, 13, 2, shade(col, 0.8))
    c.rect(px + 7, py + 20, 1.2, 1.2, (30, 30, 34)); c.rect(px + 16, py + 20, 1.2, 1.2, (30, 30, 34))


def counter(c, x, y, ch, rows, rnd):
    """Colourful kitchen island: yellow top with pink/teal mosaic, teal cabinets."""
    px, py = x * F, y * F
    get = lambda xx, yy: rows[yy][xx]
    K = 'KSCM'
    L = get(x - 1, y) in K; Rr = get(x + 1, y) in K; U = get(x, y - 1) in K; D = get(x, y + 1) in K
    c.rect(px, py, F, F, (250, 206, 72))
    for i in range(4):
        for j in range(4):
            if (i * 3 + j * 5 + x + y) % 4 == 0: c.rect(px + i * 6 + 1, py + j * 6 + 1, 4, 4, rnd.choice(((240, 96, 140), (64, 184, 180), (255, 255, 255))))
    if not L: c.rect(px, py, 1.5, F, (64, 160, 160))
    if not Rr: c.rect(px + F - 1.5, py, 1.5, F, (64, 160, 160))
    if not U: c.rect(px, py, F, 1.5, (255, 230, 140))
    if not D: c.rect(px, py + F - 5, F, 5, (64, 168, 168)); c.rect(px + 4, py + F - 3.5, 4, 1, (230, 230, 230)); c.rect(px + 16, py + F - 3.5, 4, 1, (230, 230, 230))
    if ch == 'S':
        c.rrect(px + 2, py + 4, 20, 14, 3, (190, 196, 206)); c.rrect(px + 4, py + 6, 16, 10, 2, (140, 150, 166))
        c.rect(px + 11, py + 1, 2, 5, (210, 214, 222))
    elif ch == 'C':  # 80s drip coffee maker + glass pot
        c.rrect(px + 3, py + 1, 16, 19, 2, (44, 40, 46)); c.rect(px + 5, py + 3, 12, 4, (90, 84, 92))
        c.rrect(px + 6, py + 10, 10, 9, 2, (220, 236, 248, 230)); c.rect(px + 7, py + 14, 8, 5, (100, 58, 32))
        c.rect(px + 16, py + 12, 2.5, 5, (44, 40, 46)); c.rect(px + 14, py + 4, 1.5, 1.5, (250, 70, 70))
    elif ch == 'M':  # almond microwave with dial
        c.rrect(px + 2, py + 3, 20, 15, 2, (226, 214, 186)); c.rect(px + 4, py + 5, 12, 11, (60, 56, 50))
        c.rect(px + 5, py + 6, 5, 3, (100, 96, 88)); c.ellipse(px + 17, py + 6, 3.5, 3.5, (150, 140, 120)); c.rect(px + 17.5, py + 12, 3, 4, (180, 170, 150))
    else:
        r = rnd.random()
        if r < 0.25: c.ellipse(px + 6, py + 7, 9, 9, (255, 255, 255)); c.ellipse(px + 7.5, py + 8.5, 6, 6, (240, 150, 60))  # fruit bowl
        elif r < 0.45: c.rrect(px + 14, py + 5, 4, 9, 1.5, (90, 170, 90))
        elif r < 0.6: c.rect(px + 5, py + 8, 10, 7, (250, 250, 250)); c.rect(px + 6, py + 9, 8, 1, (240, 96, 140))  # box of donuts


def plant(c, x, y, rnd):
    px, py = x * F, y * F
    kind = rnd.randrange(3)
    c.rrect(px + 7, py + 14, 10, 9, 2, (204, 104, 64)); c.rect(px + 7, py + 14, 10, 2, (230, 140, 96))
    greens = ((52, 140, 72), (40, 110, 60), (90, 180, 90), (120, 200, 110))
    if kind == 0:  # monstera
        for (lx, ly, w, h) in ((2, 3, 10, 8), (11, 1, 11, 9), (5, -3, 10, 8), (12, 7, 9, 7), (3, 8, 8, 7)):
            g = rnd.choice(greens); c.ellipse(px + lx, py + ly, w, h, g)
            c.line([(px + lx + w / 2, py + ly + h / 2), (px + lx + w / 2 + 2, py + ly + 1)], shade(g, 0.7), 0.6)
    elif kind == 1:  # tall snake plant
        for k in range(6):
            g = rnd.choice(greens); bx = px + 8 + k * 1.6
            c.poly([(bx, py + 15), (bx + 1.5, py - 4 + rnd.uniform(0, 6)), (bx + 3, py + 15)], g)
    else:  # fern
        for k in range(9):
            g = rnd.choice(greens); a = rnd.uniform(-1, 1)
            c.ellipse(px + 8 + a * 8, py + 2 + rnd.uniform(0, 10), 7, 4, g)


def obj(c, x, y, ch, rows, rnd, areas):
    px, py = x * F, y * F
    if ch == 'd': desk(c, x, y, rows, rnd)
    elif ch == 'h': chair(c, x, y, rows, rnd)
    elif ch in 'KSCM': counter(c, x, y, ch, rows, rnd)
    elif ch == 'P': plant(c, x, y, rnd)
    elif ch == 'F':  # almond 80s fridge covered in stuff
        c.rrect(px + 2, py - 12, 20, 34, 2, (232, 222, 196)); c.rect(px + 2, py - 12, 20, 1.5, (248, 242, 226))
        c.rect(px + 2, py, 20, 0.8, (180, 170, 150)); c.rect(px + 18, py - 8, 1.5, 6, (160, 150, 130)); c.rect(px + 18, py + 4, 1.5, 9, (160, 150, 130))
        for k in range(6): c.rect(px + 4 + rnd.uniform(0, 11), py - 10 + rnd.uniform(0, 26), 3, 3, rnd.choice(POP))
        c.rect(px + 5, py + 3, 8, 6, (250, 250, 250)); c.rect(px + 6, py + 4, 6, 0.6, (60, 60, 60)); c.rect(px + 6, py + 6, 5, 0.6, (60, 60, 60))  # a passive-aggressive note
    elif ch == 'B':  # filing shelf with colourful binders
        c.rect(px + 1, py - 8, 22, 30, (150, 150, 156)); c.rect(px + 2.5, py - 6.5, 19, 27, (110, 110, 118))
        for sy in (-6, 3, 12):
            c.rect(px + 2.5, py + sy + 8, 19, 1, (150, 150, 156))
            bx = px + 3
            while bx < px + 20:
                w = rnd.uniform(1.6, 3); c.rect(bx, py + sy + rnd.uniform(0, 1.5), w, 8 - rnd.uniform(0, 1.5), rnd.choice(POP + [(230, 230, 230), (50, 50, 60)])); bx += w + 0.5
    elif ch == 'R':  # big beige copier
        c.rrect(px + 1, py + 3, 22, 18, 2, (226, 220, 204)); c.rect(px + 1, py + 3, 22, 2, (244, 240, 230))
        c.rect(px + 4, py + 6, 16, 4, (80, 80, 90)); c.rect(px + 3, py + 13, 18, 2, (190, 184, 168)); c.rect(px + 3, py + 17, 18, 2, (190, 184, 168))
        c.rect(px + 18, py + 7, 2, 2, (90, 220, 110)); c.rect(px + 6, py + 1, 12, 3, (250, 250, 250))
    elif ch == 'w':
        c.rrect(px + 6, py + 10, 12, 13, 2, (232, 232, 236)); c.ellipse(px + 5, py - 5, 14, 16, (120, 190, 248, 230))
        c.ellipse(px + 7, py - 3, 4, 8, (210, 240, 255)); c.rect(px + 8, py + 13, 2.5, 2.5, (60, 120, 240)); c.rect(px + 13.5, py + 13, 2.5, 2.5, (240, 70, 70))
    elif ch == 'H':  # rolling whiteboard
        c.rect(px + 1, py - 8, 22, 22, (170, 174, 184)); c.rect(px + 2, py - 7, 20, 20, (252, 252, 252))
        for _ in range(3):
            bx, by = px + 3 + rnd.uniform(0, 12), py - 5 + rnd.uniform(0, 12)
            c.rrect(bx, by, 6, 4, 1, None, rnd.choice(((60, 90, 200), (40, 40, 40), (220, 60, 60))), 0.5)
        c.line([(px + 5, py + 8), (px + 11, py + 3), (px + 18, py + 9)], (60, 90, 200), 0.6)
        c.rect(px + 4, py + 14, 1.5, 7, (120, 124, 134)); c.rect(px + 18.5, py + 14, 1.5, 7, (120, 124, 134))
        c.ellipse(px + 2, py + 20, 3, 3, BLACK); c.ellipse(px + 19, py + 20, 3, 3, BLACK)
    elif ch == 'V':
        inbrief = areas['briefing'][0] - 1 <= x <= areas['briefing'][2] + 1 and areas['briefing'][1] - 2 <= y <= areas['briefing'][3]
        if inbrief:  # pull-down projector screen
            c.rect(px, py + 1, F, 2, (90, 90, 96)); c.rect(px + 1, py + 3, F - 2, 14, (246, 246, 240)); c.rect(px, py + 17, F, 1.5, (90, 90, 96))
        else:  # wall TV
            c.rect(px + 1, py + 2, F - 2, 14, BLACK); c.rect(px + 2.5, py + 3.5, F - 5, 11, (60, 100, 190))
            c.rect(px + 4, py + 5, 10, 1.5, (250, 250, 250)); c.rect(px + 4, py + 8, 14, 0.8, (200, 220, 255)); c.rect(px + 4, py + 10, 12, 0.8, (200, 220, 255))
    elif ch == 'G':  # God's 80s executive desk
        get = lambda xx, yy: rows[yy][xx]
        L = get(x - 1, y) == 'G'; Rr = get(x + 1, y) == 'G'
        c.rect(px, py + 1, F, 18, (110, 64, 40)); c.rect(px, py + 1, F, 1.5, (150, 96, 60)); c.rect(px, py + 19, F, 4, (80, 46, 30))
        if not L: c.rect(px, py + 1, 2, 22, (70, 40, 26))
        if not Rr: c.rect(px + F - 2, py + 1, 2, 22, (70, 40, 26))
        k = x % 5
        if k == 0: c.ellipse(px + 6, py + 2, 10, 6, (220, 190, 90)); c.rect(px + 10, py + 6, 2, 8, (200, 170, 70))  # brass lamp
        elif k == 2: c.rect(px + 4, py + 4, 16, 10, BLACK); c.rect(px + 5, py + 5, 14, 8, (240, 220, 140))
        elif k == 3: c.rect(px + 6, py + 7, 8, 4, (220, 60, 60)); c.rect(px + 6, py + 7, 8, 1.2, (250, 130, 130))  # the stapler
        elif k == 4: c.ellipse(px + 7, py + 6, 5, 5, (250, 250, 250)); c.ellipse(px + 8, py + 7, 3, 3, (230, 190, 60))  # gold mug
    elif ch == 'A':
        c.rrect(px + 4, py + 2, 16, 20, 4, (70, 44, 34)); c.rrect(px + 6, py + 4, 12, 14, 3, (110, 70, 50))
    elif ch == 'e':  # Seed Guy's grow tray under a purple lamp
        c.rect(px + 1, py + 6, 22, 14, (80, 54, 34)); c.rect(px + 2.5, py + 7.5, 19, 11, (60, 40, 26))
        for i in range(4):
            for j in range(2):
                c.ellipse(px + 4 + i * 4.5, py + 9 + j * 5, 3, 3, (120, 210, 100))
        c.rect(px + 2, py + 1, 20, 2, (200, 120, 250))
    elif ch == 'o':  # mustard corduroy couch + pillows
        get = lambda xx, yy: rows[yy][xx]
        L = get(x - 1, y) == 'o'; Rr = get(x + 1, y) == 'o'
        c.rect(px + (0 if L else 2), py + 3, F - (0 if L else 2) - (0 if Rr else 2), 18, (204, 150, 52))
        c.rect(px + (0 if L else 2), py + 3, F - (0 if L else 2) - (0 if Rr else 2), 6, (176, 124, 40))
        for k in range(0, F, 3): c.rect(px + k, py + 10, 0.6, 10, (186, 134, 44))
        if rnd.random() < 0.6: c.rrect(px + 6, py + 8, 8, 7, 2, rnd.choice(POP))
    elif ch == 'b':  # bar stool
        c.ellipse(px + 7, py + 7, 10, 10, rnd.choice(((240, 96, 140), (64, 184, 180), (250, 200, 60))))
        c.ellipse(px + 9, py + 8.5, 5, 3, (255, 255, 255, 120))
    elif ch == 'D' and x == len(rows[0]) - 2:   # the clients' entrance on the outer wall: glass door, brass handle, welcome mat
        c.rect(px + 2, py - 14, F - 2, F + 14, (90, 62, 44)); c.rect(px + 5, py - 11, F - 8, F + 9, (176, 214, 222)); c.rect(px + 5, py - 11, F - 8, F + 9, (226, 244, 248, 110))
        c.rect(px + 7, py - 9, 3, F + 4, (240, 252, 252, 170)); c.rect(px + 6, py + 2, 2, 7, (220, 186, 90))
        c.rect(px - 10, py + 3, 10, F - 6, (150, 60, 60)); c.rect(px - 9, py + 5, 8, F - 10, (176, 84, 76))
        c.rect(px + 4, py - 18, 14, 4, (60, 140, 80)); c.rect(px + 6, py - 17, 10, 2, (220, 255, 220))
    elif ch == 'D':
        c.rect(px, py, 2, F, (150, 110, 70)); c.rect(px + F - 2, py, 2, F, (150, 110, 70))
    elif ch == 'Q':  # closed call booth: walnut frame, frosted glass door, felt inside, little 'occupied' light
        c.rrect(px + 1, py - 14, 22, 36, 2, (92, 62, 44)); c.rect(px + 1, py - 14, 22, 2, (126, 88, 62))
        c.rect(px + 4, py - 10, 16, 28, (178, 210, 214)); c.rect(px + 4, py - 10, 16, 28, (220, 240, 244, 120))
        c.rect(px + 5, py - 9, 3, 26, (240, 252, 252, 150)); c.rect(px + 4, py + 2, 16, 1, (150, 186, 190))
        c.rect(px + 17, py + 3, 1.5, 6, (60, 50, 44)); c.rect(px + 8, py - 13, 8, 1.2, (240, 240, 230))
        c.ellipse(px + 10.5, py - 17, 3, 3, (120, 230, 120))
    elif ch == 'U':  # tall 80s wood-veneer storage cupboard, two doors
        c.rrect(px + 1, py - 12, 22, 34, 1.5, (170, 120, 74)); c.rect(px + 1, py - 12, 22, 2, (200, 150, 100))
        c.rect(px + 11.5, py - 10, 1, 31, (110, 74, 44)); c.rect(px + 2.5, py + 19, 19, 1.5, (120, 82, 50))
        for k in range(4): c.rect(px + 3 + k * 5, py - 9, 0.5, 27, (156, 108, 66))
        c.rect(px + 9.5, py + 1, 1.2, 4, (230, 210, 150)); c.rect(px + 13.5, py + 1, 1.2, 4, (230, 210, 150))


def decor_floor(c, rows, areas, rnd):
    """Tape lines on the carpet (orange + pink, like the real office) and rugs."""
    H, W = len(rows), len(rows[0])
    def run(y, x0, x1, col, off):
        c.rect(x0 * F, y * F + off, (x1 - x0) * F, 1.6, col)
    run(12, 6, 38, TAPE_O, 9); run(12, 6, 38, TAPE_P, 13)
    run(35, 6, 29, TAPE_O, 4); run(35, 6, 29, TAPE_P, 8)
    c.rect(25 * F + 8, 13 * F, 1.6, 22 * F, TAPE_O); c.rect(25 * F + 12, 13 * F, 1.6, 22 * F, TAPE_P)
    # lounge rug by the couches
    c.rrect(16.5 * F, 36.5 * F, 4 * F, 2.4 * F, 6, (64, 184, 180)); c.rrect(17 * F, 37 * F, 3 * F, 1.4 * F, 4, (250, 200, 60))
    c.rrect(25.5 * F, 36.5 * F, 3 * F, 2.4 * F, 6, (240, 96, 140))
    # God's oriental rug
    c.rrect(17.6 * F, 6.9 * F, 7.8 * F, 2.6 * F, 4, (150, 40, 52)); c.rrect(18 * F, 7.2 * F, 7 * F, 2 * F, 3, None, (230, 190, 90), 1)
    # briefing room rug
    b = areas['briefing']
    c.rrect((b[0] + 1) * F, (b[1] + 2) * F, (b[2] - b[0] - 1) * F, (b[3] - b[1] - 4) * F, 10, (120, 64, 60, 110))


def render():
    rows, areas = load_map()
    H, W = len(rows), len(rows[0])
    rnd = random.Random(11)
    fl = Canvas(W * F, H * F, (22, 20, 30, 255))
    for y in range(H):
        for x in range(W):
            ch = rows[y][x]
            if ch == ' ' or ch in '#WL': continue
            f = ch if ch in '.ktr' else under_floor(rows, x, y)
            if ch in 'hAxyD': f = under_floor(rows, x, y)
            if ch == 'b': f = 'k'
            floor(fl, x, y, f, rnd, areas)
    decor_floor(fl, rows, areas, rnd)
    walls = Canvas(W * F, H * F)
    for y in range(H):
        for x in range(W):
            if rows[y][x] in '#WL': wall(walls, x, y, rows[y][x], rows, random.Random(x * 31 + y * 17))
    objs = Canvas(W * F, H * F)
    for y in range(H):
        for x in range(W):
            ch = rows[y][x]
            if ch in SOLID_OBJ or ch in 'hAbD':
                obj(objs, x, y, ch, rows, random.Random(x * 131 + y * 71), areas)
    print('painted; pixelating...')
    base = fl.shrink()
    shadow = shrink(soft_shadow(objs.im, 2, 80, 1.5)) if False else None
    o = objs.shrink(); w = walls.shrink()
    # cheap drop shadow at final res
    import numpy as np
    oa = np.array(o)[..., 3] > 0
    sh = np.zeros(oa.shape + (4,), np.uint8)
    sh[2:, 1:][oa[:-2, :-1]] = (20, 16, 30, 70)
    out = Image.alpha_composite(base, Image.fromarray(sh, 'RGBA'))
    out = Image.alpha_composite(out, w)
    out = Image.alpha_composite(out, outline(o, darken=0.4))
    out = quantize(out, 128)
    p = os.path.join(ROOT, 'public/assets/map.png')
    out.save(p, optimize=True)
    return out


if __name__ == '__main__':
    im = render()
    print('map', im.size)
