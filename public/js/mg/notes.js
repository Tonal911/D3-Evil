// Pass Evil Notes Under the Table: the mandatory HR workshop, first person.
// Top: La Baddie scribbling corporate doodles on the whiteboard. Bottom: YOUR laptop on your lap.
// Her back turned -> look down, the laptop says DO EVIL: type the evil mantra (W/A/S/D are pre-filled: the host owns them).
// She turns around -> the view snaps up, the laptop shows a corporate doc: MASH keys to look busy.
// Stop typing for ~1.2 s while she faces you -> she notices (api.ext.tick(), once per facing period). Never finishes on its own.
// People are real cast sprites (/assets/chars16, 16x32 frames, 8 cols x 4 rows: down/left/right/up, col 0 idle):
// staffA on your left, staffC on your right, La Baddie (smaller, far away) to the right of the whiteboard.
// A folded note keeps travelling from the left classmate, behind/under your laptop, to the right one.
// Your arms: /assets/mg/arms.png (made by tools/art/arms.py), frames 60 x 48:
//   cols 0-2 = LEFT arm rest / press / lift(mash), cols 3-5 = RIGHT arm rest / press / lift; rows 0-2 = light / medium / dark skin.
//   The variant is picked from api.ext.cid: face colour sampled from the player's chars16 sheet (front idle frame).
const MANTRAS = ['NO SWEATPANTS PLEASE', 'FREE ROCKY BRO', 'MAMA NEEDS HER BELMONTS', 'BOLO', 'SYNERGY IS EVIL', 'MAKE SPACE FOR CHAOS', 'I OWN THE WHOLE', 'BRO'];
const SKIP = (ch) => !/[A-Z]/.test(ch) || 'WASD'.includes(ch);
const BUZZ = ['circle back on the synergy deliverables', 'leverage cross-functional alignment', 'double-click on the north-star KPI', 'hold space for blockers',
  'take this offline', 'move the needle on stakeholder buy-in', 'align on a shared vocabulary for wins', 'unpack the learnings from the last sprint',
  'socialize the roadmap with key partners', 'boil the ocean but only in phases', 'ideate on bandwidth constraints', 'parking-lot the low-hanging fruit',
  'ladder up to the Q3 OKRs', 'operationalize our core values', 'run it up the flagpole', 'deep-dive the pain points', 'net-net we are aligned',
  'empower ownership at every level', 'sunset legacy mindsets', 'onboard the paradigm shift', 'drive best-in-class outcomes', 'touch base re: the touch base',
  'action the action items', 'right-size the feedback loop', 'bake in a culture of yes', 'surface learnings async'].map((s) => '- ' + s + '\n').join('');
const SAY_FACE = ['"Eyes up here, team. This is a SAFE space."', '"Let\'s hold space for that thought."', '"Who wants to share their growth edge?"', '"I see a lot of engaged faces. Love that."', '"Quick pulse check: are we ALIGNED?"'];
const SAY_BACK = ['"...and that is why we never say NO, we say LATER."', '"...synergy is a verb, people."', '"...so TEAM means Together Everyone Achieves More."', '"...let me just draw this out for the visual learners."'];
const SAY_DONE = ['Note passed. Somebody giggled.', 'The note travels. Evil spreads.', 'Under the table it goes.', 'Mantra complete. You feel worse. Good.'];
const C = { ink: '#1c1828', cream: '#f4ecd8', paper: '#fbf6ea', pink: '#f45f8c', teal: '#9fe8e0', dteal: '#40b8b4', yel: '#ffd84a', grn: '#7cf29b', red: '#ff6b6b', blue: '#6e9ef0' };
const PEN = { K: '#1c1828', R: '#e8364e', B: '#2f62d8' };
// whiteboard doodles, board-local coords (inner area 190 x 68); each stroke = [pen, [x,y, x,y, ...]]
const ring = (cx, cy, rx, ry, n = 14) => { const p = []; for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2 - Math.PI / 2; p.push(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry)); } return p; };
const stick = (x) => [['B', ring(x, 40, 3, 3, 8)], ['B', [x, 43, x, 54]], ['B', [x - 8, 47, x + 8, 47]], ['B', [x - 4, 62, x, 54, x + 4, 62]]];
const DOODLES = [
  [['K', [6, 14, 6, 56, 52, 56]], ['B', [12, 56, 12, 44, 19, 44, 19, 56]], ['B', [24, 56, 24, 34, 31, 34, 31, 56]], ['B', [36, 56, 36, 24, 43, 24, 43, 56]], ['R', [9, 48, 20, 40, 30, 31, 46, 18]], ['R', [46, 18, 40, 19]], ['R', [46, 18, 45, 24]]],
  [['K', [60, 14, 67, 14]], ['K', [63, 14, 63, 25]], ['K', [77, 14, 70, 14, 70, 25, 77, 25]], ['K', [70, 19, 75, 19]], ['K', [80, 25, 83, 14, 87, 25]], ['K', [81, 21, 86, 21]], ['K', [90, 25, 90, 14, 93, 20, 97, 14, 97, 25]], ['R', [58, 29, 99, 29]]],
  [['R', [102, 22, 110, 15, 120, 15, 127, 20]], ['R', [127, 20, 121, 20]], ['R', [127, 20, 126, 14]]],
  [['R', [142, 19, 139, 14, 135, 13, 132, 16, 133, 22, 142, 31, 151, 22, 152, 16, 149, 13, 145, 14, 142, 19]]],
  [...stick(64), ...stick(80), ...stick(96)],
  [['R', ring(158, 50, 17, 10, 16)], ['K', [149, 45, 149, 55]], ['K', [154, 45, 149, 50, 154, 55]], ['K', [157, 55, 157, 45, 162, 45, 162, 50, 157, 50]], ['K', [166, 45, 170, 45]], ['K', [168, 45, 168, 55]], ['K', [166, 55, 170, 55]]],
  [['B', ring(166, 19, 5, 6, 10)], ['B', [168, 23, 172, 27]], ['B', [176, 14, 182, 14, 179, 19, 182, 22, 180, 25, 175, 25]]],
];
const BX = 44, BY = 40, BW = 190, BH = 68;   // whiteboard inner rect (world coords)
const CAM_DOWN = 36, CAM_UP = 14;             // world is 320 x 236, view 320 x 200 (up: fingertips still peek in at the bottom)
const AFW = 60, AFH = 48, AS = 1.5;           // arms atlas frame size; drawn at 1.5 world px = 3 screen px per sprite px
const SKIN_REF = [[255, 212, 186], [232, 172, 124], [146, 94, 62]];   // light / medium / dark (atlas rows), = the ramps' mid tones
const LEFT_KEYS = new Set([...'QWERTASDFGZXCVB12345'].map((ch) => (/\d/.test(ch) ? 'Digit' : 'Key') + ch).concat(['Backquote', 'Tab', 'CapsLock', 'ShiftLeft', 'ControlLeft', 'AltLeft', 'MetaLeft', 'Escape']));
const KEY_ROWS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];   // -> keyboard row/col for the key-down highlight

