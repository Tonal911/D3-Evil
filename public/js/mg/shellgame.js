// Find Your Actual Job: the committee hides your job description under one of three folders and shuffles.
// Follow it, pick it (click / 1 2 3 / arrows + Enter). 3 rounds, faster each time. Wrong = they cackle, redo.
const LBL = ['MINUTES', 'BYLAWS', 'BAKE SALE'];
const LINES = ['Congratulations, Boss! Your duties are... somewhere.', 'We made you President. Now, about the napkins.', 'Power is a journey, dear. A long one.'];
const CACKLE = ['Hee hee hee! That is the BAKE SALE, darling.', 'Ohoho! Not that one, sweetie.', 'Cackle cackle. We will table your request.'];
export default {
  id: 'shellgame',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 200;
    c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;display:block;cursor:pointer';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random, SX = [70, 160, 250], SWAPS = [5, 7, 9], DUR = [420, 310, 230];
    let r = (api.saved && api.saved.r) | 0, ph, t0, doc, slots, swaps, sel = 1, raf = 0, fin = false, pickedWrong = -1, ci = 0, nd = 0;
    const T = (s, x, y, sz, col, al = 'center', f = 'Press Start 2P') => { g.font = `${sz}px '${f}'`; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y); };
    const start = (now) => {
      slots = [0, 1, 2]; doc = (R() * 3) | 0; swaps = []; pickedWrong = -1;
      for (let i = 0; i < SWAPS[r]; i++) { const a = (R() * 3) | 0; swaps.push([a, (a + 1 + ((R() * 2) | 0)) % 3]); }
      ph = 'show'; t0 = now; nd = 0;
    };
    const pick = (s) => {
      if (ph !== 'pick' || fin) return;
      const f = slots.indexOf(s);
      if (f === doc) {
        r++; api.sfx.clap(); api.progress(r / 3, { r }); ph = 'reveal'; t0 = performance.now();
        if (r >= 3) { fin = true; api.say('Fine. You may now approve the font of the newsletter.'); setTimeout(() => api.done(), 500); }
        else api.say(['Well! Lucky guess, dear.', 'Hmph. Shuffle faster, Doris.'][r - 1]);
      } else { pickedWrong = f; api.mistake('HEE HEE HEE'); api.say(CACKLE[ci++ % 3]); ph = 'reveal'; t0 = performance.now(); }
    };
    const off = api.onKey((e, down) => {
      if (!down) return; const k = e.key;
      if (k >= '1' && k <= '3') pick(+k - 1);
      else if (k === 'ArrowLeft') sel = (sel + 2) % 3; else if (k === 'ArrowRight') sel = (sel + 1) % 3;
      else if (k === 'Enter' || k === ' ') pick(sel);
    });
    const md = (e) => { const b = c.getBoundingClientRect(), x = (e.clientX - b.left) * 320 / b.width; for (let s = 0; s < 3; s++) if (Math.abs(x - SX[s]) < 40) { sel = s; pick(s); } };
    c.addEventListener('mousedown', md);
    const lady = (x, y, hue) => {
      g.fillStyle = '#c9c3d8'; g.fillRect(x - 9, y - 12, 18, 9); g.fillStyle = '#f2c9a8'; g.fillRect(x - 7, y - 6, 14, 12);
      g.fillStyle = '#1c1828'; g.fillRect(x - 5, y - 2, 3, 2); g.fillRect(x + 2, y - 2, 3, 2); g.fillRect(x - 3, y + 3, 6, 1);
      g.fillStyle = hue; g.fillRect(x - 10, y + 6, 20, 14);
    };
    const folder = (x, y, f, lift) => {
      g.fillStyle = '#1c1828'; g.fillRect(x - 32, y - 22 - lift, 64, 44); g.fillStyle = '#e8c070'; g.fillRect(x - 30, y - 20 - lift, 60, 40);
      g.fillStyle = '#d4a850'; g.fillRect(x - 30, y - 26 - lift, 24, 7); g.fillStyle = '#fbf6ea'; g.fillRect(x - 22, y - 6 - lift, 44, 12);
      T(LBL[f], x, y + 3 - lift, 5, '#1c1828');
    };
    const paper = (x, y) => { g.fillStyle = '#1c1828'; g.fillRect(x - 13, y - 17, 26, 34); g.fillStyle = '#fbf6ea'; g.fillRect(x - 11, y - 15, 22, 30); g.fillStyle = '#f45f8c'; g.fillRect(x - 8, y - 12, 16, 3); g.fillStyle = '#8a8396'; for (let i = 0; i < 4; i++) g.fillRect(x - 8, y - 5 + i * 5, 16 - (i % 2) * 5, 2); };
    const draw = (now) => {
      if (!ph) start(now);
      const e = now - t0;
      g.fillStyle = '#3a2f4a'; g.fillRect(0, 0, 320, 200); g.fillStyle = '#7a4a3a'; g.fillRect(0, 140, 320, 60); g.fillStyle = '#5e3a2e'; g.fillRect(0, 140, 320, 4);
      ['#9a8cc8', '#6e9ef0', '#40b8b4', '#f45f8c'].forEach((h, i) => lady(40 + i * 80, 36 + (ph === 'reveal' && pickedWrong >= 0 ? Math.sin(now / 50 + i) * 3 : 0), h));
      T(`ROUND ${Math.min(r + 1, 3)}/3`, 8, 14, 7, '#ffd84a', 'left');
      let fx = [0, 1, 2].map((f) => [SX[slots[f]], 130, 0]);
      if (ph === 'show') {
        const k = Math.min(1, e / 700); fx[doc][2] = k < 1 ? 26 : 0;
        if (k < 1) paper(SX[slots[doc]], 90 + 30 * k); if (e > 900) { ph = 'shuffle'; t0 = now; }
      } else if (ph === 'shuffle') {
        const i = Math.floor(e / DUR[r]);
        while (nd < Math.min(i, swaps.length)) { const [a, b] = swaps[nd++], fa = slots.indexOf(a), fb = slots.indexOf(b); slots[fa] = b; slots[fb] = a; api.sfx.step(); }
        fx = [0, 1, 2].map((f) => [SX[slots[f]], 130, 0]);
        if (i >= swaps.length) { ph = 'pick'; api.say(LINES[r % 3]); }
        else {
          const [a, b] = swaps[i], q = (e % DUR[r]) / DUR[r], fa = slots.indexOf(a), fb = slots.indexOf(b);
          fx[fa] = [SX[a] + (SX[b] - SX[a]) * q, 130 - Math.sin(q * Math.PI) * 18, 0]; fx[fb] = [SX[b] + (SX[a] - SX[b]) * q, 130 + Math.sin(q * Math.PI) * 10, 0];
        }
      } else if (ph === 'reveal') {
        fx[doc][2] = 26; if (pickedWrong >= 0) fx[pickedWrong][2] = 26;
        if (e > 750 && !fin) start(now);
      }
      if (ph === 'pick') { g.fillStyle = '#ffd84a'; g.fillRect(SX[sel] - 6, 160, 12, 6); T('WHICH ONE IS YOUR JOB?', 160, 186, 7, '#fbf6ea'); T('1 2 3 / CLICK', 160, 196, 5, '#9fe8e0'); }
      [0, 1, 2].sort((a, b) => fx[a][1] - fx[b][1]).forEach((f) => folder(fx[f][0], fx[f][1], f, fx[f][2]));
      if (ph === 'reveal') { paper(SX[slots[doc]], 134); if (pickedWrong >= 0) T('BAKE SALE FLYER', SX[slots[pickedWrong]], 150, 5, '#ff6b6b'); }
      raf = requestAnimationFrame(draw);
    };
    api.say('Welcome, Madam President! Your job description is in one of these.');
    c.__st = () => ({ ph, slot: slots && slots[doc], r });
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); off(); c.removeEventListener('mousedown', md); } };
  },
};
