// Build the Chair: fill the chair silhouette with recycled-plastic blocks. Click (or 1-6) to pick a block,
// R / right-click to rotate, click (or arrows + Enter) to place. Click a placed block to pick it back up.
const SHAPES = [[[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [0, 1], [0, 2]], [[0, 0], [0, 1], [0, 2], [1, 0]], [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2], [0, 3]]];
const SOL = [[0, 0], [0, 2], [0, 5], [1, 4], [2, 5], [5, 4]];
const COLS = ['#f45f8c', '#9fe8e0', '#ffd84a', '#7cf29b', '#6e9ef0', '#ff9ec4'];
const SIL = ['XX....', 'XX....', 'X.....', 'X.....', 'XXXXXX', 'XXXXXX', 'X....X', 'X....X'];
const LINES = ['It is a chair made of 9,000 straws. Sit gently.', 'Function? Babe. It is a STATEMENT.', 'Last chair melted in the sun. Character.'];
const norm = (cs) => { const mx = Math.min(...cs.map((c) => c[0])), my = Math.min(...cs.map((c) => c[1])); return cs.map(([x, y]) => [x - mx, y - my]); };
const rotN = (cs, k) => { for (let i = 0; i < k; i++) cs = norm(cs.map(([x, y]) => [-y, x])); return cs; };
export default {
  id: 'buildchair',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 200;
    c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;display:block;cursor:pointer';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random, GX = 176, GY = 34, C = 18, sv = api.saved;
    const P = SHAPES.map((s, i) => { const q = sv && sv.pl && sv.pl[i], rot = q ? q[2] : 1 + ((R() * 3) | 0); return { rot, cells: rotN(s, rot), at: q ? [q[0], q[1]] : null }; });
    let held = -1, cur = [2, 3], raf = 0, fin = false, li = 0;
    const T = (s, x, y, sz, col, al = 'center', f = 'Press Start 2P') => { g.font = `${sz}px '${f}'`; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y); };
    const owner = (x, y) => P.findIndex((p) => p.at && p.cells.some(([a, b]) => a + p.at[0] === x && b + p.at[1] === y));
    const fits = (i, ax, ay) => P[i].cells.every(([a, b]) => { const x = ax + a, y = ay + b; return SIL[y] && SIL[y][x] === 'X' && owner(x, y) < 0; });
    const save = () => { const n = P.filter((p) => p.at).length; api.progress(n / 6 * 0.95, { pl: P.map((p) => (p.at ? [p.at[0], p.at[1], p.rot] : null)) }); return n; };
    const tray = (i) => [14 + (i % 2) * 70, 30 + ((i / 2) | 0) * 50];
    const place = () => {
      if (held < 0 || fin) return;
      if (!fits(held, cur[0], cur[1])) { api.mistake("THAT'S NOT A CHAIR"); api.say(['Babe. That is a lump.', 'No. Chairs have... a sit part.', 'That is giving landfill.'][li++ % 3]); return; }
      P[held].at = [cur[0], cur[1]]; held = -1; api.sfx.pop();
      if (save() === 6) { fin = true; api.sfx.clap(); api.say('A CHAIR! From TRASH! We are basically scientists.'); setTimeout(() => api.done(), 500); }
      else api.say(LINES[li++ % 3]);
    };
    const pick = (i) => { if (fin || !P[i]) return; if (P[i].at) { P[i].at = null; save(); } held = i; api.sfx.step(); };
    const rotate = () => { if (held < 0) return; const p = P[held]; p.rot = (p.rot + 1) % 4; p.cells = rotN(p.cells, 1); api.sfx.step(); };
    const off = api.onKey((e, down) => {
      if (!down || fin) return; const k = e.key;
      if (k >= '1' && k <= '6') pick(+k - 1); else if (k === 'r' || k === 'R') rotate();
      else if (k === 'ArrowLeft') cur[0]--; else if (k === 'ArrowRight') cur[0]++; else if (k === 'ArrowUp') cur[1]--; else if (k === 'ArrowDown') cur[1]++;
      else if (k === 'Enter' || k === ' ') place();
      cur = [Math.max(-2, Math.min(7, cur[0])), Math.max(-2, Math.min(9, cur[1]))];
    });
    const xy = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * 320 / r.width, (e.clientY - r.top) * 200 / r.height]; };
    const mm = (e) => { const [x, y] = xy(e); cur = [Math.floor((x - GX) / C), Math.floor((y - GY) / C)]; };
    const md = (e) => {
      if (fin) return; const [x, y] = xy(e); mm(e);
      if (e.button === 2) return rotate();
      if (x < 150) { const i = P.findIndex((p, i) => !p.at && i !== held && x > tray(i)[0] && x < tray(i)[0] + 64 && y > tray(i)[1] && y < tray(i)[1] + 46); if (i >= 0) pick(i); else held = -1; return; }
      if (held >= 0) place(); else { const o = owner(cur[0], cur[1]); if (o >= 0) pick(o); }
    };
    const cm = (e) => e.preventDefault();
    c.addEventListener('mousemove', mm); c.addEventListener('mousedown', md); c.addEventListener('contextmenu', cm);
    const blk = (x, y, s, col) => { g.fillStyle = '#1c1828'; g.fillRect(x, y, s, s); g.fillStyle = col; g.fillRect(x + 1, y + 1, s - 2, s - 2); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(x + 2, y + 2, s - 5, 2); };
    const draw = (now) => {
      g.fillStyle = '#ffe4ef'; g.fillRect(0, 0, 320, 200); g.fillStyle = '#f4c4d8'; g.fillRect(150, 0, 2, 200);
      T('BLOCKS', 75, 20, 7, '#1c1828'); T('THE CHAIR', 230, 22, 7, '#1c1828');
      SIL.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'X') { g.fillStyle = '#c9a0b8'; g.fillRect(GX + x * C, GY + y * C, C - 1, C - 1); g.fillStyle = '#e8c4d6'; g.fillRect(GX + x * C + 3, GY + y * C + 3, C - 7, C - 7); } }));
      P.forEach((p, i) => {
        if (p.at) p.cells.forEach(([a, b]) => blk(GX + (p.at[0] + a) * C, GY + (p.at[1] + b) * C, C, COLS[i]));
        else if (i !== held) { const [tx, ty] = tray(i); g.fillStyle = '#fbf6ea'; g.fillRect(tx, ty, 64, 46); T(String(i + 1), tx + 4, ty + 9, 5, '#8a8396', 'left'); p.cells.forEach(([a, b]) => blk(tx + 14 + a * 9, ty + 6 + b * 9, 9, COLS[i])); }
      });
      if (held >= 0) {
        const ok = fits(held, cur[0], cur[1]); g.globalAlpha = 0.75 + Math.sin(now / 90) * 0.15;
        P[held].cells.forEach(([a, b]) => blk(GX + (cur[0] + a) * C, GY + (cur[1] + b) * C, C, ok ? COLS[held] : '#ff6b6b'));
        g.globalAlpha = 1;
      }
      T('CLICK PICK / R ROTATE', 75, 194, 5, '#40b8b4');
      if (fin) T('SIT AT YOUR OWN RISK', 230, 190, 5, '#f45f8c');
      raf = requestAnimationFrame(draw);
    };
    api.say('Build us a chair, babe. From bottles. Ergonomics are a social construct.');
    c.__st = () => ({ rots: P.map((p) => p.rot), sol: SOL, G: [GX, GY, C], placed: P.filter((p) => p.at).length });
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); off(); c.removeEventListener('mousemove', mm); c.removeEventListener('mousedown', md); c.removeEventListener('contextmenu', cm); } };
  },
};
