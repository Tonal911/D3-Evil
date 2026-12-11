"""Main cast as Pokemon Emerald-style overworld sprites (16x32 frames).

Shared body / walk framework derived from the approved Bolo sprite (bolo_em.py):
same head size, face construction, coloured outlines, arm/leg poses and walk timing.
Each character = head style (ASCII per view) + hair length (tips) + palette + outfit
(torso template, sleeve type, pattern fn) + accessory overlays.

Output: public/assets/chars16/<id>.png  -- 8 cols x 4 rows of 16x32 frames.
  rows: 0 down, 1 left, 2 right (mirror of left), 3 up
  cols: 0 idle, 1-4 walk, 5 working (=idle), 6 scheming (half-closed eyes), 7 power (arms up)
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
        power = compose_fb(Lv, legs, view, 'stand', 0, 0, 0, 'u', 'u')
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


ORDER = ['bolo', 'jackie', 'doc', 'papa', 'mama', 'jeffonica', 'va', 'wiggler', 'rager', 'sniper',
         'suster', 'god', 'wgj', 'labaddie', 'deadwife', 'batman']


def main(review=None):
    os.makedirs(OUT, exist_ok=True)
    sheets = {}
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


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else None)
