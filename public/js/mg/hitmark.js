// Theater Kids: "Hit Your Mark".
// Two theater kids (real theater1 / theater2 sprites) dawdle on stage. Each has a coloured star; its glowing tape X is somewhere on the floor.
// Click a kid, then click where it should go (or drag it; or ARROWS move the selected kid, SPACE swaps kid).
// Both kids on THEIR OWN mark before the spotlight swings on = scene done. Spotlight arrives first = scene again (kids stay put).
// From scene 2 a kid "improvises" off its mark once. 3 scenes.
const KIDS = [
  { id: 'theater1', c: '#c08ae0', d: '#7a4aa0' },
  { id: 'theater2', c: '#9fe8e0', d: '#40b8b4' },
];
const SCENES = ['THE BRAND REVEAL', 'THE NOT-A-BRAND BALLAD', 'FINALE (SPONSORED)'];
const SAY = ["We're SO not a brand. Hit your marks for the brand reveal.", 'Marks are a construct. But hit them.', 'This finale is sponsored by nobody. We are SO not a brand.'];
const STAR = ['....k....', '...kck...', 'kkkccckkk', 'kccccccck', '.kccccck.', '..kccck..', '.kcckcck.', 'kck...kck', 'kk.....kk'];
export default {
  id: 'hitmark',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 400; c.style.cssText = 'width:640px;height:400px;display:block;cursor:pointer';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random, sv = api.saved || {};
    const NEED = 3, S = 4, FY0 = 200, FY1 = 344, FX0 = 40, FX1 = 600;
    let scene = sv.sc | 0, finished = false, raf = 0, last = performance.now(), sel = 0, clock = 0, win = 0, drag = false, drifted = false, landT = 0;
    const timers = []; const later = (f, ms) => timers.push(setTimeout(f, ms));
    const load = (s) => { const i = new Image(); i.src = `/assets/chars16/${s}.png`; return i; };
    const imgs = KIDS.map((k) => load(k.id)), talks = KIDS.map((k) => load(k.id + '_talk'));
    const kids = KIDS.map((k, i) => ({ x: i ? 590 : 50, y: 250 + i * 50, tx: null, ty: null, row: 0, walk: 0, on: false, pose: 0 }));
    let marks = [];
    const held = new Set();
    const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const T = (s, x, y, sz, col, al = 'center', f = 'Press Start 2P') => { g.font = `${sz}px '${f}', monospace`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, Math.round(x), Math.round(y)); };
    const grid = (rows, x, y, s, pal) => rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') rect(x + i * s, y + j * s, s, s, pal[r[i]]); });
    const dur = () => 6.2 - scene * 0.5;
    const clamp = (k) => { k.x = Math.max(FX0, Math.min(FX1, k.x)); k.y = Math.max(FY0, Math.min(FY1, k.y)); };
    const deal = () => {
      clock = 0; win = 0; drifted = false; landT = 0;
      for (let tries = 0; tries < 200; tries++) {
        marks = KIDS.map(() => ({ x: 110 + R() * 420, y: FY0 + 10 + R() * (FY1 - FY0 - 20) }));
        const far = (a, b, d) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.6) > d;
        if (far(marks[0], marks[1], 170) && marks.every((m, i) => far(m, kids[i], 150))) break;
      }
      kids.forEach((k) => { k.tx = k.ty = null; k.on = false; });
      api.say(SAY[scene]);
    };
    const onMark = (k, i) => Math.hypot(k.x - marks[i].x, k.y - marks[i].y) < 16;
    const kidAt = (x, y) => { let best = -1, bd = 1e9; kids.forEach((k, i) => { if (x > k.x - 30 && x < k.x + 30 && y > k.y - 92 && y < k.y + 6) { const d = Math.abs(k.y - y); if (d < bd) { bd = d; best = i; } } }); return best; };
    const pt = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * 640 / r.width, (e.clientY - r.top) * 400 / r.height]; };
    const down = (e) => {
      if (finished || win) return;
      const [x, y] = pt(e), k = kidAt(x, y);
      if (k >= 0) { sel = k; drag = true; api.sfx.pop(); return; }
      const kd = kids[sel]; kd.tx = Math.max(FX0, Math.min(FX1, x)); kd.ty = Math.max(FY0, Math.min(FY1, y + 4));
    };
    const move = (e) => { if (!drag || finished || win) return; const [x, y] = pt(e); const kd = kids[sel]; kd.tx = Math.max(FX0, Math.min(FX1, x)); kd.ty = Math.max(FY0, Math.min(FY1, y + 40)); };
    const up = () => { drag = false; };
    c.addEventListener('mousedown', down); addEventListener('mousemove', move); addEventListener('mouseup', up);
    const offKey = api.onKey((e, isDown) => {
      const k = e.key;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(k)) { if (isDown) held.add(k); else held.delete(k); return; }
      if (isDown && !e.repeat && (k === ' ' || k === 'Tab' || k === 'Enter')) { sel = 1 - sel; api.sfx.pop(); }
    });
    const step = (dt, now) => {
      clock += dt;
      kids.forEach((k, i) => {
        let vx = 0, vy = 0;
        if (i === sel && held.size) {
          k.tx = k.ty = null;
          if (held.has('ArrowLeft')) vx -= 1; if (held.has('ArrowRight')) vx += 1; if (held.has('ArrowUp')) vy -= 1; if (held.has('ArrowDown')) vy += 1;
          const n = Math.hypot(vx, vy) || 1; vx = vx / n * 230; vy = vy / n * 230;
        } else if (k.tx !== null) {
          const dx = k.tx - k.x, dy = k.ty - k.y, d = Math.hypot(dx, dy), sp = drag && i === sel ? 520 : 300;
          if (d < 3) { k.tx = k.ty = null; } else { vx = dx / d * Math.min(sp, d / dt); vy = dy / d * Math.min(sp, d / dt); }
        }
        k.x += vx * dt; k.y += vy * dt; clamp(k);
        const moving = Math.abs(vx) + Math.abs(vy) > 1;
        if (moving) { k.walk += dt; k.row = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 1 : 2) : (vy < 0 ? 3 : 0); }
        const was = k.on; k.on = onMark(k, i);
        if (k.on && !moving && !(drag && i === sel)) { k.x = marks[i].x; k.y = marks[i].y; k.row = 0; }
        if (k.on && !was) { k.pose = now; api.sfx.step(); if (!landT) landT = now; }
      });
      // improvisation: from scene 2, the first kid to land wanders off once
      if (scene >= 1 && !drifted && landT && now - landT > 700) {
        const i = kids.findIndex((k) => k.on);
        if (i >= 0 && !(drag && sel === i)) {
          drifted = true; const k = kids[i];
          k.tx = Math.max(FX0 + 20, Math.min(FX1 - 20, k.x + (k.x > 320 ? -110 : 110))); k.ty = Math.max(FY0, Math.min(FY1, k.y + (k.y > 270 ? -40 : 40)));
          k.improv = now; api.say(['Sorry, I felt the character move me.', 'IMPROV! Yes, and... I left my mark.'][scene - 1]);
        }
      }
      if (kids.every((k, i) => k.on)) {
        win = now; scene++; api.sfx.clap(); api.progress(scene / NEED, { sc: scene });
        later(() => { if (scene >= NEED) { finished = true; api.say('Standing ovation. From our parents. We are SO not a brand.'); later(() => api.done(), 300); } else deal(); }, 1000);
        return;
      }
      if (clock >= dur()) { clock = 0; api.mistake('SPOTLIGHT! MISSED'); api.say('The spotlight found an empty mark. The mark is crying. Again!'); }
    };
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!finished && !win) step(dt, now);
      // curtain + stage
      rect(0, 0, 640, 400, '#1c1828');
      for (let x = 0; x < 640; x += 32) { rect(x, 0, 32, 170, '#8e1c2c'); rect(x + 4, 0, 10, 170, '#b02a3c'); rect(x + 24, 0, 4, 170, '#6a1020'); }
      rect(0, 0, 640, 26, '#6a1020'); for (let x = 0; x < 640; x += 40) rect(x + 8, 26, 24, 10, '#6a1020');
      rect(0, 162, 640, 200, '#a8743a'); for (let y = 170; y < 362; y += 16) rect(0, y, 640, 2, '#8a5a2b');
      for (let y = 170, k = 0; y < 362; y += 16, k++) for (let x = (k % 2) * 60; x < 640; x += 120) rect(x, y, 2, 16, '#8a5a2b');
      rect(0, 160, 640, 4, '#5a3a20'); rect(0, 360, 640, 8, '#5a3a20');
      for (let x = 6; x < 640; x += 36) { rect(x, 370, 30, 30, '#6a1020'); rect(x + 3, 373, 24, 20, '#b02a3c'); }   // empty seats (parents arrive later)
      // marks
      marks.forEach((m, i) => {
        const glow = 0.5 + 0.5 * Math.sin(now / 160 + i * 2), K = KIDS[i];
        g.globalAlpha = 0.25 + glow * 0.35; g.fillStyle = K.c; g.beginPath(); g.ellipse(m.x, m.y, 50, 18, 0, 0, 7); g.fill(); g.globalAlpha = 1;
        g.save(); g.translate(m.x, m.y); g.scale(1, 0.45); g.rotate(Math.PI / 4); rect(-36, -6, 72, 12, '#1c1828'); rect(-34, -4, 68, 8, K.c); rect(-6, -36, 12, 72, '#1c1828'); rect(-4, -34, 8, 68, K.c); g.restore();
      });
      // spotlight: an oval sweeping in from the left wing as the timer runs out
      const k = win ? 1 : Math.min(1, clock / dur());
      const lx = -120 + k * 440, ly = 270;
      g.globalAlpha = win ? 0.35 : 0.16 + k * 0.14; g.fillStyle = '#fff8c0';
      g.beginPath(); g.moveTo(320, -10); g.lineTo(lx - 90, ly); g.lineTo(lx + 90, ly); g.fill();
      g.beginPath(); g.ellipse(lx, ly, 120, 46, 0, 0, 7); g.fill(); g.globalAlpha = 1;
      // kids, back to front
      [0, 1].sort((a, b) => kids[a].y - kids[b].y).forEach((i) => {
        const kd = kids[i], im = imgs[i], posing = kd.on && now - kd.pose < 600;
        const moving = kd.tx !== null || (i === sel && held.size);
        rect(kd.x - 22, kd.y - 4, 44, 6, 'rgba(0,0,0,.3)');
        const col = moving ? 1 + ((kd.walk * 10) | 0) % 4 : 0, hop = posing ? Math.round(Math.abs(Math.sin((now - kd.pose) / 90)) * 8) : 0;
        const src = posing || win ? talks[i] : im;
        if (src.complete && src.naturalWidth) g.drawImage(src, posing || win ? 0 : col * 16, posing || win ? 10 : kd.row * 32 + 10, 16, 22, Math.round(kd.x - 32), Math.round(kd.y - 88 - hop), 64, 88);
        grid(STAR, kd.x - 18, kd.y - 120 - hop, 4, { k: '#1c1828', c: KIDS[i].c });
        if (i === sel && !win) { g.fillStyle = '#ffd84a'; const b = Math.sin(now / 120) * 3; g.beginPath(); g.moveTo(kd.x - 10, kd.y - 136 + b); g.lineTo(kd.x + 10, kd.y - 136 + b); g.lineTo(kd.x, kd.y - 124 + b); g.fill(); }
        if (kd.improv && now - kd.improv < 900) T('IMPROV!', kd.x, kd.y - 146, 8, '#ffd84a');
        if (kd.on) T('OK!', kd.x + 34, kd.y - 70, 8, '#7cf29b');
      });
      // HUD
      rect(8, 8, 270, 34, '#1c1828'); T(`SCENE ${Math.min(scene + 1, NEED)}: ${SCENES[Math.min(scene, NEED - 1)]}`, 18, 25, scene === 1 ? 7 : 8, '#ffd84a', 'left');
      rect(400, 8, 232, 34, '#1c1828'); T('SPOTLIGHT', 446, 25, 7, '#fff8c0');
      rect(490, 16, 134, 18, '#4a3f5c'); rect(492, 18, Math.round(130 * (1 - k)), 14, k > 0.7 ? '#ff6b6b' : '#ffd84a');
      for (let i = 0; i < NEED; i++) { rect(290 + i * 34, 10, 28, 28, '#1c1828'); rect(293 + i * 34, 13, 22, 22, i < scene ? '#7cf29b' : '#4a3f5c'); }
      if (win && now - win < 1000) T('SHOWTIME!', 320, 130, 20, '#ffd84a');
      raf = requestAnimationFrame(draw);
    };
    c.__st = () => ({ scene, sel, win: !!win, kids: kids.map((k) => ({ x: k.x, y: k.y, on: k.on, moving: k.tx !== null })), marks, NEED });
    if (scene >= NEED) { finished = true; later(() => api.done(), 300); } else deal();
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); timers.forEach(clearTimeout); offKey(); c.removeEventListener('mousedown', down); removeEventListener('mousemove', move); removeEventListener('mouseup', up); } };
  },
};
