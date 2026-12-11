// Free Rocky Bro: the runes around his cage light up one per beat. Hit each rune's arrow ON the beat
// (when the shrinking ring lands). A miss restarts the count-in from the current rune; lit runes stay lit.
const DIRS = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
const PAL = [['#9fe8e0', '#f45f8c', '#1a2238'], ['#ffd84a', '#6e9ef0', '#241a30'], ['#7cf29b', '#ff6b6b', '#1c2a20']];
const CHANT = ['bro.', 'BRO.', 'brooooo.', 'b r o .', 'Bro? Bro!', '...bro.'];
export default {
  id: 'ritual',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 200;
    c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;display:block';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random, N = 8, BEAT = 560, WIN = 150, pal = PAL[((api.ext && api.ext.ritual) | 0) % 3];
    const sv = api.saved, runes = sv && sv.runes ? sv.runes : Array.from({ length: N }, () => (R() * 4) | 0);
    let idx = sv ? sv.idx | 0 : 0, t0 = 0, start = idx, cin = 3, raf = 0, fin = false, lastBeat = -1, hitFx = 0, ci = 0;
    const T = (s, x, y, sz, col, al = 'center', f = 'Press Start 2P') => { g.font = `${sz}px '${f}'`; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y); };
    const bt = (i) => t0 + (cin + i - start) * BEAT;
    const pos = (i) => { const a = -Math.PI / 2 + i * Math.PI * 2 / N; return [160 + Math.cos(a) * 82, 104 + Math.sin(a) * 76]; };
    const miss = (msg) => { api.mistake(msg); api.say(['The runes are offended. Again, from here.', 'Off beat. Rocky Bro felt that.', 'Feel the bro. BE the bro.'][ci++ % 3]); start = idx; cin = 2; t0 = performance.now(); lastBeat = -1; };
    const off = api.onKey((e, down) => {
      if (!down || fin || !DIRS.includes(e.key)) return;
      const now = performance.now(), d = now - bt(idx);
      if (d < -BEAT * 0.55) return;
      if (Math.abs(d) <= WIN && e.key === DIRS[runes[idx]]) {
        idx++; hitFx = now; api.sfx.twinkle(); api.progress(idx / N, { runes, idx }); api.say(CHANT[idx % CHANT.length]);
        if (idx >= N) { fin = true; api.sfx.clap(); api.say('The cage opens. Rocky Bro steps out. "...bro." Free at last.'); setTimeout(() => api.done(), 700); }
      } else miss(Math.abs(d) <= WIN ? 'WRONG RUNE' : 'OFF BEAT');
    });
    const arrow = (x, y, dir, col, s) => {
      g.save(); g.translate(x, y); g.rotate(dir * Math.PI / 2); g.fillStyle = col;
      g.fillRect(-s / 4, -s / 4, s / 2, s * 0.75); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.7, -s / 4); g.lineTo(-s * 0.7, -s / 4); g.closePath(); g.fill(); g.restore();
    };
    const draw = (now) => {
      if (!t0) t0 = now;
      const b = Math.floor((now - t0) / BEAT); if (b !== lastBeat && !fin) { lastBeat = b; api.sfx.step(); }
      if (!fin && now > bt(idx) + WIN) miss('TOO SLOW');
      const pulse = 1 - ((now - t0) % BEAT) / BEAT;
      g.fillStyle = pal[2]; g.fillRect(0, 0, 320, 200);
      g.strokeStyle = pal[0]; g.globalAlpha = 0.25 + pulse * 0.25; g.lineWidth = 2; g.beginPath(); g.ellipse(160, 104, 82, 76, 0, 0, 7); g.stroke(); g.globalAlpha = 1;
      // cage + Rocky Bro
      g.fillStyle = '#f2c9a8'; g.fillRect(150, 86, 20, 18); g.fillStyle = '#8a5a2b'; g.fillRect(148, 82, 24, 7); g.fillStyle = '#1c1828'; g.fillRect(154, 93, 4, 2); g.fillRect(162, 93, 4, 2);
      g.fillStyle = fin ? pal[0] : '#8a8396'; g.fillRect(146, 104, 28, 22); g.fillStyle = '#f2c9a8'; g.fillRect(140, 106, 6, 12); g.fillRect(174, 106, 6, 12);
      if (!fin) { g.fillStyle = '#c9c3d8'; for (let x = 136; x <= 184; x += 8) g.fillRect(x, 72, 3, 60); g.fillRect(132, 70, 56, 4); g.fillRect(132, 130, 56, 4); }
      T(fin ? 'FREE!' : '"...bro."', 160, 148, 6, pal[0]);
      for (let i = 0; i < N; i++) {
        const [x, y] = pos(i), done = i < idx, cur = i === idx && !fin;
        g.fillStyle = '#1c1828'; g.fillRect(x - 13, y - 13, 26, 26); g.fillStyle = done ? pal[0] : cur ? '#fbf6ea' : '#4a4460'; g.fillRect(x - 11, y - 11, 22, 22);
        arrow(x, y, runes[i], done ? pal[2] : cur ? pal[1] : '#8a8396', 8);
        if (cur) { const k = Math.max(0, (bt(i) - now) / BEAT); if (k < 1.6) { g.strokeStyle = pal[1]; g.lineWidth = 2; g.strokeRect(x - 12 - k * 22, y - 12 - k * 22, 24 + k * 44, 24 + k * 44); } }
      }
      const toGo = Math.ceil((bt(start) - now) / BEAT);
      if (!fin && idx === start && toGo > 0 && toGo <= cin) T(String(toGo), 160, 40, 10, '#fbf6ea');
      if (now - hitFx < 150) { g.fillStyle = pal[0]; g.globalAlpha = 0.2; g.fillRect(0, 0, 320, 200); g.globalAlpha = 1; }
      T(`RUNES ${idx}/${N}`, 6, 12, 6, pal[0], 'left'); T('ARROWS ON THE BEAT', 314, 12, 5, pal[1], 'right');
      raf = requestAnimationFrame(draw);
    };
    api.say('Hit the runes on the beat. Rocky Bro must be freed. Bro.');
    c.__st = () => ({ idx, dir: DIRS[runes[idx]], next: bt(idx) - performance.now() });
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); off(); } };
  },
};
