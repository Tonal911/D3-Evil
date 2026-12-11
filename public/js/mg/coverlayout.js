// Cover Layout: drag/arrow the (slightly bouncing) winter chicken photo onto the dashed guide in the crop frame,
// scale it with +/- or the wheel, then PRINT (Enter/Space/click). Three covers. Off-guide prints cost time.
const CH = ['....rr......', '...wwww.....', '...wkwwyy...', '...wwww.....', '....pp......', '...wwwwwp.w.', '..wwwwwwwww.',
  '..wwwwwwwww.', '..wwwwwwww..', '...wwwwww...', '....y..y....', '...yy.yy....'];
const COL = { r: '#ff6b6b', w: '#fbf6ea', k: '#1c1828', y: '#ffd84a', p: '#f45f8c' };
const COVERS = [['WINTER HENS', '#6e9ef0', 'Fowl Weather Friends'], ['COLD COOP', '#40b8b4', 'Is Your Hen Cold? (Yes)'], ['BRRRD', '#9a8cc8', 'Scarves: A Chicken Story']];
const LINES = ['Chickens, but in winter. Bold, right?', 'Our readers want to feel the chill. Of the chicken.', 'Centre the bird. The bird is the brand.'];
const BAD = ['That chicken is NOT on brand.', 'You cropped her beak. She has rights.', 'Too much snow, not enough chicken.'];
export default {
  id: 'coverlayout',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 200;
    c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;display:block;cursor:grab';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random, FX = 176, FY = 16, FW = 120, FH = 164;
    let n = (api.saved && api.saved.n) | 0, st = null, drag = null, raf = 0, fin = false, flash = 0, li = 0;
    const T = (s, x, y, sz, col, al = 'center', f = 'Press Start 2P') => { g.font = `${sz}px '${f}'`; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y); };
    const setup = () => {
      st = { x: 40 + 2 * ((R() * 40) | 0), y: 60 + 2 * ((R() * 40) | 0), s: 0.6 + 0.05 * ((R() * 4) | 0),
        tx: FX + 40 + 2 * ((R() * 20) | 0), ty: FY + 70 + 2 * ((R() * 20) | 0), ts: 1 + 0.05 * ((R() * 7) | 0) };
      if (R() < 0.5) st.s = 1.5 + 0.05 * ((R() * 3) | 0);
      api.say(LINES[n % 3]);
    };
    const ok = () => Math.abs(st.x - st.tx) <= 5 && Math.abs(st.y - st.ty) <= 5 && Math.abs(st.s - st.ts) < 0.08;
    const print = () => {
      if (fin) return;
      if (!ok()) { api.mistake('OFF THE GUIDE'); api.say(BAD[li++ % 3]); return; }
      n++; flash = performance.now(); api.sfx.clap(); api.progress(n / 3, { n });
      if (n >= 3) { fin = true; api.say('Gorgeous. Print 40,000. Mail them to chickens.'); setTimeout(() => api.done(), 450); } else setup();
    };
    const scale = (d) => { st.s = Math.round(Math.max(0.5, Math.min(2, st.s + d)) * 20) / 20; api.sfx.step(); };
    const off = api.onKey((e, down) => {
      if (!down || fin) return; const k = e.key, m = e.shiftKey ? 6 : 2;
      if (k === 'ArrowLeft') st.x -= m; else if (k === 'ArrowRight') st.x += m; else if (k === 'ArrowUp') st.y -= m; else if (k === 'ArrowDown') st.y += m;
      else if (k === '+' || k === '=' || k === ']') scale(0.05); else if (k === '-' || k === '_' || k === '[') scale(-0.05);
      else if (k === 'Enter' || k === ' ') print();
    });
    const pos = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * 320 / r.width, (e.clientY - r.top) * 200 / r.height]; };
    const md = (e) => { const [x, y] = pos(e); if (x > 14 && x < 86 && y > 172 && y < 192) return print(); const h = 26 * st.s; if (Math.abs(x - st.x) < h && Math.abs(y - st.y) < h) drag = [x - st.x, y - st.y]; };
    const mm = (e) => { if (!drag || fin) return; const [x, y] = pos(e); st.x = Math.round(x - drag[0]); st.y = Math.round(y - drag[1]); };
    const mu = () => { drag = null; };
    const wh = (e) => { e.preventDefault(); if (!fin) scale(e.deltaY < 0 ? 0.05 : -0.05); };
    c.addEventListener('mousedown', md); addEventListener('mousemove', mm); addEventListener('mouseup', mu); c.addEventListener('wheel', wh, { passive: false });
    const chick = (cx, cy, s, ghost) => {
      const k = 4 * s, x0 = cx - 6 * k, y0 = cy - 6 * k;
      if (ghost) { g.strokeStyle = '#ffd84a'; g.setLineDash([3, 3]); g.lineWidth = 1; g.strokeRect(x0, y0, 12 * k, 12 * k); g.setLineDash([]); }
      CH.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; g.fillStyle = ghost ? 'rgba(255,216,74,.35)' : COL[ch]; g.fillRect(x0 + i * k, y0 + j * k, Math.ceil(k), Math.ceil(k)); }));
    };
    const draw = (t) => {
      const cv = COVERS[Math.min(n, 2)];
      g.fillStyle = '#2b2640'; g.fillRect(0, 0, 320, 200);
      g.fillStyle = cv[1]; g.fillRect(FX, FY, FW, FH);
      for (let i = 0; i < 40; i++) { g.fillStyle = '#fbf6ea'; g.fillRect(FX + ((i * 37 + t / 30) % FW), FY + ((i * 53 + t / 20) % FH), 2, 2); }
      chick(st.tx, st.ty, st.ts, true);
      const bob = Math.round(Math.sin(t / 130) * 1.5);
      g.fillStyle = '#d8e4f0'; const h = 28 * st.s; g.fillRect(st.x - h, st.y - h + bob, h * 2, h * 2);
      chick(st.x, st.y + bob, st.s, false);
      g.fillStyle = 'rgba(28,24,40,.55)'; g.fillRect(0, 0, FX, 200); g.fillRect(FX + FW, 0, 320, 200); g.fillRect(FX, 0, FW, FY); g.fillRect(FX, FY + FH, FW, 200);
      g.strokeStyle = performance.now() - flash < 300 ? '#7cf29b' : '#1c1828'; g.lineWidth = 3; g.strokeRect(FX - 1, FY - 1, FW + 2, FH + 2);
      T('CHICKEN', FX + FW / 2, FY + 18, 12, '#f45f8c'); T(cv[0], FX + FW / 2, FY + 30, 6, '#fbf6ea'); T(cv[2], FX + FW / 2, FY + FH - 6, 12, '#fbf6ea', 'center', 'VT323');
      T(`COVER ${Math.min(n + 1, 3)}/3`, 10, 16, 8, '#ffd84a', 'left');
      T('ARROWS / DRAG: MOVE', 10, 34, 6, '#9fe8e0', 'left'); T('+ - / WHEEL: SIZE', 10, 46, 6, '#9fe8e0', 'left');
      T('match the yellow guide', 10, 60, 14, '#f4ecd8', 'left', 'VT323');
      g.fillStyle = '#1c1828'; g.fillRect(14, 172, 72, 20); g.fillStyle = ok() ? '#7cf29b' : '#f45f8c'; g.fillRect(16, 174, 68, 16);
      T('PRINT', 50, 186, 8, '#1c1828'); T('ENTER', 50, 168, 6, '#f4ecd8');
      if (fin) T('ON NEWSSTANDS!', 160, 110, 12, '#ffd84a');
      raf = requestAnimationFrame(draw);
    };
    setup(); c.__st = () => ({ ...st, n });
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); off(); c.removeEventListener('mousedown', md); removeEventListener('mousemove', mm); removeEventListener('mouseup', mu); c.removeEventListener('wheel', wh); } };
  },
};
