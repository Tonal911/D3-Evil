// Womanhood Inc.: "Networking Brunch Seating".
// One long brunch table, 6 seats. The founder already sits at the head (left end). Every guest wears a HELLO sticker with
// two icons. Neighbours must share an icon, like dominoes: the founder's icon -> the guest whose sticker has it -> her other icon -> ...
// Drag guests from the line onto the seats. Wrong seat = she storms back to the line ("NO SYNERGY").
const ICONS = ['mimosa', 'crystal', 'candle', 'coin', 'avocado', 'paw', 'lipstick', 'laptop'];
const GUESTS = ['womanyoung', 'coffeegirl', 'assistant', 'dogmom', 'plasticgirl', 'staffC', 'potato', 'chickenmag'];
const SAY = {
  start: 'Networking brunch! Neighbours MUST synergize. Match the stickers.',
  good: ['Look at them synergizing. Gorgeous.', 'Avocado people find each other. Science.', 'That is a power pairing. Write it down.', 'She will pitch her over the eggs. Perfect.'],
  bad: ['NO. They have nothing in common. They\'ll talk about the WEATHER.', 'They would have to make small talk. Unacceptable.', 'Zero synergy. I felt it from here.'],
  done: 'Perfect. Nobody eats. Everyone networks.',
};
export default {
  id: 'brunchseats',
  mount(root, api) {
    const W = 320, H = 200, N = 5;
    const c = document.createElement('canvas'); c.width = W; c.height = H; c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;cursor:grab';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = Math.random, sv = api.saved || {};
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const setup = sv.icons ? sv : (() => {
      const icons = shuffle(ICONS.slice()).slice(0, N + 1), who = shuffle(GUESTS.slice()).slice(0, N);
      return { icons, who, order: shuffle([...Array(N).keys()]), placed: [] };
    })();
    const { icons, who, order } = setup; const placed = new Set(setup.placed || []);
    // guest k (0..4) belongs in seat k+1 and wears [icons[k], icons[k+1]]; the founder (seat 0) wears [-, icons[0]]
    const SEAT_X = (s) => 32 + s * 51, TABLE_Y = 92;
    const qx = (k) => 40 + order.indexOf(k) * 60;
    const guests = [...Array(N).keys()].map((k) => ({ k, x: qx(k), y: 112, hx: qx(k), hy: 112, back: 0 }));
    let drag = null, finished = false, raf = 0, hover = -1, flashSeat = null;
    const imgs = {}; const load = (id) => imgs[id] || (imgs[id] = Object.assign(new Image(), { src: `/assets/chars16/${id}.png` }));
    load('womanold'); who.forEach(load);
    api.say(placed.size ? 'Where were we. Ah yes: synergy.' : SAY.start);
    const save = () => api.progress(placed.size / N, { icons, who, order, placed: [...placed] });
    const pos = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
    const seatAt = (x, y) => { if (y > 122 || y < 10) return -1; const s = Math.round((x - 32) / 51); return s >= 1 && s <= N && Math.abs(x - SEAT_X(s)) < 26 ? s : -1; };
    const down = (e) => {
      if (finished) return; const [x, y] = pos(e);
      for (const gu of guests) if (!placed.has(gu.k) && Math.abs(x - gu.x) < 18 && y > gu.y - 4 && y < gu.y + 64) { drag = { gu, ox: x - gu.x, oy: y - gu.y }; c.style.cursor = 'grabbing'; api.sfx.pop(); return; }
    };
    const move = (e) => { const [x, y] = pos(e); if (drag) { drag.gu.x = x - drag.ox; drag.gu.y = y - drag.oy; hover = seatAt(drag.gu.x, drag.gu.y + 24); } };
    const up = () => {
      if (!drag) return; const gu = drag.gu; drag = null; c.style.cursor = 'grab';
      const s = seatAt(gu.x, gu.y + 24); hover = -1;
      if (s < 0 || placed.has(s - 1) && s - 1 !== gu.k) { gu.back = performance.now(); return; }
      if (s - 1 !== gu.k) { gu.back = performance.now(); flashSeat = { s, t: performance.now() }; api.mistake('NO SYNERGY'); api.say(SAY.bad[(R() * SAY.bad.length) | 0]); return; }
      placed.add(gu.k); gu.sitT = performance.now(); api.sfx.clap(); save();
      if (placed.size >= N) { finished = true; api.say(SAY.done); api.sfx.twinkle(); setTimeout(() => api.done(), 900); }
      else api.say(SAY.good[(R() * SAY.good.length) | 0]);
    };
    c.addEventListener('mousedown', down); addEventListener('mousemove', move); addEventListener('mouseup', up);
    // ---------- drawing
    const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const text = (s, x, y, col, sz = 8, al = 'center') => { g.font = `${sz}px 'Press Start 2P', monospace`; g.textAlign = al; g.textBaseline = 'top'; g.fillStyle = col; g.fillText(s, Math.round(x), Math.round(y)); };
    const icon = (kind, x, y, k = 1) => {   // 10x10 pixel symbols at integer scale k
      x = Math.round(x); y = Math.round(y); const P = (a, b, w, h, col) => px(x + a * k, y + b * k, w * k, h * k, col);
      switch (kind) {
        case 'mimosa': P(2, 0, 6, 1, '#1c1828'); P(2, 1, 6, 5, '#ff9a3c'); P(3, 1, 1, 3, '#ffe0a0'); P(4, 6, 2, 3, '#9fe8e0'); P(2, 9, 6, 1, '#40b8b4'); break;
        case 'crystal': P(4, 0, 2, 1, '#e0c0ff'); P(3, 1, 4, 2, '#c08ae0'); P(2, 3, 6, 4, '#9a5ad0'); P(3, 7, 4, 2, '#7a4aa0'); P(4, 9, 2, 1, '#7a4aa0'); P(3, 3, 1, 3, '#f0e0ff'); break;
        case 'candle': P(4, 0, 2, 2, '#ffd84a'); P(4, 1, 2, 1, '#ff6b6b'); P(5, 2, 1, 1, '#1c1828'); P(2, 3, 6, 7, '#f45f8c'); P(2, 5, 6, 2, '#fbf6ea'); break;
        case 'coin': P(2, 0, 6, 10, '#a87a10'); P(0, 2, 10, 6, '#a87a10'); P(1, 1, 8, 8, '#ffd84a'); P(4, 2, 2, 6, '#a87a10'); P(3, 3, 4, 1, '#a87a10'); P(3, 6, 4, 1, '#a87a10'); break;
        case 'avocado': P(3, 0, 4, 2, '#2e6b2a'); P(2, 2, 6, 3, '#2e6b2a'); P(1, 4, 8, 6, '#2e6b2a'); P(3, 2, 4, 7, '#c8e870'); P(2, 5, 6, 4, '#c8e870'); P(4, 5, 2, 3, '#8a5a2b'); break;
        case 'paw': P(2, 5, 6, 5, '#5a3a20'); P(3, 6, 4, 3, '#8a5a2b'); [[0, 3], [2, 0], [6, 0], [8, 3]].forEach(([a, b]) => P(a, b, 2, 3, '#8a5a2b')); break;
        case 'lipstick': P(3, 0, 3, 2, '#ff3c6e'); P(3, 2, 4, 3, '#ff3c6e'); P(2, 5, 6, 2, '#ffd84a'); P(2, 7, 6, 3, '#1c1828'); break;
        case 'laptop': P(1, 1, 8, 6, '#1c1828'); P(2, 2, 6, 4, '#6e9ef0'); P(0, 7, 10, 2, '#9a94b0'); P(3, 3, 3, 1, '#fbf6ea'); break;
      }
    };
    const sticker = (x, y, a, b, lit, k = 1) => {   // HELLO sticker, centred x, top y; icons a | b (a = null: the founder's crown)
      const w = k > 1 ? 48 : 30, h = k > 1 ? 30 : 17;
      px(x - w / 2, y, w, h, '#1c1828'); px(x - w / 2 + 1, y + 1, w - 2, h - 2, lit ? '#fff8c0' : '#fbf6ea'); px(x - w / 2 + 1, y + 1, w - 2, 2 + k, '#ff6b6b');
      px(x, y + 4 + k, 1, h - 6 - k, '#d8ccb4');
      if (a) icon(a, x - 2 - 10 * k, y + 5 + k * 2 - 2, k); else { const cx = x - 2 - 10 * k; px(cx + 1, y + 9, 8, 4, '#ffd84a'); px(cx + 1, y + 7, 2, 2, '#ffd84a'); px(cx + 4, y + 6, 2, 3, '#ffd84a'); px(cx + 7, y + 7, 2, 2, '#ffd84a'); }
      if (b) icon(b, x + 2, y + 5 + k * 2 - 2, k);
    };
    const sprite = (id, frame, x, y, row = 0) => { const im = load(id); if (im.complete && im.naturalWidth) g.drawImage(im, (frame % 8) * 16, row * 32, 16, 32, Math.round(x), Math.round(y), 32, 64); };
    const draw = (now) => {
      px(0, 0, W, H, '#f4ecd8'); for (let i = 0; i < W; i += 24) px(i, 0, 12, 112, '#efe2c8');   // wallpaper
      px(0, 112, W, 88, '#c9a77a'); for (let i = 0; i < W; i += 32) px(i, 112, 1, 88, '#b8956a'); px(0, 112, W, 2, '#8a6a48');
      // banner
      px(84, 4, 152, 13, '#1c1828'); px(86, 5, 148, 10, '#f45f8c'); text('NETWORKING BRUNCH', 160, 7, '#fbf6ea', 6);
      // chairs (backs) + seated people
      for (let s = 0; s <= N; s++) {
        const x = SEAT_X(s), occ = s === 0 || placed.has(s - 1);
        px(x - 13, 42, 26, 52, '#1c1828'); px(x - 11, 44, 22, 50, hover === s ? '#ffd84a' : '#f45f8c'); px(x - 8, 48, 16, 6, '#ffb0c8');
        if (s === 0) { sprite('womanold', 0, x - 16, 28); }
        else if (occ) { const gu = guests[s - 1], hop = now - gu.sitT < 220 ? -4 : 0; sprite(who[s - 1], 0, x - 16, 28 + hop); }
      }
      // table
      px(4, TABLE_Y - 4, W - 8, 6, '#1c1828'); px(6, TABLE_Y - 3, W - 12, 4, '#fbf6ea');
      px(4, TABLE_Y + 2, W - 8, 20, '#1c1828'); px(6, TABLE_Y + 2, W - 12, 18, '#fbf6ea'); for (let i = 6; i < W - 6; i += 10) px(i, TABLE_Y + 16, 5, 4, '#f45f8c');
      // food on the table
      [[56, 'mimosa'], [160, 'avocado'], [262, 'mimosa']].forEach(([x, k]) => icon(k, x, TABLE_Y - 12));
      // place cards / stickers on the table front
      for (let s = 0; s <= N; s++) {
        const x = SEAT_X(s), occ = s === 0 || placed.has(s - 1);
        if (s === 0) { sticker(x, TABLE_Y + 3, null, icons[0], false); px(x - 6, TABLE_Y - 9, 12, 5, '#ffd84a'); px(x - 6, TABLE_Y - 11, 2, 2, '#ffd84a'); px(x - 1, TABLE_Y - 11, 2, 2, '#ffd84a'); px(x + 4, TABLE_Y - 11, 2, 2, '#ffd84a'); }
        else if (occ) sticker(x, TABLE_Y + 3, icons[s - 1], icons[s], false);
        else { px(x - 15, TABLE_Y + 3, 30, 17, '#d8ccb4'); text('?', x, TABLE_Y + 8, '#9a8a6a', 8); }
        if (flashSeat && flashSeat.s === s && now - flashSeat.t < 500) { px(x - 15, TABLE_Y + 3, 30, 17, 'rgba(255,107,107,.7)'); text('X', x, TABLE_Y + 7, '#1c1828', 8); }
      }
      // the line of guests waiting
      text('WAITING TO NETWORK', 8, 118, '#5a3f2a', 5, 'left');
      for (const gu of guests) {
        if (placed.has(gu.k)) continue;
        const isD = drag && drag.gu === gu;
        if (!isD && (gu.x !== gu.hx || gu.y !== gu.hy)) { gu.x += (gu.hx - gu.x) * 0.25; gu.y += (gu.hy - gu.y) * 0.25; if (Math.abs(gu.x - gu.hx) < 0.5 && Math.abs(gu.y - gu.hy) < 0.5) { gu.x = gu.hx; gu.y = gu.hy; } }
        if (isD) continue;
        drawGuest(gu, now, false);
      }
      if (drag) drawGuest(drag.gu, now, true);
      raf = requestAnimationFrame(draw);
    };
    const drawGuest = (gu, now, lifted) => {
      const moving = lifted || gu.x !== gu.hx, fr = moving ? 1 + (((now / 110) | 0) % 4) : 0, angry = now - gu.back < 700;
      if (!lifted) px(gu.x - 12, gu.y + 60, 24, 3, 'rgba(0,0,0,.25)');
      sprite(who[gu.k], fr, gu.x - 16, gu.y + (angry ? -Math.abs(Math.sin(now / 60)) * 3 : 0));
      sticker(gu.x, gu.y + 48, icons[gu.k], icons[gu.k + 1], lifted, 2);
      if (angry) text('!', gu.x + 14, gu.y + 6, '#ff6b6b', 8);
    };
    raf = requestAnimationFrame(draw);
    root.__s = { icons, who, order, guests, SEAT_X, get placed() { return [...placed]; } };
    return { destroy() { cancelAnimationFrame(raf); c.removeEventListener('mousedown', down); removeEventListener('mousemove', move); removeEventListener('mouseup', up); } };
  },
};
