"""Main cast as Pokemon Emerald-style overworld sprites (16x32 frames).

Shared body / walk framework derived from the approved Bolo sprite (bolo_em.py):
same head size, face construction, coloured outlines, arm/leg poses and walk timing.
Each character = head style (ASCII per view) + hair length (tips) + palette + outfit
(torso template, sleeve type, pattern fn) + accessory overlays.

Output: public/assets/chars16/<id>.png  -- 8 cols x 4 rows of 16x32 frames.
  rows: 0 down, 1 left, 2 right (mirror of left), 3 up
  cols: 0 idle, 1-4 walk, 5 working (=idle), 6 scheming (half-closed eyes), 7 power (arms up)
Also writes <id>_power.png (4 x 40x40 transformation loop, facing down) for every caster.
Run: python3 tools/art/cast.py [review.png]
"""
import os
import shutil
import sys
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'chars16')
SCRATCH = '/tmp/claude-0/s/706582394564/scratchpad/'

# ---------------------------------------------------------------------------
# grid helpers
# ---------------------------------------------------------------------------
B16 = '.' * 16


def blank(w=16, h=32):
    return [['.'] * w for _ in range(h)]


def grid(rows):
    return [list(r) for r in rows]


def to_rows(g):
    return [''.join(r) for r in g]


def put(dst, y, x, s):
    for i, ch in enumerate(s):
        if ch != '.' and 0 <= y < len(dst) and 0 <= x + i < len(dst[0]):
            dst[y][x + i] = ch


def stamp(dst, src, dx=0, dy=0):
    for y, row in enumerate(src):
        for x, ch in enumerate(row):
            if ch == '.':
                continue
            X, Y = x + dx, y + dy
            if 0 <= Y < len(dst) and 0 <= X < len(dst[0]):
                dst[Y][X] = ch


def mirror(rows):
    return [r[::-1] for r in rows]


def layer(rows, y0):
    """rows placed starting at sprite row y0 -> full 16x32 grid"""
    g = blank()
    for i, r in enumerate(rows):
        assert len(r) == 16, (r, len(r))
        put(g, y0 + i, 0, r)
    return g


def overlay(g, ov):
    for y, x, s in ov:
        for i, ch in enumerate(s):
            if ch != '.':
                g[y][x + i] = ch if ch != '_' else '.'
    return g


# ---------------------------------------------------------------------------
# palette helpers
# ---------------------------------------------------------------------------
def mul(c, f):
    return tuple(max(0, min(255, int(v * f))) for v in c)


def mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def hair(m, o=None, h=None):
    """Bolo-like hair ramp from a mid colour."""
    O = o or mix(mul(m, 0.5), (40, 20, 30), 0.25)
    L = mix(mul(m, 1.28), (255, 240, 200), 0.12 if max(m) > 190 else 0.0)
    H = h or mix(mul(m, 1.55), (255, 246, 214), 0.35 if max(m) > 160 else 0.08)
    return {'O': O, 'D': mul(m, 0.76), 'M': m, 'L': L, 'H': H}


BLACK_HAIR = {'O': (10, 10, 16), 'D': (26, 26, 36), 'M': (42, 42, 56), 'L': (64, 66, 88), 'H': (98, 104, 138)}


def cloth(m, outline=None, light=None):
    """C outline, c base, k light, K highlight."""
    C = outline or mix(mul(m, 0.42), (20, 10, 40), 0.2)
    k = light or mix(m, (255, 255, 255), 0.18)
    K = mix(m, (255, 255, 255), 0.42)
    return {'C': C, 'c': m, 'k': k, 'K': K}


BLACK_TOP = {'C': (16, 16, 24), 'c': (36, 36, 46), 'k': (54, 54, 68), 'K': (88, 88, 108)}

SKIN = {
    'light': {'o': (123, 65, 65), 'd': (222, 148, 115), 's': (255, 197, 148), 'S': (255, 213, 180)},
    'pale': {'o': (124, 70, 76), 'd': (226, 164, 142), 's': (255, 212, 186), 'S': (255, 228, 210)},
    'warm': {'o': (126, 64, 56), 'd': (220, 140, 100), 's': (250, 188, 136), 'S': (255, 206, 164)},
    'olive': {'o': (98, 54, 40), 'd': (186, 120, 80), 's': (224, 164, 114), 'S': (240, 186, 138)},
    'tan': {'o': (94, 50, 36), 'd': (176, 108, 68), 's': (214, 150, 100), 'S': (232, 174, 124)},
    'brown': {'o': (76, 38, 26), 'd': (156, 94, 60), 's': (196, 132, 86), 'S': (216, 156, 108)},
    'dark': {'o': (46, 24, 18), 'd': (100, 58, 38), 's': (138, 86, 56), 'S': (164, 108, 72)},
}

LIGHT_DENIM = {'Q': (110, 140, 186), 'p': (168, 200, 232), 'q': (214, 232, 248)}
JEANS = {'Q': (30, 44, 92), 'p': (62, 94, 160), 'q': (98, 132, 198)}
DARK_JEANS = {'Q': (20, 24, 50), 'p': (40, 52, 96), 'q': (66, 82, 132)}
BLACK_PANTS = {'Q': (14, 14, 20), 'p': (34, 34, 44), 'q': (58, 58, 72)}

BASE_PAL = {
    '.': None, 'E': (0, 0, 0),
    'Q': (24, 28, 44), 'p': (52, 58, 84), 'q': (82, 90, 124),
    'Z': (32, 24, 24), 'z': (82, 66, 58),
    'W': (238, 238, 246), 'w': (172, 172, 194), 'g': (106, 106, 128), 'B': (57, 115, 230), 'P': (255, 255, 255),
    'm': (156, 64, 64), 'R': (222, 40, 46), 'r': (130, 20, 30), 'Y': (240, 196, 60), 'y': (176, 128, 30),
    'n': (122, 78, 42), 'G': (150, 236, 255), 'A': (90, 150, 255), 'a': (170, 210, 255),
}

# ---------------------------------------------------------------------------
# BOLO (approved, ported verbatim from bolo_em.py)
# ---------------------------------------------------------------------------
BOLO_PAL = {
    'O': (66, 36, 16), 'D': (98, 58, 30), 'M': (128, 80, 46), 'L': (164, 110, 66), 'H': (198, 144, 92),
    'o': (123, 65, 65), 'd': (222, 148, 115), 's': (255, 197, 148), 'S': (255, 213, 180), 'E': (0, 0, 0),
    'C': (16, 16, 24), 'c': (36, 36, 46), 'k': (54, 54, 68), 'K': (88, 88, 108),
    'W': (238, 238, 246), 'w': (172, 172, 194), 'g': (106, 106, 128), 'B': (57, 115, 230), 'P': (255, 255, 255),
    'Q': (24, 28, 44), 'p': (52, 58, 84), 'q': (82, 90, 124),
    'Z': (32, 24, 24), 'z': (82, 66, 58),
    'G': (150, 236, 255), 'A': (90, 150, 255), 'a': (170, 210, 255), 'Y': (235, 248, 255),
}

BOLO_DOWN = [B16] * 12 + [
    '.....OOOOOO.....',
    '...OOMMLLMMOO...',
    '..OMLHLLLLHLMO..',
    '..OMLHLDDLHLMO..',
    '.OMLLLDssDLLLMO.',
    '.OMLLDsSSsDLLMO.',
    '.OMLDsSSSSsDLMO.',
    '.OLDsSESSESsDLO.',
    '.OLDdsESSEsdDLO.',
    '.OLDodssssdoDLO.',
    '.OMDCcgddgcCDMO.',
    '.CODCccWwcPCDOC.',
    '.oSsCkwBBgkCsSo.',
    '.odsCccggccCsdo.',
    '..ooCccccccCoo..',
    '...QqpppppppQ...',
    '...QqppQQppqQ...',
    '...ZzzzZZzzzZ...',
    '....ZZZ..ZZZ....',
    B16,
]
BOLO_UP = [B16] * 12 + [
    '.....OOOOOO.....',
    '...OOMMLLMMOO...',
    '..OMLHLLLLHLMO..',
    '..OMLLHLLHLLMO..',
    '.OMLLLMLLMLLLMO.',
    '.OMLMLMMMMLMLMO.',
    '.OMLMDMMMMDMLMO.',
    '.ODLMDMLMMDMLDO.',
    '.ODLMDMMLMDMLDO.',
    '.ODMLDMMMMDLMDO.',
    '.ODMMDMMMMDMMDO.',
    '.CODMDDMMDDMDOC.',
    '.oSsCOODDOOCsSo.',
    '.odsCcOOOOcCsdo.',
    '..ooCccccccCoo..',
    '...QqpppppppQ...',
    '...QqppQQppqQ...',
    '...ZzzzZZzzzZ...',
    '....ZZZ..ZZZ....',
    B16,
]
BOLO_LEFT = [B16] * 12 + [
    '......OOOOO.....',
    '....OOMLLLMO....',
    '...OMLHHLLMMO...',
    '..OMLHLLMMLMDO..',
    '..OMMLMMMLLMDO..',
    '..oSSDMMMLMMDO..',
    '..oSSsDMMLLMDO..',
    '..oSSEsDMLLMDO..',
    '..odsEsdDMLMDO..',
    '...oddsdDMLMDO..',
    '....CoddDMLMDO..',
    '....CwCKkDMLO...',
    '....wBCkkCOO....',
    '....CgkdsocC....',
    '....CccoocCC....',
    '.....QqpppQ.....',
    '.....QqppQ......',
    '....ZzzzzZ......',
    '.....ZZZZ.......',
    B16,
]
HAIR = set('OMLHD')

BOLO_ARMS = {'n': ['C..', 'oSs', 'ods', '.oo'],
             'f': ['C..', 'CKk', 'oSs', 'ods', '.oo'],
             'b': ['C..', 'oSs', '.oo'],
             'u': ['.oo', 'oSs', 'ods', 'CKk', 'CKk']}
BOLO_SIDE_TORSO = ['....CoddCkkC....',
                   '....CwkkkkkC....',
                   '....wBkkkkcC....',
                   '....CgkkkkcC....',
                   '....CcccccCC....']
BOLO_SIDE_ARMS = {'n': ['CKkC', 'CkkC', '.dso', '.oo.'], 'f': ['CKkC', 'CkkC', 'dso.', 'oo..']}


def split_fb(rows, view):
    """Bolo's layer split of a full idle frame (front/back)."""
    g = grid(rows)
    head, tips, body = blank(), blank(), blank()
    for y in range(32):
        for x in range(16):
            ch = g[y][x]
            if ch == '.':
                continue
            if y <= 21:
                head[y][x] = ch
            elif y <= 26:
                if ch in HAIR:
                    tips[y][x] = ch
                    body[y][x] = 'C' if x in (1, 14) or (view == 'down' and x in (4, 11)) else 'c'
                else:
                    body[y][x] = ch
    for y in range(23, 27):
        for x in list(range(0, 4)) + list(range(12, 16)):
            body[y][x] = '.'
    return head, tips, body


def split_side(rows):
    g0 = grid(rows)
    head, tips = blank(), blank()
    for y in range(32):
        for x in range(16):
            ch = g0[y][x]
            if y <= 21 and ch != '.':
                head[y][x] = ch
            elif 22 <= y <= 26 and ch in HAIR and x >= 8:
                tips[y][x] = ch
    return head, tips


# ---------------------------------------------------------------------------
# shared poses (from Bolo)
# ---------------------------------------------------------------------------
LEGS_FB = {
    'stand': ['...QqpppppppQ...', '...QqppQQppqQ...', '...ZzzzZZzzzZ...', '....ZZZ..ZZZ....'],
    'stepL': ['...QqpppppppQ...', '...QqppQQppQ....', '...ZzzzZ.ZzZ....', '....ZZZ.........'],
    'stepR': ['...QqpppppppQ...', '....QqpQQppqQ...', '....ZzZ.ZzzzZ...', '.........ZZZ....'],
}
LEGS_SIDE = {
    'stand': ['.....QqpppQ.....', '.....QqppQ......', '....ZzzzzZ......', '.....ZZZZ.......'],
    'stepA': ['....QqpppqQ.....', '...QqpQ.QpQ.....', '..ZzzZ..QpQ.....', '..ZZZZ...ZZZ....'],
    'stepB': ['....QpppqqQ.....', '...QpQ..QqpQ....', '..ZZZZ..ZzzZ....', '.........ZZZ....'],
}
# (legs, bob, torso dx, hair-tip dx, left arm, right arm)
CYCLE_FB = [('stepL', 1, -1, 0, 'b', 'f'), ('stand', 0, -1, -1, 'n', 'n'),
            ('stepR', 1, 1, 0, 'f', 'b'), ('stand', 0, 1, 1, 'n', 'n')]
# (legs, bob, arm dx, hair-tip dx)
CYCLE_SIDE = [('stepA', 1, 1, 0), ('stand', 0, 0, 1), ('stepB', 1, -1, 0), ('stand', 0, 0, -1)]

ARMS = {
    'tee': {'n': ['CKk', 'oSs', 'ods', '.oo'], 'f': ['CKk', 'CKk', 'oSs', 'ods', '.oo'],
            'b': ['CKk', 'oSs', '.oo'], 'u': ['.oo', 'oSs', 'ods', 'CKk', 'CKk']},
    'long': {'n': ['CKk', 'CKk', 'oSs', '.oo'], 'f': ['CKk', 'CKk', 'CKk', 'oSs', '.oo'],
             'b': ['CKk', 'oSs', '.oo'], 'u': ['.oo', 'oSs', 'CKk', 'CKk', 'CKk']},
    'bare': {'n': ['oSs', 'dSs', 'ods', '.oo'], 'f': ['oSs', 'dSs', 'oSs', 'ods', '.oo'],
             'b': ['oSs', 'ods', '.oo'], 'u': ['.oo', 'oSs', 'ods', 'oSs', 'oSs']},
}
SIDE_ARMS = {
    'tee': {'n': ['CKkC', 'CkkC', '.dso', '.oo.'], 'f': ['CKkC', 'CkkC', 'dso.', 'oo..']},
    'long': {'n': ['CKkC', 'CkkC', 'CkkC', '.dso'], 'f': ['CKkC', 'CkkC', 'CkkC', 'dso.']},
    'bare': {'n': ['oSso', 'odso', '.dso', '.oo.'], 'f': ['oSso', 'odso', 'dso.', 'oo..']},
}

