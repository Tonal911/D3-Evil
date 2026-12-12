// Plastic Girls: "Shrink-Wrap Everything".
// Office stuff rides a conveyor left -> right (a plant, a stapler, a mug, a chair... a coworker). Hold the mouse and draw a loop
// around things to shrink-wrap them in shiny pink plastic (one loop can catch several). Anything that falls off the end unwrapped
// = mistake (no progress lost, it just doesn't count). Wrap 8.
const KINDS = ['plant', 'stapler', 'mug', 'lamp', 'keyboard', 'chair', 'monitor', 'person', 'banana', 'plant', 'person', 'mug'];
const SIZE = { plant: [20, 26], stapler: [24, 10], mug: [14, 14], lamp: [20, 26], keyboard: [30, 8], chair: [22, 32], monitor: [26, 22], person: [14, 30], banana: [18, 8] };   // art units
const SC = (k) => (k === 'person' ? 3 : 2);   // drawn at integer scale
const STAFF = ['staffA', 'staffB', 'staffC', 'staffD', 'assistant'];
const SAY = {
  start: 'Plastic is a renewable feeling. Wrap EVERYTHING.',
  person: ['He is sustainable now.', 'Oh he\'s FRESH. He\'ll keep for years.', 'Shelf-stable employee. Love that.'],
  any: ['Seal it. Seal the vibe in.', 'Now it lasts forever. Like a feeling.', 'A plant in plastic is still a plant. Legally.', 'Gorgeous. So shiny. So circular.'],
  miss: ['That one left NAKED. Unbelievable.', 'Unwrapped? In THIS economy?'],
  done: 'Everything is wrapped. I can finally breathe. (I cannot.)',
};
export default {
  id: 'shrinkwrap',
  mount(root, api) {
    const W = 320, H = 200, NEED = 8, BELT = 150, END = 292;
    const c = document.createElement('canvas'); c.width = W; c.height = H; c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;cursor:crosshair';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = Math.random, sv = api.saved || {};
    let wrapped = sv.n | 0, finished = false, raf = 0, last = performance.now(), spawnT = 0, ki = (R() * KINDS.length) | 0, belt = 0, flash = null;
    const items = [];
    const imgs = {}; const load = (id) => imgs[id] || (imgs[id] = Object.assign(new Image(), { src: `/assets/chars16/${id}.png` }));
    load('plasticgirl'); load('plasticgirl_talk'); STAFF.forEach(load);
    const spawn = (x) => {
      let k = KINDS[ki++ % KINDS.length];
      if (k === 'person' && items.some((it) => it.k === 'person' && it.x < 120)) k = 'mug';
      const [w, h] = SIZE[k].map((v) => v * SC(k));
      items.push({ k, x: x - w, w, h, wrapT: 0, who: STAFF[(R() * STAFF.length) | 0], fall: 0, ph: R() * 6 });
    };
    spawn(210); spawn(110);
    api.say(wrapped ? 'Back to wrapping. Nothing stays naked.' : SAY.start);
    let talkT = performance.now();
    const say = (t) => { api.say(t); talkT = performance.now(); };
    const save = () => api.progress(wrapped / NEED, { n: wrapped });
    // ---------- lasso
    let path = null;
    const pos = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
    const inside = (poly, x, y) => { let o = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) o = !o; } return o; };
    const plen = (p) => { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; };
    const close = (poly) => {
      if (finished) return;
      let got = 0, person = false;
      for (const it of items) {
        if (it.wrapT || it.fall) continue;
        const cx = it.x + it.w / 2, cy = BELT - it.h / 2;
        if (inside(poly, cx, cy)) { it.wrapT = performance.now(); got++; if (it.k === 'person') person = true; }
      }
      if (!got) return;
      wrapped = Math.min(NEED, wrapped + got); api.sfx.twinkle(); save();
      flash = { t: got > 1 ? `x${got} COMBO` : 'WRAPPED', col: '#f45f8c', until: performance.now() + 700 };
      if (wrapped >= NEED) { finished = true; say(SAY.done); setTimeout(() => api.done(), 800); return; }
      const pool = person ? SAY.person : SAY.any; say(pool[(R() * pool.length) | 0]);
    };
    const down = (e) => { if (finished) return; path = [pos(e)]; };
    const move = (e) => {
      if (!path) return; const p = pos(e), q = path[path.length - 1];
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 2) return;
      path.push(p);
      // auto-close as soon as you come back near where you started
      if (path.length > 8 && plen(path) > 50 && Math.hypot(p[0] - path[0][0], p[1] - path[0][1]) < 10) { close(path); path = [p]; }
    };
    const up = () => {
      if (!path) return;
      const p = path[path.length - 1];
      if (path.length > 8 && plen(path) > 50) {
        if (Math.hypot(p[0] - path[0][0], p[1] - path[0][1]) < 34) close(path);
        else flash = { t: 'CLOSE THE LOOP', col: '#ffd84a', until: performance.now() + 700 };
      }
      path = null;
    };
    c.addEventListener('mousedown', down); addEventListener('mousemove', move); addEventListener('mouseup', up);
    // ---------- drawing
    const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const text = (s, x, y, col, sz = 8, al = 'center') => { g.font = `${sz}px 'Press Start 2P', monospace`; g.textAlign = al; g.textBaseline = 'top'; g.fillStyle = col; g.fillText(s, Math.round(x), Math.round(y)); };
    const drawItem = (it, now) => {
      const S = SC(it.k), wx = Math.round(it.x), wb = Math.round(BELT + it.fall);
      g.save(); g.translate(wx, wb); g.scale(S, S);
      { const x = 0, b = 0, y = -it.h / S;
      switch (it.k) {
        case 'plant': px(x + 5, b - 10, 10, 10, '#1c1828'); px(x + 6, b - 9, 8, 9, '#c8643a'); px(x + 5, b - 10, 10, 2, '#a04a2a');
          px(x + 2, y, 16, 15, '#1a5e2c'); px(x, y + 5, 20, 7, '#2e9e4a'); px(x + 4, y + 2, 4, 6, '#7cf29b'); px(x + 12, y + 6, 4, 4, '#7cf29b'); px(x + 9, y + 13, 2, 4, '#1a5e2c'); break;
        case 'stapler': px(x, b - 3, 24, 3, '#1c1828'); px(x + 1, y, 22, 6, '#1c1828'); px(x + 2, y + 1, 20, 4, '#d23c3c'); px(x + 3, y + 1, 12, 1, '#ff8a8a'); px(x + 19, y + 6, 4, 2, '#9a94b0'); break;
        case 'mug': px(x, y, 11, 14, '#1c1828'); px(x + 1, y + 1, 9, 12, '#fbf6ea'); px(x + 11, y + 3, 3, 7, '#1c1828'); px(x + 11, y + 5, 1, 3, '#fbf6ea'); px(x + 2, y + 5, 7, 3, '#6e9ef0'); px(x + 1, y + 1, 9, 2, '#8a5a2b'); break;
        case 'lamp': px(x + 2, b - 3, 14, 3, '#1c1828'); px(x + 8, y + 9, 2, 15, '#1c1828'); px(x + 6, y + 9, 10, 2, '#1c1828'); px(x + 4, y, 16, 10, '#1c1828'); px(x + 5, y + 1, 14, 7, '#ffd84a'); px(x + 6, y + 8, 12, 2, '#fff3a0'); break;
        case 'keyboard': px(x, y, 30, 8, '#1c1828'); px(x + 1, y + 1, 28, 6, '#9a94b0'); for (let i = 0; i < 6; i++) { px(x + 2 + i * 4.5, y + 2, 3, 1, '#fbf6ea'); px(x + 3 + i * 4.5, y + 4, 3, 1, '#fbf6ea'); } break;
        case 'chair': px(x + 3, y, 16, 16, '#1c1828'); px(x + 4, y + 1, 14, 14, '#6e9ef0'); px(x + 1, y + 16, 20, 4, '#1c1828'); px(x + 10, y + 20, 2, 8, '#1c1828'); px(x + 2, b - 4, 18, 2, '#1c1828'); px(x + 2, b - 2, 3, 2, '#4a3f5c'); px(x + 17, b - 2, 3, 2, '#4a3f5c'); break;
        case 'monitor': px(x, y, 26, 17, '#1c1828'); px(x + 2, y + 2, 22, 13, '#40b8b4'); px(x + 4, y + 4, 10, 2, '#fbf6ea'); px(x + 4, y + 8, 14, 2, '#9fe8e0'); px(x + 11, y + 17, 4, 3, '#1c1828'); px(x + 6, b - 2, 14, 2, '#1c1828'); break;
        case 'banana': px(x + 2, b - 4, 14, 4, '#1c1828'); px(x, b - 7, 4, 4, '#1c1828'); px(x + 3, b - 4, 12, 3, '#ffd84a'); px(x + 1, b - 6, 3, 3, '#ffd84a'); px(x + 15, b - 5, 3, 2, '#8a5a2b'); break;
        case 'person': {
          const im = load(it.who);
          if (im.complete && im.naturalWidth) g.drawImage(im, 0, 0, 16, 30, -1, -30, 16, 30);
          break;
        }
      } }
      g.restore();
      const x = wx, y = wb - it.h;
      if (it.k === 'person' && !it.wrapT && ((now / 600 + it.ph) | 0) % 3 === 0) text('?', x + it.w + 2, y + 6, '#1c1828', 10);
      if (it.wrapT) {   // shiny pink film: starts loose, shrinks tight
        const k = Math.min(1, (now - it.wrapT) / 260), pad = 8 * (1 - k) + 2;
        const fx = x - pad, fy = y - pad, fw = it.w + pad * 2, fh = it.h + pad * 2 - (it.k === 'person' ? 4 : 0);
        px(fx, fy, fw, fh, 'rgba(244,95,140,.42)');
        px(fx, fy, fw, 1, '#f45f8c'); px(fx, fy + fh - 1, fw, 1, '#f45f8c'); px(fx, fy, 1, fh, '#f45f8c'); px(fx + fw - 1, fy, 1, fh, '#f45f8c');
        for (let i = 0; i < Math.min(fw, fh) - 6; i++) px(fx + 3 + i, fy + 3 + i * 0.6, 1, 1, 'rgba(255,255,255,.8)');   // shine
        px(fx + fw / 2 - 2, fy - 3, 4, 3, '#f45f8c');   // twist on top
      }
    };
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const speed = 34 + wrapped * 2.5;
      if (!finished) {
        belt += speed * dt; spawnT -= dt;
        const lastIt = items.reduce((m, it) => Math.min(m, it.x), 999);
        if (spawnT <= 0 && lastIt > 34) { spawn(-2); spawnT = 0.9 + R() * 0.4; }
      }
      for (const it of items) {
        if (!it.fall) it.x += speed * dt * (finished ? 2 : 1);
        if (it.x + it.w / 2 > END && !it.fall) { it.fall = 0.01; if (!it.wrapT && !finished) { api.mistake('UNWRAPPED!'); const m = SAY.miss; say(m[(R() * m.length) | 0]); } }
        if (it.fall) { it.fall += 120 * dt; it.x += speed * dt * 0.6; }
      }
      for (let i = items.length - 1; i >= 0; i--) if (items[i].fall > 60) items.splice(i, 1);
      draw(now);
      raf = requestAnimationFrame(frame);
    };
    const draw = (now) => {
      px(0, 0, W, H, '#ffd6e4'); for (let i = 0; i < W; i += 16) px(i, 0, 8, BELT, '#ffcadb');
      px(0, 0, W, 18, '#1c1828'); text('WRAP IT ALL', 120, 5, '#f45f8c', 8);
      for (let i = 0; i < NEED; i++) px(236 + i * 10, 5, 8, 8, i < wrapped ? '#f45f8c' : '#4a3f5c');
      // the client, supervising from her pink balcony
      px(0, 68, 52, 4, '#1c1828'); px(0, 72, 52, 2, '#f45f8c');
      const talk = now - talkT < 900 && ((now / 150) | 0) % 2;
      const pg = load(talk ? 'plasticgirl_talk' : 'plasticgirl');
      if (pg.complete && pg.naturalWidth) g.drawImage(pg, 0, 0, 16, 30, 10, 10, 32, 60);
      // belt
      px(0, BELT, END + 8, 16, '#1c1828'); px(0, BELT + 2, END + 6, 10, '#4a3f5c');
      for (let i = -16; i < END; i += 16) px(i + (belt % 16), BELT + 3, 8, 8, '#5e5276');
      for (let i = 6; i < END; i += 28) { px(i, BELT + 16, 10, 10, '#1c1828'); px(i + 2, BELT + 18, 6, 6, '#9a94b0'); }
      // shipping bin at the end
      px(0, 178, W, 22, '#c08aa8'); px(0, 178, W, 2, '#a06a88');
      for (const it of items) drawItem(it, now);
      px(294, BELT + 4, 26, 40, '#1c1828'); px(296, BELT + 6, 22, 36, '#6e9ef0'); px(296, BELT + 6, 22, 3, '#2e5cc8'); text('SHIP', 307, BELT + 18, '#fbf6ea', 5);
      // lasso
      if (path && path.length > 1) {
        g.strokeStyle = '#1c1828'; g.lineWidth = 3; g.beginPath(); path.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
        g.strokeStyle = '#f45f8c'; g.lineWidth = 1.5; g.setLineDash([3, 2]); g.stroke(); g.setLineDash([]);
        px(path[0][0] - 3, path[0][1] - 3, 6, 6, '#ffd84a');
      }
      if (flash && now < flash.until) { text(flash.t, 180, 40, '#1c1828', 10); text(flash.t, 179, 39, flash.col, 10); }
      if (!wrapped && !path && now % 2400 < 1600) text('DRAW A LOOP AROUND THINGS', 170, 186, '#5a2a48', 6);
    };
    raf = requestAnimationFrame(frame);
    root.__s = { items, BELT, get wrapped() { return wrapped; } };
    return { destroy() { cancelAnimationFrame(raf); c.removeEventListener('mousedown', down); removeEventListener('mousemove', move); removeEventListener('mouseup', up); } };
  },
};
