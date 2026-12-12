// Back2Work: "Gig Rush".
// A laid-off expert (real staff sprite) now works 3 gig apps at once: DELIVERY, DOG WALK, RIDESHARE.
// Each lane gets an order: first it's PREPPING (grey bar fills: hands off!), then it turns GREEN "GO!" with a draining timer.
// Press that lane's arrow (LEFT / DOWN / RIGHT, or 1-3, or click) while it's green. Too early = mistake. Too late = 1-star review.
// 9 gigs. Juggling the three timers is the game.
const LANES = [
  { n: 'DELIVERY', c: '#f45f8c', d: '#a8325d', prep: 'COOKING', key: 'ArrowLeft', cap: '<' },
  { n: 'DOG WALK', c: '#ffd84a', d: '#c09a10', prep: 'SNIFFING', key: 'ArrowDown', cap: 'v' },
  { n: 'RIDESHARE', c: '#6e9ef0', d: '#2e5cc8', prep: 'ARRIVING', key: 'ArrowRight', cap: '>' },
];
const EX = ['EX-SURGEON', 'EX-ARCHITECT', 'EX-PROFESSOR', 'EX-PILOT', 'EX-JUDGE'];
const PAY = ['+$2.14', '+$0.80', '+EXPOSURE', '+$1.03', '+$3.50', '+1 BADGE', '+$0.12'];
const PAL = { k: '#1c1828', w: '#fbf6ea', b: '#c9853a', B: '#8a5a2b', y: '#ffd84a', r: '#d23c3c', g: '#2e9e4a', G: '#9a9aa8', p: '#ffb0c8', c: '#6e9ef0', C: '#2e5cc8', t: '#9fe8e0' };
const ART = {
  bag: ['...kkkkkkkk...', '..kBBBBBBBBk..', '..kbbbbbbbbk..', '.kkkkkkkkkkkk.', '.kbbbbbbbbbbk.', '.kbbkkkkkkbbk.', '.kbkyyyyyykbk.', '.kbkrrrrrrkbk.', '.kbkggggggkbk.', '.kbkyyyyyykbk.', '.kbbkkkkkkbbk.', '.kbbbbbbbbbbk.', '.kkkkkkkkkkkk.'],
  dog: ['.kk.............', 'kBBkk.........k.', 'kBbbbk.......kbk', '.kbkbbk......kbk', 'kkbbbrrkkkkkkbk.', 'kwwbbrrbbbbbbbk.', '.kkkbbbbbbbbbbk.', '...kbbbbbbbbbbk.', '...kbkk....kkbk.', '...kbk......kbk.', '...kkk......kkk.'],
  car: ['....kkkkkk....', '...kcccccck...', '..kcttcttcck..', '.kkkkkkkkkkkk.', 'kcccccccccccck', 'kyccccccccccyk', 'kkkkkkkkkkkkkk', '.kGGk....kGGk.', '..kk......kk..'],
};
const STAR = ['....k....', '...kyk...', 'kkkyyykkk', 'kyyyyyyyk', '.kyyyyyk.', '..kyyyk..', '.kyykyyk.', 'kyk...kyk', 'kk.....kk'];
const STAFF = ['staffA', 'staffB', 'staffC', 'staffD'];
export default {
  id: 'gigrush',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 400; c.style.cssText = 'width:640px;height:400px;display:block;cursor:pointer';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random, sv = api.saved || {};
    const NEED = 9;
    const who = sv.who !== undefined ? sv.who : (R() * 4) | 0, pax = (who + 1 + ((R() * 3) | 0)) % 4;
    let got = sv.got | 0, finished = false, raf = 0, last = performance.now(), stars = 5, wx = 320, face = 0, floats = [];
    const timers = []; const later = (f, ms) => timers.push(setTimeout(f, ms));
    const load = (s) => { const i = new Image(); i.src = `/assets/chars16/${s}.png`; return i; };
    const me = load(STAFF[who]), meTalk = load(STAFF[who] + '_talk'), rider = load(STAFF[pax]);
    const ex = EX[who % EX.length];
    // per-lane order state
    const lanes = LANES.map((L, i) => ({ s: 'idle', t: 0, dur: 0.3 + i * 0.75, flash: 0 }));
    const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const T = (s, x, y, sz, col, al = 'center', f = 'Press Start 2P') => { g.font = `${sz}px '${f}', monospace`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, Math.round(x), Math.round(y)); };
    const grid = (rows, x, y, s) => rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') rect(x + i * s, y + j * s, s, s, PAL[r[i]]); });
    const spr = (im, col, row, x, y, s) => { if (im.complete && im.naturalWidth) g.drawImage(im, col * 16, row * 32 + 10, 16, 22, Math.round(x), Math.round(y), 16 * s, 22 * s); };
    const LX = (i) => 20 + i * 206, LW = 188;
    const readyDur = () => 2.1 - Math.min(0.5, got * 0.06);
    const next = (L, gap) => { L.s = 'idle'; L.t = 0; L.dur = gap; };
    const tap = (i) => {
      if (finished || i < 0 || i > 2) return;
      const L = lanes[i], now = performance.now();
      if (L.s === 'idle') return;
      if (L.s === 'prep') { L.flash = now; L.t = Math.max(0, L.t - 0.35); api.mistake(['FOOD IS RAW', 'DOG NOT DONE', 'NO RIDER YET'][i]); api.say('Patience is a soft skill. Soft skills are not billable.'); return; }
      // ready: served!
      got++; api.sfx.pop(); wx = wx; face = i; floats.push({ x: LX(i) + LW / 2 + (i === 2 ? -80 : 80), t: now, s: PAY[(got + i) % PAY.length] });
      api.progress(got / NEED, { got, who });
      next(L, 0.35 + R() * 0.9);
      if (got === 3) api.say("Three apps, zero benefits. That's called freedom.");
      if (got === 6) api.say('Your 30 years of expertise, finally monetized at $2.14.');
      if (got >= NEED) { finished = true; api.say('Gig economy: conquered. Retirement: postponed. Forever.'); later(() => api.done(), 500); }
    };
    const click = (e) => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) * 640 / r.width;
      for (let i = 0; i < 3; i++) if (x >= LX(i) - 8 && x < LX(i) + LW + 8) tap(i);
    };
    c.addEventListener('mousedown', click);
    const offKey = api.onKey((e, down) => {
      if (!down || e.repeat) return;
      const k = e.key, i = LANES.findIndex((L) => L.key === k);
      if (i >= 0) return tap(i);
      if (['1', '2', '3'].includes(k)) return tap(+k - 1);
      const j = ['j', 'k', 'l'].indexOf(k.toLowerCase()); if (j >= 0) tap(j);
    });
    const step = (dt, now) => {
      for (let i = 0; i < 3; i++) {
        const L = lanes[i]; L.t += dt;
        if (L.t < L.dur) continue;
        if (L.s === 'idle') { L.s = 'prep'; L.t = 0; L.dur = 0.9 + R() * 1.1; }
        else if (L.s === 'prep') { L.s = 'ready'; L.t = 0; L.dur = readyDur(); api.sfx.step(); }
        else if (L.s === 'ready') {
          stars = Math.max(1, stars - 1); L.flash = now; api.mistake('1-STAR REVIEW');
          api.say(['One star. The algorithm has noticed you.', 'Customer says: "smelled like experience".', 'The dog left you a review. One paw.'][i]);
          next(L, 0.5);
        }
      }
      // the worker dashes to whichever lane he last served
      const tx = LX(face) + LW / 2 - 24, d = tx - wx;
      wx += Math.sign(d) * Math.min(Math.abs(d), 900 * dt);
    };
    const drawLane = (i, now) => {
      const L = lanes[i], A = LANES[i], x = LX(i), y = 44, h = 222;
      const ready = L.s === 'ready', pulse = ready && Math.sin(now / 80) > 0, bad = now - L.flash < 400;
      rect(x - 4, y - 4, LW + 8, h + 8, ready ? (pulse ? '#7cf29b' : '#2e9e4a') : '#1c1828');
      rect(x, y, LW, h, bad ? '#ff6b6b' : '#fbf6ea');
      rect(x, y, LW, 30, A.c); T(A.n, x + LW / 2 - 14, y + 16, 10, '#1c1828');
      { const kx = x + LW - 30, ky = y + 3; rect(kx, ky, 26, 24, '#1c1828'); rect(kx + 2, ky + 2, 22, 20, ready ? '#7cf29b' : '#fbf6ea');
        const mx = kx + 13, my = ky + 12; g.fillStyle = '#1c1828'; g.beginPath();
        if (i === 0) { g.moveTo(mx - 6, my); g.lineTo(mx + 5, my - 7); g.lineTo(mx + 5, my + 7); }
        if (i === 1) { g.moveTo(mx - 7, my - 5); g.lineTo(mx + 7, my - 5); g.lineTo(mx, my + 6); }
        if (i === 2) { g.moveTo(mx + 6, my); g.lineTo(mx - 5, my - 7); g.lineTo(mx - 5, my + 7); }
        g.fill(); }
      const cx = x + LW / 2;
      if (L.s === 'idle') {
        T('waiting for', cx, y + 100, 22, '#9a9aa8', 'center', 'VT323'); T('a gig...', cx, y + 120, 22, '#9a9aa8', 'center', 'VT323');
      } else {
        const by = y + 46 + (ready ? Math.round(Math.sin(now / 90) * 3) : 0);
        if (!ready) g.globalAlpha = 0.45;
        if (i === 0) grid(ART.bag, cx - 35, by + 4, 5);
        if (i === 1) { grid(ART.dog, cx - 40, by + 14, 5); }
        if (i === 2) { grid(ART.car, cx - 56, by + 30, 5); spr(rider, 0, 0, cx + 24, by + 8, 3); }
        g.globalAlpha = 1;
        if (ready) {
          rect(x + 14, y + 150, LW - 28, 30, '#2e9e4a'); T('GO!', cx, y + 166, 14, '#fbf6ea');
          const left = 1 - L.t / L.dur;
          rect(x + 14, y + 188, LW - 28, 16, '#1c1828'); rect(x + 16, y + 190, Math.round((LW - 32) * left), 12, left < 0.35 ? '#ff6b6b' : '#7cf29b');
        } else {
          T(A.prep, cx, y + 166, 10, '#6a6478');
          const k = L.t / L.dur;
          rect(x + 14, y + 188, LW - 28, 16, '#1c1828'); rect(x + 16, y + 190, Math.round((LW - 32) * k), 12, '#9a9aa8');
        }
      }
    };
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!finished) step(dt, now);
      rect(0, 0, 640, 400, '#2b2340');
      // header strip: gig counter + rating
      for (let i = 0; i < NEED; i++) { rect(20 + i * 20, 12, 16, 16, '#1c1828'); rect(22 + i * 20, 14, 12, 12, i < got ? '#7cf29b' : '#4a3f5c'); }
      for (let i = 0; i < 5; i++) { if (i >= stars) g.globalAlpha = 0.25; grid(STAR, 462 + i * 32, 10, 2); g.globalAlpha = 1; }
      T('RATING', 420, 22, 8, '#fbf6ea');
      for (let i = 0; i < 3; i++) drawLane(i, now);
      // street + the worker
      rect(0, 286, 640, 114, '#3a3254'); for (let x = 0; x < 640; x += 40) rect(x, 340, 22, 4, '#6a6080');
      const tx = LX(face) + LW / 2 - 24, moving = Math.abs(tx - wx) > 1;
      const row = moving ? (tx > wx ? 2 : 1) : 0, col = moving ? 1 + (((now / 70) | 0) % 4) : 0;
      const justServed = floats.length && now - floats[floats.length - 1].t < 400;
      if (justServed && !moving) spr(meTalk, 0, 0, wx - 8, 300, 4); else spr(me, col, row, wx - 8, 300, 4);
      rect(wx - 12, 284, 72, 12, '#1c1828'); T(ex, wx + 24, 290, 6, '#ffd84a');
      floats = floats.filter((f) => now - f.t < 900);
      for (const f of floats) { const k = (now - f.t) / 900; T(f.s, f.x, 318 - k * 30, 10, '#7cf29b'); }
      raf = requestAnimationFrame(draw);
    };
    c.__st = () => ({ got, lanes: lanes.map((L) => L.s), NEED });
    if (got >= NEED) { finished = true; later(() => api.done(), 300); }
    else api.say("You're not unemployed. You're a portfolio of side hustles. Go.");
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); timers.forEach(clearTimeout); offKey(); c.removeEventListener('mousedown', click); } };
  },
};