// Player skin: most common warm, mid-luminance colour of the face (front idle frame), skipping transparent,
// outline-dark and hair pixels (hair = colours of the head in the back-view frame). Returns the atlas row.
function sampleSkin(im) {
  const W = (im.width / 8) | 0, H = (im.height / 4) | 0;
  const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
  const cx = cv.getContext('2d'); cx.drawImage(im, 0, 0);
  const d = cx.getImageData(0, 0, im.width, im.height).data;
  const px = (x, y) => { const o = (y * im.width + x) * 4; return [d[o], d[o + 1], d[o + 2], d[o + 3]]; };
  const rows = (y0) => { const r = []; for (let y = y0; y < y0 + H; y++) for (let x = 0; x < W; x++) if (px(x, y)[3] > 128) { r.push(y); break; } return r; };
  const hairOf = (y0, n) => { const set = new Set(); for (const y of rows(y0).slice(0, n)) for (let x = 0; x < W; x++) { const p = px(x, y); if (p[3] > 128) set.add(p.slice(0, 3).join()); } return set; };
  const top = rows(0)[0] || 8;
  const count = (hair) => {
    const m = new Map();
    for (let y = top + 4; y < Math.min(H, top + 12); y++) for (let x = (W >> 1) - 3; x < (W >> 1) + 3; x++) {
      const [r, g, b, a] = px(x, y); if (a < 128 || hair.has([r, g, b].join())) continue;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b; if (lum < 50 || lum > 248) continue;
      if (r - g >= 10 && g - b >= 8 && g - b <= 1.3 * (r - g) + 4) { const k = [r, g, b].join(); m.set(k, (m.get(k) || 0) + 1); }
    }
    return m;
  };
  let m = count(hairOf(3 * H, 10));
  if ([...m.values()].reduce((a, b) => a + b, 0) < 3) m = count(hairOf(0, 3));   // bald / hooded: only the very top rows are hair
  if (!m.size) return 1;
  const best = [...m.entries()].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number);
  let row = 1, bd = 1e9;
  SKIN_REF.forEach((c, k) => { const dd = (c[0] - best[0]) ** 2 + (c[1] - best[1]) ** 2 + (c[2] - best[2]) ** 2; if (dd < bd) { bd = dd; row = k; } });
  return row;
}

