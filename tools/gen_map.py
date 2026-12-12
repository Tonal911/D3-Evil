"""Generates public/shared/mapdata.js from the floor plan (edit layout here, rerun).
Legend: ' ' void  # wall  W window wall  . office floor  , pod carpet  k kitchen floor
t briefing-room floor  r room carpet  g God's carpet  D door  h chair(work spot)
d desk  K counter  S sink  C coffee pot  M microwave  F fridge  P plant  B bookshelf
R printer  G God's desk  H whiteboard  V meeting-room screen  T Rocky Bro's cage
e seed tray  w water cooler  o couch  b bar stool  L glass wall  A God's chair  x Jeff's coffee spot  y coffee-girl spot
Q closed call booth (hide)  U tall cupboard (hide)"""
import os, json
W, H = 40, 68
g = [[' '] * W for _ in range(H)]
def put(x, y, c):
    if 0 <= x < W and 0 <= y < H: g[y][x] = c
def rect(x0, y0, x1, y1, c):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1): put(x, y, c)
def room(x0, y0, x1, y1, floor, wall='#', force=False):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            edge = x in (x0, x1) or y in (y0, y1)
            if edge:
                if force or g[y][x] in (' ',): put(x, y, wall)
            else: put(x, y, floor)
def hwall(x0, x1, y, c='#'): rect(x0, y, x1, y, c)
def vwall(x, y0, y1, c='#'): rect(x, y0, x, y1, c)
def pod(x0, y0, w):
    rect(x0, y0, x0 + w - 1, y0, 'h'); rect(x0, y0 + 1, x0 + w - 1, y0 + 2, 'd'); rect(x0, y0 + 3, x0 + w - 1, y0 + 3, 'h')

# shells
room(5, 6, 38, 42, '.')
room(29, 0, 38, 6, '.')                      # Seed Guy's shady annex
room(16, 42, 30, 57, '.')                    # lower wing
room(0, 42, 16, 67, 't')                     # briefing room (reconfigurable tables)
# windows
for x in range(5, 29): put(x, 6, 'W')
for y in range(6, 43): put(5, y, 'W')
for x in range(30, 38): put(x, 0, 'W')
for y in range(43, 67): put(0, y, 'W')
for x in range(1, 16): put(x, 67, 'W')
rect(17, 42, 29, 42, '.')                    # open main <-> lower wing

def cluster(x, y, kind):
    """Desk clusters: d = desk (solid), h = chair (work spot)."""
    if kind == 'quad':     # 4 desks pushed together, chairs on the long sides
        rect(x, y, x + 1, y + 1, 'd'); put(x - 1, y, 'h'); put(x - 1, y + 1, 'h'); put(x + 2, y, 'h'); put(x + 2, y + 1, 'h')
    elif kind == 'row3':   # 3 desks in a row, chairs both sides
        rect(x, y, x + 2, y, 'd'); rect(x, y - 1, x + 2, y - 1, 'h'); rect(x, y + 1, x + 2, y + 1, 'h')
    elif kind == 'row2':
        rect(x, y, x + 1, y, 'd'); put(x, y - 1, 'h'); put(x + 1, y + 1, 'h')
    elif kind == 'col3':
        rect(x, y, x, y + 2, 'd'); rect(x - 1, y, x - 1, y + 2, 'h'); rect(x + 1, y, x + 1, y + 2, 'h')
    elif kind == 'L':
        rect(x, y, x + 2, y, 'd'); rect(x, y + 1, x, y + 2, 'd'); rect(x, y - 1, x + 2, y - 1, 'h'); put(x + 1, y + 1, 'h'); put(x - 1, y + 2, 'h')
    elif kind == 'solo':
        put(x, y, 'd'); put(x, y + 1, 'h')

# zone A (top-left)
cluster(8, 10, 'quad'); cluster(12, 9, 'row3'); cluster(13, 13, 'col3'); cluster(8, 15, 'row2')
# zone B (mid-left)
cluster(7, 21, 'L'); cluster(12, 20, 'quad'); cluster(9, 26, 'row3'); cluster(14, 25, 'solo')
# zone C (low-left)
cluster(8, 32, 'quad'); cluster(13, 31, 'col3'); cluster(7, 38, 'row3'); cluster(12, 37, 'row2')
# zone D (top-right)
cluster(28, 10, 'row3'); cluster(33, 10, 'quad'); cluster(28, 15, 'quad'); cluster(32, 16, 'L')
# zone E (lower wing)
cluster(19, 45, 'quad'); cluster(24, 44, 'row3'); cluster(19, 51, 'row3'); cluster(25, 49, 'col3')

