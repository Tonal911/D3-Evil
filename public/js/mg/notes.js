// Pass Evil Notes Under the Table: type the note's letters while the workshop lady is NOT looking.
// W/A/S/D are pre-written (the host keeps them). Typing while she faces you = SHE SAW. Never finishes on its own.
const PHRASES = ['NO SWEATPANTS PLEASE', 'FREE ROCKY BRO', 'MAMA NEEDS HER BELMONTS', 'THE DISH WAS ME', 'SYNERGY IS A LIE', 'SHE CANNOT SEE US'];
const SKIP = (ch) => !/[A-Z]/.test(ch) || 'WASD'.includes(ch);
export default {
  id: 'notes',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 200;
    c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;display:block';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const X = api.ext || {}, call = (f) => typeof X[f] === 'function' && X[f]();
    const facing = () => !!call('facing'), warn = () => !!call('warn');
    let ph = api.saved && api.saved.ph != null ? api.saved.ph % PHRASES.length : (Math.random() * PHRASES.length) | 0, i = api.saved ? api.saved.i | 0 : 0, raf = 0, sent = 0, bad = 0, okFx = 0;
    const T = (s, x, y, sz, col, al = 'center', f = 'Press Start 2P') => { g.font = `${sz}px '${f}'`; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y); };
    const P = () => PHRASES[ph];
    const skip = () => { while (i < P().length && SKIP(P()[i])) i++; };
    skip();
    const off = api.onKey((e, down) => {
      if (!down || e.repeat || e.key.length !== 1) return;
      const k = e.key.toUpperCase(); if (!/[A-Z]/.test(k) || 'WASD'.includes(k)) return;
      if (facing()) { api.mistake('SHE SAW'); api.say('"Is that a NOTE? We share our thoughts OUT LOUD here."'); return; }
      if (k !== P()[i]) { bad = performance.now(); api.sfx.bonk(); return; }
      i++; call('tick'); api.sfx.pop(); skip();
      if (i >= P().length) {
        call('noteDone'); sent++; okFx = performance.now(); api.sfx.twinkle(); api.say(['Note passed. Somebody giggled.', 'The note travels. Evil spreads.', 'Under the table it goes.'][sent % 3]);
        let n; do n = (Math.random() * PHRASES.length) | 0; while (n === ph); ph = n; i = 0; skip();
      }
      api.progress(i / P().length, { ph, i });
    });
    const draw = (now) => {
      const f = facing(), w = !f && warn();
      g.fillStyle = '#2b2640'; g.fillRect(0, 0, 320, 200);
      // the lady: back turned (safe), turning (warn), facing (danger)
      const col = f ? '#ff6b6b' : w ? '#ffd84a' : '#7cf29b';
      g.fillStyle = col; g.fillRect(0, 0, 320, 6);
      g.fillStyle = '#1c1828'; g.fillRect(124, 14, 72, 74); g.fillStyle = '#c9c3d8'; g.fillRect(128, 18, 64, 30);
      if (f) {
        g.fillStyle = '#f2c9a8'; g.fillRect(134, 34, 52, 40);
        for (const ex of [140, 166]) { g.fillStyle = '#fbf6ea'; g.fillRect(ex, 44, 16, 12); g.fillStyle = '#1c1828'; g.fillRect(ex + 5 + Math.sin(now / 200) * 2, 46, 6, 8); }
        g.fillStyle = '#ff6b6b'; g.fillRect(150, 64, 20, 4);
      } else if (w) {
        g.fillStyle = '#c9c3d8'; g.fillRect(134, 34, 52, 40); g.fillStyle = '#f2c9a8'; g.fillRect(168, 34, 18, 40); g.fillStyle = '#1c1828'; g.fillRect(174, 48, 8, 3);
      } else { g.fillStyle = '#c9c3d8'; g.fillRect(134, 34, 52, 40); g.fillStyle = '#a8a0b8'; g.fillRect(140, 40, 40, 4); g.fillRect(144, 52, 32, 4); }
      g.fillStyle = '#9a8cc8'; g.fillRect(128, 74, 64, 14);
      for (const ex of [60, 260]) { const h = f ? 16 : w ? 7 : 0; g.fillStyle = '#1c1828'; g.fillRect(ex - 28, 48 - h / 2 - 3, 56, h + 6); g.fillStyle = col; g.fillRect(ex - 26, 48 - h / 2 - 1, 52, h + 2);
        if (h) { g.fillStyle = '#fbf6ea'; g.fillRect(ex - 22, 48 - h / 2, 44, h); g.fillStyle = '#1c1828'; g.fillRect(ex - 6, 48 - h / 2, 12, h); } else { g.fillStyle = '#1c1828'; for (let k = -20; k <= 20; k += 10) g.fillRect(ex + k - 1, 52, 2, 6); } }
      T(f ? "SHE'S LOOKING - FREEZE" : w ? 'TURNING... HURRY / STOP' : 'BACK TURNED - WRITE!', 160, 102, 7, col);
      // the note
      const s = P(), cw = Math.min(13, 296 / s.length), x0 = 160 - (s.length * cw) / 2;
      g.fillStyle = now - okFx < 300 ? '#7cf29b' : '#fbf6ea'; g.fillRect(8, 116, 304, 58); g.fillStyle = '#f4ecd8'; g.fillRect(8, 116, 304, 6);
      [...s].forEach((ch, j) => {
        const x = x0 + j * cw + cw / 2, pre = SKIP(ch) && ch !== ' ';
        if (ch === ' ') return;
        if (j < i || pre) T(ch, x, 152, 10, pre ? '#40b8b4' : '#1c1828');
        else { const cc = j === i ? (now - bad < 200 ? '#ff6b6b' : '#f45f8c') : '#8a8396'; g.fillStyle = cc; g.fillRect(x - cw / 2 + 2, 156, cw - 4, j === i ? 3 : 1); T(ch, x, 152, 10, cc); }
      });
      T(`NOTES PASSED: ${sent}`, 8, 190, 6, '#ffd84a', 'left'); T('TYPE THE PINK LETTER', 312, 190, 5, '#9fe8e0', 'right');
      raf = requestAnimationFrame(draw);
    };
    api.say('Pssst. Pass it on. Only while she is not looking.');
    c.__st = () => ({ next: P()[i], sent });
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); off(); } };
  },
};
