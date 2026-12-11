// Get It Signed: carry the proposal (arrows, or point with the mouse) across the meeting room to the young
// Boss's desk, past the drifting committee ladies. Touch one = "We'll table that." and back to the door. 3 signatures.
const DOCS = ['PROPOSAL: A BUDGET', 'PROPOSAL: A DOOR KEY', 'PROPOSAL: A CHAIR (FOR ME)'];
const TABLE = ["We'll table that.", "Let's table that, dear.", 'Tabled! Have a biscuit.', "Oh, we'll circle back. In spring."];
const HUES = ['#9a8cc8', '#6e9ef0', '#40b8b4', '#f45f8c', '#ff6b6b'];
export default {
  id: 'signit',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 200;
    c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;display:block;cursor:crosshair';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random, SP = 88, held = new Set();
    let n = (api.saved && api.saved.n) | 0, P = { x: 18, y: 100 }, L = [], tgt = null, inv = 0, raf = 0, last = 0, t = 0, fin = false, ti = 0, sig = 0;
    const T = (s, x, y, sz, col, al = 'center', f = 'Press Start 2P') => { g.font = `${sz}px '${f}'`; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y); };
    const setup = () => {
      const k = 3 + n; L = [];
      for (let i = 0; i < k; i++) L.push({ x0: 62 + i * (200 / (k - 1 || 1)), amp: 52 + R() * 22, w: 1.6 + R() * 1.4 + n * 0.25, ph: R() * 6.28, h: HUES[i % 5] });
      P = { x: 18, y: 100 }; tgt = null; api.say(['Bring it to Madam President, dear. If you can.', 'Another one? How ambitious.', 'She is very busy being in charge of nothing.'][n % 3]);
    };
    const lp = (l, tt) => ({ x: l.x0 + Math.sin(tt * 0.7 + l.ph) * 5, y: 100 + Math.sin(tt * l.w + l.ph) * l.amp });
    const off = api.onKey((e, down) => { if (e.key.startsWith('Arrow')) { tgt = null; down ? held.add(e.key) : held.delete(e.key); } });
    const mm = (e) => { const b = c.getBoundingClientRect(); tgt = { x: (e.clientX - b.left) * 320 / b.width, y: (e.clientY - b.top) * 200 / b.height }; };
    c.addEventListener('mousemove', mm);
    const lady = (x, y, h) => {
      g.fillStyle = 'rgba(28,24,40,.35)'; g.fillRect(x - 9, y + 9, 18, 4);
      g.fillStyle = h; g.fillRect(x - 8, y - 2, 16, 12); g.fillStyle = '#c9c3d8'; g.fillRect(x - 7, y - 14, 14, 7);
      g.fillStyle = '#f2c9a8'; g.fillRect(x - 5, y - 9, 10, 8); g.fillStyle = '#1c1828'; g.fillRect(x - 3, y - 6, 2, 2); g.fillRect(x + 1, y - 6, 2, 2);
      g.fillStyle = '#fbf6ea'; g.fillRect(x + 6, y, 6, 4);
    };
    const step = (now) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; t += dt;
      if (!fin) {
        let dx = 0, dy = 0;
        if (held.has('ArrowLeft')) dx--; if (held.has('ArrowRight')) dx++; if (held.has('ArrowUp')) dy--; if (held.has('ArrowDown')) dy++;
        if (!dx && !dy && tgt) { const ex = tgt.x - P.x, ey = tgt.y - P.y, d = Math.hypot(ex, ey); if (d > 2) { dx = ex / d; dy = ey / d; } }
        const m = Math.hypot(dx, dy) || 1; P.x = Math.max(8, Math.min(312, P.x + dx / m * SP * dt)); P.y = Math.max(22, Math.min(186, P.y + dy / m * SP * dt));
        if (now > inv) for (const l of L) { const q = lp(l, t); if (Math.abs(q.x - P.x) < 12 && Math.abs(q.y - 2 - P.y) < 13) {
          api.mistake("WE'LL TABLE THAT."); api.say(TABLE[ti++ % 4]); P = { x: 18, y: 100 }; tgt = null; held.clear(); inv = now + 700; break; } }
        if (P.x > 284 && Math.abs(P.y - 100) < 40) {
          n++; sig = now; api.sfx.twinkle(); api.progress(n / 3, { n });
          if (n >= 3) { fin = true; api.say('She signed! It authorises... a second committee. Progress!'); setTimeout(() => api.done(), 500); } else setup();
        }
      }
      g.fillStyle = '#6a5a7a'; g.fillRect(0, 0, 320, 200); g.fillStyle = '#7d6c8c'; for (let i = 0; i < 320; i += 20) for (let j = 16; j < 200; j += 20) if ((i + j) % 40) g.fillRect(i, j, 20, 20);
      g.fillStyle = '#3a2f4a'; g.fillRect(0, 0, 320, 16); T(`SIGNATURES ${n}/3`, 6, 11, 6, '#ffd84a', 'left'); T(DOCS[Math.min(n, 2)], 314, 11, 5, '#9fe8e0', 'right');
      g.fillStyle = '#40b8b4'; g.fillRect(0, 80, 6, 40);
      g.fillStyle = '#1c1828'; g.fillRect(286, 62, 34, 76); g.fillStyle = '#8a5a2b'; g.fillRect(288, 64, 30, 72);
      g.fillStyle = '#f2c9a8'; g.fillRect(302, 92, 10, 10); g.fillStyle = '#5a3a1a'; g.fillRect(301, 88, 12, 5); g.fillStyle = '#f45f8c'; g.fillRect(300, 102, 14, 14);
      g.fillStyle = '#ffd84a'; g.fillRect(303, 84, 8, 3); T('BOSS', 303, 132, 5, '#ffd84a');
      [...L].map((l) => [lp(l, t), l]).sort((a, b) => a[0].y - b[0].y).forEach(([q, l]) => lady(Math.round(q.x), Math.round(q.y), l.h));
      if (!fin && (now > inv || ((now / 80) | 0) % 2)) { g.fillStyle = '#1c1828'; g.fillRect(P.x - 6, P.y - 7, 12, 14); g.fillStyle = '#fbf6ea'; g.fillRect(P.x - 5, P.y - 6, 10, 12); g.fillStyle = '#f45f8c'; g.fillRect(P.x - 3, P.y - 4, 6, 2); g.fillStyle = '#8a8396'; g.fillRect(P.x - 3, P.y, 6, 1); g.fillRect(P.x - 3, P.y + 2, 4, 1); }
      if (now - sig < 600) T('SIGNED!', 280, 56, 8, '#7cf29b', 'right');
      T('ARROWS / MOUSE', 160, 196, 5, '#f4ecd8');
      raf = requestAnimationFrame(step);
    };
    setup(); c.__st = (dt = 0) => ({ P, n, L: L.map((l) => lp(l, t + dt)) });
    raf = requestAnimationFrame(step);
    return { destroy() { cancelAnimationFrame(raf); off(); c.removeEventListener('mousemove', mm); } };
  },
};
