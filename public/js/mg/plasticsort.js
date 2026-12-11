// Plastic Sorter: plastic rolls down the belt; sort the FRONT item into the bin with its recycling number
// (keys 1-7, click a bin, or arrows + Enter/Down) before it drops off the end. 10 items. Wrong bin costs time.
const ITEMS = [['WATER BOTTLE', 1, '#9fe8e0'], ['SODA BOTTLE', 1, '#7cf29b'], ['MILK JUG', 2, '#fbf6ea'], ['SHAMPOO', 2, '#f45f8c'], ['PIPE', 3, '#c9c3d8'],
  ['BLISTER PACK', 3, '#9fe8e0'], ['SHOPPING BAG', 4, '#ffd84a'], ['CLING WRAP', 4, '#d8e4f0'], ['YOGURT CUP', 5, '#fbf6ea'], ['BOTTLE CAP', 5, '#ff6b6b'],
  ['FOAM CUP', 6, '#f4ecd8'], ['TAKEOUT BOX', 6, '#fbf6ea'], ['SUNGLASSES', 7, '#1c1828'], ['OLD CD', 7, '#c9c3d8']];
const BIN = ['PET', 'HDPE', 'PVC', 'LDPE', 'PP', 'PS', 'OTHER'];
const LINES = ['Plastic is forever. Like us. Like this chair.', 'Every bottle is a future ottoman, babe.', 'We only sit on recycled furniture. Our backs hurt.'];
export default {
  id: 'plasticsort',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 200;
    c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;display:block;cursor:pointer';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random, NEED = 10, END = 262;
    let n = (api.saved && api.saved.n) | 0, belt = [], fly = [], sel = 0, raf = 0, last = 0, spawnT = 0, fin = false, li = 0, flashBin = -1, flashT = 0;
    const T = (s, x, y, sz, col, al = 'center', f = 'Press Start 2P') => { g.font = `${sz}px '${f}'`; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y); };
    const bx = (i) => 14 + i * 42;
    const spawn = () => { const it = ITEMS[(R() * ITEMS.length) | 0]; belt.push({ it, x: -16 }); };
    const front = () => belt.reduce((a, b) => (!a || b.x > a.x ? b : a), null);
    const sort = (b) => {
      const f = front(); if (!f || fin) return; sel = b;
      if (f.it[1] === b + 1) {
        belt.splice(belt.indexOf(f), 1); fly.push({ it: f.it, x: f.x, y: 60, tx: bx(b) + 18, t: 0 }); n++; api.sfx.pop(); flashBin = b; flashT = performance.now();
        api.progress(n / NEED, { n });
        if (n >= NEED) { fin = true; api.say('Enough for one (1) stool. Iconic.'); setTimeout(() => api.done(), 450); }
        else if (n % 3 === 0) api.say(LINES[li++ % 3]);
      } else { api.mistake(`THAT'S A ${f.it[1]}, BABE`); api.say(`That's a ${f.it[1]}, babe. Do you even recycle?`); f.x += 10; }
    };
    const off = api.onKey((e, down) => {
      if (!down) return; const k = e.key;
      if (k >= '1' && k <= '7') sort(+k - 1);
      else if (k === 'ArrowLeft') sel = (sel + 6) % 7; else if (k === 'ArrowRight') sel = (sel + 1) % 7;
      else if (k === 'Enter' || k === ' ' || k === 'ArrowDown') sort(sel);
    });
    const md = (e) => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) * 320 / r.width, y = (e.clientY - r.top) * 200 / r.height; for (let i = 0; i < 7; i++) if (y > 120 && x >= bx(i) && x < bx(i) + 38) sort(i); };
    c.addEventListener('mousedown', md);
    const item = (it, x, y) => {
      g.fillStyle = '#1c1828'; g.fillRect(x - 15, y - 15, 30, 28); g.fillStyle = it[2]; g.fillRect(x - 13, y - 13, 26, 24);
      g.fillStyle = '#1c1828'; g.beginPath(); g.moveTo(x, y - 12); g.lineTo(x + 12, y + 9); g.lineTo(x - 12, y + 9); g.closePath(); g.fill();
      g.fillStyle = '#fbf6ea'; g.beginPath(); g.moveTo(x, y - 8); g.lineTo(x + 8, y + 7); g.lineTo(x - 8, y + 7); g.closePath(); g.fill();
      T(String(it[1]), x, y + 6, 8, '#1c1828');
    };
    const draw = (now) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      const v = 62 + n * 3;
      if (!fin) {
        spawnT -= dt; if (spawnT <= 0 && belt.length < 4) { spawn(); spawnT = 0.95 - n * 0.02; }
        for (const b of belt) b.x += v * dt;
        const f = front(); if (f && f.x > END) { belt.splice(belt.indexOf(f), 1); api.mistake('LANDFILL?!'); api.say('You let it fall?! That was a future armrest.'); }
      }
      g.fillStyle = '#ffe4ef'; g.fillRect(0, 0, 320, 200); g.fillStyle = '#ffd0e2'; for (let i = 0; i < 320; i += 16) g.fillRect(i, 0, 8, 200);
      g.fillStyle = '#1c1828'; g.fillRect(0, 74, END + 8, 10); g.fillStyle = '#8a8396'; for (let i = 0; i < END; i += 8) g.fillRect(i + ((now / 40) % 8), 76, 4, 6);
      g.fillStyle = '#ff6b6b'; g.fillRect(END + 8, 74, 4, 40); T('LANDFILL', 290, 100, 4, '#ff6b6b');
      const f = front();
      for (const b of belt) { item(b.it, b.x, 60); if (b === f) { g.strokeStyle = '#f45f8c'; g.lineWidth = 2; g.strokeRect(b.x - 17, 43, 34, 32); T(b.it[0], b.x, 38, 5, '#1c1828'); } }
      fly = fly.filter((q) => (q.t += dt * 4) < 1); for (const q of fly) item(q.it, q.x + (q.tx - q.x) * q.t, 60 + 90 * q.t);
      for (let i = 0; i < 7; i++) {
        const x = bx(i), hot = i === flashBin && now - flashT < 250;
        g.fillStyle = '#1c1828'; g.fillRect(x, 130, 38, 50); g.fillStyle = hot ? '#7cf29b' : ['#40b8b4', '#6e9ef0', '#9a8cc8', '#ffd84a', '#f45f8c', '#ff6b6b', '#8a8396'][i]; g.fillRect(x + 2, 132, 34, 46);
        T(String(i + 1), x + 19, 152, 12, '#1c1828'); T(BIN[i], x + 19, 170, 4, '#1c1828');
        if (i === sel) { g.fillStyle = '#1c1828'; g.fillRect(x + 15, 122, 8, 5); }
      }
      T(`SORTED ${n}/${NEED}`, 6, 14, 7, '#1c1828', 'left'); T('KEYS 1-7 / CLICK A BIN', 314, 14, 5, '#40b8b4', 'right');
      T('sort the pink-boxed one first', 160, 196, 12, '#1c1828', 'center', 'VT323');
      raf = requestAnimationFrame(draw);
    };
    api.say('Sort it by number, babe. The numbers are basically astrology.');
    c.__st = () => { const f = front(); return { n, num: f ? f.it[1] : 0, x: f ? f.x : 0 }; };
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); off(); c.removeEventListener('mousedown', md); } };
  },
};
