// Regional Seed Regulator Hotline: a map of Canada (5 regions, each with a phone) + 3 coloured stamps.
// Seed Guy: "Call the PRAIRIES regulator" -> click that region. "Stamp form B" -> click stamp B. "Actually... call QUEBEC." Three loops.
const REG = [   // name, colour, dark, map-local x range (0..300), label x
  { n: 'BC', c: '#7cf29b', d: '#2e9e4a', x0: 0, x1: 52 },
  { n: 'PRAIRIES', c: '#ffd84a', d: '#c09a10', x0: 52, x1: 122 },
  { n: 'ONTARIO', c: '#f45f8c', d: '#a8325d', x0: 122, x1: 184 },
  { n: 'QUEBEC', c: '#6e9ef0', d: '#2e5cc8', x0: 184, x1: 246 },
  { n: 'ATLANTIC', c: '#c08ae0', d: '#7a4aa0', x0: 246, x1: 300 },
];
// coastline: [x, top, bottom] control points in map-local units (map box 300 x 120)
const TOP = [[0, 30], [10, 22], [30, 14], [52, 8], [90, 8], [122, 10], [134, 22], [142, 44], [160, 50], [176, 40], [184, 24], [200, 8], [222, 4], [240, 14], [246, 40], [262, 50], [282, 52], [300, 60]];
const BOT = [[0, 64], [12, 80], [30, 96], [52, 96], [122, 96], [140, 96], [152, 112], [166, 118], [176, 104], [184, 96], [210, 92], [240, 94], [246, 96], [262, 104], [282, 98], [300, 92]];
const lerp = (pts, x) => { for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, ya] = pts[i - 1], [b, yb] = pts[i]; return ya + (yb - ya) * (x - a) / (b - a || 1); } return pts[pts.length - 1][1]; };
const STAMPS = [{ l: 'A', c: '#ff6b6b', d: '#a03030' }, { l: 'B', c: '#6e9ef0', d: '#2e5cc8' }, { l: 'C', c: '#7cf29b', d: '#2e9e4a' }];
const AFTER = ['Actually... call {R} instead.', 'Hmm. No. {R}. It is always {R}.'];
export default {
  id: 'seedhotline',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 400; c.style.cssText = 'width:640px;height:400px;display:block;cursor:pointer';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random, sv = api.saved || {};
    const plan = sv.plan || (() => { const r = [0, 1, 2, 3, 4].sort(() => R() - 0.5).slice(0, 3); return r.map((reg) => ({ reg, st: (R() * 3) | 0 })); })();
    let loop = sv.loop | 0, phase = 'call', busy = 0, raf = 0, finished = false, flash = null, ring = null, thunk = null, order = [0, 1, 2], marks = [];
    const timers = []; const later = (f, ms) => timers.push(setTimeout(f, ms));
    const img = new Image(); img.src = '/assets/chars16/seedguy.png';
    const MX = 24, MY = 108, S = 2, SY = 1.6;   // map origin in canvas px, scale (map is 300x120 units -> 600x240 px)
    const save = () => api.progress((loop + (phase === 'stamp' ? 0.5 : 0)) / 3, { loop, plan });
    const T = (s, x, y, sz, col, al = 'center', f = 'Press Start 2P') => { g.font = `${sz}px '${f}', monospace`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); };
    const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const regAt = (x, y) => { const mx = (x - MX) / S, my = (y - MY) / SY; if (mx < 0 || mx >= 302) return -1; if (mx >= 276 && my >= 24 && my <= 54) return 4; if (my < lerp(TOP, mx) - 4 || my > lerp(BOT, mx) + 4) return -1; return REG.findIndex((r) => mx >= r.x0 && mx < r.x1); };
    const stampXY = (i) => [200 + i * 120, 362];
    const instr = () => {
      if (finished) return { t: 'SEEDS: REGULATED!' };
      const p = plan[loop];
      if (phase === 'call') return { t: 'CALL', reg: p.reg };
      return { t: 'STAMP FORM', st: p.st };
    };
    const enter = () => {
      if (loop >= 3) { finished = true; api.say('Great. The seeds are... regulated? Thanks, team.'); later(() => api.done(), 500); return; }
      phase = 'call'; order = [0, 1, 2].sort(() => R() - 0.5);
      const reg = REG[plan[loop].reg].n;
      api.say(loop === 0 ? `Call the ${reg} seed regulator. It's urgent. Seeds.` : AFTER[(loop - 1) % 2].replaceAll('{R}', reg));
    };
    const click = (e) => {
      if (finished || busy > performance.now()) return;
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) * 640 / r.width, y = (e.clientY - r.top) * 400 / r.height, now = performance.now();
      const p = plan[loop];
      if (phase === 'call') {
        const k = regAt(x, y); if (k < 0) return;
        if (k !== p.reg) { flash = { reg: k, until: now + 500 }; api.mistake('WRONG REGION'); api.say(`No, not ${REG[k].n}. ${REG[k].n} has no seeds. Allegedly.`); return; }
        ring = { reg: k, t: now }; busy = now + 650; api.sfx.alert();
        later(() => { ring = null; phase = 'stamp'; save(); api.say(`They want form ${STAMPS[p.st].l}. Stamp it. Firmly.`); }, 650);
        return;
      }
      for (let i = 0; i < 3; i++) {
        const [sx, sy] = stampXY(i);
        if (Math.abs(x - sx) < 46 && Math.abs(y - sy) < 44) {
          const s = order[i];
          if (s !== p.st) { flash = { st: i, until: now + 500 }; api.mistake(`THAT'S ${STAMPS[s].l}`); return; }
          thunk = { i, t: now }; busy = now + 600; api.sfx.pop(); marks.push(p.st);
          later(() => { thunk = null; loop++; phase = 'call'; save(); enter(); }, 600);
          return;
        }
      }
    };
    c.addEventListener('mousedown', click);
    const PHONE = ['..kkkkkkkkkkkk..', '.kHHHHHHHHHHHHk.', 'kHHkkkkkkkkkkHHk', 'kHHk........kHHk', 'kkkk.kkkkkk.kkkk', '....kBBBBBBk....',
      '...kBBwwwwBBk...', '..kBBwkkkkwBBk..', '..kBBwkkkkwBBk..', '.kBBBBwwwwBBBBk.', '.kBBBBBBBBBBBBk.', '.kkkkkkkkkkkkkk.'];
    const phoneIcon = (x, y, rg, hot, s = 2) => {   // 16x12 desk phone, top-left at x, y
      const pal = { k: '#1c1828', H: hot ? '#fbf6ea' : rg.d, B: hot ? '#fbf6ea' : rg.c, w: '#fbf6ea' };
      PHONE.forEach((row, j) => { for (let i = 0; i < 16; i++) if (row[i] !== '.') rect(x + i * s, y + j * s, s, s, pal[row[i]]); });
    };
    const stampIcon = (x, y, st, sc = 1, pressed = 0) => {   // centred at x, y
      const w = 64 * sc, h = 20 * sc, by = y + 6 * sc + pressed * 10;
      rect(x - 12 * sc, by - 46 * sc, 24 * sc, 14 * sc, '#1c1828'); rect(x - 10 * sc, by - 44 * sc, 20 * sc, 10 * sc, st.d);   // knob
      rect(x - 5 * sc, by - 32 * sc, 10 * sc, 12 * sc, '#1c1828'); rect(x - 3 * sc, by - 32 * sc, 6 * sc, 12 * sc, '#8a5a2b');   // stem
      rect(x - w / 2, by - 20 * sc, w, h, '#1c1828'); rect(x - w / 2 + 3 * sc, by - 17 * sc, w - 6 * sc, h - 6 * sc, st.c);
      T(st.l, x, by - 10 * sc + 1, Math.round(16 * sc), '#1c1828');
    };
    const draw = (now) => {
      rect(0, 0, 640, 400, '#2a5a78'); for (let i = 0; i < 400; i += 12) rect(0, i, 640, 6, '#2d6080');   // ocean
      const ins = instr(), p = plan[Math.min(loop, 2)];
      // Seed Guy + speech bubble
      rect(10, 8, 84, 96, '#1c1828'); rect(14, 12, 76, 88, '#9fe8e0');
      if (img.complete && img.naturalWidth) { g.imageSmoothingEnabled = false; g.drawImage(img, 0, 11, 16, 20, 20, 16, 64, 80); }
      if (busy > now && ring) { rect(56, 70, 10, 4, '#1c1828'); }
      rect(108, 14, 520, 80, '#1c1828'); rect(112, 18, 512, 72, '#fbf6ea');
      g.fillStyle = '#1c1828'; g.beginPath(); g.moveTo(108, 46); g.lineTo(94, 56); g.lineTo(108, 62); g.fill();
      if (ins.reg !== undefined) {
        const rg = REG[ins.reg]; T('CALL', 150, 54, 20, '#1c1828', 'left');
        phoneIcon(248, 42, rg, false);
        rect(292, 34, 24 + rg.n.length * 20, 40, '#1c1828'); rect(295, 37, 18 + rg.n.length * 20, 34, rg.c); T(rg.n, 304, 55, 20, '#1c1828', 'left');
      } else if (ins.st !== undefined) {
        T('STAMP FORM', 140, 54, 20, '#1c1828', 'left');
        stampIcon(410, 54, STAMPS[ins.st], 0.6);
      } else T(ins.t, 368, 54, 18, '#2e9e4a');
      // loop pips (3 seeds)
      for (let i = 0; i < 3; i++) { rect(560 + i * 20, 70, 14, 14, '#1c1828'); rect(562 + i * 20, 72, 10, 10, i < loop ? '#c08a3a' : '#e8e0cc'); }
      // the map
      const dimMap = phase !== 'call' || finished;
      for (let x = 0; x < 300; x += 2) {
        const t = Math.round(lerp(TOP, x + 1)), b = Math.round(lerp(BOT, x + 1)), k = REG.findIndex((r) => x >= r.x0 && x < r.x1), rg = REG[k];
        rect(MX + x * S - 2, MY + t * SY - 3, 2 * S + 4, (b - t) * SY + 6, '#1c1828');
      }
      for (let x = 0; x < 300; x += 2) {
        const t = Math.round(lerp(TOP, x + 1)), b = Math.round(lerp(BOT, x + 1)), k = REG.findIndex((r) => x >= r.x0 && x < r.x1), rg = REG[k];
        let col = rg.c;
        if (flash && flash.reg === k && now < flash.until) col = '#ff6b6b';
        if (ring && ring.reg === k) col = Math.sin(now / 50) > 0 ? '#fbf6ea' : rg.c;
        rect(MX + x * S, MY + t * SY, 2 * S, (b - t) * SY, col);
        rect(MX + x * S, MY + t * SY, 2 * S, 2, 'rgba(255,255,255,.35)');
        if (x === rg.x0 && k > 0) rect(MX + x * S - 1, MY + t * SY, 2, (b - t) * SY, '#1c1828');
      }
      // Hudson Bay + Great Lakes + Newfoundland
      g.fillStyle = '#2a5a78';
      [[148, 40, 22, 12], [152, 34, 14, 8], [140, 92, 10, 6], [156, 98, 12, 6], [170, 92, 8, 5]].forEach(([x, y, w, h]) => rect(MX + x * S, MY + y * SY, w * S, h * SY, '#2a5a78'));
      const nf = [[278, 30], [298, 26], [294, 40], [300, 48], [286, 52], [282, 44]].map(([x, y]) => [MX + x * S, MY + y * SY]);
      g.beginPath(); nf.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
      g.fillStyle = flash && flash.reg === 4 && now < flash.until ? '#ff6b6b' : ring && ring.reg === 4 && Math.sin(now / 50) > 0 ? '#fbf6ea' : REG[4].c; g.fill(); g.lineWidth = 3; g.strokeStyle = '#1c1828'; g.stroke();
      REG.forEach((rg, k) => {
        const cx = MX + ((rg.x0 + rg.x1) / 2) * S, cy = MY + ((lerp(TOP, (rg.x0 + rg.x1) / 2) + lerp(BOT, (rg.x0 + rg.x1) / 2)) / 2) * SY;
        const want = phase === 'call' && !finished && p && k === p.reg;
        const hop = ring && ring.reg === k ? Math.round(Math.sin(now / 30) * 3) : 0;
        phoneIcon(cx - 16 + hop, cy - 24, rg, ring && ring.reg === k);
        rect(cx - rg.n.length * 4 - 4, cy + 4, rg.n.length * 8 + 8, 14, '#1c1828'); T(rg.n, cx, cy + 12, 8, '#fbf6ea');
        if (ring && ring.reg === k) T('RING!', cx, cy - 34, 12, '#fbf6ea');
        void want;
      });
      if (dimMap) rect(MX - 4, MY - 6, 608, 200, 'rgba(28,24,40,.45)');
      // stamps tray
      const dimSt = phase !== 'stamp' || finished;
      rect(110, 306, 420, 90, '#1c1828'); rect(114, 310, 412, 82, '#8a5a2b'); rect(114, 310, 412, 4, '#a87440');
      for (let i = 0; i < 3; i++) {
        const [sx, sy] = stampXY(i), st = STAMPS[order[i]];
        const pressed = thunk && thunk.i === i ? 1 : 0;
        stampIcon(sx, sy, st, 1.15, pressed);
        if (flash && flash.st === i && now < flash.until) { g.strokeStyle = '#ff6b6b'; g.lineWidth = 4; g.strokeRect(sx - 40, sy - 44, 80, 80); }
      }
      if (dimSt) rect(110, 306, 420, 90, 'rgba(28,24,40,.5)');
      // stamped form (right of the tray)
      rect(544, 300, 84, 96, '#1c1828'); rect(547, 303, 78, 90, '#fbf6ea');
      for (let k = 0; k < 5; k++) rect(554, 312 + k * 9, 50 - (k % 2) * 16, 3, '#c8c0ac');
      marks.forEach((m, k) => { const st = STAMPS[m]; g.save(); g.translate(574 + (k - 1) * 14, 366 - k * 6); g.rotate(-0.2 + k * 0.2); rect(-14, -10, 28, 20, st.d); rect(-12, -8, 24, 16, st.c); T(st.l, 0, 1, 10, '#1c1828'); g.restore(); });
      if (!finished && phase === 'stamp' && !thunk) { const bob = Math.sin(now / 150) * 4; g.fillStyle = '#ffd84a'; g.beginPath(); g.moveTo(90, 350 + bob); g.lineTo(76, 336 + bob); g.lineTo(76, 364 + bob); g.fill(); }
      raf = requestAnimationFrame(draw);
    };
    c.__st = () => ({ loop, phase, plan, order, busy: busy > performance.now(), regAt, stampXY, MX, MY, S, SY, REG, lerp: (x) => [lerp(TOP, x), lerp(BOT, x)] });
    marks = plan.slice(0, loop).map((q) => q.st);
    enter();
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); timers.forEach(clearTimeout); c.removeEventListener('mousedown', click); } };
  },
};
