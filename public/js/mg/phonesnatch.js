// Phone Snatcher: swap café patrons' phones for Chicken Magazine while they're looking down. Watch for the tell (they twitch) before they look up.
export default {
  id: 'phonesnatch',
  mount(root, api) {
    const P = "'Press Start 2P'";
    const c = document.createElement('canvas'); c.width = 320; c.height = 200; c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;cursor:pointer';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const NEED = 8, now = () => performance.now(), rnd = (a, b) => a + Math.random() * (b - a);
    const S = { n: (api.saved && api.saved.n) || 0, done: false, ppl: [] };
    root.__s = S;
    const COLS = ['#f45f8c', '#6e9ef0', '#40b8b4', '#ffd84a', '#ff6b6b', '#7cf29b'], HAIR = ['#1c1828', '#8a5a2b', '#ffd84a', '#c04040'];
    for (let i = 0; i < 6; i++) S.ppl.push({ x: 50 + (i % 3) * 110, y: i < 3 ? 86 : 168, st: 'down', until: now() + rnd(400, 2600), col: COLS[i], hair: HAIR[i % 4] });
    const DUR = { down: [1100, 2600], tell: [520, 520], up: [900, 1300], mag: [2200, 3200] };
    const step = (p, t) => {
      if (t < p.until) return;
      p.st = { down: 'tell', tell: 'up', up: 'down', mag: 'down' }[p.st]; p.until = t + rnd(...DUR[p.st]);
    };
    const LINES = ['"Nobody reads anymore. Make them."', '"Page 6: the hen of the month. Life-changing."', '"Print is not dead. It is resting. Like a hen."', '"They will thank us. Eventually. In print."'];
    api.say(LINES[0]);
    const down = (e) => {
      if (S.done) return; const r = c.getBoundingClientRect(), mx = (e.clientX - r.left) / 2, my = (e.clientY - r.top) / 2, t = now();
      const p = S.ppl.find((q) => Math.abs(mx - q.x) < 22 && my > q.y - 50 && my < q.y + 8); if (!p) return;
      if (p.st === 'mag') return api.mistake('ALREADY READING');
      if (p.st === 'up') { p.until = t + 700; api.say('"Be cool. Be cool. Act like a waiter."'); return api.mistake('HEY! MY PHONE!'); }
      p.st = 'mag'; p.until = t + rnd(...DUR.mag); S.n++; api.sfx.pop(); api.progress(S.n / NEED, { n: S.n });
      if (S.n % 2 === 0) api.say(LINES[(S.n / 2) % 4]);
      if (S.n >= NEED) { S.done = true; api.sfx.clap(); api.say('"Circulation: up 800%. Readers: confused."'); setTimeout(() => api.done(), 450); }
    };
    c.addEventListener('pointerdown', down);
    const R = (s, x, y, w, h) => { g.fillStyle = s; g.fillRect(x | 0, y | 0, w, h); };
    let raf = 0;
    const draw = () => {
      const t = now(); S.ppl.forEach((p) => step(p, t));
      R('#f4ecd8', 0, 0, 320, 200); for (let x = 0; x < 320; x += 20) R('#e8dcc0', x, 0, 10, 200);
      R('#40b8b4', 0, 0, 320, 14); g.font = "7px 'Press Start 2P'"; g.fillStyle = '#fbf6ea'; g.textAlign = 'center'; g.fillText('CAFE  LATTE  WI-FI: NONE', 160, 10);
      for (const p of S.ppl) {
        const { x, y, st } = p, tw = st === 'tell' ? (Math.sin(t / 30) > 0 ? 1 : -1) : 0, hy = st === 'down' || st === 'tell' ? 4 : st === 'mag' ? 1 : 0;
        R('#8a5a2b', x - 18, y - 22, 4, 24); R(p.col, x - 12, y - 30, 24, 26);
        R('#ffd8b0', x - 8 + tw, y - 46 + hy, 16, 14); R(p.hair, x - 9 + tw, y - 49 + hy, 18, 5);
        if (st === 'up') { R('#1c1828', x - 5, y - 40, 3, 3); R('#1c1828', x + 2, y - 40, 3, 3); R('#1c1828', x - 2, y - 35, 4, 1); }
        else if (st !== 'mag') { R('#1c1828', x - 5 + tw, y - 37 + hy, 3, 1); R('#1c1828', x + 2 + tw, y - 37 + hy, 3, 1); }
        if (st === 'tell') { g.fillStyle = '#ff6b6b'; g.fillText('!', x + 14, y - 46); }
        R('#a0602c', x - 26, y - 6, 52, 6); R('#7a4420', x - 2, y, 4, 12);
        if (st === 'mag') { R('#1c1828', x - 13, y - 35, 26, 20); R('#fbf6ea', x - 12, y - 34, 24, 18); R('#f45f8c', x - 12, y - 34, 24, 5); R('#ffd84a', x - 4, y - 26, 8, 7); R('#ff6b6b', x - 1, y - 28, 3, 2); R('#1c1828', x - 5, y - 41, 3, 1); R('#1c1828', x + 2, y - 41, 3, 1); }
        else { R('#1c1828', x - 4, y - 18, 8, 12); R(st === 'up' ? '#6b6680' : '#9fe8e0', x - 3, y - 17, 6, 9); }
      }
      R('#1c1828', 0, 186, 320, 14); g.fillStyle = '#f4ecd8'; g.fillText(`SWAPS ${S.n}/${NEED}  -  ONLY WHILE THEY LOOK DOWN`, 160, 196);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); c.removeEventListener('pointerdown', down); } };
  },
};