TORSO = {
    'down': ['..CKkkcddckkkC..', '.CKkkkkcccckkkC.', '....CkkccccC....', '....CkcccccC....', '....CccccccC....'],
    'up': ['..CKkkkkkkkkkC..', '.CKkkkkkkkkkkkC.', '....CkkkkkcC....', '....CkkkkccC....', '....CccccccC....'],
    'left': ['....CoddCkkC....', '....CKkkkkkC....', '....CKkkkkcC....', '....CkkkkkcC....', '....CcccccCC....'],
}

# ---------------------------------------------------------------------------
# head styles: rows ending at sprite row 21 (may start above row 12)
# ---------------------------------------------------------------------------
HEADS = {
    'long': {'down': BOLO_DOWN[12:22], 'up': BOLO_UP[12:22], 'left': BOLO_LEFT[12:22]},
    'side': {
        'down': ['.....OOOOOO.....',
                 '...OOMLMMLLOO...',
                 '..OMHDLLHHLLMO..',
                 '.OMLDLLHLLLLLMO.',
                 '.OMLDsMLLLLLLMO.',
                 '.OMLDsSDMLLLLMO.',
                 '.OMLDsSSSDDLLMO.',
                 '.OLDsSESSESsDLO.',
                 '.OLDdsESSEsdDLO.',
                 '.OLDodssssdoDLO.'],
        'up': BOLO_UP[12:22],
        'left': ['......OOOOO.....',
                 '....OOMLLLMO....',
                 '...OMLHHLLMMO...',
                 '..OMLLLLMMLMDO..',
                 '..OLLLMMMLLMDO..',
                 '..ODLMMMMLMMDO..',
                 '..oSDDMMLLLMDO..',
                 '..oSSEsDMLLMDO..',
                 '..odsEsdDMLMDO..',
                 '...oddsdDMLMDO..'],
    },
    'fringe': {
        'down': ['.....OOOOOO.....',
                 '...OOMMLLMMOO...',
                 '..OMLHLLLLHLMO..',
                 '.OMLHLLLLLLHLMO.',
                 '.OMLLLLLLLLLLMO.',
                 '.OMLDMDMMDMDLMO.',
                 '.OMDsSSSSSSsDMO.',
                 '.OLDsSESSESsDLO.',
                 '.OLDdsESSEsdDLO.',
                 '.OLDodssssdoDLO.'],
        'up': BOLO_UP[12:22],
        'left': ['......OOOOO.....',
                 '....OOMLLLMO....',
                 '...OMLHHLLMMO...',
                 '..OMLHLLMMLMDO..',
                 '.OMLLLMMMLLMDO..',
                 '.ODMDMMMMLMMDO..',
                 '..oSSDMMLLLMDO..',
                 '..oSSEsDMLLMDO..',
                 '..odsEsdDMLMDO..',
                 '...oddsdDMLMDO..'],
    },
    'afro': {
        'down': ['.....OOOOOO.....',
                 '...OOMLLLLMOO...',
                 '..OMLHLLHLLLMO..',
                 '.OMLHLLMLLHLLMO.',
                 '.OLHLMLLLMLHLLO.',
                 'OMLLLMLHLLMLLLMO',
                 'OMLHLLLMLLLHLLMO',
                 'OMLLLDDDDDDLLLMO',
                 'OMLDDsSSSSsDDLMO',
                 'OMLDsSSSSSSsDLMO',
                 '.OMDsSESSESsDMO.',
                 '.OMDdsESSEsdDMO.',
                 '..OOodssssdoOO..'],
        'up': ['.....OOOOOO.....',
               '...OOMLLLLMOO...',
               '..OMLHLLHLLLMO..',
               '.OMLHLLMLLHLLMO.',
               '.OLHLMLLLMLHLLO.',
               'OMLLLMLHLLMLLLMO',
               'OMLHLLLMLLLHLLMO',
               'OMLLMLLLMLLMLLMO',
               'OMLMLLMLLLMLLLMO',
               'OMDLMLLLMLLMLDMO',
               '.OMDMLMLLMLMDMO.',
               '.OMDDMDMMDMDDMO.',
               '..OODDDDDDDDOO..'],
        'left': ['......OOOOOO....',
                 '....OOMLLLLMOO..',
                 '...OMLHLLHLLLMO.',
                 '..OMLHLLMLLHLMO.',
                 '..OLHLMLLLMLHLLO',
                 '.OMLLLMLHLLMLLMO',
                 '.OMLHLLLMLLLHLMO',
                 '.OMDDDLLLMLLLLMO',
                 '..oSSDLLLMLLLLMO',
                 '..oSSsDLLMLLLMO.',
                 '..oSSEsDLLMLLMO.',
                 '..odsEsdDLMLMDO.',
                 '...oddsdDMMDOO..'],
    },
    'curly': {
        'down': ['....O.OOOO.O....',
                 '..OOMOLHMLOMOO..',
                 '.OMLHMLLHMLLHMO.',
                 '.OLMLLHMLLMHLLO.',
                 'OMLHMLLMHLLMLHMO',
                 'OLMLLDLLMLDLLMLO',
                 'OMLHDsDDDDsDHLMO',
                 'OLMDsSSSSSSsDMLO',
                 'OMLDsSSSSSSsDLMO',
                 'OLMDsSESSESsDMLO',
                 'OMLDdsESSEsdDLMO',
                 '.OLMosdmmdsoMLO.'],
        'up': ['....O.OOOO.O....',
               '..OOMOLHMLOMOO..',
               '.OMLHMLLHMLLHMO.',
               '.OLMLLHMLLMHLLO.',
               'OMLHMLLMHLLMLHMO',
               'OLMLLHLLMLHLLMLO',
               'OMLHMLLHLLMLHLMO',
               'OLMLLMLLMHLLMMLO',
               'OMLHMLLMLLMLHLMO',
               'OLMLLHMLLHLMLMLO',
               'OMDMLMLMMLMLMDMO',
               '.ODMDMDMMDMDMDO.'],
        'left': ['.....O.OOOO.O...',
                 '...OOMOLHMLOMO..',
                 '..OMLHMLLHMLLHO.',
                 '.OLMLLHMLLMHLLMO',
                 '.OMLHMLLMHLLMLHO',
                 '.OLMDDLLMLLMLLMO',
                 '.OoSSDMLLMHLLMLO',
                 '..oSSsDLMLLMHLMO',
                 '..oSSEsDLMLLMLMO',
                 '..odsEsdDLHLMLMO',
                 '..odmssdOMLMLMO.'],
    },
    'pony': {
        'down': ['.....OOOOOO.....',
                 '...OOMLHHLMOO...',
                 '..OMLHLLLLHLMO..',
                 '..OMLLLLLLLLMO..',
                 '..OMLDDDDDDLMO..',
                 '..OMDsSSSSsDMO..',
                 '..ODsSSSSSSsDO..',
                 '...osSESSESso...',
                 '...odsESSEsdo...',
                 '....odssssdo....'],
        'up': ['.....OOOOOO.....',
               '...OOMLHHLMOO...',
               '..OMLHLLLLHLMO..',
               '..OMLLHLLHLLMO..',
               '..OMLMLLLLMLMO..',
               '..OMLLMMMMLLMO..',
               '..ODMLMMMMLMDO..',
               '...ODMMLLMMDO...',
               '...oODDRRDDOo...',
               '....oOMLLMOo....'],
        'left': ['......OOOOO.....',
                 '....OOMLLLMO....',
                 '...OMLHHLLMMO...',
                 '..OMLHLLMLMDO...',
                 '..OMDDLLMLLMDOO.',
                 '..oSSDDMLLMMDRLO',
                 '..oSSsDdMLMMDRLO',
                 '..oSSEsdoMMDO.LO',
                 '..odsEsdoDDO..LO',
                 '...oddsdo.....DO'],
    },
}
HEADS['wavy'] = {
    'down': ['.....OOOOOO.....',
             '...OOMMLLMMOO...',
             '..OMLHLLLLHLMO..',
             '.OMLHLLDDLLHLMO.',
             '.OMLLLDssDLLLMO.',
             'OMLLMDsSSsDMLLMO',
             'OLMLDsSSSSsDLMLO',
             '.OLDsSESSESsDLO.',
             'OLMDdsESSEsdDMLO',
             'OMLDodssssdoDLMO'],
    'up': ['.....OOOOOO.....',
           '...OOMMLLMMOO...',
           '..OMLHLLLLHLMO..',
           '.OMLLHLLLLHLLMO.',
           '.OMLLLMLLMLLLMO.',
           'OMLMLMMLMMLMLMLO',
           'OLMLMDMMMMDMLMLO',
           '.ODLMDMLMMDMLDO.',
           'OLDMLDMMLMDLMDLO',
           'OMDLMDMMMMDMLDMO'],
    'left': ['......OOOOO.....',
             '....OOMLLLMO....',
             '...OMLHHLLMMO...',
             '..OMLHLLMMLMDO..',
             '..OMMLMMMLLMDMO.',
             '..oSSDMMMLMMDLO.',
             '..oSSsDMMLLMLDO.',
             '..oSSEsDMLLMDMO.',
             '..odsEsdDMLMLDO.',
             '...oddsdDMLMDMO.'],
}

TIPS = {
    'shoulder': {'down': ['.OMD........DMO.', '..OD........DO..'],
                 'up': ['.ODMMDMMMMDMMDO.', '..ODMDDMMDDMDO..', '.....OODDOO.....', '......OOOO......'],
                 'left': ['........DMLMDO..', '.........DMLO...', '..........OO....']},
    'long': {'down': ['.OMD........DMO.', '.OMD........DMO.', '..O..........O..'],
             'up': ['.ODMMDMMMMDMMDO.', '..ODMDMMMMDMDO..', '....OMDMMDMO....', '....ODMMMMDO....', '.....OODDOO.....'],
             'left': ['........DMLMDO..', '........DMLMDO..', '.........DMLDO..', '.........DMMO...', '..........OO....']},
    'chin': {'down': ['..OO........OO..'],
             'up': ['..OODDDDDDDDOO..'],
             'left': ['........OODDO...']},
    'shag': {'down': ['.OMO........OMO.', '..O..........O..'],
             'up': ['.ODMDMDMMDMDMDO.', '..O.ODOOOODO.O..'],
             'left': ['........DMLMDO..', '.........O.OO...']},
    'wavy': {'down': ['OMLD........DLMO', '.OMO........OMO.', '..O..........O..'],
             'up': ['OLDMMDMMMMDMMDLO', '.ODMDDMMDDMDDO..', '..O.OMDMMDMO.O..', '....ODMOODMO....', '.....OO..OO.....'],
             'left': ['........DMLMLO..', '........DLMLDMO.', '.........DMLMO..', '.........OO.O...']},
    'pony': {'down': [], 'up': ['......OMLO......', '......OMLO......', '.......OO.......'],
             'left': ['..............DO', '.............OO.']},
    'none': {'down': [], 'up': [], 'left': []},
}


def puff(rows, ys):
    """widen the hair outline by one pixel on both sides on the given row indexes"""
    out = list(rows)
    for i in ys:
        r = list(out[i])
        xs = [x for x, c in enumerate(r) if c != '.']
        a, b = xs[0], xs[-1]
        if a > 0 and r[a] == 'O':
            r[a - 1], r[a] = 'O', 'M'
        if b < 15 and r[b] == 'O':
            r[b + 1], r[b] = 'O', 'M'
        out[i] = ''.join(r)
    return out


# ---------------------------------------------------------------------------
# accessory helpers (overlays: list of (y, x, str); '.' = keep)
# ---------------------------------------------------------------------------
def glasses(c='R', h=None):
    h = h or c
    return {'down': [(18, 5, c + h + '..' + c + h), (19, 4, c + '..' + c + c + '..' + c), (20, 4, c + '..' + c + c + '..' + c),
                     (21, 5, c + c + '..' + c + c)],
            'left': [(18, 3, c + h), (19, 2, c + '..' + c + c + c), (20, 2, c + '..' + c), (21, 3, h + c)]}


def hoops(c='W'):
    return {'down': [(21, 3, c), (22, 3, c), (21, 12, c), (22, 12, c)], 'left': [(21, 8, c), (22, 8, c)]}


def merge(*ds):
    out = {}
    for d in ds:
        for k, v in d.items():
            out.setdefault(k, []).extend(v)
    return out


def mouth(down, left=None, x=6):
    d = {'down': [(21, x, down)]}
    if left:
        d['left'] = [(21, 3, left)]
    return d


# ---------------------------------------------------------------------------
# characters
# ---------------------------------------------------------------------------
def dots_pattern(every, ch, seed=0):
    def f(x, y, c):
        if c in 'ckK' and y % 2 == seed % 2 and (x + y + seed) % every == 0:
            return ch
        return c
    return f