# God's desk (top centre, by the windows) + Rocky Bro's cage
rect(19, 8, 23, 8, 'G'); put(21, 7, 'A'); rect(26, 7, 27, 8, 'T'); put(17, 7, 'P'); put(24, 7, 'P')
# printer / water cooler / rolling whiteboards scattered in the open space
put(19, 13, 'R'); put(21, 13, 'w'); put(17, 15, 'H'); put(25, 13, 'H'); put(11, 18, 'H'); put(33, 20, 'H'); put(23, 39, 'H')
# kitchen (colourful counter island + appliances)
rect(17, 16, 23, 35, 'k'); vwall(24, 17, 33)
rect(20, 19, 21, 31, 'K'); put(20, 19, 'C'); put(20, 23, 'S'); put(21, 23, 'S'); put(21, 28, 'M'); put(23, 18, 'F')
put(18, 17, 'x'); put(19, 20, 'y')
for yy in (21, 25, 29): put(19, yy, 'b'); put(22, yy, 'b')     # bar stools
# the two closed rooms: screen + desk + 2 chairs each. Top one is THE FISHBOWL (glass, HR 1:1s)
room(26, 22, 35, 28, 'r', wall='L', force=True); room(26, 28, 35, 34, 'r', force=True)
put(35, 25, 'D'); put(35, 31, 'D')
rect(29, 23, 32, 23, 'V'); rect(30, 25, 31, 25, 'd'); put(30, 26, 'h'); put(31, 24, 'h')
rect(29, 29, 32, 29, 'V'); rect(30, 31, 31, 31, 'd'); put(30, 32, 'h'); put(31, 30, 'h')
# bottom-right closed room ("the quiet room"): same deal
room(29, 35, 38, 42, 'r', force=True); put(36, 35, 'D'); put(29, 38, 'D')
rect(32, 36, 35, 36, 'V'); rect(33, 38, 34, 38, 'd'); put(33, 39, 'h'); put(34, 37, 'h'); put(37, 41, 'P')
# Seed Guy annex
put(33, 6, 'D'); rect(32, 2, 34, 2, 'd'); put(33, 3, 'h'); put(36, 2, 'e'); put(37, 1, 'P'); put(30, 1, 'B')
# briefing room
put(12, 42, 'D'); put(16, 50, 'D')
rect(5, 43, 10, 43, 'V'); put(1, 43, 'P'); put(15, 66, 'P'); put(1, 66, 'P'); put(15, 43, 'P')
# plants, shelves, couches for life
put(37, 7, 'P'); put(6, 7, 'P'); put(37, 21, 'P'); put(25, 41, 'P'); put(17, 41, 'P'); put(6, 41, 'P')
put(29, 56, 'P'); put(17, 56, 'P'); put(29, 43, 'B'); put(29, 44, 'B'); rect(30, 7, 32, 7, 'B')
rect(17, 37, 19, 37, 'o'); rect(26, 37, 27, 37, 'o')   # couches
# visitors' entrance: clients walk in and out through this door, right of the Fishbowl
put(38, 25, 'D')
# hiding spots: 3 closed call booths outside the briefing room (where everyone starts the day), tall cupboards on the walls
for yy in (52, 54, 56): put(17, yy, 'Q')
for (xx, yy) in ((6, 29), (37, 14), (37, 30), (29, 52), (6, 18), (30, 5)): put(xx, yy, 'U')
rows = [''.join(r) for r in g]
# named areas (tile rects) for AI and events
areas = {
  'briefing': [1, 44, 15, 66], 'fishbowl': [27, 23, 34, 27], 'meeting': [27, 29, 34, 33],
  'quiet': [30, 36, 37, 41], 'kitchen': [17, 16, 23, 35], 'god': [16, 7, 28, 11],
  'annex': [30, 1, 37, 5], 'lower': [17, 43, 29, 56],
}
# table-room layouts: list of [x,y,w,h] tables (chairs auto-placed around them)
layouts = [
  {'name': 'Classroom', 'tables': [[3,47,4,1],[9,47,4,1],[3,51,4,1],[9,51,4,1],[3,55,4,1],[9,55,4,1],[3,59,4,1],[9,59,4,1]]},
  {'name': 'Boardroom', 'tables': [[6,47,4,14]]},
  {'name': 'Pods', 'tables': [[3,48,2,2],[10,48,2,2],[6,53,2,2],[3,58,2,2],[10,58,2,2],[6,62,2,2]]},
  {'name': 'Circle of Trust', 'tables': [[7,48,2,1],[4,51,1,2],[11,51,1,2],[4,56,1,2],[11,56,1,2],[7,60,2,1]]},
]
out = '// GENERATED by tools/gen_map.py - edit that file instead\n'
out += 'export const MAP_W = %d, MAP_H = %d;\n' % (W, H)
out += 'export const MAP_ROWS = %s;\n' % json.dumps(rows, indent=0)
out += 'export const AREAS = %s;\n' % json.dumps(areas)
out += 'export const TABLE_LAYOUTS = %s;\n' % json.dumps(layouts)
p = os.path.join(os.path.dirname(__file__), '..', 'public', 'shared', 'mapdata.js')
open(p, 'w').write(out)
print('\n'.join(rows))
