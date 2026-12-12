// Plastic Girls: "Make It Pink".
// A sad beige room: bookshelf, sofa, side table + lamp. Hold the mouse to roll pink paint over the furniture until it's 90% pink.
// A cat naps on the furniture (and moves), the intern wanders around in front of it. Roll over either = mistake:
// they get a pink splotch, the roller jams for a moment. Walls/floor don't count (and don't matter).
const SAY = {
  start: 'Pink is not a colour. It\'s a business model. Paint it.',
  mid: ['Every surface. EVERY surface.', 'Beige is a cry for help.', 'Ooh. It\'s becoming plastic. Emotionally.'],
  cat: ['The cat is NOT furniture. Yet.', 'Okay, the cat is pink now. That\'s on brand, actually.'],
  intern: ['Do not paint the intern. He\'s on loan.', 'He\'s pink now. HR will want a word.'],
  done: 'Gorgeous. It looks like the inside of a lipstick.',
};
export default {
  id: 'pinkpaint',
  mount(root, api) {
    const W = 320, H = 200, CELL = 4, GOAL = 0.9, RAD = 9;
    const c = document.createElement('canvas'); c.width = W; c.height = H; c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;cursor:none';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = Math.random, sv = api.saved || {};
    const mk = () => { const k = document.createElement('canvas'); k.width = W; k.height = H; const x = k.getContext('2d'); x.imageSmoothingEnabled = false; return [k, x]; };
    const [baseC, bg] = mk(), [pinkC, pg] = mk(), [maskC, mg] = mk(), [tmpC, tg] = mk();
    // ---------- furniture, drawn twice: beige (before) and pink (after)
    const BEIGE = { m: '#c9b48a', d: '#8a7a5a', l: '#e0d0a8', k: '#4a3f30', b1: '#6e7a8a', b2: '#8a5a4a', b3: '#7a8a5a', s: '#fbf6ea' };
    const PINK = { m: '#f45f8c', d: '#a8325d', l: '#ffb0c8', k: '#6a1a3a', b1: '#ff8ab0', b2: '#d23c6a', b3: '#ffc0d4', s: '#ffe0ea' };
    const furniture = (x, P) => {
      const r = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
      // bookshelf
      r(14, 44, 62, 98, P.k); r(16, 46, 58, 94, P.m); r(16, 46, 58, 3, P.l);
      for (let s = 0; s < 3; s++) {
        const sy = 52 + s * 30; r(20, sy, 50, 24, P.d);
        let bx = 21; [7, 5, 8, 6, 9, 5, 6].forEach((w, i) => { if (bx + w > 69) return; const h = 16 + ((i * 7 + s * 3) % 7); r(bx, sy + 24 - h, w - 1, h, [P.b1, P.b2, P.b3][(i + s) % 3]); r(bx + 1, sy + 26 - h, w - 3, 1, P.s); bx += w; });
        r(18, sy + 24, 54, 3, P.k);
      }
      // sofa
      r(100, 82, 138, 40, P.k); r(102, 84, 134, 36, P.m); r(104, 86, 130, 4, P.l);   // back
      r(94, 100, 18, 42, P.k); r(96, 102, 14, 38, P.m); r(96, 102, 14, 3, P.l);      // arms
      r(226, 100, 18, 42, P.k); r(228, 102, 14, 38, P.m); r(228, 102, 14, 3, P.l);
      r(110, 112, 118, 22, P.k); r(112, 114, 56, 18, P.l); r(170, 114, 56, 18, P.l); r(112, 128, 114, 4, P.d);   // cushions
      r(104, 134, 132, 8, P.k); r(106, 134, 128, 6, P.d); r(108, 140, 4, 4, P.k); r(228, 140, 4, 4, P.k);
      // side table + lamp
      r(254, 112, 50, 6, P.k); r(256, 113, 46, 4, P.m); r(258, 118, 4, 24, P.k); r(296, 118, 4, 24, P.k); r(260, 126, 38, 3, P.d);
      r(272, 104, 14, 8, P.k); r(274, 105, 10, 7, P.d); r(278, 84, 2, 20, P.k);
      r(266, 64, 26, 22, P.k); r(268, 66, 22, 18, P.l); r(270, 68, 6, 14, P.s);
    };
    furniture(bg, BEIGE); furniture(pg, PINK);
    // cells that belong to the furniture
    const CW = W / CELL, CH = H / CELL, cells = new Uint8Array(CW * CH), painted = new Uint8Array(CW * CH);
    const bd = bg.getImageData(0, 0, W, H).data; let total = 0;
    for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) {
      let n = 0; for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) if (bd[((cy * CELL + y) * W + cx * CELL + x) * 4 + 3]) n++;
      if (n >= 8) { cells[cy * CW + cx] = 1; total++; }
    }
    let count = 0;
    if (sv.p) {   // resume: hex bitstring over the furniture cells
      let bit = 0; const bits = sv.p.split('').flatMap((h) => { const v = parseInt(h, 16); return [v & 8, v & 4, v & 2, v & 1]; });
      for (let i = 0; i < cells.length; i++) if (cells[i]) { if (bits[bit++]) { painted[i] = 1; count++; mg.fillStyle = '#000'; mg.fillRect((i % CW) * CELL - 1, ((i / CW) | 0) * CELL - 1, CELL + 2, CELL + 2); } }
    }
    const pack = () => { let s = '', v = 0, k = 0; for (let i = 0; i < cells.length; i++) if (cells[i]) { v = v * 2 + painted[i]; if (++k === 4) { s += v.toString(16); v = 0; k = 0; } } if (k) s += (v << (4 - k)).toString(16); return s; };
    let finished = false, raf = 0, last = performance.now(), jam = 0, lastMist = 0, savedAt = count, talkT = 0;
    const save = () => { savedAt = count; api.progress(Math.min(1, count / total / GOAL), { p: pack() }); };
    const say = (t) => { api.say(t); talkT = performance.now(); };
    say(count ? 'Back to pink. Beige never sleeps.' : SAY.start);
    // ---------- the cat and the intern
    const SPOTS = [[150, 108], [196, 108], [30, 38], [262, 104], [52, 38], [118, 78]];
    const cat = { spot: 0, x: 150, y: 108, pink: false, jumpT: -9999, from: [150, 108], next: performance.now() + 2600, splat: 0 };
    const intern = { x: 290, dir: -1, pink: false, splat: 0, pause: 0 };
    const img = Object.assign(new Image(), { src: '/assets/chars16/staffB.png' });
    const pgImg = Object.assign(new Image(), { src: '/assets/chars16/plasticgirl.png' });
    const pgTalk = Object.assign(new Image(), { src: '/assets/chars16/plasticgirl_talk.png' });
    const catBox = () => [cat.x - 2, cat.y - 4, 26, 16];
    const internBox = () => [intern.x + 4, 110, 24, 64];
    const hits = (b, x, y, r) => x + r > b[0] && x - r < b[0] + b[2] && y + r > b[1] && y - r < b[1] + b[3];
    // ---------- painting
    let mouse = null, painting = false, prev = null;
    const pos = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
    const dab = (x, y) => {
      const now = performance.now();
      if (now < jam) return false;
      const who = hits(catBox(), x, y, RAD - 3) ? 'cat' : hits(internBox(), x, y, RAD - 3) ? 'intern' : null;
      if (who) {
        if (now - lastMist > 900) {
          lastMist = now; jam = now + 700; api.mistake(who === 'cat' ? 'NOT THE CAT' : 'NOT THE INTERN');
          if (who === 'cat') { say(SAY.cat[cat.pink ? 1 : 0]); cat.pink = true; cat.splat = now; cat.next = now + 300; }
          else { say(SAY.intern[intern.pink ? 1 : 0]); intern.pink = true; intern.splat = now; intern.pause = now + 600; }
        }
        return false;
      }
      mg.fillStyle = '#000'; mg.beginPath(); mg.arc(x, y, RAD, 0, 7); mg.fill();
      const x0 = Math.max(0, ((x - RAD) / CELL) | 0), x1 = Math.min(CW - 1, ((x + RAD) / CELL) | 0), y0 = Math.max(0, ((y - RAD) / CELL) | 0), y1 = Math.min(CH - 1, ((y + RAD) / CELL) | 0);
      for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
        const i = cy * CW + cx; if (!cells[i] || painted[i]) continue;
        if (Math.hypot(cx * CELL + 2 - x, cy * CELL + 2 - y) <= RAD) { painted[i] = 1; count++; }
      }
      return true;
    };
    const stroke = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / 4)); for (let i = 1; i <= n; i++) if (!dab(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) break; };
    const check = () => {
      if (finished) return;
      if (count - savedAt > total * 0.04) { save(); if (Math.random() < 0.35) say(SAY.mid[(R() * SAY.mid.length) | 0]); }
      if (count >= total * GOAL) { finished = true; painting = false; save(); say(SAY.done); api.sfx.twinkle(); setTimeout(() => api.done(), 900); }
    };
    const down = (e) => { if (finished) return; painting = true; prev = pos(e); dab(...prev); check(); };
    const move = (e) => { mouse = pos(e); if (!painting || finished) return; stroke(prev, mouse); prev = mouse; check(); };
    const up = () => { if (painting) { painting = false; if (count !== savedAt) save(); } };
    c.addEventListener('mousedown', down); addEventListener('mousemove', move); addEventListener('mouseup', up);
    c.addEventListener('mouseleave', () => { mouse = null; });
    // ---------- drawing
    const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const text = (s, x, y, col, sz = 8, al = 'center') => { g.font = `${sz}px 'Press Start 2P', monospace`; g.textAlign = al; g.textBaseline = 'top'; g.fillStyle = col; g.fillText(s, Math.round(x), Math.round(y)); };
    const drawCat = (now) => {
      let x = cat.x, y = cat.y; const k = (now - cat.jumpT) / 400;
      if (k < 1) { x = cat.from[0] + (cat.x - cat.from[0]) * k; y = cat.from[1] + (cat.y - cat.from[1]) * k - Math.sin(k * Math.PI) * 24; }
      x = Math.round(x); y = Math.round(y);
      const m = cat.pink ? '#ff8ab0' : '#e08a3a', d = cat.pink ? '#d23c6a' : '#a05a20';
      px(x, y + 2, 22, 10, '#1c1828'); px(x + 1, y + 3, 20, 8, m);
      for (let i = 0; i < 3; i++) px(x + 4 + i * 5, y + 3, 2, 5, d);   // stripes
      px(x + 14, y - 3, 9, 9, '#1c1828'); px(x + 15, y - 2, 7, 7, m); px(x + 15, y - 5, 2, 3, '#1c1828'); px(x + 20, y - 5, 2, 3, '#1c1828');
      px(x + 16, y + 1, 2, 1, '#1c1828'); px(x + 19, y + 1, 2, 1, '#1c1828');   // sleepy eyes
      px(x - 4, y + 8, 6, 3, '#1c1828'); px(x - 3, y + 9, 5, 1, m);            // tail
      if (k >= 1) { const z = (now / 700) % 1; text('z', x + 24, y - 8 - z * 8, `rgba(28,24,40,${1 - z})`, 6); }
      if (now - cat.splat < 600) text('MRRAW', x + 10, y - 16, '#ff6b6b', 6);
    };
    const drawIntern = (now) => {
      const walking = now > intern.pause, fr = walking ? 1 + (((now / 140) | 0) % 4) : 0, row = intern.dir < 0 ? 1 : 2;
      const x = Math.round(intern.x);
      px(x + 6, 172, 22, 3, 'rgba(0,0,0,.25)');
      if (img.complete && img.naturalWidth) g.drawImage(img, fr * 16, row * 32, 16, 30, x, 112, 32, 60);
      if (intern.pink) { px(x + 10, 140, 10, 8, 'rgba(244,95,140,.85)'); px(x + 14, 136, 6, 4, 'rgba(244,95,140,.85)'); px(x + 8, 150, 4, 6, 'rgba(244,95,140,.85)'); }
      px(x + 3, 102, 28, 9, '#1c1828'); text('INTERN', x + 17, 104, '#fbf6ea', 5);
      if (now - intern.splat < 700) text('HEY!', x + 16, 92, '#ff6b6b', 7);
    };
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!finished) {
        if (now > intern.pause) { intern.x += intern.dir * 30 * dt; if (intern.x < 4) { intern.dir = 1; intern.pause = now + 500; } if (intern.x > 268) { intern.dir = -1; intern.pause = now + 500; } }
        if (now > cat.next) { cat.from = [cat.x, cat.y]; let s; do { s = (R() * SPOTS.length) | 0; } while (s === cat.spot); cat.spot = s; [cat.x, cat.y] = SPOTS[s]; cat.jumpT = now; cat.next = now + 2400 + R() * 1200; }
      }
      // room
      px(0, 0, W, H, '#d8d0c0'); for (let i = 0; i < W; i += 20) px(i, 0, 1, 144, '#ccc4b2');
      px(0, 142, W, 58, '#a89a80'); for (let i = 0; i < W; i += 40) px(i, 142, 1, 58, '#988a70'); px(0, 142, W, 2, '#7a6c56');
      px(150, 20, 60, 40, '#4a3f30'); px(152, 22, 56, 36, '#9fb8c8'); px(179, 22, 2, 36, '#4a3f30'); px(152, 39, 56, 2, '#4a3f30');   // window
      g.drawImage(baseC, 0, 0);
      tg.clearRect(0, 0, W, H); tg.globalCompositeOperation = 'source-over'; tg.drawImage(maskC, 0, 0); tg.globalCompositeOperation = 'source-in'; tg.drawImage(pinkC, 0, 0);
      g.drawImage(tmpC, 0, 0);
      drawCat(now); drawIntern(now);
      // HUD: client + meter
      const talk = now - talkT < 900 && ((now / 150) | 0) % 2, pim = talk ? pgTalk : pgImg;
      px(0, 0, W, 16, '#1c1828');
      if (pim.complete && pim.naturalWidth) g.drawImage(pim, 0, 8, 16, 12, 4, 2, 16, 12);
      text('MAKE IT PINK', 26, 4, '#f45f8c', 8, 'left');
      const pct = count / total;
      px(150, 4, 140, 8, '#4a3f5c'); px(150, 4, Math.round(140 * Math.min(1, pct)), 8, '#f45f8c'); px(150 + 140 * GOAL, 2, 2, 12, '#ffd84a');
      text(`${Math.floor(pct * 100)}%`, 314, 4, '#fbf6ea', 8, 'right');
      // roller cursor
      if (mouse && !finished) {
        const [mx, my] = mouse.map(Math.round), jammed = now < jam;
        px(mx - RAD, my - 3, RAD * 2, 7, '#1c1828'); px(mx - RAD + 1, my - 2, RAD * 2 - 2, 5, jammed ? '#9a94b0' : '#f45f8c'); px(mx - RAD + 2, my - 2, RAD * 2 - 4, 1, '#ffb0c8');
        px(mx + RAD, my - 1, 3, 2, '#1c1828'); px(mx + RAD + 2, my, 2, 10, '#1c1828'); px(mx + RAD - 6, my + 9, 10, 3, '#1c1828'); px(mx + RAD - 6, my + 12, 3, 10, '#ffd84a');
        if (jammed) text('JAMMED', mx, my - 14, '#ff6b6b', 6);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    root.__s = { cells, painted, CW, CELL, get total() { return total; }, get count() { return count; }, catBox, internBox, RAD };
    return { destroy() { cancelAnimationFrame(raf); c.removeEventListener('mousedown', down); removeEventListener('mousemove', move); removeEventListener('mouseup', up); } };
  },
};