def mama_stripes(x, y, c):
    if c in 'ckK':
        return 'Xxy'[(x + (y // 2) % 2) % 3]
    return c


def knit(x, y, c):
    if c in 'ck':
        return 'k' if (x + (y % 2)) % 2 == 0 else 'c'
    return c


def wiggle_print(x, y, c):
    if c in 'ckK':
        h = (x * 5 + y * 3) % 7
        return {0: 'u', 3: 'v', 5: 'u'}.get(h, c)
    return c


CAST = {}


def char(cid, **kw):
    CAST[cid] = kw


char('jackie', head='afro', tips='none', pal=dict(BLACK_HAIR, **SKIN['dark'], **cloth((150, 70, 38)), m=(66, 20, 20), w=(200, 200, 214)),
     sleeves='long', head_ov=mouth('ommo', 'm', x=6),
     torso_ov={'down': [(22, 6, 'w..w'), (23, 7, 'ww')], 'left': [(23, 5, 'w')]})
char('doc', head='fringe', tips='shoulder', pal=dict(hair((74, 44, 30)), **SKIN['light'], **BLACK_TOP, **BLACK_PANTS, w=(150, 150, 168)),
     sleeves='long', pattern=dots_pattern(3, 'P'),
     head_ov=merge(hoops('W'), mouth('.mm.', 'm')),
     torso_ov={'down': [(22, 6, 'w..w'), (23, 7, 'ww'), (24, 7, 'w'), (25, 7, 'g')], 'left': [(23, 5, 'w'), (24, 5, 'g')]})
char('papa', head='wavy', tips='wavy', pal=dict(hair((134, 60, 38)), **SKIN['light'], **cloth((236, 196, 44), outline=(120, 74, 20)),
                                                **DARK_JEANS, m=(128, 30, 44), n=(140, 92, 20), Y=(255, 236, 140)),
     sleeves='long', pattern=dots_pattern(3, 'm', 1), legs='coat',
     torso_ov={'down': [(25, 4, 'CnnnYnnC')], 'up': [(25, 4, 'CnnnnnnC')], 'left': [(25, 4, 'Cnnnnn')]},
     head_ov=mouth('.mm.', 'm'))
char('mama', head='curly', tips='none', pal=dict(hair((116, 76, 46)), **SKIN['warm'], C=(30, 30, 34), c=(40, 40, 44), k=(150, 150, 150), K=(236, 226, 200),
                                               X=(36, 34, 40), x=(236, 226, 200), y=(140, 140, 146),
                                               f=(214, 214, 222, 200), F=(160, 160, 172, 150)),
     sleeves='long', pattern=mama_stripes, slouch=True, cig=True,
     head_ov={'down': [(19, 6, 'o'), (19, 9, 'o'), (18, 5, 'd'), (18, 10, 'd')], 'left': [(19, 5, 'o'), (18, 4, 'd')]})
char('jeffonica', head='long', tips='wavy', puff=(4, 5, 6, 7, 8, 9), pal=dict(BLACK_HAIR, **SKIN['brown'], **cloth((238, 120, 170)), **JEANS, m=(110, 20, 40)),
     sleeves='tee', head_ov={'down': [(21, 7, 'mm')], 'left': [(21, 2, 'm')]})
char('va', head='side', tips='chin', pal=dict(hair((120, 78, 46)), **SKIN['light'], **cloth((236, 236, 240), outline=(120, 118, 140)), **JEANS,
                                            b=(214, 186, 140), e=(150, 120, 80)),
     sleeves='bare', head_ov=merge(hoops('Y'), {'down': [(21, 8, 'mm'), (20, 9, '.')], 'left': [(21, 3, 'm')]}),
     torso_ov={'down': [(22, 2, 'ebbb....bbbe'), (23, 1, 'ebb'), (23, 12, 'bbe'), (24, 5, 'b'), (25, 5, 'e'), (24, 10, 'b'), (25, 10, 'e')],
               'up': [(22, 2, 'ebbbbbbbbbbe'), (23, 1, 'ebbbbbbbbbbbbe'), (24, 4, 'ebbbbbbe')],
               'left': [(22, 8, 'bbe'), (23, 5, 'b'), (24, 5, 'e')]})
char('wiggler', head='long', tips='long', pal=dict(BLACK_HAIR, **SKIN['pale'], **cloth((120, 60, 150)), **BLACK_PANTS,
                                                 u=(80, 200, 120), v=(70, 160, 230)),
     sleeves='long', pattern=wiggle_print, head_ov=mouth('.mm.', 'm'))
char('rager', head='pony', tips='pony', pal=dict(hair((232, 196, 108)), **SKIN['pale'], **cloth((240, 240, 246), outline=(120, 120, 146)), **JEANS,
                                              R=(200, 60, 70), n=(150, 98, 56), m=(150, 60, 60)),
     sleeves='tee', cup=True, head_ov=mouth('.mm.', 'm'))
char('sniper', head='long', tips='chin', pal=dict(BLACK_HAIR, **SKIN['olive'], **cloth((196, 40, 44)), **DARK_JEANS),
     sleeves='long', pattern=knit, head_ov=mouth('.mm.', 'm'))
char('suster', head='side', tips='long', puff=(5, 6, 7, 8, 9), pal=dict(BLACK_HAIR, H=(120, 130, 176), **SKIN['tan'], **BLACK_TOP,
                                                                     **BLACK_PANTS, m=(90, 24, 30), U=(170, 116, 86), u=(120, 78, 58)),
     sleeves='long', sleeve_map={'K': 'U', 'k': 'u'}, head_ov=mouth('mPPm', 'm'))
char('god', head='wavy', tips='long', pal=dict(hair((206, 168, 110)), **SKIN['light'], **cloth((40, 52, 110)), **BLACK_PANTS, y=(200, 150, 40)),
     sleeves='long', head_ov=merge(mouth('dmmd', 'm'), {'down': [(18, 5, 'd'), (18, 10, 'd')]}),
     torso_ov={'down': [(22, 6, 'P..P'), (23, 6, 'wPPw'), (24, 7, 'Y')], 'left': [(22, 5, 'P'), (23, 5, 'P'), (24, 5, 'Y')]})
char('wgj', head='long', tips='long', pal=dict(hair((214, 166, 92), h=(255, 240, 180)), **SKIN['warm'], **cloth((250, 196, 220)), **LIGHT_DENIM,
                                             X=(40, 30, 40), x=(120, 70, 110), h=(236, 84, 150), J=(196, 222, 238), j=(236, 246, 252),
                                             n=(186, 128, 76), u=(80, 200, 120)),
     sleeves='bare', cupR={'n': ['sSo', 'ods', 'JuJ', 'Jjs', 'Jnn', '.JJ'], 'f': ['sSo', 'sSo', 'ods', 'JuJ', 'Jjs', 'Jnn'],
                           'b': ['sSo', 'ods', 'JuJ', 'Jjs', 'Jnn'], 'u': ['.u.', 'JuJ', 'Jjj', 'Jns', 'sSo']},
     head_ov={'down': [(21, 3, 'Y'), (22, 2, 'Y'), (23, 3, 'Y'), (21, 12, 'Y'), (22, 13, 'Y'), (23, 12, 'Y'),
                       (14, 4, 'XxXXXXxX'), (21, 7, 'hh')],
              'left': [(21, 8, 'Y'), (22, 7, 'Y'), (23, 8, 'Y'), (14, 3, 'XxXX'), (21, 3, 'h')],
              'up': [(14, 2, 'X'), (14, 13, 'X')]},
     torso_ov={'down': [(22, 2, 'oS'), (22, 12, 'So'), (22, 6, 'cKKc')], 'up': [(22, 2, 'oS'), (22, 12, 'So'), (22, 6, 'kKKk')],
               'left': [(22, 5, 'KKk')]})
char('labaddie', head='long', tips='shag', puff=(6, 9), pal=dict(hair((142, 72, 44)), **SKIN['light'], **cloth((196, 198, 206), outline=(96, 96, 118)),
                                                             **BLACK_PANTS, X=(24, 24, 30), x=(46, 46, 56), R=(178, 22, 36), l=(222, 240, 250)),
     sleeves='long', head_ov={'down': [(18, 5, 'RR..RR'), (19, 4, 'RllRRllR'), (20, 4, 'RlERRElR'), (21, 5, 'RR..RR')],
                              'left': [(18, 4, 'RR'), (19, 3, 'RllRR'), (20, 3, 'RlER'), (21, 4, 'RR')]},
     torso_ov={'down': [(22, 6, 'XxxX'), (23, 7, 'xx'), (24, 6, 'Xxx'), (25, 6, 'XxxX'), (26, 6, 'XxxX'), (23, 6, 'X'), (23, 9, 'X'), (24, 9, 'X')],
               'left': [(22, 5, 'xx'), (23, 5, 'Xx'), (24, 5, 'X'), (25, 5, 'X')]})
char('deadwife', head='long', tips='long', veil=True, float=True, pal=dict(hair((112, 70, 40)), **SKIN['pale'], **cloth((236, 238, 248), outline=(130, 160, 214)),
                                                          V=(246, 248, 255, 235), v=(150, 190, 240, 190), u=(214, 226, 246, 225), m=(186, 120, 140),
                                                          J=(150, 190, 240, 150), j=(206, 224, 252, 200), **{',': (30, 20, 50, 70)}),
     sleeves='bare', legs='gown', head_ov={'down': [(21, 7, 'mm')], 'left': [(21, 3, 'm')]},
     torso_ov={'down': [(22, 6, 'cddc')]})
char('batman', head='long', tips='long', pal=dict(BLACK_HAIR, **SKIN['light'], **BLACK_TOP, **BLACK_PANTS, t=(120, 70, 30), T=(200, 140, 60)),
     sleeves='long', glasses=glasses('t', 'T'), head_ov=mouth('mPPm', 'm'),
     torso_ov={'down': [(22, 6, 'PddP'), (23, 7, 'PP'), (24, 7, 'Pw'), (25, 7, 'P'), (23, 6, 'K'), (23, 9, 'K')],
               'left': [(22, 5, 'P'), (23, 5, 'P'), (24, 5, 'w')]})


# ---------------------------------------------------------------------------
# layer construction
# ---------------------------------------------------------------------------
def apply_pattern(g, fn):
    if not fn:
        return g
    for y in range(len(g)):
        for x in range(len(g[0])):
            if g[y][x] != '.':
                g[y][x] = fn(x, y, g[y][x])
    return g


def remap(art, m):
    if not m:
        return art
    return [''.join(m.get(c, c) for c in r) for r in art]


VEILED = {'O': '1', 'D': '2', 'M': '3', 'L': '4', 'H': '4'}


def veil(head, view):
    if view == 'down':
        top = ['.....vvvvvv.....', '...vvVVVVVVvv...', '..vVVuVVVVuVVv..', '.vVVOOMLLMOOVVv.']
        for i, r in enumerate(top):
            for x, c in enumerate(r):
                if c != '.':
                    head[11 + i][x] = c
        for y in range(15, 22):
            head[y][0] = 'v'
    elif view == 'up':
        for y in range(11, 22):
            for x in range(16):
                if head[y][x] != '.' or y < 13:
                    w = 2 + max(0, 4 - (y - 10)) if y < 15 else 2
                    if w - 1 <= x <= 16 - w:
                        h0 = head[y][x]
                        head[y][x] = 'v' if x in (w - 1, 16 - w) or y == 11 else VEILED.get(h0, 'V')
    else:
        top = ['......vvvvv.....', '....vvVVVVVv....', '...vVVuVVVVVv...', '..vVOOMLLMOVVv..']
        for i, r in enumerate(top):
            for x, c in enumerate(r):
                if c != '.':
                    head[11 + i][x] = c
        for y in range(15, 22):
            head[y][14] = 'V'
            head[y][15] = 'v'
    return head


def veil_tips(t, view):
    if view == 'down':
        for y in range(22, 26):
            t[y][0] = 'v'
            t[y][15] = 'v'
    elif view == 'up':
        for y in range(22, 27):
            for x in range(3, 13):
                t[y][x] = 'v' if x in (3, 12) or y == 26 else VEILED.get(t[y][x], 'V')
    else:
        for y in range(22, 27):
            t[y][13] = 'V'
            t[y][14] = 'V'
            t[y][15] = 'v'
    return t


def legs_for(kind, side):
    base = LEGS_SIDE if side else LEGS_FB
    if not kind:
        return base
    out = {}
    if kind == 'coat':
        row = {'stand': '....CkccccC.....', 'stepA': '...CkcccccC.....', 'stepB': '....CkccccC.....'} if side else \
            {k: '...CkcccccccC...' for k in base}
        for k, v in base.items():
            out[k] = [row[k]] + ([row[k].replace('k', 'c').replace('C', 'C')] if not side else []) + v[2 if not side else 1:]
        return out
    # gown: no feet, hem sways
    if side:
        rows = ['....CKkcccC.....', '...CKkccccC.....', '...JjKjjjjjJ....', '....J.jJ.jJ.....']
        keys = {'stand': 0, 'stepA': -1, 'stepB': 1}
    else:
        rows = ['...CKkccccccC...', '..CKkccccccccC..', '..JjKjjjjjjjjJ..', '...J.jJjJ.jJ....']
        keys = {'stand': 0, 'stepL': -1, 'stepR': 1}
    for k, s in keys.items():
        r = list(rows)
        for i in (2, 3):
            r[i] = (r[i][-s:] + r[i][:-s]) if s > 0 else (r[i][-s:] + r[i][:-s] if s < 0 else r[i])
        out[k] = r
    return out


def build_layers(cid):
    if cid == 'bolo':
        L = {}
        for view, rows in (('down', BOLO_DOWN), ('up', BOLO_UP)):
            h, t, b = split_fb(rows, view)
            L[view] = dict(head=h, tips=t, body=b, arms=BOLO_ARMS, armsR=None)
        h, t = split_side(BOLO_LEFT)
        L['left'] = dict(head=h, tips=t, body=layer(BOLO_SIDE_TORSO, 22), arms=BOLO_SIDE_ARMS)
        L['idle'] = {'down': BOLO_DOWN, 'up': BOLO_UP, 'left': BOLO_LEFT}
        return L, BOLO_PAL, LEGS_FB, LEGS_SIDE
    c = CAST[cid]
    pal = dict(BASE_PAL)
    pal.update(c['pal'])
    fn = c.get('pattern')
    L = {}
    for view in ('down', 'up', 'left'):
        hrows = HEADS[c['head']][view]
        if c.get('puff') and view != 'left':
            hrows = puff(hrows, c['puff'])
        sl = 1 if c.get('slouch') else 0
        head = layer(hrows, 22 - len(hrows) + sl)
        if c.get('veil'):
            for a, b in (('1', 'O'), ('2', 'D'), ('3', 'M'), ('4', 'L')):
                pal[a] = mix(pal[b], (250, 250, 255), 0.62)
            head = veil(head, view)
        for ov in (c.get('head_ov', {}).get(view, []) + (c.get('glasses') or {}).get(view, [])):
            overlay(head, [ov])
        tips = layer(TIPS[c['tips']][view], 22 + sl)
        if c.get('veil'):
            tips = veil_tips(tips, view)
        body = layer(TORSO[view], 22)
        overlay(body, c.get('torso_ov', {}).get(view, []))
        apply_pattern(body, fn)
        sm = c.get('sleeve_map')
        if view == 'left':
            arms = {k: remap(v, sm) for k, v in SIDE_ARMS[c['sleeves']].items()}
            if c.get('cup'):
                arms = {'n': ['CKkC', 'CkkC', 'WPso', 'nnoo', 'Pw..'], 'f': ['CKkC', 'CkkC', 'WPo.', 'nno.', 'Pw..']}
            if c.get('sideArms'):
                arms = c['sideArms']
            arms = {k: to_rows(apply_pattern(grid(v), fn)) for k, v in arms.items()}
        else:
            arms = {k: remap(v, sm) for k, v in ARMS[c['sleeves']].items()}
            arms = {k: to_rows(apply_pattern(grid(v), fn)) for k, v in arms.items()}
        armsR = None
        if (c.get('cup') or c.get('cupR')) and view != 'left':
            cupR = c.get('cupR') or {'n': ['kKC', 'sSo', 'dWw', '.nn', '.Pw'], 'f': ['kKC', 'kKC', 'sSo', 'dWw', '.nn', '.Pw'],
                    'b': ['kKC', 'dWw', '.nn', '.Pw'], 'u': ['.Pw', '.nn', 'oWw', 'oSs', 'CKk']}
            armsR = cupR if view == 'down' else None
            if view == 'up':      # cup hand appears on the viewer's left from behind
                armsR = {k: mirror(v) for k, v in cupR.items()}
        L[view] = dict(head=head, tips=tips, body=body, arms=arms, armsR=armsR)
    legs = legs_for(c.get('legs'), False)
    legs_s = legs_for(c.get('legs'), True)
    if fn:
        legs = {k: to_rows(apply_pattern(grid(v), lambda x, y, ch: fn(x, y, ch) if ch in 'ck' else ch)) for k, v in legs.items()}
        legs_s = {k: to_rows(apply_pattern(grid(v), lambda x, y, ch: fn(x, y, ch) if ch in 'ck' else ch)) for k, v in legs_s.items()}
    return L, pal, legs, legs_s


def draw_arm(g, L, pose, side, dx, dy, view):
    arms = L['arms']
    y0 = 18 if pose == 'u' else 23
    if side == 'R':
        art = L['armsR'][pose] if (L.get('armsR') and view == 'down') else mirror(arms[pose])
        x0 = 12
    else:
        art = L['armsR'][pose] if (L.get('armsR') and view == 'up') else arms[pose]
        x0 = 1
    for i, r in enumerate(art):
        put(g, y0 + i + dy, x0 + dx, r)


def compose_fb(L, legs, view, legk, bob, tdx, hdx, al, ar):
    g = blank()
    for i, r in enumerate(legs[legk]):
        put(g, 27 + i + bob, 0, r)
    stamp(g, L['body'], tdx, bob)
    if view == 'up':
        al, ar = ar, al
    raised = al == 'u'
    if not raised:
        draw_arm(g, L, al, 'L', tdx, bob, view)
        draw_arm(g, L, ar, 'R', tdx, bob, view)
    stamp(g, L['head'], 0, bob)
    stamp(g, L['tips'], hdx if view == 'down' else tdx + hdx, bob)
    if raised:
        draw_arm(g, L, 'u', 'L', tdx, bob, view)
        draw_arm(g, L, 'u', 'R', tdx, bob, view)
    return to_rows(g)


def compose_side(L, legs, legk, bob, adx, hdx):
    g = blank()
    for i, r in enumerate(legs[legk]):
        put(g, 27 + i + bob, 0, r)
    stamp(g, L['body'], 0, bob)
    arm = L['arms']['f' if adx < 0 else 'n']
    for i, r in enumerate(arm):
        put(g, 23 + i + bob, 6 + adx, r)
    stamp(g, L['tips'], hdx, bob)
    stamp(g, L['head'], 0, bob)
    return to_rows(g)


def sly(rows):
    g = grid(rows)
    for x in range(16):
        ys = [y for y in range(14, 23) if g[y][x] == 'E']
        if ys:
            g[ys[0]][x] = 'o'
    return to_rows(g)


def build_frames(cid):
    """-> {'down': [8 frames], 'left': [...], 'up': [...]} (frames are lists of 32 strings)"""
    if cid in CUSTOM_FRAMES:
        return CUSTOM_FRAMES[cid]()
    L, pal, legs, legs_s = build_layers(cid)
    c = CAST.get(cid, {})
    cfb, cside = (FLOAT_FB, FLOAT_SIDE) if c.get('float') else (CYCLE_FB, CYCLE_SIDE)
    out = {}
    for view in ('down', 'up'):
        Lv = L[view]
        if 'idle' in L:
            idle = L['idle'][view]
        else:
            idle = compose_fb(Lv, legs, view, 'stand', 0, 0, 0, 'n', 'n')
        walk = [compose_fb(Lv, legs, view, *cy) for cy in cfb]
        power = idle if c.get('bg') else compose_fb(Lv, legs, view, 'stand', 0, 0, 0, 'u', 'u')
        out[view] = [idle] + walk + [idle, sly(idle), power]
    Lv = L['left']
    idle = L['idle']['left'] if 'idle' in L else compose_side(Lv, legs_s, 'stand', 0, 0, 0)
    walk = [compose_side(Lv, legs_s, *cy) for cy in cside]
    out['left'] = [idle] + walk + [idle, sly(idle), idle]
    for view in out:
        fr = out[view]
        if c.get('float'):
            fr = [lift(f) for f in fr]
        if c.get('cig'):
            fr = [add_cig(f, view, i) for i, f in enumerate(fr)]
        out[view] = fr
    return out, pal


FLOAT_FB = [('stepL', -1, 0, 0, 'n', 'n'), ('stand', 0, 0, 0, 'n', 'n'), ('stepR', -1, 0, 0, 'n', 'n'), ('stand', 0, 0, 0, 'n', 'n')]
FLOAT_SIDE = [('stepA', -1, 0, 0), ('stand', 0, 0, 0), ('stepB', -1, 0, 0), ('stand', 0, 0, 0)]


def lift(rows, n=2):
    """float: raise the figure n px and leave a faint shadow on the ground"""
    out = list(rows[n:]) + [B16] * n
    out[31] = '.....,,,,,,.....'
    return out


SMOKE = [[(0, -1, 'f'), (-1, -2, 'F'), (0, -3, 'F')], [(0, -1, 'f'), (0, -2, 'f'), (1, -3, 'F')],
         [(1, -1, 'f'), (0, -2, 'F'), (-1, -3, 'F')], [(0, -1, 'f'), (1, -2, 'f'), (1, -3, 'F')]]


def add_cig(rows, view, i):
    """lit cigarette in the hand (front/back) or mouth (side) + drifting smoke"""
    g = grid(rows)
    if view == 'left':
        ys = [y for y in range(17, 25) if g[y][2] == 'o']
        y = ys[-1]
        g[y][1], g[y][0] = 'W', 'R'
        ex, ey = 0, y
    else:
        xs = range(15, 10, -1) if view == 'down' else range(0, 5)
        hit = [(y, x) for y in range(30, 16, -1) for x in xs if g[y][x] in 'sS']
        y, x = hit[0]
        ex = min(15, x + 1) if view == 'down' else max(0, x - 1)
        g[y - 1][ex] = 'W'
        g[y - 2][ex] = 'W'
        g[y - 3][ex] = 'R'
        ey = y - 3
    for dx, dy, ch in SMOKE[i % 4]:
        X, Y = ex + dx, ey + dy
        if 0 <= X < 16 and 0 <= Y < 32:
            g[Y][X] = ch
    return to_rows(g)


def render(rows, pal):
    im = Image.new('RGBA', (16, 32), (0, 0, 0, 0))
    px = im.load()
    for y, r in enumerate(rows):
        assert len(r) == 16
        for x, ch in enumerate(r):
            c = pal.get(ch) if ch in pal else BASE_PAL.get(ch)
            if ch != '.' and c is None:
                raise KeyError('no colour for %r' % ch)
            if c:
                px[x, y] = tuple(c[:3]) + ((c[3],) if len(c) == 4 else (255,))
    return im


def build_sheet(cid):
    frames, pal = build_frames(cid)
    sheet = Image.new('RGBA', (16 * 8, 32 * 4), (0, 0, 0, 0))
    for c in range(8):
        sheet.paste(render(frames['down'][c], pal), (c * 16, 0))
        left = render(frames['left'][c], pal)
        sheet.paste(left, (c * 16, 32))
        sheet.paste(left.transpose(Image.FLIP_LEFT_RIGHT), (c * 16, 64))
        sheet.paste(render(frames['up'][c], pal), (c * 16, 96))
    return sheet


# ---------------------------------------------------------------------------
# POWER transformations: <id>_power.png = 4 frames of 40x40 (same scale/style as bolo_mode.png)
# ---------------------------------------------------------------------------
import math
PWW = 40
OX, OY = 12, 5          # where a 16x32 sprite sits in the 40x40 canvas


def cv():
    return blank(PWW, PWW)


def sp(g, rows, dx=0, dy=0):
    stamp(g, rows, OX + dx, OY + dy)


def P(g, y, x, s):
    """put in SPRITE coordinates onto the canvas"""
    put(g, OY + y, OX + x, s)


def clear(g, y0, y1, x0, x1, dy=0):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if 0 <= OY + y + dy < PWW and 0 <= OX + x < PWW:
                g[OY + y + dy][OX + x] = '.'


def clear_arms(g, dy=0, sides='LR'):
    for y in range(24, 28):
        if 'L' in sides:
            clear(g, y, y, -2, 3 if y < 27 else 2, dy)
        if 'R' in sides:
            clear(g, y, y, 12 if y < 27 else 13, 17, dy)


def arms_out(g, sleeves, dy=0, sides='LR', reach=7):
    nsl = {'long': reach - 2, 'tee': 4, 'bare': 0}[sleeves]
    for side in sides:
        for i in range(-reach, 4):
            x = i if side == 'L' else 15 - i
            kind = 'tip' if i == -reach else ('hand' if i < -reach + 3 else ('sleeve' if i > 3 - nsl else 'skin'))
            col = {'tip': ('.', 'o', 'o', '.'), 'hand': ('o', 'S', 's', 'o'), 'skin': ('o', 'S', 'd', 'o'),
                   'sleeve': ('C', 'K', 'k', 'C')}[kind]
            for j, ch in enumerate(col):
                Y, X = OY + 23 + j + dy, OX + x
                if ch != '.' and 0 <= X < PWW and (j in (1, 2) or g[Y][X] == '.'):
                    g[Y][X] = ch


def arm_up(g, sleeves, dy=0, side='R'):
    art = ARMS[sleeves]['u']
    if side == 'R':
        art = mirror(art)
    for i, r in enumerate(art):
        P(g, 18 + i + dy, 12 if side == 'R' else 1, r)


def recolor(g, m, rows=None):
    for y in range(PWW):
        if rows and not (rows[0] <= y - OY <= rows[1]):
            continue
        for x in range(PWW):
            if g[y][x] in m:
                g[y][x] = m[g[y][x]]


def drop_side_hair(g, y_from=19, dy=0):
    for y in range(y_from, 26):
        for x in list(range(-2, 4)) + list(range(12, 18)):
            Y, X = OY + y + dy, OX + x
            if 0 <= X < PWW and g[Y][X] in HAIR:
                g[Y][X] = '.'


def ribbon_hair(body, locks, f, crown=None):
    """bolo_em.py flowing hair, generalised: locks = (x0,y0,x1,y1,r0,r1,amp,cycles,phase) in canvas coords"""
    H, W = len(body), len(body[0])
    info = {}
    ph = f * math.pi / 2

    def ribbon(x0, y0, x1, y1, r0, r1, amp, cyc, phase):
        dx, dy = x1 - x0, y1 - y0
        L = math.hypot(dx, dy)
        px, py = -dy / L, dx / L
        if py < 0:
            px, py = -px, -py
        for i in range(161):
            t = i / 160
            w = amp * t * math.sin(2 * math.pi * cyc * t - phase)
            mx, my = x0 + dx * t + px * w, y0 + dy * t + py * w
            r = r0 + (r1 - r0) * t
            for yy in range(int(my - r - 1), int(my + r + 2)):
                for xx in range(int(mx - r - 1), int(mx + r + 2)):
                    if 0 <= xx < W and 0 <= yy < H and (xx - mx) ** 2 + (yy - my) ** 2 <= r * r:
                        off = ((xx - mx) * px + (yy - my) * py) / max(r, 0.5)
                        prev = info.get((xx, yy))
                        if prev is None or abs(off) < abs(prev):
                            info[(xx, yy)] = off
    for lk in locks:
        ribbon(*lk[:8], lk[8] + ph)
    if crown:
        cx, top0, y1, half = crown
        for x in range(int(cx - half), int(cx + half + 2)):
            d = abs(x - cx)
            top = top0 + 0.10 * d * d + 0.6 * math.sin(x * 1.1 + ph)
            for y in range(int(round(top)), y1):
                info.setdefault((x, y), -1.0 + (y - top) / 3.0)

    def is_hair(x, y):
        return 0 <= x < W and 0 <= y < H and ((x, y) in info or body[y][x] in HAIR)

    def empty(x, y):
        return not (0 <= x < W and 0 <= y < H) or (not is_hair(x, y) and body[y][x] == '.')
    out = [row[:] for row in body]
    for y in range(H):
        for x in range(W):
            if not is_hair(x, y) or (body[y][x] != '.' and body[y][x] not in HAIR):
                continue
            if empty(x - 1, y) or empty(x + 1, y) or empty(x, y - 1) or empty(x, y + 1):
                out[y][x] = 'O'
            elif body[y][x] in HAIR and body[y][x] != 'O':
                out[y][x] = body[y][x]
            else:
                off = info.get((x, y), 0.0)
                out[y][x] = ('H' if (x * 3 + y + f) % 4 == 0 else 'L') if off < -0.35 else ('D' if off > 0.45 else 'M')
    return out


# ---- RGBA effect helpers ----
def rgba(c, a=255):
    return tuple(c[:3]) + ((c[3],) if len(c) == 4 else (a,))


def bl(im, x, y, c):
    x, y = int(round(x)), int(round(y))
    if 0 <= x < im.width and 0 <= y < im.height:
        d = im.getpixel((x, y))
        a = c[3] / 255.0
        oa = a + d[3] / 255.0 * (1 - a)
        if oa <= 0:
            return
        col = tuple(int((c[i] * a + d[i] * d[3] / 255.0 * (1 - a)) / oa) for i in range(3))
        im.putpixel((x, y), col + (int(oa * 255),))


def gmask(g):
    return [[g[y][x] != '.' for x in range(len(g[0]))] for y in range(len(g))]


def dil(m, diag=False):
    H, W = len(m), len(m[0])
    n = [[False] * W for _ in range(H)]
    nb = ((1, 0), (-1, 0), (0, 1), (0, -1)) + (((1, 1), (-1, 1), (1, -1), (-1, -1)) if diag else ())
    for y in range(H):
        for x in range(W):
            if m[y][x]:
                n[y][x] = True
                for ax, ay in nb:
                    if 0 <= x + ax < W and 0 <= y + ay < H:
                        n[y + ay][x + ax] = True
    return n


def aura(im, m, inner, outer, f, rings=2, flick=6):
    """bolo-style aura: solid-ish inner ring + sparse flickering outer ring(s)"""
    prev, cur = m, dil(m)
    lay = [cur]
    for _ in range(rings - 1):
        lay.append(dil(lay[-1], True))
    for y in range(len(m)):
        for x in range(len(m[0])):
            if m[y][x]:
                continue
            h = (x * 7 + y * 13 + f * 5) % flick
            if lay[0][y][x]:
                bl(im, x, y, rgba(inner, 90 if h == 1 else 170))
            else:
                for k in range(1, rings):
                    if lay[k][y][x]:
                        if h == 0 or (k == 1 and h == 3):
                            bl(im, x, y, rgba(outer, 150 - 30 * k))
                        break


def flames(im, m, f, cols, height=5, seed=0):
    """flickering flame tongues rising off the top edges of mask m"""
    W, H = len(m[0]), len(m)
    for x in range(W):
        tops = [y for y in range(1, H) if m[y][x] and not m[y - 1][x]]
        for y in tops:
            h = (x * 5 + seed + f * 3 + (x * x) % 7) % (height + 2)
            for k in range(1, h + 1):
                t = k / (h + 1)
                c = cols[min(len(cols) - 1, int(t * len(cols)))]
                bl(im, x + (1 if (k + f + x) % 5 == 0 else 0), y - k, rgba(c, int(230 * (1 - t * 0.6))))


def rise(im, f, n, cols, seed=0, x0=2, x1=38, period=30, m=None, size=1):
    for k in range(n):
        sx = (seed * 3 + 5 + k * 7 + f * 2) % (x1 - x0) + x0
        sy = 37 - ((f * 4 + k * 9 + seed) % period)
        if m and 0 <= sy < PWW and m[sy][sx]:
            continue
        c = cols[k % len(cols)]
        bl(im, sx, sy, c)
        if size > 1:
            bl(im, sx, sy + 1, rgba(c, c[3] // 2))


def sparkle(im, x, y, c, r=1, core=(255, 255, 255, 255)):
    for k in range(1, r + 1):
        a = int(c[3] * (1 - (k - 1) / (r + 1)))
        for dx, dy in ((k, 0), (-k, 0), (0, k), (0, -k)):
            bl(im, x + dx, y + dy, rgba(c, a))
    bl(im, x, y, core)


def line(im, x0, y0, x1, y1, c, fade=False):
    n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
    for i in range(n):
        t = i / max(1, n - 1)
        cc = rgba(c, int(c[3] * (1 - t))) if fade else c
        bl(im, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, cc)


def ell(im, cx, cy, rx, ry, c, a0=0, a1=360, m=None, step=None):
    n = step or int(max(rx, ry) * 8) + 8
    done = set()
    for i in range(n):
        a = math.radians(a0 + (a1 - a0) * i / n)
        x, y = int(round(cx + rx * math.cos(a))), int(round(cy + ry * math.sin(a)))
        if (x, y) in done:
            continue
        done.add((x, y))
        if m and 0 <= y < PWW and 0 <= x < PWW and m[y][x]:
            continue
        bl(im, x, y, c)


def disc(im, cx, cy, r, c, shade=None):
    for y in range(int(cy - r - 1), int(cy + r + 2)):
        for x in range(int(cx - r - 1), int(cx + r + 2)):
            d = (x - cx) ** 2 + (y - cy) ** 2
            if d <= r * r:
                cc = c
                if shade and (x - cx) + (y - cy) < -r * 0.5:
                    cc = shade
                bl(im, x, y, cc)


def rays(im, cx, cy, n, rot, c, r0, r1, wide=0.09):
    for y in range(PWW):
        for x in range(PWW):
            dx, dy = x - cx, y - cy
            d = math.hypot(dx, dy)
            if d < r0 or d > r1:
                continue
            a = (math.atan2(dy, dx) + rot) % (2 * math.pi / n)
            a = min(a, 2 * math.pi / n - a)
            w = wide * (1 + 0.6 * (1 - d / r1))
            if a < w:
                bl(im, x, y, rgba(c, int(c[3] * (1 - (d - r0) / (r1 - r0)) * (1 - a / w * 0.5))))


def shadow(im, w=8):
    for x in range(20 - w // 2, 20 + w // 2):
        bl(im, x, 37, (20, 16, 30, 110))


def rgrid(g, pal):
    im = Image.new('RGBA', (len(g[0]), len(g)), (0, 0, 0, 0))
    for y, r in enumerate(g):
        for x, ch in enumerate(r):
            if ch == '.':
                continue
            c = pal[ch] if ch in pal else BASE_PAL[ch]
            im.putpixel((x, y), rgba(c))
    return im


def under(im_body, *layers):
    out = Image.new('RGBA', im_body.size, (0, 0, 0, 0))
    for l in layers:
        out.alpha_composite(l)
    out.alpha_composite(im_body)
    return out


def new():
    return Image.new('RGBA', (PWW, PWW), (0, 0, 0, 0))


def base(cid, view='down', col=0):
    fr, pal = build_frames(cid)
    pal = dict(pal)
    return fr[view][col], pal


def eyes(g, ch, dy=0):
    for y in range(PWW):
        for x in range(PWW):
            if g[y][x] == 'E':
                g[y][x] = ch


# ---- characters --------------------------------------------------------------
FIRE = [(255, 250, 200), (255, 220, 60), (255, 140, 30), (220, 50, 20)]


def pw_jackie(f):
    rows, pal = base('jackie', ['down', 'left', 'up', 'left'][f])
    pal.update({'1': (255, 240, 120), '2': (255, 120, 20), 'Q': (110, 90, 70), 'p': (220, 206, 176), 'q': (244, 236, 214)})
    g = cv()
    lift = [-2, -4, -5, -4][f]
    sp(g, rows, 0, lift)
    if f in (0, 2):
        clear_arms(g, lift)
        arms_out(g, 'long', lift, reach=6)
        if f == 0:   # guard stance, right knee up
            clear(g, 27, 31, 0, 15, lift)
            for i, r in enumerate(['...QqpppppppQ...', '...QqpQQZzzZ....', '...QqpQ.ZZZ.....', '...ZzzZ.........']):
                P(g, 27 + i + lift, 0, r)
    else:            # flying side kick (profile)
        clear(g, 27, 31, 0, 15, lift)
        P(g, 26 + lift, -9, 'Z')
        P(g, 27 + lift, -9, 'ZZQqqqqqqqqqqQ')
        P(g, 28 + lift, -9, 'ZzQppppppppppQ')
        P(g, 29 + lift, -9, 'ZQQQQQQQQQQQ')
        P(g, 29 + lift, 7, 'QpqQ')
        P(g, 30 + lift, 8, 'QpQ')
        P(g, 31 + lift, 8, 'ZZZ')
        P(g, 23 + lift, -2, 'oSsCKkkC')
        P(g, 24 + lift, -2, 'odsCCCC')
    eyes(g, '1')
    for y in range(PWW - 1):
        for x in range(PWW):
            if g[y + 1][x] == '1' and g[y][x] != '1':
                g[y][x] = '2'
    if f == 3:
        g = [r[::-1] for r in g]
    body = rgrid(g, pal)
    m = gmask(g)
    fx = new()
    if f == 2:      # spin whoosh
        for k, a0 in enumerate((200, 20)):
            ell(fx, 20, 26 + lift, 17 - k, 5, (255, 200, 80, 200), a0, a0 + 150)
            ell(fx, 20, 27 + lift, 15 - k, 4, (255, 120, 30, 140), a0 + 20, a0 + 140)
    if f in (1, 3):  # speed lines behind the kick
        for k, yy in enumerate((22, 26, 30, 33)):
            x0 = 36 if f == 1 else 3
            line(fx, x0, yy + lift, x0 + (-7 if f == 1 else 7) + k, yy + lift, (255, 220, 120, 200), fade=True)
    aura(fx, m, (255, 150, 40), (255, 80, 20), f, rings=3)
    flames(fx, dil(m), f, FIRE, 6)
    out = under(body, fx)
    rise(out, f, 7, [(255, 230, 120, 255), (255, 140, 40, 230)], 3, m=m)
    shadow(out, 6 + lift)
    return out


def pw_wiggler(f):
    rows, pal = base('wiggler')
    pal.update({'1': (60, 10, 20)})
    g = cv()
    dx = [0, 1, 0, -1][f]
    sp(g, rows, dx, 0)
    clear_arms(g)
    arms_out(g, 'long', 0, reach=6)
    drop_side_hair(g, 18)
    # angry eyes + huge yelling mouth
    P(g, 18, 5 + dx, 'oo..oo'.replace('.', '.'))
    P(g, 19, 6 + dx, 'E..E')
    P(g, 20, 6 + dx, 'srrs')
    P(g, 21, 6 + dx, 'r11r')
    P(g, 22, 6 + dx, 'orro')
    P(g, 20, 6 + dx, '.PP.')
    g = ribbon_hair(g, [(18 + dx, 17, 2, 12, 2.6, 1.0, 1.5, 1.0, 0.0), (21 + dx, 17, 37, 12, 2.6, 1.0, 1.5, 1.0, 0.7),
                        (17 + dx, 21, 1, 20, 2.2, 1.0, 1.6, 1.2, 1.4), (22 + dx, 21, 38, 20, 2.2, 1.0, 1.6, 1.2, 2.0)], f)
    body = rgrid(g, pal)
    m = gmask(g)
    fx = new()
    cx, cy = 19.5 + dx, 27
    for k in range(3):
        r = 6 + ((f + k * 4 / 3) % 4) * 4.5
        a = int(230 - r * 7)
        if a > 0:
            ell(fx, cx, cy, r * 1.25, r * 0.8, (255, 255, 255, a), m=m)
            ell(fx, cx, cy, r * 1.25 + 1, r * 0.8 + 1, (140, 220, 255, a // 2), m=m)
    for k in range(8):
        ang = k * math.pi / 4 + (f % 2) * math.pi / 8
        r0 = 14 + (f % 2) * 2
        line(fx, cx + math.cos(ang) * r0, cy + math.sin(ang) * r0 * 0.8, cx + math.cos(ang) * (r0 + 4),
             cy + math.sin(ang) * (r0 + 4) * 0.8, (255, 240, 120, 230))
    out = under(body)
    out.alpha_composite(fx)
    shadow(out)
    return out


def pw_va(f):
    rows, pal = base('va', 'down', 7)
    pal.update({'1': (255, 40, 40), '2': (120, 0, 0)})
    g = cv()
    bob = [0, -1, 0, 1][f]
    sp(g, rows, 0, bob)
    eyes(g, '1')
    P(g, 21 + bob, 6, 'rPPr')
    P(g, 22 + bob, 7, 'rr')
    if f % 2:
        P(g, 20 + bob, 7, 'oo')
    body = rgrid(g, pal)
    m = gmask(g)
    back = new()
    aura(back, m, (150, 0, 30), (60, 0, 10), f, rings=3)
    # devil-horn silhouette above the head
    for side in (-1, 1):
        bx, by = 20 + side * 4, 17 + bob
        cx_, cy_ = 20 + side * 11, 12 + bob
        tx, ty = 20 + side * 8 + (f % 2) * side, 3 + bob
        for i in range(60):
            t = i / 59
            x = (1 - t) ** 2 * bx + 2 * (1 - t) * t * cx_ + t * t * tx
            y = (1 - t) ** 2 * by + 2 * (1 - t) * t * cy_ + t * t * ty
            r = 2.6 * (1 - t) + 0.4
            disc(back, x, y, r, (34, 0, 12, 215))
        for i in range(30):
            t = i / 29
            x = (1 - t) ** 2 * bx + 2 * (1 - t) * t * cx_ + t * t * tx
            y = (1 - t) ** 2 * by + 2 * (1 - t) * t * cy_ + t * t * ty
            bl(back, x - side * (2.4 * (1 - t)), y, (200, 20, 40, 160))
    out = under(body, back)
    for x, y in ((12, 19), (27, 19)):
        pass
    for k, (ex, ey) in enumerate([(x, y) for y in range(PWW) for x in range(PWW) if g[y][x] == '1']):
        for ddx, ddy in ((-1, 0), (1, 0), (0, -1)):
            if not m[ey + ddy][ex + ddx]:
                bl(out, ex + ddx, ey + ddy, (255, 60, 60, 120))
    rise(out, f, 9, [(20, 0, 6, 255), (200, 20, 40, 230), (90, 0, 20, 220)], 5, m=m)
    shadow(out)
    return out


def pw_mama(f):
    rows, pal = base('mama')
    pal.update({'1': (250, 250, 250), '2': (255, 90, 30), '3': (190, 160, 120)})
    g = cv()
    sp(g, rows, 0, -1)
    clear_arms(g, -1)
    # wipe the idle cigarette/smoke on the right edge
    clear(g, 17, 27, 15, 16, -1)
    arms_out(g, 'long', -1, reach=6)
    # frazzled hair: spiky strands off the curls
    hair_px = [(x, y) for y in range(PWW) for x in range(PWW) if g[y][x] in 'OMLHD']
    cx, cy = 19.5, 19
    for (x, y) in hair_px:
        if g[y][x] != 'O':
            continue
        h = (x * 31 + y * 17 + f * 7) % 7
        if h < 4 and y < OY + 24:
            ang = math.atan2(y - cy, x - cx)
            for k in range(1, 3 + h):
                X, Y = int(round(x + math.cos(ang) * k)), int(round(y + math.sin(ang) * k + (1 if k > 2 and f % 2 else 0)))
                if 0 <= X < PWW and 0 <= Y < PWW and g[Y][X] == '.':
                    g[Y][X] = 'O' if k == 2 + h else ('L' if k % 2 else 'M')
    # manic eyes
    for y in range(PWW):
        for x in range(PWW):
            if g[y][x] == 'E':
                g[y][x] = '1'
    P(g, 20 - 1, 6, 'E')
    P(g, 20 - 1, 9, 'E')
    # cigarette in mouth
    P(g, 21 - 1, 9, '112')
    # cigarettes fanned between the fingers
    for x0 in (5, 7, 9, 30, 32, 34):
        lean = -1 if x0 in (5, 30) else (1 if x0 in (9, 34) else 0)
        put(g, OY + 19, x0 + lean, '2')
        put(g, OY + 20, x0 + lean, '1')
        put(g, OY + 21, x0, '1')
    body = rgrid(g, pal)
    m = gmask(g)
    back, front = new(), new()
    for k in range(7):
        ang = (f / 4.0 + k / 7.0) * 2 * math.pi
        x, y = 20 + 16 * math.cos(ang), 24 + 9 * math.sin(ang)
        r = 2.2 + (k % 3) * 0.7
        lay = front if math.sin(ang) > 0.3 else back
        disc(lay, x, y, r, (170, 170, 180, 150), (225, 225, 232, 170))
    for side, x0 in ((-1, 5), (1, 34)):
        for k in range(3):
            y = OY + 20 - k * 2 - (f % 2)
            bl(front, x0 + side * ((k + f) % 2), y, (220, 220, 228, 190 - k * 40))
    for k in range(3):
        bl(front, 31 + (k + f) % 2, OY + 18 - k * 2, (220, 220, 228, 190 - k * 40))
    out = under(body, back)
    out.alpha_composite(front)
    shadow(out)
    return out


def pw_rager(f):
    rows, pal = base('rager')
    pal.update({'1': (120, 84, 0), '2': (214, 170, 20), '3': (248, 214, 48), '4': (255, 242, 140),
                '5': (90, 140, 40), '6': (255, 230, 80), '7': (255, 110, 20), '8': (60, 30, 10)})
    g = cv()
    bob = [0, 1, 2, 1][f]
    sp(g, rows, 0, 0)
    clear(g, 0, 21, -3, 18)
    clear(g, 22, 24, 0, 2)
    clear(g, 22, 24, 13, 15)
    cx, cy, a, b = 19.5, OY + 14.5 + bob, 10.5, 7.5
    for y in range(PWW):
        for x in range(PWW):
            dx_, dy_ = (x - cx) / a, (y - cy) / b
            v = abs(dx_) ** 1.5 + dy_ * dy_
            if v <= 1:
                if v > 0.80:
                    ch = '1'
                elif dx_ + dy_ < -0.7:
                    ch = '4'
                elif dx_ + dy_ > 0.55 or dy_ > 0.6:
                    ch = '2'
                else:
                    ch = '3'
                g[y][x] = ch
    for side in (-1, 1):   # pointy lemon tips
        x = int(round(cx + side * (a + 0.5)))
        g[int(cy)][x] = '1'
        g[int(cy)][x - side] = '2'
    g[int(cy - b) - 1][int(cx) + 2] = '5'
    g[int(cy - b) - 1][int(cx) + 3] = '5'
    ey = int(cy) - 1
    for side in (-1, 1):
        ex = int(cx + side * 3.5 + (0.5 if side > 0 else 0))
        put(g, ey - 3, ex - 2 if side < 0 else ex - 1, '88.' if side < 0 else '.88')
        put(g, ey - 2, ex - 1 if side < 0 else ex - 1, '.88' if side < 0 else '88.')
        put(g, ey, ex - 1, '767')
        put(g, ey + 1, ex - 1, '767')
        put(g, ey - 1, ex - 1 + (f % 2), '7')
    put(g, int(cy) + 3, int(cx) - 2, '8888')
    put(g, int(cy) + 4, int(cx) - 1, '22')
    body = rgrid(g, pal)
    m = gmask(g)
    fx = new()
    aura(fx, m, (255, 220, 60), (255, 140, 20), f, rings=2)
    for side in (-1, 1):
        for k in range(3):
            t = (f + k * 1.33) % 4
            x = cx + side * (8 + t * 2.2)
            y = cy - 6 - t * 3
            r = 1.2 + t * 0.5
            disc(fx, x, y, r, (240, 240, 250, int(220 - t * 45)), (255, 255, 255, int(240 - t * 45)))
    for k in range(4):
        ang = k * math.pi / 2 + f * 0.6
        x, y = cx + 13 * math.cos(ang), cy + 9 * math.sin(ang)
        bl(fx, x, y, (255, 200, 40, 230))
    out = under(body)
    out.alpha_composite(fx)
    shadow(out)
    return out


def pw_sniper(f):
    rows, pal = base('sniper')
    pal.update({'1': (110, 66, 18), '2': (196, 146, 58), '3': (236, 198, 104), '4': (40, 150, 70), '5': (210, 40, 40),
                '6': (30, 30, 36), '7': (70, 72, 84), '8': (120, 74, 40), '9': (150, 210, 255)})
    g = cv()
    sp(g, rows)
    clear_arms(g)
    # sombrero
    for y in range(PWW):
        for x in range(PWW):
            dx_, dy_ = (x - 19.5) / 17.5, (y - (OY + 14.5)) / 3.2
            if dx_ * dx_ + dy_ * dy_ <= 1:
                inner = (x - 19.5) ** 2 / 15.5 ** 2 + ((y - (OY + 14.5)) / 2.2) ** 2 <= 1
                g[y][x] = ('3' if y < OY + 14 else '2') if inner else '1'
    for y in range(OY + 5, OY + 14):
        for x in range(PWW):
            w = 4.5 + (y - (OY + 5)) * 0.4
            if abs(x - 19.5) <= w:
                edge = abs(x - 19.5) > w - 1 or y == OY + 5
                g[y][x] = '1' if edge else ('3' if x < 19 else '2')
    for x in range(14, 26):
        g[OY + 12][x] = '5' if (x // 2) % 2 else '4'
    # rifle across the body, aimed right
    P(g, 24, -2, '8888886666666666666666666')
    P(g, 25, -1, '88886667777777777777777766')
    P(g, 26, 0, '888.66')
    P(g, 23, 9, '6666666')
    P(g, 22, 10, '66')
    P(g, 22, 14, '66')
    P(g, 23, 15, '9')
    # hands on the rifle
    P(g, 25, 2, 'oSs')
    P(g, 26, 2, '.oo')
    P(g, 24, 1, 'CK')
    P(g, 25, 12, 'sSo')
    P(g, 26, 12, 'oo')
    P(g, 24, 14, 'kC')
    body = rgrid(g, pal)
    m = gmask(g)
    fx = new()
    gx, gy = OX + 15, OY + 23
    sparkle(fx, gx, gy, (200, 240, 255, 230), [2, 1, 3, 1][f])
    if f == 2:
        mx, my = OX + 26, OY + 24
        for dx_, dy_ in ((0, 0), (1, 0), (2, 0), (3, 0), (1, -1), (1, 1), (2, -2), (2, 2), (4, 0), (3, -1), (3, 1)):
            bl(fx, mx + dx_, my + dy_, (255, 240, 120, 255) if dx_ < 3 else (255, 150, 40, 230))
        bl(fx, mx + 1, my, (255, 255, 255, 255))
    if f == 3:
        for k in range(3):
            bl(fx, OX + 27 + k * 2, OY + 23 - k, (180, 180, 190, 150 - k * 40))
    out = under(body)
    out.alpha_composite(fx)
    shadow(out)
    return out


def pw_suster(f):
    rows, pal = base('suster')
    pal.update({'1': (8, 8, 12), '2': (110, 120, 160), '3': (255, 220, 80), '4': (180, 130, 20), '5': (255, 250, 200),
                '6': (200, 200, 210)})
    g = cv()
    sp(g, rows)
    clear_arms(g, 0, 'R')
    arm_up(g, 'long', 0, 'R')
    recolor(g, {'K': 'U', 'k': 'u'}, (18, 23))
    P(g, 19, 4, '11211211')
    P(g, 20, 5, '11..11')
    P(g, 20, 12, '6')
    P(g, 21, 13, '6')
    P(g, 22, 13, '6')
    # golden key ring held up
    kx, ky = OX + 13, OY + 12
    for (x, y) in [(kx + int(round(2.2 * math.cos(a / 8 * 2 * math.pi))), ky + int(round(2.2 * math.sin(a / 8 * 2 * math.pi))))
                   for a in range(8)]:
        g[y][x] = '3' if y < ky else '4'
    sw = [0, 1, 0, -1][f]
    for i, (ox_, ln) in enumerate(((-2, 4), (1, 5), (3, 3))):
        x = kx + ox_ + (sw if i == 1 else 0)
        for k in range(ln):
            g[ky + 2 + k][x] = '3' if k < ln - 1 else '4'
        g[ky + 1 + ln][x + 1] = '4'
    body = rgrid(g, pal)
    m = gmask(g)
    fx = new()
    aura(fx, m, (160, 70, 230), (90, 30, 160), f, rings=3)
    for r, a in ((4, 120), (5.5, 60)):
        ell(fx, kx, ky + 2, r + (f % 2) * 0.5, r, (255, 230, 100, a), m=m)
    ang = f * math.pi / 2
    sparkle(fx, kx + 4 * math.cos(ang), ky + 2 + 4 * math.sin(ang), (255, 240, 150, 230), 2)
    out = under(body, fx)
    for (x, y) in [(x, y) for y in range(PWW) for x in range(PWW) if g[y][x] == '2']:
        bl(out, x, y, (200, 220, 255, 255) if f % 2 else (110, 120, 160, 255))
    rise(out, f, 5, [(200, 140, 255, 220), (255, 255, 255, 200)], 2, m=m)
    shadow(out)
    return out


BAT = ['...o......o...',
       '...oo....oo...',
       '...oKo..oKo...',
       '..oKKooooKKo..',
       '..oKWWKKWWKo..',
       '..oKKKKKKKKo..',
       '...oKsSSsKo...',
       '..oCooddooCo..',
       '.oCCgGGGGgCCo.',
       '.oCgGGooGGgCo.',
       'oCCgGGGGGGgCCo',
       'oCCsoYYYYosCCo',
       'oCCCogGGgoCCCo',
       'oCCCogggo.CCCo',
       '.oCCoKo.oKCCo.',
       '..ooKKo.oKKoo.']


def pw_batman(f):
    pal = {'o': (8, 8, 14), 'K': (52, 54, 70), 'W': (240, 240, 250), 's': (226, 160, 128), 'S': (255, 206, 170),
           'd': (190, 120, 96), 'C': (28, 28, 40), 'g': (80, 84, 100), 'G': (120, 124, 144), 'Y': (240, 200, 40)}
    g = cv()
    art = [list(r) for r in BAT]
    # cape flutter: hem + one side billows
    hem = [[1, 0, 1, 0], [0, 1, 0, 1], [1, 1, 0, 0], [0, 0, 1, 1]][f]
    bob = [0, -1, 0, 0][f]
    x0, y0 = 13, 20 + bob
    for y, r in enumerate(art):
        put(g, y0 + y, x0, ''.join(r))
    for side, h in ((-1, hem[0]), (1, hem[2])):
        xc = x0 + (0 if side < 0 else 13)
        ext = 1 + (f + (side > 0)) % 3
        for y in range(9, 14 + h):
            for k in range(1, ext + (1 if y > 11 else 0)):
                X = xc + side * k
                g[y0 + y][X] = 'o' if k == ext + (1 if y > 11 else 0) - 1 or y == 13 + h else 'C'
    body = rgrid(g, pal)
    m = gmask(g)
    fx = new()
    aura(fx, m, (120, 120, 160), (70, 70, 110), f, rings=2, flick=8)
    out = under(body, fx)
    shadow(out, 10)
    return out


def pw_doc(f):
    rows, pal = base('doc')
    pal.update({'1': (120, 130, 156), '2': (236, 240, 248), '3': (255, 255, 255), '4': (200, 206, 220), '5': (60, 64, 76),
                '6': (180, 190, 205), '7': (40, 200, 90), '8': (230, 40, 50), '9': (150, 160, 176)})
    g = cv()
    sp(g, rows)
    clear_arms(g, 0, 'R')
    # lab coat over everything below the neck
    for y in range(OY + 22, OY + 30):
        for x in range(PWW):
            ch = g[y][x]
            if ch in 'CckKP':
                g[y][x] = {'C': '1', 'c': '2', 'k': '2', 'K': '3', 'P': '2'}[ch]
    P(g, 27, 3, '1222222222C1'.replace('C', '2'))
    P(g, 28, 3, '122224422221')
    P(g, 29, 3, '1111.11.1111')
    clear(g, 29, 29, 7, 8)
    for y in range(22, 27):
        P(g, y, 7, 'cc' if y > 22 else 'dd')
    arm_up(g, 'long', 0, 'R')
    recolor(g, {'C': '1', 'K': '3', 'k': '2'}, (18, 23))
    # stethoscope
    P(g, 22, 5, '5')
    P(g, 22, 10, '5')
    P(g, 23, 5, '5')
    P(g, 23, 10, '5')
    P(g, 24, 6, '5')
    P(g, 24, 10, '5')
    P(g, 25, 10, '6')
    # head mirror
    P(g, 15, 2, '555.....555')
    P(g, 14, 6, '9339')
    P(g, 15, 5, '934439')
    P(g, 16, 6, '9449')
    # doctor's note
    nx, ny = OX + 11, OY + 9 + [0, -1, 0, 0][f]
    for i, r in enumerate(['999999', '933339', '938339', '988839', '938339', '933339', '955339', '933559', '999999']):
        put(g, ny + i, nx, r.replace('3', '3'))
    body = rgrid(g, pal)
    m = gmask(g)
    fx = new()
    aura(fx, m, (140, 255, 170), (60, 200, 110), f, rings=2)
    for k in range(3):
        ang = f * math.pi / 2 + k * 2.1
        x, y = 20 + 15 * math.cos(ang), 22 + 12 * math.sin(ang)
        sparkle(fx, x, y, (40, 220, 100, 255), 2 if (k + f) % 2 else 1, (190, 255, 210, 255))
    out = under(body, fx)
    shadow(out)
    return out


def pw_papa(f):
    rows, pal = base('papa')
    pal.update({'1': (24, 32, 70), '2': (44, 58, 120), '3': (10, 10, 16), '4': (255, 214, 60), '5': (60, 110, 220),
                '6': (220, 40, 40), '7': (120, 74, 20)})
    g = cv()
    sp(g, rows)
    clear_arms(g, 0, 'L')
    # officer cap
    P(g, 10, 3, '.1111111111.')
    P(g, 11, 2, '12222224422221')
    P(g, 12, 2, '12222224422221')
    P(g, 13, 2, '14444444444441')
    P(g, 14, 3, '333333333333')
    # salute: right hand flat at the brow
    P(g, 23, 0, 'CK')
    P(g, 22, -1, 'CKk')
    P(g, 21, -1, 'Ck')
    P(g, 20, 0, 'Ck')
    P(g, 19, 1, 'Ck')
    P(g, 18, 1, 'oSSSo')
    P(g, 17, 2, 'ooo')
    # medals
    P(g, 23, 9, '656')
    P(g, 24, 9, '4.4')
    P(g, 23, 6, '5')
    P(g, 24, 6, '4')
    body = rgrid(g, pal)
    m = gmask(g)
    back = new()
    rays(back, 20, 22, 12, f * math.pi / 24, (255, 220, 90, 170), 6, 22)
    aura(back, m, (255, 220, 90), (255, 190, 40), f, rings=2)
    out = under(body, back)
    for (x, y) in ((OX + 9, OY + 24), (OX + 11, OY + 24), (OX + 6, OY + 24))[f % 3:f % 3 + 1]:
        sparkle(out, x, y, (255, 255, 200, 220), 1)
    sparkle(out, OX + 9, OY + 12, (255, 255, 220, 230), 1 + f % 2)
    shadow(out)
    return out


NOTE = ['..oo', '..o.', '..o.', 'ooo.', 'oo..']


def pw_jeffonica(f):
    rows, pal = base('jeffonica')
    pal.update({'1': (40, 40, 50), '2': (150, 150, 165), '3': (220, 220, 230), '4': (110, 20, 40)})
    g = cv()
    sp(g, rows)
    clear_arms(g, 0, 'R')
    drop_side_hair(g, 19)
    # eyes closed, singing
    for y in range(PWW):
        for x in range(PWW):
            if g[y][x] == 'E':
                g[y][x] = 'o' if g[y - 1][x] == 'E' else 's'
    P(g, 21, 6, '.44.')
    # arm bent up, microphone at the mouth
    P(g, 23, 12, 'kKC')
    P(g, 24, 12, 'CkC')
    P(g, 23, 10, 'oS')
    P(g, 22, 10, 'sSo')
    P(g, 21, 9, '1')
    P(g, 20, 9, '23')
    P(g, 19, 9, '22')
    sw = [0, 1, 0, -1][f]
    g = ribbon_hair(g, [(15, 21, 9 + sw, 33, 2.4, 1.2, 1.2, 0.9, 0.0), (24, 21, 30 + sw, 33, 2.4, 1.2, 1.2, 0.9, 0.9),
                        (15, 18, 7 + sw, 26, 1.8, 1.0, 1.0, 0.8, 1.7)], f)
    body = rgrid(g, pal)
    m = gmask(g)
    back = new()
    for y in range(PWW):
        w = 3 + y * 0.42
        for x in range(PWW):
            if abs(x - 19.5) <= w:
                bl(back, x, y, (255, 246, 190, 46 + (20 if abs(x - 19.5) > w - 1 else 0)))
    for x in range(PWW):
        for y in range(34, 40):
            if ((x - 19.5) / 17) ** 2 + ((y - 37) / 2.2) ** 2 <= 1:
                bl(back, x, y, (255, 246, 190, 70))
    out = under(body, back)
    for k, col in enumerate(((255, 120, 190), (255, 255, 255), (160, 220, 255))):
        t = (f + k * 1.33) % 4
        x0 = [4, 29, 31][k] + int(round(math.sin(t * 1.5 + k) * 1.5))
        y0 = 22 - int(t * 4) - k * 3
        for i, r in enumerate(NOTE):
            for j, ch in enumerate(r):
                if ch == 'o':
                    bl(out, x0 + j, y0 + i, rgba(col, int(255 - t * 40)))
    shadow(out)
    return out


def pw_god(f):
    rows, pal = base('god')
    pal.update({'1': (255, 250, 220), '2': (255, 210, 90)})
    g = cv()
    bob = [0, -1, -2, -1][f]
    sp(g, rows, 0, bob - 2)
    clear_arms(g, bob - 2)
    arms_out(g, 'long', bob - 2, reach=7)
    drop_side_hair(g, 18, bob - 2)
    clear(g, 30, 31, 0, 15, bob - 2)
    P(g, 29 + bob - 2, 3, '...QqpQQpqQ...'[:13])
    P(g, 30 + bob - 2, 3, '....zZ..Zz....'[:13])
    eyes(g, '1')
    hy = OY + bob - 2
    g = ribbon_hair(g, [(15, hy + 16, 3, hy + 9, 2.5, 1.2, 1.4, 0.9, 0.0), (24, hy + 16, 36, hy + 9, 2.5, 1.2, 1.4, 0.9, 0.7),
                        (15, hy + 20, 1, hy + 20, 2.5, 1.1, 1.6, 1.0, 1.6), (24, hy + 20, 38, hy + 20, 2.5, 1.1, 1.6, 1.0, 2.3)],
                    f, crown=(19.5, hy + 9.0, hy + 15, 5))
    body = rgrid(g, pal)
    m = gmask(g)
    back = new()
    disc(back, 20, 20 + bob, 15, (255, 250, 220, 60))
    rays(back, 20, 20 + bob, 10, f * math.pi / 20, (255, 255, 230, 220), 4, 28, 0.12)
    rays(back, 20, 20 + bob, 10, f * math.pi / 20 + math.pi / 10, (255, 210, 90, 160), 4, 22, 0.07)
    aura(back, m, (255, 250, 200), (255, 220, 120), f, rings=3)
    out = under(body, back)
    for (x, y) in [(x, y) for y in range(PWW) for x in range(PWW) if g[y][x] == '1']:
        for ddx, ddy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            if g[y + ddy][x + ddx] != '1':
                bl(out, x + ddx, y + ddy, (255, 240, 170, 140))
    rise(out, f, 8, [(255, 255, 240, 255), (255, 220, 120, 230)], 7, m=m)
    shadow(out, 8 + bob)
    return out


POWERS = {'jackie': pw_jackie, 'wiggler': pw_wiggler, 'va': pw_va, 'mama': pw_mama, 'rager': pw_rager,
          'sniper': pw_sniper, 'suster': pw_suster, 'batman': pw_batman, 'doc': pw_doc, 'papa': pw_papa,
          'jeffonica': pw_jeffonica, 'god': pw_god}
POWER_LABELS = {'bolo': 'bolo', 'jackie': 'BLEAST MODE', 'wiggler': 'bro.', 'va': 'EVIL INCARNATE',
                'mama': 'MAMA NEEDS HER BELMONTS', 'rager': 'LEMON HEADBUTT', 'sniper': 'EXECUTIVE SNIPE',
                'suster': 'MASTER KEY', 'batman': 'batman', 'doc': "DOCTOR'S NOTE", 'papa': 'ALL-HANDS SALUTE',
                'jeffonica': 'POWER BALLAD', 'god': 'GOD MODE'}


def build_powers(review_dir=None):
    strips = {}
    for cid, fn in POWERS.items():
        st = Image.new('RGBA', (PWW * 4, PWW), (0, 0, 0, 0))
        for f in range(4):
            st.paste(fn(f), (f * PWW, 0))
        st.save(os.path.join(OUT, cid + '_power.png'))
        strips[cid] = st
    bm = os.path.join(OUT, 'bolo_mode.png')
    if os.path.exists(bm):
        shutil.copy(bm, os.path.join(OUT, 'bolo_power.png'))
        strips = dict([('bolo', Image.open(bm).convert('RGBA'))] + list(strips.items()))
    if review_dir:
        S, cols = 4, 5
        ids = list(strips)
        cw, chh = PWW * S + 12, PWW * S + 18
        W, H = cols * cw + 8, ((len(ids) + cols - 1) // cols) * chh + 8
        frames = []
        for f in range(4):
            im = Image.new('RGBA', (W, H), (40, 36, 52, 255))
            d = ImageDraw.Draw(im)
            for i, cid in enumerate(ids):
                x0, y0 = 8 + (i % cols) * cw, 6 + (i // cols) * chh
                fr = strips[cid].crop((f * PWW, 0, f * PWW + PWW, PWW)).resize((PWW * S, PWW * S), Image.NEAREST)
                im.alpha_composite(fr, (x0, y0))
                d.text((x0 + 2, y0 + PWW * S + 2), cid + ': ' + POWER_LABELS[cid], fill=(230, 230, 240, 255))
            frames.append(im.convert('RGB'))
        frames[0].save(os.path.join(review_dir, 'transforms.png'))
        frames[0].save(os.path.join(review_dir, 'transforms.gif'), save_all=True, append_images=frames[1:], duration=140, loop=0)


# ---------------------------------------------------------------------------
# BACKGROUND CAST (NPCs): same framework; power/scheming cols may equal idle
# ---------------------------------------------------------------------------
HEADS['short'] = {'down': HEADS['pony']['down'],
                  'up': HEADS['pony']['up'][:8] + ['...oODDDDDDOo...', '....odssssdo....'],
                  'left': HEADS['pony']['left'][:4] + ['..OMDDLLMLLMDO..', '..oSSDDMLLMMDO..', '..oSSsDdMLMMDO..',
                                                       '..oSSEsdoMMDO...', '..odsEsdoDDO....', '...oddsdo.......']}
_DOME = ['................', '.....oooooo.....', '...oosSSSSsoo...', '..osSPPSSSSSso..', '..osPPSSSSSSso..',
         '..osSSSSSSSSso..', '..osSSSSSSSSso..']
HEADS['bald'] = {'down': _DOME + ['..dosSESSESsod..', '...odsESSEsdo...', '....odssssdo....'],
                 'up': _DOME + ['..dosSSSSSSsod..', '...odsSSSSsdo...', '....odssssdo....'],
                 'left': ['................', '......ooooo.....', '....oosSSSsoo...', '...osSPPSSSSso..', '..osSPSSSSSSso..',
                          '..oSSSSSSSSSdo..', '..oSSsSSdSSSdo..', '..oSSEsSodSSdo..', '..odsEsdssSdo...', '...oddsdddoo....']}
HEADS['bun'] = {'down': ['......OOOO......', '.....OMLHMO.....'] + HEADS['short']['down'],
                'up': ['......OOOO......', '.....OMLHMO.....'] + HEADS['short']['up'],
                'left': ['.........OOO....', '........OMLMO...'] + HEADS['short']['left']}


def _ov(rows):
    return [(y, 0, r) for y, r in rows]


def hat(kind):
    """X base, x outline, e band/pom"""
    if kind == 'beret':
        d = [(10, '.......x........'), (11, '...xxXXXXXXx....'), (12, '..xXXXXXXXXXXx..'), (13, '..xxxxxxxxxxxx..')]
        l = [(10, '........x.......'), (11, '....xxXXXXXxx...'), (12, '...xXXXXXXXXXXx.'), (13, '...xxxxxxxxxxxx.')]
    else:
        d = [(11, '....xxXXXXxx....'), (12, '...xXXXXXXXXx...'), (13, '..xXXXXXXXXXXx..'), (14, '..xXXXXXXXXXXx..'), (15, '..xeeeeeeeeeex..')]
        l = [(11, '.....xxXXxx.....'), (12, '....xXXXXXXx....'), (13, '...xXXXXXXXXx...'), (14, '..xXXXXXXXXXXx..'), (15, '..xeeeeeeeeeex..')]
        if kind == 'toque':
            d = [(9, '.......ee.......'), (10, '......eeee......')] + d
            l = [(9, '........ee......'), (10, '.......eeee.....')] + l
    return {'down': _ov(d), 'up': _ov(d), 'left': _ov(l)}


def holds(art, sl='long', side=None):
    """prop hanging under the right hand (front) and the near hand (side); art rows <= 4 wide"""
    s = side or art
    sb = {k: SIDE_ARMS[sl][k] if sl == 'long' else SIDE_ARMS[sl][k][:-1] for k in 'nf'}
    return dict(cupR={k: mirror(ARMS[sl][k])[:-1] + art for k in 'nfb'},
                sideArms={'n': sb['n'] + ['.' + r for r in s], 'f': sb['f'] + list(s)})


def bg(cid, **kw):
    kw.setdefault('tips', 'none')
    kw.setdefault('sleeves', 'long')
    kw.setdefault('head_ov', mouth('.mm.', 'm'))
    char(cid, bg=True, **kw)


def pants(m):
    return {'Q': mix(mul(m, 0.45), (20, 10, 40), 0.2), 'p': m, 'q': mix(m, (255, 255, 255), 0.3)}


KHAKI = pants((196, 172, 120))
INK = (40, 30, 34)
SHIRT_V = {'down': [(22, 6, 'PddP'), (23, 7, 'PP')], 'left': [(22, 5, 'P'), (23, 5, 'P')]}
EARBUDS = {'down': [(19, 3, 'P'), (19, 12, 'P')], 'left': [(19, 7, 'P')]}
SHADES = {'down': [(19, 4, 'xPxxxxPx'), (20, 5, 'xx..xx')], 'left': [(19, 2, 'xPxx'), (20, 3, 'xx')]}


def plaid(x, y, c):
    return 'U' if c in 'ckK' and (x % 3 == 0 or y % 3 == 0) else c


def stripes(x, y, c):
    return 'W' if c in 'ckK' and y % 2 == 0 else c


bg('coffeegirl', head='long', tips='long', pal=dict(BLACK_HAIR, **SKIN['light'], **cloth((128, 128, 140)), **BLACK_PANTS, x=(34, 30, 34), v=(80, 44, 22)),
   head_ov=merge(mouth('.mm.', 'm'), {'down': [(20, 3, 'P'), (21, 3, 'P'), (20, 12, 'P'), (21, 12, 'P')],
                                        'left': [(19, 7, 'P'), (20, 7, 'P'), (21, 7, 'P')]}),
   torso_ov={'down': [(22, 4, 'P......P'), (23, 4, 'P......P'), (24, 5, 'P....P'), (25, 5, 'P....P'), (26, 6, 'P..P')], 'left': [(22, 7, 'P'), (23, 6, 'P')],
             'up': [(22, 3, 'kkkkkkkkkk'), (23, 4, 'Kkkkkkkk')]},
   **holds(['xxx.', 'aPGa', 'avva', 'avva', 'aaaa']))
bg('sugarjeff', head='short', pal=dict(hair((150, 150, 150)), **SKIN['light'], **cloth((200, 40, 44)), **JEANS, U=(30, 20, 24),
                                       X=(214, 34, 40), x=(110, 16, 24), e=(244, 244, 244), b=(206, 206, 210), i=(140, 140, 150)),
   pattern=plaid, head_ov=merge(hat('toque'), {'down': [(20, 3, 'bb'), (20, 11, 'bb'), (21, 3, 'bbbbmmbbbb'), (22, 4, 'ibbbbbbi'), (23, 6, 'ibbi')],
                                               'left': [(20, 3, 'b'), (21, 2, 'bbbbbb'), (22, 2, 'ibbb'), (23, 3, 'ib')]}),
   **holds(['wWWw', 'wWWw', '.ww.']))
bg('seedguy', head='short', pal=dict(hair((44, 40, 46), h=(150, 150, 170)), **SKIN['olive'], **cloth((112, 114, 56)), **DARK_JEANS,
                                     x=(18, 18, 24), v=(30, 20, 18), u=(80, 200, 90)),
   legs='coat', head_ov=merge(SHADES, {'down': [(21, 6, 'vvvv')], 'left': [(21, 2, 'vv')]}),
   torso_ov={'down': [(22, 5, 'K'), (22, 10, 'K'), (23, 6, 'K..K')], 'left': [(22, 4, 'K')]},
   **holds(['yYy', 'YuY', 'YYY']))
bg('baldcap', head='bald', pal=dict(SKIN['pale'], **cloth((34, 44, 96)), **pants((40, 50, 104)), O=(124, 70, 76)),
   head_ov={'down': [(18, 5, 'od..do'), (19, 6, 'o..o'), (21, 6, '..mm'), (21, 6, 'd')], 'left': [(18, 4, 'o'), (19, 5, 'o'), (21, 3, 'm')]},
   torso_ov={'down': [(22, 6, 'WYYW'), (23, 7, 'Yy'), (24, 7, 'Yy'), (25, 7, 'y'), (23, 10, 'Y')], 'left': [(22, 5, 'W'), (23, 5, 'Y'), (24, 5, 'y')]})
bg('assistant', head='bun', pal=dict(hair((52, 36, 30)), **SKIN['warm'], **cloth((150, 150, 160)), **BLACK_PANTS, x=(30, 30, 40)),
   torso_ov=SHIRT_V, **holds(['xxx', 'xAx', 'xax', 'xxx']))
bg('dogmom', head='curly', pal=dict(hair((236, 112, 40)), **SKIN['light'], **cloth((244, 140, 184)), **JEANS, x=INK, h=(196, 80, 132),
                                   f=(150, 96, 56), e=(244, 236, 222)),
   pattern=dots_pattern(3, 'h'), head_ov=merge(glasses('x'), mouth('.mm.', 'm')),
   torso_ov={'down': [(23, 5, 'fe..ef'), (24, 5, 'eEeeEe'), (25, 5, '.eexe.'), (26, 5, 'eeeeee')],
             'left': [(23, 3, 'ef'), (24, 1, 'xeEe'), (25, 2, 'eeeee'), (26, 3, 'eeee')]})
bg('paperbros', head='fringe', tips='chin', pal=dict(hair((178, 178, 186)), **SKIN['pale'], **cloth((70, 110, 210)), **KHAKI, h=(246, 90, 176)),
   pattern=stripes, head_ov=merge(glasses('h', 'P'), mouth('dmmd', 'm')))
bg('chickenmag', head='bun', pal=dict(hair((126, 84, 52)), **SKIN['light'], **cloth((242, 200, 56), outline=(130, 90, 20)), **pants((90, 80, 100)), x=INK),
   head_ov=merge(glasses('x'), mouth('.mm.', 'm')), torso_ov=SHIRT_V, **holds(['RRR', 'RWR', 'RWR', 'RRR']))
bg('theater1', head='short', pal=dict(hair((120, 80, 50)), **SKIN['light'], **cloth((124, 64, 176)), **BLACK_PANTS,
                                      X=(244, 132, 40), x=(150, 70, 20), e=(252, 176, 90), l=(240, 214, 80), i=(214, 64, 64)),
   head_ov=merge(hat('beanie'), mouth('.mm.', 'm')),
   torso_ov={'down': [(22, 5, 'liliil'), (23, 9, 'l'), (24, 9, 'i'), (25, 9, 'l'), (26, 9, 'i'), (27, 9, 'l')],
             'up': [(22, 5, 'liliil'), (23, 5, 'l'), (24, 5, 'i'), (25, 5, 'l')],
             'left': [(22, 4, 'lil'), (23, 3, 'l'), (24, 3, 'i'), (25, 3, 'l'), (26, 3, 'i'), (27, 3, 'l')]})
bg('theater2', head='fringe', tips='chin', pal=dict(hair((246, 112, 176)), **SKIN['warm'], **cloth((40, 164, 164)), **pants((40, 150, 150)), x=INK),
   head_ov=merge(glasses('x'), mouth('.mm.', 'm')), torso_ov={'down': [(25, 4, 'CCCCCCCC')], 'left': [(25, 4, 'CCCCCC')]})
bg('womanold', head='curly', pal=dict(hair((214, 212, 222)), **SKIN['pale'], **cloth((182, 150, 222)), **pants((80, 70, 100)), x=INK),
   head_ov=merge(glasses('x'), mouth('.mm.', 'm')), torso_ov={'down': [(22, 6, 'P..P'), (23, 7, 'PP')], 'left': [(22, 5, 'P'), (23, 5, 'P')]})
bg('womanyoung', head='bun', pal=dict(hair((48, 34, 30)), **SKIN['tan'], **cloth((250, 122, 100)), **BLACK_PANTS),
   head_ov={'down': [(18, 5, 'do..od'), (21, 7, 'mm'), (17, 13, 'a'), (18, 13, 'G')], 'left': [(18, 4, 'd'), (21, 3, 'm'), (17, 0, 'a'), (18, 0, 'G')]},
   torso_ov=SHIRT_V)
bg('plasticgirl', head='pony', tips='pony', pal=dict(hair((240, 228, 196)), **SKIN['pale'], **cloth((255, 60, 180)), **pants((110, 240, 80)),
                                                    U=(140, 255, 100), u=(90, 210, 60)),
   sleeve_map={'K': 'U', 'k': 'u'}, head_ov=merge(mouth('.mm.', 'm'), {'down': [(15, 1, 'aGGGGGGGGGGGGa'), (16, 2, 'aaaaaaaaaaaa')],
                                                                      'up': [(15, 2, 'aaaaaaaaaaaa')], 'left': [(15, 0, 'GGGGaaaaaaaaa'), (16, 0, 'aaa')]}),
   **holds(['a...', 'aGGG', 'a..G', 'a..G']))
bg('back2work', head='short', pal=dict(hair((110, 74, 46)), **SKIN['light'], **cloth((170, 206, 242)), **KHAKI),
   head_ov=mouth('dmmd', 'm'), torso_ov={'down': [(22, 6, 'R..R'), (23, 6, 'R..R'), (24, 7, 'RR'), (25, 7, 'PW')], 'left': [(22, 5, 'R'), (23, 5, 'R'), (24, 4, 'W')]},
   **holds(['.w.', 'nWn', 'nWn', 'nnn']))
bg('staffA', head='short', pal=dict(BLACK_HAIR, **SKIN['brown'], **BLACK_TOP, **JEANS, T=(226, 56, 56), t=(200, 200, 212)),
   torso_ov={'down': [(22, 4, 'TT....TT'), (23, 6, 'tttt')], 'up': [(22, 4, 'TttttttT')], 'left': [(22, 7, 'TT'), (23, 6, 't')]})
bg('staffB', head='pony', tips='pony', pal=dict(hair((156, 92, 52)), **SKIN['light'], **cloth((150, 50, 84)), **JEANS),
   sleeves='tee', torso_ov={'down': [(22, 6, 'B..B'), (23, 6, 'B..B'), (24, 7, 'BB'), (25, 7, 'PW')], 'left': [(22, 5, 'B'), (23, 5, 'B'), (24, 4, 'W')]},
   **holds(['ggg', 'gwg', 'gwg', 'ggg'], sl='tee'))
bg('staffC', head='short', pal=dict(hair((170, 120, 70)), **SKIN['light'], **cloth((60, 70, 92)), **KHAKI, U=(196, 214, 244), u=(150, 180, 224)),
   sleeve_map={'K': 'U', 'k': 'u'}, head_ov=merge(EARBUDS, mouth('.mm.', 'm')),
   torso_ov={'down': [(22, 6, 'UddU'), (23, 7, 'w'), (24, 7, 'w'), (25, 7, 'w')], 'left': [(22, 5, 'U'), (23, 4, 'w')]})
bg('staffD', head='short', pal=dict(hair((62, 42, 32)), **SKIN['olive'], **cloth((216, 172, 40), outline=(120, 84, 10)), **BLACK_PANTS,
                                    X=(36, 34, 44), x=(14, 12, 18), U=INK),
   head_ov=merge(hat('beret'), glasses('U'), mouth('.mm.', 'm')))


def potato_frames():
    pal = {'U': (72, 42, 22), 'o': (72, 42, 22), 'u': (150, 98, 52), 'i': (192, 138, 80), 'I': (224, 180, 116), 'j': (118, 74, 38),
           'E': (0, 0, 0), 'h': (236, 122, 122), 'm': (110, 40, 30), 'Z': (66, 38, 20), 'z': (128, 82, 44)}

    def body(view):
        g = blank()
        rx, ry, cx, cy = (5.6 if view == 'left' else 6.6), 7.0, 7.5, 21.5

        def inside(x, y):
            return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + 0.07 * math.sin(5 * math.atan2(y - cy, x - cx) + 1) < 1
        for y in range(32):
            for x in range(16):
                if inside(x, y):
                    if any(not inside(x + a, y + b) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                        g[y][x] = 'U'
                    else:
                        t = (x - cx) / rx * 0.55 + (y - cy) / ry * 0.85
                        g[y][x] = 'I' if t < -0.6 else 'i' if t < 0.25 else 'u'
        marks = {'down': [(18, 10, 'j'), (26, 5, 'j'), (21, 5, 'E'), (22, 5, 'E'), (21, 10, 'E'), (22, 10, 'E'), (23, 4, 'h'), (23, 11, 'h'),
                          (23, 7, 'm'), (23, 8, 'm')],
                 'up': [(18, 5, 'j'), (24, 9, 'j'), (21, 11, 'j'), (26, 6, 'j')],
                 'left': [(18, 9, 'j'), (25, 9, 'j'), (21, 4, 'E'), (22, 4, 'E'), (23, 5, 'h'), (23, 3, 'm')]}[view]
        for y, x, ch in marks:
            g[y][x] = ch
        return g
    LF = {'stand': ['.....zZ..Zz.....', '.....zZ..Zz.....', '....ZZZ..ZZZ....'],
          'stepL': ['.....zZ..Zz.....', '....ZZZ..Zz.....', '.........ZZZ....'],
          'stepR': ['.....zZ..Zz.....', '.....zZ..ZZZ....', '....ZZZ.........']}
    LS = {'stand': ['......zZ........', '......zZ........', '.....ZZZ........'],
          'stepA': ['.....zZ.zZ......', '....zZ...zZ.....', '...ZZZ...ZZZ....'],
          'stepB': ['.....Zz.Zz......', '....Zz...Zz.....', '...ZZZ...ZZZ....']}

    def frame(B, legs, k, bob, dx):
        g = blank()
        for i, r in enumerate(legs[k]):
            put(g, 29 + i, 0, r)
        stamp(g, B, dx, bob)
        return to_rows(g)
    out = {}
    for view in ('down', 'up', 'left'):
        B = body(view)
        legs, cyc = (LS, [('stepA', 1, 0), ('stand', 0, 0), ('stepB', 1, 0), ('stand', 0, 0)]) if view == 'left' else \
            (LF, [('stepL', 1, -1), ('stand', 0, 0), ('stepR', 1, 1), ('stand', 0, 0)])
        idle = frame(B, legs, 'stand', 0, 0)
        out[view] = [idle] + [frame(B, legs, *c) for c in cyc] + [idle, sly(idle), idle]
    return out, pal


CUSTOM_FRAMES = {'potato': potato_frames}
BG_ORDER = ['coffeegirl', 'sugarjeff', 'seedguy', 'baldcap', 'assistant', 'dogmom', 'paperbros', 'chickenmag', 'theater1', 'theater2',
            'womanold', 'womanyoung', 'plasticgirl', 'back2work', 'staffA', 'staffB', 'staffC', 'staffD', 'potato']


ORDER = ['bolo', 'jackie', 'doc', 'papa', 'mama', 'jeffonica', 'va', 'wiggler', 'rager', 'sniper',
         'suster', 'god', 'wgj', 'labaddie', 'deadwife', 'batman']


def review_sheet(sheets, ids, path):
    S, cw = 5, 3 * 16 * 5 + 20
    cols = 4
    rows_n = (len(ids) + cols - 1) // cols
    ch = 32 * S + 24
    im = Image.new('RGBA', (cols * cw + 10, rows_n * ch + 10), (120, 168, 120, 255))
    d = ImageDraw.Draw(im)
    for i, cid in enumerate(ids):
        x0, y0 = 10 + (i % cols) * cw, 6 + (i // cols) * ch
        sh = sheets[cid]
        for j, (cx, cy) in enumerate(((0, 0), (0, 32), (0, 96))):
            f = sh.crop((cx, cy, cx + 16, cy + 32)).resize((16 * S, 32 * S), Image.NEAREST)
            im.alpha_composite(f, (x0 + j * 16 * S, y0))
        d.text((x0 + 4, y0 + 32 * S + 4), cid, fill=(0, 0, 0, 255))
    im.convert('RGB').save(path)


def main(review=None):
    os.makedirs(OUT, exist_ok=True)
    sheets = {}
    for cid in BG_ORDER:
        sheets[cid] = build_sheet(cid)
        sheets[cid].save(os.path.join(OUT, cid + '.png'))
    if review:
        review_sheet(sheets, BG_ORDER, os.path.join(os.path.dirname(review), 'bgcast.png'))
    for cid in ORDER:
        sheets[cid] = build_sheet(cid)
        sheets[cid].save(os.path.join(OUT, cid + '.png'))
    mode = SCRATCH + 'hand/bolo_mode.png'
    if os.path.exists(mode):
        shutil.copy(mode, os.path.join(OUT, 'bolo_mode.png'))
    if review:
        S, cw = 5, 3 * 16 * 5 + 20
        cols = 4
        rows_n = (len(ORDER) + cols - 1) // cols
        ch = 32 * S + 24
        im = Image.new('RGBA', (cols * cw + 10, rows_n * ch + 10), (120, 168, 120, 255))
        d = ImageDraw.Draw(im)
        for i, cid in enumerate(ORDER):
            x0, y0 = 10 + (i % cols) * cw, 6 + (i // cols) * ch
            sh = sheets[cid]
            for j, (cx, cy) in enumerate(((0, 0), (0, 32), (0, 96))):
                f = sh.crop((cx, cy, cx + 16, cy + 32)).resize((16 * S, 32 * S), Image.NEAREST)
                im.alpha_composite(f, (x0 + j * 16 * S, y0))
            d.text((x0 + 4, y0 + 32 * S + 4), cid, fill=(0, 0, 0, 255))
        im.convert('RGB').save(review)
    build_powers(os.path.dirname(review) if review else None)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else None)
