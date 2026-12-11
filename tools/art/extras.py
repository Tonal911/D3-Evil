"""Rocky Bro, the caterpillar-dog, tiny Batman and item sprites. Run: python3 tools/art/extras.py"""
import os
import numpy as np
from PIL import Image, ImageEnhance
from hires import Canvas, quantize, outline, shade
from chars import keep_largest

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
PH = os.path.join(os.path.dirname(__file__), 'photos')
OUT = os.path.join(ROOT, 'public', 'assets')

def pixelate(img, w, colors=24, sat=1.2):
    rgb = ImageEnhance.Color(img.convert('RGB')).enhance(sat)
    h = round(img.height * w / img.width)
    small = rgb.resize((w, h), Image.LANCZOS); a = np.array(img.getchannel('A').resize((w, h), Image.LANCZOS))
    q = small.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    out = np.zeros((h, w, 4), np.uint8); out[..., :3] = np.array(q); out[..., 3] = keep_largest(a > 120) * 255
    return outline(Image.fromarray(out, 'RGBA'), color=(28, 24, 32))

def rocky():
    im = Image.open(os.path.join(PH, '21.png')).convert('RGBA').crop((280, 265, 582, 600))
    a = np.array(im); a[:100, :62, 3] = 0; a[50:90, 245:, 3] = 0
    im = Image.fromarray(a)
    pixelate(im, 46, 20).save(os.path.join(OUT, 'rocky.png'))

def caterpillar():
    im = Image.open(os.path.join(PH, 'caterpillar.png')).convert('RGBA')
    a = np.array(im).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    stem = (g > b + 40) & (r > g) & (r - b > 70)
    a[..., 3][stem] = 0
    im = Image.fromarray(a.astype(np.uint8))
    pixelate(im, 72, 18, 1.0).save(os.path.join(OUT, 'caterpillar.png'))
    pixelate(im, 150, 24, 1.0).save(os.path.join(OUT, 'caterpillar_boss.png'))

def tiny_batman():
    c = Canvas(16, 22)
    c.poly([(3, 9), (13, 9), (15, 20), (1, 20)], (40, 40, 60))         # cape
    c.rrect(4, 10, 8, 8, 2, (90, 90, 100)); c.rect(4, 15, 8, 1.5, (240, 200, 60))  # body + belt
    c.rect(5, 18, 2.5, 3, (40, 40, 50)); c.rect(8.5, 18, 2.5, 3, (40, 40, 50))
    c.rrect(4, 3, 8, 7, 2, (30, 30, 40)); c.poly([(4, 4), (5, 0), (6.5, 4)], (30, 30, 40)); c.poly([(9.5, 4), (11, 0), (12, 4)], (30, 30, 40))
    c.rect(5.5, 7, 5, 3, (230, 196, 170)); c.rect(5.5, 5, 2, 1, (255, 255, 255)); c.rect(8.5, 5, 2, 1, (255, 255, 255))
    outline(quantize(c.shrink(), 12), color=(20, 18, 24)).save(os.path.join(OUT, 'batman_tiny.png'))

def items():
    """Small item atlas, each 16x16: banana, paper, fish, cigarette, taco, dish, laptop-deck, seed, plastic, coffee."""
    names = ['banana', 'paper', 'fish', 'cigarette', 'taco', 'dish', 'deck', 'seed', 'plastic', 'coffee', 'lightning', 'note']
    atlas = Image.new('RGBA', (16 * len(names), 16), (0, 0, 0, 0))
    for i, n in enumerate(names):
        c = Canvas(16, 16)
        if n == 'banana': c.arc(2, -2, 12, 14, 30, 150, (250, 220, 60), 3); c.rect(12.5, 7, 1.5, 1.5, (90, 70, 30))
        elif n == 'paper': c.rect(3, 2, 10, 12, (250, 250, 250)); [c.rect(5, 4 + k * 2.2, 6, .7, (120, 130, 160)) for k in range(4)]
        elif n == 'fish': c.ellipse(1, 5, 11, 6, (90, 170, 230)); c.poly([(11, 8), (15, 4), (15, 12)], (70, 140, 210)); c.rect(3.5, 6.5, 1.5, 1.5, (20, 20, 20))
        elif n == 'cigarette': c.rect(1, 7, 12, 2.2, (250, 250, 250)); c.rect(1, 7, 3.5, 2.2, (220, 160, 80)); c.rect(12.5, 7, 1.5, 2.2, (250, 90, 40))
        elif n == 'taco': c.arc(1, 3, 14, 18, 180, 360, (240, 200, 90), 3); c.rect(3, 10, 10, 1.5, (90, 190, 80)); c.rect(4, 9, 3, 1.5, (220, 60, 60)); c.rect(9, 9, 2.5, 1.5, (250, 220, 90))
        elif n == 'dish': c.ellipse(1, 4, 14, 9, (240, 244, 250)); c.ellipse(4, 6, 8, 5, (200, 210, 220)); c.ellipse(6, 7, 3, 2, (190, 120, 60))
        elif n == 'deck': c.rect(1, 2, 14, 10, (40, 40, 50)); c.rect(2, 3, 12, 8, (70, 110, 220)); c.rect(3, 4, 7, 1.5, (255, 255, 255)); c.rect(0, 12, 16, 2, (180, 180, 190))
        elif n == 'seed': c.ellipse(4, 5, 8, 7, (150, 110, 60)); c.ellipse(7, 1, 4, 5, (110, 200, 90))
        elif n == 'plastic': c.rrect(4, 2, 8, 12, 2, (200, 230, 250, 200)); c.rect(6, 0, 4, 2.5, (80, 140, 240))
        elif n == 'coffee': c.rrect(4, 4, 8, 10, 2, (250, 250, 250)); c.rect(4, 7, 8, 3, (150, 100, 60)); c.arc(10, 6, 5, 5, 270, 90, (250, 250, 250), 1)
        elif n == 'lightning': c.poly([(9, 0), (3, 9), (8, 9), (6, 16), (13, 6), (8, 6)], (255, 230, 80))
        elif n == 'note': c.ellipse(2, 9, 5, 4, (30, 30, 30)); c.rect(6, 2, 1.2, 9, (30, 30, 30)); c.poly([(6, 2), (12, 4), (12, 6), (7, 4)], (30, 30, 30))
        atlas.alpha_composite(outline(quantize(c.shrink(), 12), darken=.4), (i * 16, 0))
    atlas.save(os.path.join(OUT, 'items.png'))
    return names

if __name__ == '__main__':
    rocky(); caterpillar(); tiny_batman(); print(items())
