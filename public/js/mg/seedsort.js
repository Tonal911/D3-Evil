// Seed Guy: "Sort the Regulated Seeds". A seed falls, wearing a coloured regional tag. Steer it (LEFT/RIGHT, DOWN to drop)
// or click a bin, into the bin of the same colour. Grey "???" seeds are unregulated: they go in Seed Guy's personal sack.
// Wrong bin = the seed bounces back up (costs time). 8 seeds.
const REG = [
  { n: 'BC', t: 'BC', c: '#7cf29b', d: '#2e9e4a' },
  { n: 'PRAIRIES', t: 'PR', c: '#ffd84a', d: '#c09a10' },
  { n: 'ONTARIO', t: 'ON', c: '#f45f8c', d: '#a8325d' },
  { n: 'QUEBEC', t: 'QC', c: '#6e9ef0', d: '#2e5cc8' },
  { n: 'MINE', t: '???', c: '#b8b0c8', d: '#6a6480' },
];
const KINDS = [['#3a3442', '#e8e0cc'], ['#8a4a2b', '#c87a4a'], ['#e0a820', '#fff3a0'], ['#d8cc9c', '#fbf6ea']];
const SEED = ['...kk...', '..kddk..', '.kdwddk.', '.kdwddk.', 'kddwdddk', 'kddwdddk', 'kddwdddk', '.kdwddk.', '.kddddk.', '..kkkk..'];
const NEED = 8, TOPY = 150;
const WRONG = ['That is a {A} seed in {B}. That is a FEDERAL matter.', '{B}?! {A} seeds do not even speak {B}.', 'Wrong bin. Now I have to fill out form {B}-7.'];
const GOOD = ['Regulated. Beautifully.', 'Seeds. Regulated, unregulated, it is a spectrum.', 'Every seed has a home. Some homes are my pocket.'];
export default {
  id: 'seedsort',
  mount(root, api) {
    const W = 320, H = 200;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;display:block;cursor:pointer';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random;
    let n = Math.min(NEED, (api.saved && api.saved.n) | 0), raf = 0, last = performance.now(), fin = false, seed = null, pops = [], gulp = -1, gulpT = 0, li = 0, wait = performance.now() + 250;
    const timers = []; const later = (f, ms) => timers.push(setTimeout(f, ms));
    const guy = new Image(); guy.src = '/assets/chars16/seedguy.png';
    const guyT = new Image(); guyT.src = '/assets/chars16/seedguy_talk.png';
    let talkUntil = 0; const say = (t) => { api.say(t); talkUntil = performance.now() + 1000; };
    const lx = (i) => 32 + i * 64;
    // a fair bag: every region shows up, plus 2 unregulated "???" seeds
    let bag = [];
    const nextReg = () => { if (!bag.length) bag = [0, 1, 2, 3, 0, 1, 2, 3, 4, 4].sort(() => R() - 0.5); return bag.pop(); };
    const spawn = () => {
      const reg = nextReg(); let lane = (R() * 5) | 0; if (lane === reg && R() < 0.75) lane = (lane + 1 + ((R() * 4) | 0)) % 5;
      seed = { reg, lane, x: lx(lane), y: 14, kind: (R() * 4) | 0, fast: false, vy: 0 };
    };
    say(n ? 'More seeds came in. Nobody knows from where.' : 'Seeds. Regulated, unregulated, it is a spectrum. SORT them.');
    const steer = (d) => { if (seed && !fin) seed.lane = Math.max(0, Math.min(4, seed.lane + d)); };
    const offKey = api.onKey((e, down) => {
      if (!down || !seed || fin) return;
      if (e.key === 'ArrowLeft') steer(-1); else if (e.key === 'ArrowRight') steer(1);
      else if (e.key === 'ArrowDown' || e.key === ' ' || e.key === 'Enter') seed.fast = true;
    });
    const click = (e) => {
      if (!seed || fin) return;
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width;
      seed.lane = Math.max(0, Math.min(4, Math.floor(x / 64))); seed.fast = true;
    };
    c.addEventListener('mousedown', click);
    const land = (now) => {
      const s = seed, lane = s.lane;
      if (lane === s.reg) {
        seed = null; n++; gulp = lane; gulpT = now; api.sfx.pop(); api.progress(n / NEED, { n });
        pops.push({ x: lx(lane), y: TOPY, t: now, c: REG[lane].c });
        if (n >= NEED) { fin = true; say('All regulated. Except the ones in my pocket. Those are a spectrum.'); later(() => api.done(), 650); return; }
        if (lane === 4) say(['Unregulated. Into the sack. For research.', 'Nobody saw that. That seed does not exist.'][li++ % 2]);
        else if (n % 3 === 0) say(GOOD[li++ % GOOD.length]);
        wait = now + 120;
      } else {
        api.mistake(lane === 4 ? 'NOT YOURS, SEED GUY' : 'WRONG REGION');
        const A = s.reg === 4 ? 'UNREGULATED' : REG[s.reg].n, B = lane === 4 ? 'my sack' : REG[lane].n;
        say(lane === 4 ? 'No no. That one is REGULATED. I cannot touch it. Legally.' : WRONG[(li++) % WRONG.length].replaceAll('{A}', A).replaceAll('{B}', B));
        s.y = TOPY - 4; s.vy = -300; s.fast = false; s.bounce = true;
      }
    };
    const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const T = (s, x, y, sz, col, al = 'center') => { g.font = `${sz}px 'Press Start 2P'`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'top'; g.fillText(s, Math.round(x), Math.round(y)); };
    const drawSeed = (s, now) => {
      const sc = 3, x = Math.round(s.x - 12), y = Math.round(s.y - 30), pal = { k: '#1c1828', d: KINDS[s.kind][0], w: KINDS[s.kind][1] };
      SEED.forEach((row, j) => { for (let i = 0; i < 8; i++) if (row[i] !== '.') px(x + i * sc, y + j * sc, sc, sc, pal[row[i]]); });
      // the tag, on a string
      const rg = REG[s.reg], tx = s.x > 240 ? x - 30 : x + 26, ty = y - 4, sway = Math.round(Math.sin(now / 160) * 2);
      g.strokeStyle = '#1c1828'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + (s.x > 240 ? 8 : 14), y + 2); g.lineTo(tx + sway + (s.x > 240 ? 26 : 0), ty + 6); g.stroke();
      px(tx + sway, ty, 28, 16, '#1c1828'); px(tx + 1 + sway, ty + 1, 26, 14, rg.c); px(tx + 3 + sway, ty + 6, 3, 3, '#1c1828');
      T(rg.t, tx + 17 + sway, ty + 5, rg.t.length > 2 ? 6 : 8, '#1c1828');
      if (s.reg === 4) for (let k = 0; k < 3; k++) { const a = now / 300 + k * 2.1; px(s.x + Math.cos(a) * 22, s.y - 15 + Math.sin(a) * 18, 2, 2, ['#ffd84a', '#f45f8c', '#9fe8e0'][k]); }
    };
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      // regulatory office wall: lane stripes
      px(0, 0, W, H, '#2a3a2e');
      for (let i = 0; i < 5; i++) { px(i * 64, 0, 64, TOPY, i % 2 ? '#2e4232' : '#2a3a2e'); px(i * 64 + 31, 0, 2, TOPY, 'rgba(255,255,255,.04)'); }
      for (let i = 0; i < NEED; i++) px(4 + i * 10, 4, 8, 8, i < n ? '#c08a3a' : '#4a5a4c');
      px(180, 6, 134, 16, '#1c1828'); px(182, 8, 130, 12, '#f4ecd8'); T('SEED REGULATION', 247, 11, 5, '#2e6a3a');
      // bins
      for (let i = 0; i < 5; i++) {
        const rg = REG[i], x = i * 64 + 4, hop = gulp === i && now - gulpT < 200 ? -3 : 0, y = TOPY + hop;
        if (i === 4) {   // Seed Guy and his sack
          const tk = talkUntil > now && Math.floor(now / 140) % 2;
          if (guy.complete && guy.naturalWidth) g.drawImage(tk ? guyT : guy, 0, 0, 16, 32, x + 12, y - 58, 32, 64);
          px(x + 2, y + 8, 56, 40, '#1c1828'); px(x + 4, y + 10, 52, 36, '#a8865a'); px(x + 4, y + 10, 52, 4, '#c8a676');
          px(x - 1, y + 6, 62, 6, '#1c1828'); px(x + 1, y + 7, 58, 4, '#8a6a40');
          T('MINE', x + 30, y + 22, 8, '#1c1828'); T('???', x + 30, y + 33, 6, '#4a3a20');
          continue;
        }
        px(x, y, 56, 48, '#1c1828'); px(x + 2, y + 2, 52, 44, rg.c); px(x + 2, y + 2, 52, 5, rg.d); px(x - 2, y, 60, 6, '#1c1828');
        px(x + 6, y + 14, 44, 16, '#fbf6ea'); T(rg.n, x + 28, y + 19, rg.n.length > 6 ? 5 : 6, '#1c1828');
        T(rg.t, x + 28, y + 34, 8, rg.d);
      }
      // the seed
      if (!seed && !fin && now > wait) spawn();
      if (seed && !fin) {
        const s = seed, tx = lx(s.lane);
        s.x += (tx - s.x) * (1 - Math.pow(0.00001, dt));
        if (s.bounce) { s.vy += 700 * dt; s.y += s.vy * dt; if (s.vy > 0) s.bounce = false; }
        else s.y += (s.fast ? 340 : 46 + n * 7) * dt;
        if (!s.bounce && s.y >= TOPY && Math.abs(s.x - tx) < 6) land(now);
        else if (s.y >= TOPY) s.y = TOPY;
      }
      if (seed) {
        if (!fin) { const s = seed; g.strokeStyle = 'rgba(255,255,255,.12)'; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(lx(s.lane), s.y + 2); g.lineTo(lx(s.lane), TOPY); g.stroke(); g.setLineDash([]); }
        drawSeed(seed, now);
      }
      for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i], k = (now - p.t) / 400; if (k > 1) { pops.splice(i, 1); continue; } g.strokeStyle = p.c; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, 6 + k * 24, 0, 7); g.stroke(); }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    c.__st = () => ({ n, seed: seed && { reg: seed.reg, lane: seed.lane, y: seed.y, bounce: !!seed.bounce } });
    return { destroy() { cancelAnimationFrame(raf); timers.forEach(clearTimeout); c.removeEventListener('mousedown', click); offKey(); } };
  },
};
