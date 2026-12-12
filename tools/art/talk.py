"""Makes a mouth-open 'talk' frame for every cast sprite: public/assets/chars16/<id>_talk.png (16x32, front view).
Finds the face skin colour in the front idle frame, finds the mouth (darker pixels in the lower face, between skin),
and opens it: a dark 2-wide mouth with a hint of teeth/tongue, one pixel taller. Run: python3 tools/art/talk.py"""
import os, glob
from collections import Counter
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
D = os.path.join(ROOT, 'public/assets/chars16')
lum = lambda c: 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]

def talk(path):
    """Find the eyes (1-px dark pixels with lighter pixels on both sides, in the face rows),
    put the mouth one row under them, centred between the eyes, and open it 2x2."""
    im = Image.open(path).convert('RGBA'); fr = im.crop((0, 0, 16, 32)); px = fr.load()
    L = lambda x, y: lum(px[x, y]) if px[x, y][3] > 200 else 255
    eyes = {(x, y) for y in range(15, 22) for x in range(3, 13) if px[x, y][3] > 200 and L(x, y) < 60 and L(x - 1, y) > L(x, y) + 35 and L(x + 1, y) > L(x, y) + 35}
    best = None
    for y in range(15, 22):
        for a in range(3, 8):
            for b in range(a + 2, a + 6):
                if (a, y) in eyes and (b, y) in eyes and abs(a + b - 15) <= 1:
                    score = abs(a + b - 15) + abs(b - a - 3)
                    if best is None or score < best[0] or (score == best[0] and y > best[3]): best = (score, a, b, y)
    if best:
        _, a, b, y = best
        while (a, y + 1) in eyes or (b, y + 1) in eyes: y += 1
        mx, my = (a + b) // 2, y + 1; info = f'eyes {(a, b)} row {y}'
    else:
        mx, my = 7, 21; info = 'fallback'
    out = fr.copy(); o = out.load()
    M, T = (64, 16, 26, 255), (196, 72, 84, 255)
    for x in (mx, mx + 1): o[x, my] = M
    below = px[mx, my + 1]
    if below[3] > 200 and lum(below) > 70: o[mx, my + 1] = T; o[mx + 1, my + 1] = M
    return out, info

if __name__ == '__main__':
    sheet = []
    for p in sorted(glob.glob(os.path.join(D, '*.png'))):
        if p.endswith('_power.png') or p.endswith('_talk.png'): continue
        im, info = talk(p)
        cid = os.path.basename(p)[:-4]
        if im is None: print('skip', cid, info); continue
        im.save(os.path.join(D, cid + '_talk.png')); sheet.append((cid, Image.open(p).convert('RGBA').crop((0, 0, 16, 32)), im))
        print(cid, info)
    S = Image.new('RGBA', (len(sheet) * 36, 72), (60, 60, 70, 255))
    for i, (_, a, b) in enumerate(sheet): S.paste(a, (i * 36, 4), a); S.paste(b, (i * 36 + 17, 4), b)
    S.resize((S.width * 4, S.height * 4), Image.NEAREST).save('/tmp/claude-0/s/706582394564/scratchpad/talk_sheet.png')