export default {
  id: 'notes',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 400;
    c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;display:block';
    root.appendChild(c);
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const X = api.ext || {}, call = (f) => (typeof X[f] === 'function' ? X[f]() : undefined);
    const facing = () => !!call('facing'), warn = () => !!call('warn');
    const sprite = (src) => { const im = new Image(); im.src = src; return im; };
    const img = sprite('/assets/chars16/labaddie.png'), mateL = sprite('/assets/chars16/staffA.png'), mateR = sprite('/assets/chars16/staffC.png');
    const arms = sprite('/assets/mg/arms.png');
    const ok = (im) => im.complete && im.naturalWidth > 0;
    let skinRow = 1, dead = false;   // medium until the player's sheet says otherwise
    if (X.cid) {
      const im = new Image();
      im.onload = () => { if (dead) return; try { skinRow = sampleSkin(im); } catch (e) { skinRow = 1; } };
      im.onerror = () => { skinRow = 1; };
      im.src = `/assets/chars16/${encodeURIComponent(X.cid)}.png`;
    }
    const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[(Math.random() * a.length) | 0];

    // ---- state
    const sv = api.saved || {};
    let ph = sv.ph != null ? sv.ph % MANTRAS.length : (Math.random() * MANTRAS.length) | 0, i = sv.i | 0, sent = sv.sent | 0;
    let badT = -1e9, doneT = -1e9, doneTxt = '', lastKey = -1e9, keyT = -1e9;
    const handT = [-1e9, -1e9], upT = [-1e9, -1e9], held = [new Set(), new Set()];   // per hand (0 left, 1 right): last press / release time, keys held
    let keyHi = null;                                            // [row, col] of the last pressed key, for the key-down highlight
    let wasF = false, wasW = false, fStart = 0, ticked = false, noticedT = -1e9, alarmT = -1e9, shakeT = -1e9, shakeA = 0;
    let wasWT = 0, curPenCol = PEN.K, cam = CAM_DOWN, hx = BX + BW + 30, ink = 0, wipeT = 0, wipeInk = 0, strokes = [], lastNow = 0, raf = 0, noteNext = 1.5;
    let doc = 'Attendees: everyone (mandatory)\nAgenda: alignment, vibes, synergy\n\n', bz = 0, docLines = null;
    const notes = [], parts = [];
    const P = () => MANTRAS[ph];
    const skip = () => { while (i < P().length && SKIP(P()[i])) i++; };
    if (i >= P().length) i = 0;
    skip();
    const reshuffle = () => {
      const o = DOODLES.map((_, k) => k).sort(() => Math.random() - 0.5);
      strokes = o.flatMap((k) => DOODLES[k]).map(([pc, p]) => { let L = 0; for (let k = 0; k + 3 < p.length; k += 2) L += Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]); return { c: PEN[pc], p, L }; });
      ink = 0;
    };
    reshuffle();

    // ---- drawing helpers (all coords in the 320 x 236 world; canvas is 2x)
    const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const T = (s, x, y, sz, col, al = 'left', f = "'Press Start 2P'") => { g.font = `${sz}px ${f}`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); };
    const line = (x0, y0, x1, y1, col, s = 1) => {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); g.fillStyle = col;
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, o = s >> 1; let e = dx + dy;
      for (;;) { g.fillRect(x0 - o, y0 - o, s, s); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
    };
    const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let k = 2; k < pts.length; k += 2) g.lineTo(pts[k], pts[k + 1]); g.closePath(); g.fill(); };

    const drawStrokes = (limit) => {
      let left = limit, pen = null;
      for (const s of strokes) {
        const p = s.p; if (!pen) pen = [BX + p[0], BY + p[1]];
        if (left <= 0) break;
        for (let k = 0; k + 3 < p.length; k += 2) {
          const ax = BX + p[k], ay = BY + p[k + 1], bx = BX + p[k + 2], by = BY + p[k + 3], L = Math.hypot(bx - ax, by - ay);
          if (left >= L) { line(ax, ay, bx, by, s.c); left -= L; pen = [bx, by]; } else { const t = left / L, ex = ax + (bx - ax) * t, ey = ay + (by - ay) * t; line(ax, ay, ex, ey, s.c); pen = [ex, ey]; left = 0; break; }
        }
        if (left <= 0) break;
      }
      return pen || [BX + 20, BY + 30];
    };

    const wrap = (txt, w) => {   // greedy wrap, honours \n
      const out = [];
      for (const para of txt.split('\n')) {
        let cur = '';
        for (const word of para.split(' ')) {
          const t = cur ? cur + ' ' + word : word;
          if (g.measureText(t).width > w && cur) { out.push(cur); cur = word; } else cur = t;
        }
        out.push(cur);
      }
      return out;
    };
    const mantraLines = () => { const out = []; let start = 0, cur = ''; for (const wd of P().split(' ')) { if (cur && (cur.length + 1 + wd.length) > 14) { out.push([start, cur]); start += cur.length + 1; cur = wd; } else cur = cur ? cur + ' ' + wd : wd; } out.push([start, cur]); return out; };

    // ---- scene pieces
    const drawRoom = (now, f) => {
      R(0, 0, 320, 236, '#4a4366');                 // back wall
      R(0, 0, 320, 4, '#3a3452'); R(0, 18, 320, 2, '#433c5e');
      for (let x = 8; x < 320; x += 40) R(x, 20, 1, 96, '#433c5e');   // wall panel seams
      R(0, 116, 320, 120, '#2d2840'); R(0, 116, 320, 2, '#221e30');   // carpet
      for (let y = 122; y < 236; y += 6) R(0, y, 320, 1, '#29243a');
      // poster: "TEAMWORK" motivational print
      const PY = 44;
      R(4, PY, 32, 40, C.ink); R(6, PY + 2, 28, 28, '#6e9ef0'); R(6, PY + 20, 28, 10, '#7cf29b'); R(17, PY + 10, 6, 10, C.yel);
      T('TEAM', 20, PY + 37, 4, C.paper, 'center');
      R(282, PY, 34, 42, C.ink); R(284, PY + 2, 30, 38, C.paper); T('HR', 299, PY + 18, 8, C.pink, 'center'); T('CARES', 299, PY + 30, 4.4, C.ink, 'center'); T(':)', 299, PY + 37, 4.4, C.ink, 'center');
      // whiteboard
      R(BX - 4, BY - 4, BW + 8, BH + 8, C.ink); R(BX - 3, BY - 3, BW + 6, BH + 6, '#b8b2c8'); R(BX, BY, BW, BH, C.paper);
      g.fillStyle = 'rgba(255,255,255,.55)'; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(BX + 20 + k * 70, BY); g.lineTo(BX + 34 + k * 70, BY); g.lineTo(BX + 14 + k * 70, BY + BH); g.lineTo(BX + k * 70, BY + BH); g.fill(); }
      R(BX + 10, BY + BH + 4, BW - 20, 3, C.ink); R(BX + 11, BY + BH + 4, BW - 22, 2, '#8a84a0');   // tray
      R(BX + 30, BY + BH + 2, 7, 2, PEN.K); R(BX + 40, BY + BH + 2, 7, 2, PEN.R); R(BX + 50, BY + BH + 2, 7, 2, PEN.B);
      // strokes (+ wipe)
      let pen;
      if (wipeT) {
        const t = Math.min(1, (now - wipeT) / 650), wx = BX - 8 + (BW + 16) * t;
        g.save(); g.beginPath(); g.rect(wx, BY, BX + BW - wx, BH); g.clip(); drawStrokes(wipeInk); g.restore();
        const ey = BY + 30 + Math.sin(t * 40) * 18;
        R(wx - 6, ey - 5, 12, 10, C.ink); R(wx - 5, ey - 4, 10, 4, '#a8a0b8'); R(wx - 5, ey, 10, 4, '#2e4a8a');
        for (let k = 0; k < 4; k++) R(wx - 10 - k * 4, BY + 6 + ((k * 23 + (now / 30 | 0)) % (BH - 12)), 2, 1, '#e8e2f0');
        if (t >= 1) { wipeT = 0; reshuffle(); }
        pen = [BX + 20, BY + 30];
      } else pen = drawStrokes(ink);
      return pen;
    };

    // La Baddie: far away, so drawn at 3 screen px per sprite px (1.5 world px), standing right of the board
    const BS = 1.5, BFW = 16 * BS, BFH = 32 * BS;
    const drawBaddie = (now, f, w, pen) => {
      const feet = 122, top = feet - BFH, x = Math.round(hx - BFW / 2);
      let row;
      if (f) row = 0;
      else if (w) row = (now - wasWT) % 900 < 280 ? 2 : 1;   // glancing over her shoulder
      else row = 1;   // writing: turned toward the board (left), back to the room
      const writing = !f && !w && !wipeT;
      const bob = writing ? (((now / 200) | 0) % 2) * BS : 0;
      if (ok(img)) g.drawImage(img, 0, row * 32, 16, 32, x, top + bob, BFW, BFH);
      if (writing) {   // telescopic marker from her hand to the board
        const sx = x + 6, sy = top + 36 + bob, ex = sx - 4, ey = sy - 3;
        line(sx, sy, ex, ey, '#2a2a3c', 2); R(ex - 1, ey - 1, 2, 2, '#ffc594');
        line(ex, ey, pen[0], pen[1], '#8a84a0');
        R(pen[0] - 1, pen[1] - 2, 3, 4, C.ink); R(pen[0], pen[1] - 1, 1, 2, curPenCol);
      }
      if (w) {   // tell: "..." bubble
        const bx = x - 14, by = top + 2;
        R(bx, by, 26, 12, C.ink); R(bx + 1, by + 1, 24, 10, C.paper); R(bx + 18, by + 11, 4, 3, C.ink); R(bx + 19, by + 11, 2, 2, C.paper);
        for (let k = 0; k < 3; k++) if (((now / 220) | 0) % 4 > k) R(bx + 5 + k * 6, by + 5, 3, 3, C.ink);
      }
      if (f) {   // alarm burst around her head
        const t = (now - alarmT) / 700, cx = hx, cy = top + 24;
        if (t < 1) {
          const r0 = 14 + t * 10, r1 = r0 + 7 - t * 3;
          for (let k = 0; k < 9; k++) { const a = -Math.PI + (k / 8) * Math.PI; line(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, C.red, 2); }
        }
        const pulse = ((now / 160) | 0) % 2;
        T('!', cx + 1, top + 13 - (t < 1 ? 0 : pulse), 11, C.ink, 'center'); T('!', cx, top + 12 - (t < 1 ? 0 : pulse), 11, C.red, 'center');
      }
    };

    // classmates: real cast sprites at 3 world px (6 screen px) per sprite px: right next to you, seen from behind
    // in their chairs, their own laptop glowing in front of them
    const MS = 3, MTOP = 90;
    const drawMate = (im, cx, row, now, f, scr, seed) => {
      const sx = cx - 25;   // their laptop screen (further away than they are)
      R(sx - 1, 116, 52, 32, C.ink); R(sx + 1, 118, 48, 28, f ? '#f6f6f4' : scr);
      for (let k = 0; k < 4; k++) R(sx + 4 + (k % 2) * 30, 122 + k * 5, 8 + ((k * 13 + seed) % 8), 2, f ? '#c4c2cc' : (k % 2 ? C.grn : C.pink));
      const bob = !f && row === 3 && ((now / (190 + seed * 7)) | 0) % 2 ? 1 : 0;
      if (ok(im)) g.drawImage(im, 0, row * 32, 16, 32, cx - 24, MTOP + bob, 16 * MS, 32 * MS);
      // chair back (hides their legs) + post + star base
      R(cx - 21, 172, 42, 34, C.ink); R(cx - 23, 174, 46, 30, C.ink);
      R(cx - 20, 173, 40, 32, '#3b3550'); R(cx - 22, 175, 44, 28, '#3b3550'); R(cx - 18, 175, 36, 2, '#55507a'); R(cx + 18, 177, 2, 24, '#2e2942');
      R(cx - 3, 206, 6, 8, C.ink); R(cx - 2, 206, 4, 8, '#55507a'); R(cx - 20, 212, 40, 3, C.ink);
      for (const wx of [-20, -7, 5, 17]) R(cx + wx, 214, 4, 4, '#14111e');
    };

    const drawLaptop = (now, f, w) => {
      const jit = now - badT < 140 ? (((now / 30) | 0) % 2 ? 1 : -1) : 0;
      const L = 70 + jit, T0 = 108, KY = T0 + 79;   // KY: top of the keyboard deck
      // screen bezel + hinge
      R(L, T0, 180, 80, C.ink); R(L + 1, T0 + 1, 178, 78, '#34324a'); R(L + 3, T0 + 3, 174, 74, '#0b0a12');
      g.save(); g.beginPath(); g.rect(L + 4, T0 + 4, 172, 70); g.clip();
      if (f) drawApp(now, L + 4, T0 + 4); else drawEvil(now, L + 4, T0 + 4, w);
      g.restore();
      if (!f && w && ((now / 140) | 0) % 2) { g.strokeStyle = C.yel; g.lineWidth = 2; g.strokeRect(L + 4, T0 + 4, 172, 70); }
      // keyboard deck (trapezoid, closer = wider)
      poly([L - 1, KY, L + 181, KY, L + 193, KY + 27, L - 13, KY + 27], C.ink);
      poly([L, KY + 1, L + 180, KY + 1, L + 191, KY + 26, L - 11, KY + 26], '#b8b4c4');
      R(L - 11, KY + 25, 202, 1, '#8a8598');
      for (let r = 0; r < 4; r++) {
        const y = KY + 3 + r * 4, inset = 4 - r * 2.6, x0 = L + inset, x1 = L + 180 - inset, kw = (x1 - x0) / 15;
        const key = (k, n) => {
          const kx = Math.round(x0 + k * kw + 1), kx2 = Math.round(x0 + (k + n) * kw - 1);
          const dn = keyHi && keyHi[0] === r && k <= keyHi[1] && keyHi[1] < k + n && now - keyHi[2] < 130;
          R(kx, y + (dn ? 1 : 0), Math.max(2, kx2 - kx), dn ? 2 : 3, dn ? '#3a3648' : '#5c586c');
        };
        for (let k = 0; k < 15; k++) { if (r === 3 && k > 4 && k < 10) continue; key(k, 1); }
        if (r === 3) key(5, 5);
      }
      R(L + 70, KY + 20, 40, 5, '#a8a4b6');
      // your arms (atlas sprites at 3 screen px per sprite px): press while a key on that side is down, then a quick lift
      if (ok(arms)) {
        for (const side of [0, 1]) {
          const t = now - handT[side], tu = now - Math.max(upT[side], handT[side] + 90);
          const fr = held[side].size || t < 90 ? 1 : tu < 140 ? 2 : 0;   // press -> lift (rebound / mash) -> rest
          const fx = side ? L + 176 - AFW * AS : L + 4;
          g.drawImage(arms, (side * 3 + fr) * AFW, skinRow * AFH, AFW, AFH, fx, KY - 3, AFW * AS, AFH * AS);
        }
      }
    };

    const drawEvil = (now, x, y, w) => {
      R(x, y, 172, 70, '#0b0a12');
      for (let k = 0; k < 70; k += 2) R(x, y + k, 172, 1, '#100e1a');
      const pulse = ((now / 400) | 0) % 2;
      T('DO EVIL', x + 86, y + 12, 8, pulse ? C.red : '#d84a5a', 'center');
      R(x + 50, y + 15, 72, 1, '#3a2030');
      T(`MANTRA #${sent + 1}`, x + 4, y + 7, 3.6, '#6a6080');
      const lines = mantraLines(), sz = 9, top = lines.length > 1 ? y + 31 : y + 38;
      lines.forEach(([start, s], li) => {
        const x0 = x + 86 - (s.length * sz) / 2, yy = top + li * 16;
        [...s].forEach((ch, k) => {
          const j = start + k, cx = x0 + k * sz;
          if (ch === ' ') return;
          const pre = SKIP(ch);
          if (j < i || pre) { T(ch, cx, yy, sz, pre ? C.dteal : C.grn); if (pre) R(cx, yy + 2, sz - 1, 1, '#1d4644'); }
          else if (j === i) {
            const bad = now - badT < 220, blink = ((now / 260) | 0) % 2;
            if (!bad && blink) R(cx - 1, yy - sz - 1, sz + 1, sz + 2, '#3a1828');
            T(ch, cx, yy, sz, bad ? C.red : C.pink); R(cx, yy + 2, sz - 1, 2, bad ? C.red : C.pink);
          } else { T(ch, cx, yy, sz, '#3c3650'); R(cx, yy + 2, sz - 1, 1, '#6a6080'); }
        });
      });
      T(w ? '! SHE IS TURNING !' : 'TYPE THE PINK LETTER', x + 86, y + 66, 4.2, w ? C.yel : '#8a80a8', 'center');
      // celebration
      const ct = now - doneT;
      if (ct < 800) {
        if (ct < 120) { g.fillStyle = 'rgba(124,242,155,.7)'; g.fillRect(x, y, 172, 70); }
        g.fillStyle = 'rgba(11,10,18,.75)'; g.fillRect(x, y + 20, 172, 30);
        const s = 1 + Math.max(0, 0.25 - ct / 800);
        T('EVIL SENT!', x + 86, y + 39 - Math.abs(Math.sin(ct / 90)) * 3, 10 * s, C.yel, 'center');
        T(doneTxt, x + 86, y + 48, 3.8, C.grn, 'center');
      }
    };

    const drawApp = (now, x, y) => {
      R(x, y, 172, 70, '#ffffff');
      R(x, y, 172, 8, '#ececf0'); R(x, y + 8, 172, 1, '#d8d6de');
      R(x + 3, y + 3, 2, 2, '#ff5f57'); R(x + 7, y + 3, 2, 2, '#febc2e'); R(x + 11, y + 3, 2, 2, '#28c840');
      T('Workspace / Q3 Alignment Sync Notes', x + 18, y + 6, 4, '#7a7888', 'left', 'sans-serif');
            // sidebar
      R(x, y + 9, 36, 61, '#f6f5f2'); R(x + 36, y + 9, 1, 61, '#e6e4e0');
      T('Acme HR', x + 4, y + 16, 4.4, '#37352f', 'left', 'sans-serif');
      ['Home', 'Inbox', 'Q3 OKRs', 'Sync Notes', 'Team Vibes', 'Offsite!!'].forEach((s, k) => {
        const yy = y + 24 + k * 7;
        if (k === 3) R(x + 2, yy - 5, 33, 7, '#e8e6f4');
        R(x + 4, yy - 3, 3, 3, k === 3 ? '#9a8cc8' : '#b8b6c0');
        T(s, x + 9, yy, 4, k === 3 ? '#1c1828' : '#6a6878', 'left', 'sans-serif');
      });
      // page
      const px = x + 44;
      R(px, y + 12, 8, 8, '#ffd84a'); R(px + 2, y + 14, 4, 1, '#c89a10'); R(px + 2, y + 16, 4, 1, '#c89a10');
      g.font = 'bold 8px sans-serif'; g.fillStyle = '#1c1828'; g.textAlign = 'left'; g.fillText('Q3 Alignment Sync Notes', px, y + 27);
      T('Last edited just now  ·  14 viewers', px, y + 32, 3.6, '#9a98a6', 'left', 'sans-serif');
      R(px, y + 34, 120, 1, '#ececf0');
      // body: the mumbo jumbo, last lines visible
      g.font = "7px 'VT323', monospace";
      if (!docLines) docLines = wrap(doc, 122);
      const lh = 6, vis = 5, start = Math.max(0, docLines.length - vis);
      g.fillStyle = '#37352f'; g.textAlign = 'left';
      docLines.slice(start).forEach((s, k) => g.fillText(s, px, y + 41 + k * lh));
      const last = docLines[docLines.length - 1] || '', lk = docLines.length - 1 - start;
      if (((now / 300) | 0) % 2 || now - keyT < 300) R(px + g.measureText(last).width + 1, y + 36 + lk * lh, 1, 6, '#1c1828');
      // collaborator cursor (she is in the doc too)
      const cx = x + 128 + Math.sin(now / 700) * 8, cy = y + 10 + Math.cos(now / 900) * 2;
      poly([cx, cy, cx, cy + 7, cx + 2, cy + 5, cx + 5, cy + 5], '#e8364e');
      R(cx + 4, cy + 6, 26, 6, '#e8364e'); T('La Baddie', cx + 6, cy + 10.5, 3.8, '#fff', 'left', 'sans-serif');
      // look-busy meter
      const idle = Math.min(1, (now - Math.max(lastKey, fStart)) / 1200);
      R(x + 132, y + 2, 36, 4, '#d8d6de'); R(x + 132, y + 2, Math.round(36 * (1 - idle)), 4, idle > 0.6 ? '#e8364e' : '#28c840');
      T(idle > 0.6 ? 'TYPE!' : 'typing...', x + 129, y + 6, 4, idle > 0.6 ? '#e8364e' : '#7a7888', 'right', 'sans-serif');
    };

    const drawNote = (x, y, col = C.paper) => { R(x, y, 18, 12, C.ink); R(x + 1, y + 1, 16, 10, col); line(x + 1, y + 1, x + 8, y + 6, '#c8bc98'); line(x + 16, y + 1, x + 9, y + 6, '#c8bc98'); R(x + 9, y + 8, 6, 1, C.red); R(x + 3, y + 8, 4, 1, C.pink); };

    // ---- input
    const sideOf = (e) => {
      if (e.code) return LEFT_KEYS.has(e.code) ? 0 : (e.code === 'Space' ? (handT[0] < handT[1] ? 0 : 1) : 1);
      const ch = (e.key || '').toUpperCase(); return ch.length === 1 && 'QWERTASDFGZXCVB12345`'.includes(ch) ? 0 : 1;
    };
    const keyPos = (e) => {
      if (e.code === 'Space' || e.key === ' ') return [3, 7];
      const ch = (e.key || '').toUpperCase();
      for (let r = 0; r < KEY_ROWS.length; r++) { const k = KEY_ROWS[r].indexOf(ch); if (k >= 0 && ch.length === 1) return r === 3 ? [3, k < 5 ? k : k + 5] : [r, k + 1 + (r > 1 ? 1 : 0)]; }
      return null;
    };
    const off = api.onKey((e, down) => {
      const side = sideOf(e), id = e.code || e.key;
      if (!down) { for (const h of [0, 1]) if (held[h].delete(id)) upT[h] = performance.now(); return; }
      if (e.repeat) return;
      if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return;
      const now = performance.now();
      handT[side] = now; held[side].add(id);
      const kp = keyPos(e); if (kp) keyHi = [kp[0], kp[1], now];
      if (facing()) {   // look busy: hacker-typer the corporate doc
        lastKey = now; keyT = now;
        const n = 3 + ((Math.random() * 4) | 0);
        for (let k = 0; k < n; k++) { doc += BUZZ[bz]; bz = (bz + 1) % BUZZ.length; }
        if (doc.length > 900) doc = doc.slice(doc.length - 700);
        docLines = null; api.sfx.step();
        return;
      }
      if (e.key.length !== 1) return;
      const k = e.key.toUpperCase(); if (!/[A-Z]/.test(k)) return;
      lastKey = now; keyT = now;
      if (now - doneT < 380) return;
      if (k !== P()[i]) { badT = now; api.sfx.bonk(); return; }
      i++; api.sfx.pop(); skip();
      if (i >= P().length) {
        call('noteDone'); sent++; doneT = now; doneTxt = P(); api.sfx.twinkle(); api.say(SAY_DONE[sent % SAY_DONE.length]);
        notes.push({ x: 150, seg: 1, wait: 0, mine: true });
        for (let q = 0; q < 14; q++) parts.push({ x: 160 + rnd(-60, 60), y: 150, vx: rnd(-40, 40), vy: rnd(-90, -30), t: now, col: pick([C.pink, C.yel, C.grn, C.red]) });
        let n; do n = (Math.random() * MANTRAS.length) | 0; while (n === ph); ph = n; i = 0; skip();
      }
      api.progress(i / P().length, { ph, i, sent });
    });

    // ---- loop
    const NL = 46, NR = 256, NY = 164;   // note: held by the left classmate -> slides behind your laptop -> held by the right one
    const frame = (now) => {
      const dt = Math.min(0.05, (now - (lastNow || now)) / 1000); lastNow = now;
      const f = facing(), w = !f && warn();
      if (f && !wasF) {
        fStart = now; ticked = false; alarmT = now; shakeT = now; shakeA = 2; api.sfx.alert(); api.say(pick(SAY_FACE));
        if (ink > 0 && !wipeT) { wipeT = now; wipeInk = ink; }
      }
      if (!f && wasF) api.say(pick(SAY_BACK));
      if (w && !wasW) wasWT = now;
      wasF = f; wasW = w;
      if (f && !ticked && now - Math.max(lastKey, fStart) > 1200) {
        ticked = true; noticedT = now; shakeT = now; shakeA = 4; call('tick'); api.mistake(); api.say('"Am I BORING you? Eyes up here, sweetie."');
      }
      // whiteboard progress + her position
      const busy = !f && !w && !wipeT;
      if (busy) ink += 70 * dt;
      let pen = [BX + 20, BY + 30];
      // camera
      const target = f ? CAM_UP : CAM_DOWN;
      cam += (target - cam) * Math.min(1, dt * (f ? 22 : 9));
      const sh = now - shakeT < 260 ? shakeA : 0;
      const ox = sh ? Math.round(rnd(-sh, sh)) : 0, oy = sh ? Math.round(rnd(-sh, sh)) : 0;
      g.setTransform(2, 0, 0, 2, ox * 2, (oy - Math.round(cam)) * 2);
      g.imageSmoothingEnabled = false;
      pen = drawRoom(now, f);
      // which pen colour is active
      { let left = ink; curPenCol = PEN.K; for (const s of strokes) { curPenCol = s.c; left -= s.L; if (left <= 0) break; } }
      drawBaddie(now, f, w, pen);
      // notes: spawn every few seconds at the left classmate, in both modes
      noteNext -= dt; if (noteNext <= 0) { noteNext = rnd(3, 5); notes.push({ x: NL, seg: 0, wait: 0.9 }); }
      for (let k = notes.length - 1; k >= 0; k--) {
        const n = notes[k];
        if (n.wait > 0) n.wait -= dt;
        else if (n.seg === 0) { n.x = Math.min(NR, n.x + 110 * dt); if (n.x >= NR) { n.seg = 1; n.wait = 0.9; } }
        else { notes.splice(k, 1); }
      }
      const handing = notes.some((n) => n.seg === 0 && !n.mine && (n.wait > 0 || n.x < NL + 30));
      const taking = notes.some((n) => n.seg === 1 || n.x > NR - 30);
      drawMate(mateL, 30, handing ? 2 : 3, now, f, '#14202a', 3);
      drawMate(mateR, 290, taking ? 1 : 3, now, f, '#1c1428', 11);
      for (const n of notes) {
        const ny = NY + (n.wait > 0 ? 0 : (((now / 90) | 0) % 2));
        drawNote(Math.round(n.x), ny, n.mine ? '#ffe9f0' : C.paper);
      }
      // lap (jeans)
      R(0, 212, 320, 24, '#1c1828'); R(40, 213, 240, 23, '#3b5a8a'); R(80, 218, 50, 3, '#4a6ca0'); R(190, 218, 50, 3, '#4a6ca0');
      drawLaptop(now, f, w);
      // celebration particles
      for (let k = parts.length - 1; k >= 0; k--) { const p = parts[k], t = (now - p.t) / 1000; if (t > 0.9) { parts.splice(k, 1); continue; } R(p.x + p.vx * t, p.y + p.vy * t + 120 * t * t, 2, 2, p.col); }
      // ---- HUD (screen space)
      g.setTransform(2, 0, 0, 2, 0, 0);
      if (f) { const a = 0.18 + 0.12 * (((now / 200) | 0) % 2); g.fillStyle = `rgba(255,60,80,${a})`; g.fillRect(0, 0, 320, 4); g.fillRect(0, 196, 320, 4); g.fillRect(0, 0, 4, 200); g.fillRect(316, 0, 4, 200); }
      const [msg, col] = ["SHE'S LOOKING: MASH KEYS, LOOK BUSY", C.red];
      if (f) { g.font = "5px 'Press Start 2P'"; const mw = g.measureText(msg).width + 10; R(160 - mw / 2, 4, mw, 11, C.ink); R(160 - mw / 2 + 1, 5, mw - 2, 9, '#2b2640'); T(msg, 160, 12, 5, col, 'center'); }
      R(4, 4, 58, 11, C.ink); R(5, 5, 56, 9, '#2b2640'); T(`EVIL SENT: ${sent}`, 8, 11.5, 4, C.yel);
      const nt = now - noticedT;
      if (nt < 1500) {
        g.save(); g.translate(160, 150); g.rotate(-0.08); const s = nt < 120 ? 1.4 - nt / 300 : 1; g.scale(s, s);
        R(-66, -13, 132, 24, C.ink); R(-64, -11, 128, 20, C.red); T('SHE NOTICED', 0, 4, 10, C.paper, 'center'); g.restore();
      }
      raf = requestAnimationFrame(frame);
    };
    api.say('Pssst. Pass it on. Only while she is not looking.');
    c.__st = () => ({ next: P()[i], sent, mantra: P(), i, facing: facing(), ticked, skin: ['light', 'medium', 'dark'][skinRow], notes: notes.length });
    raf = requestAnimationFrame(frame);
    return { destroy() { dead = true; cancelAnimationFrame(raf); off(); c.remove(); } };
  },
};
