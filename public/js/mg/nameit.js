// Name It After Me: campus buildings scroll past; drag the gold BALD plaque onto each blank facade slot
// before it leaves. One of them is a children's hospital. Do not name the children's hospital.
const W = 320, H = 200, NEED = 5, BW = 64, GAP = 34, V = 52;
const KINDS = ['HALL', 'LIBRARY', 'GYM', 'LAB', 'CHAPEL', 'ANNEX', 'DORM'];
const COLS = ['#c9845a', '#b0a08a', '#8fa3c0', '#a77a9c', '#9bb48a'];
export default {
  id: 'nameit',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;display:block;cursor:grab;touch-action:none';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    let named = (api.saved && api.saved.named) | 0, finished = false, raf = 0, last = 0, li = 0, t = 0, n = 0;
    const lines = ['Every building deserves a name. Mine.', 'Legacy is just branding that lasts.', 'Gold letters. Bald letters.', 'Carve it deep. Deeper than my scalp.'];
    const say = () => api.say(lines[li++ % lines.length]);
    say();
    const queue = []; for (let i = 0; i < NEED - named; i++) queue.push('uni');
    queue.splice(1 + ((api.rng() * queue.length) | 0), 0, 'hosp');
    const bs = [];
    const spawn = (x) => { const type = queue.shift(); bs.push({ type, x, kind: KINDS[n % KINDS.length], col: COLS[n % COLS.length], done: false, flash: 0 }); n++; };
    spawn(W - 70);
    const DOCK = { x: 14, y: 182 };
    const pl = { x: DOCK.x, y: DOCK.y, drag: false, ox: 0, oy: 0 };
    const slot = (b) => ({ x: b.x + BW / 2 - 18, y: 74 });
    const pos = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
    const down = (e) => {
      if (finished) return; const [x, y] = pos(e);
      if (x > pl.x - 5 && x < pl.x + 41 && y > pl.y - 5 && y < pl.y + 15) { pl.drag = true; pl.ox = x - pl.x; pl.oy = y - pl.y; c.style.cursor = 'grabbing'; try { c.setPointerCapture(e.pointerId); } catch (_) {} }
    };
    const move = (e) => { if (!pl.drag) return; const [x, y] = pos(e); pl.x = x - pl.ox; pl.y = y - pl.oy; };
    const up = () => {
      if (!pl.drag) return; pl.drag = false; c.style.cursor = 'grab';
      let near = false;
      for (const b of bs) {
        const s = slot(b), dx = Math.abs(pl.x - s.x), dy = Math.abs(pl.y - s.y);
        if (dx <= 6 && dy <= 5 && !b.done) {
          if (b.type === 'hosp') { b.flash = 1; api.mistake('NOT THE HOSPITAL'); api.say('...actually yes, that one too. (No. HR says no.)'); }
          else {
            b.done = true; named++; api.sfx.clap(); api.progress(named / NEED, { named });
            if (named >= NEED) { finished = true; api.say('Big Bald University. Finally.'); setTimeout(() => api.done(), 500); } else if (named % 2) say();
          }
          near = true; break;
        }
        if (dx < 26 && dy < 18 && !b.done && b.type === 'uni') { api.mistake('CROOKED!'); near = true; break; }
      }
      if (!near) api.sfx.pop();
      pl.x = DOCK.x; pl.y = DOCK.y;
    };
    c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.__st = { bs, pl, slot };
    const R = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, w, h); };
    const txt = (s, x, y, col, sz = 8) => { g.font = `${sz}px 'Press Start 2P', monospace`; g.fillStyle = col; g.textAlign = 'center'; g.fillText(s, x | 0, y | 0); };
    const building = (b) => {
      const x = b.x | 0, hosp = b.type === 'hosp';
      R('#1c1828', x - 2, 46, BW + 4, 124);
      R(hosp ? '#fbf6ea' : b.col, x, 48, BW, 120);
      if (!hosp) { R('#1c1828', x - 6, 42, BW + 12, 6); for (let i = 0; i < 4; i++) R('#f4ecd8', x + 6 + i * 16, 96, 6, 72); }
      else { R('#ff6b6b', x + 26, 98, 12, 32); R('#ff6b6b', x + 16, 108, 32, 12); }
      for (let i = 0; i < 3; i++) if (!hosp) R('#6e9ef0', x + 12 + i * 16, 56, 8, 10); else { R('#9fe8e0', x + 8 + i * 18, 56, 10, 10); }
      R('#1c1828', x + BW / 2 - 8, 146, 16, 22); R('#40b8b4', x + BW / 2 - 6, 148, 12, 20);
      const s = slot(b);
      if (b.done) { R('#1c1828', s.x - 1, s.y - 1, 38, 12); R('#ffd84a', s.x, s.y, 36, 10); txt('BALD', s.x + 18, s.y + 9, '#1c1828'); }
      else { R(hosp && b.flash > 0 ? '#ff6b6b' : '#f4ecd8', s.x, s.y, 36, 10); g.strokeStyle = '#1c1828'; g.setLineDash([2, 2]); g.strokeRect(s.x + 0.5, s.y + 0.5, 35, 9); g.setLineDash([]); }
      R('#1c1828', x + 2, 86, BW - 4, 9);
      txt(hosp ? "KIDS' HOSP." : (b.done ? 'BALD ' : '___ ') + b.kind, x + BW / 2, 93, hosp ? '#ff6b6b' : '#ffd84a', 5);
    };
    const draw = (now) => {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0); last = now; t += dt;
      const busy = bs.some((b) => b.type === 'uni' && !b.done && b.x < W - BW && b.x > -10);
      const sp = finished ? 0 : V * (busy || pl.drag ? 1 : 2.6);
      for (const b of bs) { b.x -= sp * dt; b.flash = Math.max(0, b.flash - dt); }
      while (bs.length && bs[0].x + BW < -8) { const b = bs.shift(); if (b.type === 'uni' && !b.done) { queue.push('uni'); api.say('Missed one. Campus is a loop. Again.'); } }
      const lastB = bs[bs.length - 1];
      if (queue.length && (!lastB || lastB.x < W - BW - GAP)) spawn(lastB ? lastB.x + BW + GAP : W);
      // sky + the sun is his head
      R('#9fe8e0', 0, 0, W, 170);
      g.fillStyle = '#f4c8a0'; g.beginPath(); g.arc(272, 26, 15, 0, 7); g.fill(); R('#fbf6ea', 264, 16, 5, 3);
      R('#1c1828', 266, 26, 3, 3); R('#1c1828', 276, 26, 3, 3); R('#1c1828', 267, 33, 10, 2);
      for (let i = 0; i < 3; i++) { const cx = ((i * 120 - t * 8) % 380 + 380) % 380 - 40; R('#fbf6ea', cx, 14 + i * 9, 28, 6); R('#fbf6ea', cx + 6, 10 + i * 9, 14, 4); }
      for (const b of bs) building(b);
      R('#6e6478', 0, 168, W, 4); R('#d9cfba', 0, 172, W, 28);
      for (let i = 0; i < W; i += 20) R('#c2b89f', i, 172, 2, 28);
      R('#1c1828', DOCK.x - 3, DOCK.y - 3, 42, 16); R('#40b8b4', DOCK.x - 2, DOCK.y - 2, 40, 14);
      txt(finished ? 'LEGACY ACHIEVED' : 'DRAG PLAQUE ONTO THE BLANK SIGN', 186, 192, '#1c1828', 5);
      txt(`${named}/${NEED}`, 300, 184, '#1c1828', 6);
      if (!finished) { R('#1c1828', pl.x - 1, pl.y - 1, 38, 12); R('#ffd84a', pl.x, pl.y, 36, 10); R('#fff6b0', pl.x + 1, pl.y + 1, 34, 2); txt('BALD', pl.x + 18, pl.y + 9, '#1c1828'); }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); c.removeEventListener('pointerdown', down); c.removeEventListener('pointermove', move); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up); } };
  },
};
