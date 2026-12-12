// Theater Kids: "Jazz Hands".
// A rhythm game. "5, 6, 7, 8!" then arrows fall down four lanes onto the stage line; press that ARROW key as it crosses the line.
// The two kids (real theater1 / theater2 sprites) strike the pose: LEFT/RIGHT face that way, UP = dramatic turn away, DOWN = JAZZ HANDS.
// Miss a note or press off-beat: "From the top of the bar!" (that bar restarts after a short "7, 8"). 4 bars.
const BEAT = 0.5, BAR = 4 * BEAT, WIN = 0.17, FALL = 1.5;
const DIRS = [
  { k: 'ArrowLeft', c: '#f45f8c', rot: -Math.PI / 2 },
  { k: 'ArrowDown', c: '#9fe8e0', rot: Math.PI },
  { k: 'ArrowUp', c: '#7cf29b', rot: 0 },
  { k: 'ArrowRight', c: '#ffd84a', rot: Math.PI / 2 },
];
const ROW = [1, -1, 3, 2];   // sprite row per lane: left, (talk sprite), up/back, right
const CHEER = ['Bigger! The back row is our parents!', 'Jazz hands are a lifestyle, not a brand.', 'Feel it in your FACE.', 'Again but with your soul.'];
export default {
  id: 'jazzhands',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 400; c.style.cssText = 'width:640px;height:400px;display:block';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random, sv = api.saved || {};
    const NEED = 4, LX = (i) => 236 + i * 56, HY = 318, TOP = 70;
    // choreography: 4 beats per bar, bars 3-4 get an extra off-beat
    const chart = sv.chart || Array.from({ length: NEED }, (_, b) => {
      const n = []; let prev = -1;
      for (let beat = 0; beat < 4; beat++) { let d; do d = (R() * 4) | 0; while (d === prev); prev = d; n.push([beat, d]); }
      if (b >= 2) { const at = R() < 0.5 ? 1.5 : 2.5; let d; do d = (R() * 4) | 0; while (d === n[Math.floor(at)][1]); n.push([at, d]); n.sort((a, x) => a[0] - x[0]); }
      return n;
    });
    let bar = sv.bar | 0, finished = false, raf = 0, t0 = 0, hits = new Set(), pose = { lane: 1, t: -9 }, pops = [], failT = 0, lastBeat = -99, count = 0;
    const timers = []; const later = (f, ms) => timers.push(setTimeout(f, ms));
    const load = (s) => { const i = new Image(); i.src = `/assets/chars16/${s}.png`; return i; };
    const kid = [load('theater1'), load('theater2')], kidT = [load('theater1_talk'), load('theater2_talk')];
    const sec = () => performance.now() / 1000;
    const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const T = (s, x, y, sz, col, al = 'center', f = 'Press Start 2P') => { g.font = `${sz}px '${f}', monospace`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, Math.round(x), Math.round(y)); };
    const start = (beats) => { t0 = sec() + beats * BEAT; hits = new Set(); count = beats; };
    const notes = () => { const out = []; for (let b = bar; b < Math.min(NEED, bar + 2); b++) chart[b].forEach(([beat, d], j) => out.push({ id: `${b}:${j}`, b, d, t: t0 + (b - bar) * BAR + beat * BEAT })); return out; };
    const fail = (msg) => {
      if (failT) return;
      failT = sec(); api.mistake(msg); api.say(`From the top of bar ${bar + 1}! ${['Feel it.', 'SELL it.', 'With FACE.'][(R() * 3) | 0]}`);
      later(() => { failT = 0; start(2); }, 650);
    };
    const press = (lane) => {
      if (finished || failT) return;
      const now = sec(); if (now < t0 - WIN - 0.2) return;   // still counting in
      let best = null;
      for (const n of notes()) if (n.d === lane && !hits.has(n.id) && Math.abs(n.t - now) < WIN && (!best || Math.abs(n.t - now) < Math.abs(best.t - now))) best = n;
      if (!best) { fail('OFF-BEAT!'); return; }
      hits.add(best.id); pose = { lane, t: now };
      const perfect = Math.abs(best.t - now) < 0.07;
      pops.push({ s: perfect ? 'PERFECT!' : 'GOOD', col: perfect ? '#ffd84a' : '#9fe8e0', x: LX(lane), t: now });
      api.sfx.pop();
    };
    const offKey = api.onKey((e, down) => { if (!down || e.repeat) return; const i = DIRS.findIndex((d) => d.k === e.key); if (i >= 0) press(i); });
    const arrow = (x, y, rot, col, sz, outline = '#1c1828') => {
      const P = [[0, -1], [1, 0], [0.42, 0], [0.42, 1], [-0.42, 1], [-0.42, 0], [-1, 0]];
      g.save(); g.translate(x, y); g.rotate(rot);
      g.beginPath(); P.forEach(([a, b], i) => (i ? g.lineTo(a * sz, b * sz) : g.moveTo(a * sz, b * sz))); g.closePath();
      if (col) { g.fillStyle = col; g.fill(); } g.lineWidth = 4; g.strokeStyle = outline; g.stroke(); g.restore();
    };
    const step = () => {
      const now = sec();
      // metronome / count-in
      const beatNo = Math.floor((now - t0) / BEAT + 1e-6);
      if (beatNo !== lastBeat && !failT) { lastBeat = beatNo; api.sfx.step(); }
      if (failT) return;
      for (const n of notes()) if (n.b === bar && !hits.has(n.id) && now - n.t > WIN) { fail('MISSED IT!'); return; }
      if (now >= t0 + BAR - 0.05 && chart[bar].every((_, j) => hits.has(`${bar}:${j}`))) {
        bar++; t0 += BAR; api.progress(bar / NEED, { bar, chart }); api.sfx.clap();
        if (bar >= NEED) { finished = true; api.say('Jazz hands: achieved. We are SO not a brand. (Buy the tote bag.)'); later(() => api.done(), 500); return; }
        api.say(CHEER[(bar - 1) % CHEER.length]);
      }
    };
    const drawKid = (i, x, y, now) => {
      const recent = now - pose.t < 0.35, lane = recent ? pose.lane : -2;
      const bob = Math.round(Math.abs(Math.sin(((now - t0) / BEAT) * Math.PI)) * 6);
      const im = lane === 1 ? kidT[i] : kid[i], row = lane < 0 ? 0 : ROW[lane] < 0 ? 0 : ROW[lane];
      rect(x + 8, y + 128, 80, 8, 'rgba(0,0,0,.3)');
      if (im.complete && im.naturalWidth) g.drawImage(im, 0, (lane === 1 ? 0 : row * 32) + 10, 16, 22, x, y - bob, 96, 132);
      if (lane === 1) for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28 + now * 4; rect(x + 48 + Math.cos(a) * 64 - 3, y + 70 + Math.sin(a) * 50 - 3, 6, 6, k % 2 ? '#ffd84a' : '#fbf6ea'); }
    };
    const draw = () => {
      const now = sec();
      if (!finished) step();
      rect(0, 0, 640, 400, '#1c1828');
      for (let x = 0; x < 640; x += 32) { rect(x, 0, 32, 300, '#8e1c2c'); rect(x + 4, 0, 10, 300, '#b02a3c'); rect(x + 24, 0, 4, 300, '#6a1020'); }
      rect(0, 290, 640, 110, '#a8743a'); for (let y = 298; y < 400; y += 14) rect(0, y, 640, 2, '#8a5a2b');
      // spotlights on the kids
      g.globalAlpha = 0.18; g.fillStyle = '#fff8c0';
      [[96, 0], [544, 0]].forEach(([x]) => { g.beginPath(); g.moveTo(x - 20, 0); g.lineTo(x + 20, 0); g.lineTo(x + 80, 360); g.lineTo(x - 80, 360); g.fill(); });
      g.globalAlpha = 1;
      drawKid(0, 48, 200, now); drawKid(1, 496, 200, now);
      // lanes
      rect(204, TOP - 30, 232, 320, 'rgba(28,24,40,.82)');
      DIRS.forEach((d, i) => {
        rect(LX(i) - 1, TOP - 30, 2, 320, '#3a3254');
        const lit = now - pose.t < 0.15 && pose.lane === i;
        arrow(LX(i), HY, d.rot, lit ? d.c : null, 20, lit ? '#fbf6ea' : '#6a6080');
      });
      rect(204, HY - 2, 232, 4, 'rgba(255,248,192,.5)');
      if (!failT) for (const n of notes()) {
        if (hits.has(n.id)) continue;
        const y = HY - ((n.t - now) / FALL) * (HY - TOP);
        if (y < TOP - 24 || y > HY + 40) continue;
        arrow(LX(n.d), y, DIRS[n.d].rot, DIRS[n.d].c, 20);
      }
      // count-in "5, 6, 7, 8"
      if (!failT && now < t0) { const left = Math.ceil((t0 - now) / BEAT); T(String(9 - left), 320, 170, 40, '#ffd84a'); T(count === 4 ? 'AND...' : 'AGAIN!', 320, 120, 10, '#fbf6ea'); }
      if (failT) T('FROM THE TOP!', 320, 170, 14, '#ff6b6b');
      pops = pops.filter((p) => now - p.t < 0.6);
      for (const p of pops) T(p.s, p.x, HY - 40 - (now - p.t) * 60, 8, p.col);
      // bar pips
      rect(204, 8, 232, 26, '#1c1828'); T('BAR', 236, 21, 8, '#fbf6ea');
      for (let i = 0; i < NEED; i++) { rect(270 + i * 40, 12, 32, 18, i < bar ? '#7cf29b' : i === bar ? '#ffd84a' : '#4a3f5c'); }
      raf = requestAnimationFrame(draw);
    };
    c.__st = () => ({ bar, now: sec(), failT, notes: notes().filter((n) => !hits.has(n.id)), NEED });
    if (bar >= NEED) { finished = true; later(() => api.done(), 300); }
    else { start(4); api.say(bar ? `Picking up at bar ${bar + 1}. 5, 6, 7, 8!` : '5, 6, 7, 8! Arrows on the line. And SELL IT!'); }
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); timers.forEach(clearTimeout); offKey(); } };
  },
};
