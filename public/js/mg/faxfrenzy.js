// Paper Bros: "Fax Frenzy". Six numbered pages drift around the desk (someone put a fan next to the fax).
// Click them IN ORDER (or press the number key) to feed the fax. Only feed when its light is GREEN:
// feeding while it's still swallowing = JAM -> whack the machine (click it / SPACE) 3 times. Wrong page = buzz.
const N = 6, HITS = 3;
const LINES = ['Email is a fad, bro. Fax it. In ORDER.', 'Hear that screech? That is paper being FREE.', 'He sits two desks away. Fax is faster. Trust.', 'Paper is back, bro. Paper never left.'];
export default {
  id: 'faxfrenzy',
  mount(root, api) {
    const W = 320, H = 200;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;display:block;cursor:pointer';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random;
    let fed = Math.min(N, (api.saved && api.saved.fed) | 0), raf = 0, last = performance.now(), fin = false;
    let mode = 'ready', busyT0 = 0, busyEnd = 0, feeding = null, hits = 0, jamT = 0, cheer = 0, gustT = performance.now() + 2200, li = 0;
    const timers = []; const later = (f, ms) => timers.push(setTimeout(f, ms));
    // desk slots (3 x 2), pages get shuffled into them; a gust of the fan swaps two of them now and then
    const SLOTS = [[14, 44], [70, 40], [126, 50], [18, 132], [74, 126], [130, 138]];
    const free = SLOTS.map((_, i) => i).sort(() => R() - 0.5);
    const pages = [];
    for (let n = fed + 1; n <= N; n++) { const s = free.pop(); pages.push({ n, slot: s, x: SLOTS[s][0], y: SLOTS[s][1] - 40, ph: R() * 6, wig: 0, crum: false }); }
    const bro = new Image(); bro.src = '/assets/chars16/paperbros.png';
    const broT = new Image(); broT.src = '/assets/chars16/paperbros_talk.png';
    api.say(fed ? 'Where were we. Page ' + (fed + 1) + '. Bro.' : LINES[0]);

    const MX = 192, MY = 92, PW = 30, PH = 38;
    const save = () => api.progress(fed / N, { fed });
    const pageAt = (x, y) => { for (let i = pages.length - 1; i >= 0; i--) { const p = pages[i]; if (x >= p.x && x < p.x + PW && y >= p.y && y < p.y + PH) return p; } return null; };
    const onMachine = (x, y) => x >= MX && x < MX + 120 && y >= MY - 10 && y < MY + 80;
    const feed = (p, now) => {
      if (fin) return;
      if (mode === 'jam') { p.wig = now; api.say('Machine first, bro. WHACK it.'); return; }
      const want = fed + 1 + (mode === 'busy' ? 1 : 0);
      if (p.n !== want) { p.wig = now; api.mistake(`PAGE ${p.n}?? NEED ${mode === 'busy' ? fed + 1 : want}`); api.say(`Page ${p.n} before ${fed + 1}? That's how EMAILS work. Disgusting.`); return; }
      if (mode === 'busy') {   // too fast: jam. The page in the machine comes back out crumpled.
        mode = 'jam'; hits = HITS; jamT = now; api.mistake('JAM!'); api.sfx.alert();
        api.say("It's not jammed. It's THINKING. Whack it.");
        if (feeding) { const q = feeding.p, used = new Set(pages.map((p) => p.slot)); q.slot = SLOTS.findIndex((_, i) => !used.has(i)); q.crum = true; q.x = MX + 26; q.y = MY - 30; pages.push(q); feeding = null; }
        return;
      }
      pages.splice(pages.indexOf(p), 1);
      feeding = { p, fx: p.x, fy: p.y, t0: now };
      mode = 'busy'; busyT0 = now; busyEnd = now + 250 + 600 + R() * 650; api.sfx.step();
    };
    const whack = (now) => {
      if (mode !== 'jam' || fin) return;
      hits--; api.sfx.bonk(); jamT = now;
      if (hits <= 0) { mode = 'ready'; api.sfx.twinkle(); api.say('See? Fixed. Paper respects violence.'); }
    };
    const click = (e) => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height, now = performance.now();
      const p = pageAt(x, y);
      if (p) return feed(p, now);
      if (onMachine(x, y)) whack(now);
    };
    c.addEventListener('mousedown', click);
    const offKey = api.onKey((e, down) => {
      if (!down || e.repeat) return; const now = performance.now();
      if (e.key === ' ' || e.key === 'Enter') return whack(now);
      if (e.key >= '1' && e.key <= String(N)) { const p = pages.find((q) => q.n === +e.key); if (p) feed(p, now); }
    });

    const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const T = (s, x, y, sz, col, al = 'center') => { g.font = `${sz}px 'Press Start 2P'`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'top'; g.fillText(s, Math.round(x), Math.round(y)); };
    const drawPage = (p, x, y, clipH = PH) => {
      x = Math.round(x); y = Math.round(y);
      g.save(); g.beginPath(); g.rect(x - 2, y - 2, PW + 6, clipH + 2); g.clip();
      px(x + 2, y + 2, PW, PH, 'rgba(0,0,0,.25)');
      px(x, y, PW, PH, '#1c1828'); px(x + 1, y + 1, PW - 2, PH - 2, p.crum ? '#e8dfc6' : '#fbf6ea');
      px(x + PW - 7, y + 1, 6, 6, '#d8ccb4'); px(x + PW - 7, y + 6, 6, 1, '#1c1828'); px(x + PW - 2, y + 1, 1, 6, '#1c1828');   // dog-ear
      for (let k = 0; k < 3; k++) px(x + 4, y + 27 + k * 3, PW - 8 - (k % 2) * 6, 1, '#c8c0ac');
      T(String(p.n), x + PW / 2 + 1, y + 6, 16, '#1c1828');
      if (p.crum) { g.strokeStyle = '#a89a78'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 2, y + 10); g.lineTo(x + 12, y + 18); g.lineTo(x + 6, y + 30); g.moveTo(x + 28, y + 14); g.lineTo(x + 18, y + 24); g.lineTo(x + 26, y + 34); g.stroke(); }
      g.restore();
    };
    const sprite = (im, x, y, s, flip) => { if (!im.complete || !im.naturalWidth) return; g.save(); if (flip) { g.translate(x + 16 * s, 0); g.scale(-1, 1); x = 0; } g.drawImage(im, 0, 0, 16, 32, Math.round(x), Math.round(y), 16 * s, 32 * s); g.restore(); };
    const fan = (now) => {
      const fx = 168, fy = 30, spin = now / 40;
      px(fx - 2, fy + 14, 4, 16, '#4a3f5c'); px(fx - 8, fy + 30, 16, 4, '#4a3f5c');
      g.fillStyle = '#1c1828'; g.beginPath(); g.arc(fx, fy + 6, 12, 0, 7); g.fill(); g.fillStyle = '#9fe8e0'; g.beginPath(); g.arc(fx, fy + 6, 10, 0, 7); g.fill();
      g.fillStyle = '#40b8b4'; for (let k = 0; k < 3; k++) { const a = spin + k * 2.1; g.beginPath(); g.moveTo(fx, fy + 6); g.arc(fx, fy + 6, 9, a, a + 0.8); g.fill(); }
      px(fx - 1, fy + 5, 3, 3, '#1c1828');
      for (let k = 0; k < 3; k++) { const o = ((now / 6 + k * 40) % 120); px(fx - 16 - o, fy + k * 8, 8 + (k % 2) * 4, 1, 'rgba(255,255,255,.35)'); }   // wind
    };
    const machine = (now) => {
      const jam = mode === 'jam', shake = jam && now - jamT < 200 ? Math.round(Math.sin(now / 15) * 2) : 0, x = MX + shake, y = MY;
      // table
      px(MX - 6, y + 62, 132, 6, '#5a3a20'); px(MX, y + 68, 6, 40, '#5a3a20'); px(MX + 112, y + 68, 6, 40, '#5a3a20');
      // input tray (back) + body
      px(x + 18, y - 14, 84, 18, '#1c1828'); px(x + 20, y - 12, 80, 16, '#c9c3d8');
      px(x, y, 120, 64, '#1c1828'); px(x + 2, y + 2, 116, 60, '#e8dfc6'); px(x + 2, y + 2, 116, 4, '#fbf6ea');
      px(x + 16, y + 2, 88, 6, '#1c1828');   // feed slot
      // LCD
      px(x + 8, y + 14, 70, 22, '#1c1828'); px(x + 10, y + 16, 66, 18, jam ? '#ff9b9b' : '#9fe8a8');
      T(jam ? 'JAM!' : mode === 'busy' ? 'SENDING' : 'READY', x + 43, y + 18, 6, '#1c1828');
      T('TO: BRO', x + 43, y + 26, 6, '#1c1828');
      // the light: GREEN = feed me, YELLOW = swallowing, RED = jammed
      const lc = jam ? (Math.floor(now / 150) % 2 ? '#ff6b6b' : '#7a2020') : mode === 'busy' ? (Math.floor(now / 120) % 2 ? '#ffd84a' : '#a08010') : '#7cf29b';
      px(x + 84, y + 12, 26, 26, '#1c1828'); px(x + 86, y + 14, 22, 22, lc); px(x + 88, y + 16, 6, 4, 'rgba(255,255,255,.6)');
      if (mode === 'ready' && !fin) { g.strokeStyle = 'rgba(124,242,155,.5)'; g.lineWidth = 2; g.beginPath(); g.arc(x + 97, y + 25, 15 + (now / 60) % 6, 0, 7); g.stroke(); }
      // keypad + handset
      for (let k = 0; k < 6; k++) px(x + 10 + (k % 3) * 10, y + 42 + ((k / 3) | 0) * 8, 7, 5, '#4a3f5c');
      px(x + 48, y + 42, 62, 14, '#1c1828'); px(x + 50, y + 44, 58, 10, '#4a3f5c');
      // output: the curly thermal paper coming out the front while sending
      if (mode === 'busy') { const k = Math.min(1, (now - busyT0) / (busyEnd - busyT0)); px(x + 26, y + 58, 50, 4 + k * 12, '#fbf6ea'); px(x + 26, y + 58, 50, 1, '#1c1828'); }
      if (jam) for (let k = 0; k < 3; k++) { const t = ((now / 700 + k / 3) % 1); g.fillStyle = `rgba(80,70,90,${0.7 - t * 0.7})`; g.beginPath(); g.arc(x + 30 + k * 26 + Math.sin(now / 200 + k) * 4, y - 14 - t * 26, 5 + t * 8, 0, 7); g.fill(); }
      if (jam) { for (let k = 0; k < HITS; k++) px(x + 34 + k * 18, y + 74, 12, 12, k < HITS - hits ? '#7cf29b' : '#ff6b6b'); T('WHACK IT!', x + 60, y - 30 + Math.round(Math.sin(now / 90) * 2), 8, '#ff6b6b'); }
    };
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      // office wall + desk
      px(0, 0, W, H, '#3a3150'); for (let i = 0; i < W; i += 20) px(i, 0, 10, H, '#3e3556');
      px(4, 22, 178, 172, '#1c1828'); px(6, 24, 174, 168, '#a8743c'); for (let i = 0; i < 6; i++) px(6, 40 + i * 26, 174, 1, '#96652e');
      // the bros, behind the fax machine
      const talk = cheer > now;
      sprite(talk ? broT : bro, MX + 14, MY - 72, 2, false);
      sprite(Math.floor(now / 200) % 2 && talk ? broT : bro, MX + 74, MY - 72, 2, true);
      if (talk) { T('PAPER!', MX + 60, MY - 70, 8, '#ffd84a'); }
      machine(now);
      fan(now);
      // fan gusts: two pages swap spots
      if (!fin && now > gustT && pages.length > 1) {
        gustT = now + 1800 + R() * 1400;
        const a = pages[(R() * pages.length) | 0], used = new Set(pages.map((p) => p.slot)), open = SLOTS.map((_, i) => i).filter((i) => !used.has(i));
        if (open.length && R() < 0.5) a.slot = open[(R() * open.length) | 0];
        else { const b = pages.find((p) => p !== a); const t = a.slot; a.slot = b.slot; b.slot = t; }
        api.sfx.step();
      }
      for (const p of pages) {   // drift toward the slot + wobble in the breeze
        const tx = SLOTS[p.slot][0] + Math.sin(now / 500 + p.ph) * 4, ty = SLOTS[p.slot][1] + Math.cos(now / 650 + p.ph) * 3;
        const k = 1 - Math.pow(0.02, dt); p.x += (tx - p.x) * k; p.y += (ty - p.y) * k;
        const wig = p.wig && now - p.wig < 300 ? Math.sin((now - p.wig) / 25) * 3 : 0;
        drawPage(p, p.x + wig, p.y);
      }
      // the page going in: flies to the slot, then gets swallowed
      if (feeding) {
        const t = (now - feeding.t0) / 250;
        if (t < 1) drawPage(feeding.p, feeding.fx + (MX + 45 - feeding.fx) * t, feeding.fy + (MY - 36 - feeding.fy) * t);
        else { const k = Math.min(1, (now - busyT0 - 250) / (busyEnd - busyT0 - 250)); drawPage(feeding.p, MX + 45, MY - 36 + k * 38, Math.max(0, PH - 2 - k * 38)); }
      }
      if (mode === 'busy' && now >= busyEnd) {
        feeding = null; mode = 'ready'; fed++; save(); api.sfx.pop(); cheer = now + 600;
        if (fed >= N) { fin = true; api.say("Sent. He'll print it and fax it back. Synergy."); later(() => api.done(), 600); }
        else if (fed % 2 === 0) api.say(LINES[(++li) % LINES.length]);
      }
      // order strip
      T('SEND IN ORDER:', 6, 6, 6, '#f4ecd8', 'left');
      for (let i = 1; i <= N; i++) { const x = 92 + (i - 1) * 15, done = i <= fed, nx = i === fed + 1; px(x, 3, 13, 13, nx ? '#ffd84a' : '#1c1828'); px(x + 1, 4, 11, 11, done ? '#7cf29b' : '#fbf6ea'); T(String(i), x + 7, 6, 8, '#1c1828'); }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    c.__st = () => ({ fed, mode, pages: pages.map((p) => ({ n: p.n, slot: p.slot, x: p.x + PW / 2, y: p.y + PH / 2 })), MX, MY });
    return { destroy() { cancelAnimationFrame(raf); timers.forEach(clearTimeout); c.removeEventListener('mousedown', click); offKey(); } };
  },
};
