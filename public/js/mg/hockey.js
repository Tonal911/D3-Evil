// Big Bald Capital: "Hockey Ticket Charity".
// Three rows slide sideways. Every slot is EITHER a charity stand, a kid, or (one of them) the gold TAX WRITE-OFF safe.
// Your hand holds CASH or a HOCKEY TICKET, one at a time.
//   CASH  -> click the TAX WRITE-OFF safe (it slides along in the middle row). Never a charity.
//   TICKET-> click a KID. That's his idea of charity.
// Hitting a charity with anything = mistake. 8 items. Never give money to charity.
const CHAR = [['SAVE THE', 'KIDS', 'heart'], ['CLEAN', 'WATER', 'water'], ['FOOD', 'BANK', 'food'], ['ANIMAL', 'SHELTER', 'paw'],
  ['CANCER', 'RESEARCH', 'hospital'], ['LIBRARY', 'FUND', 'book'], ['PLANT', 'TREES', 'tree'], ['HOMELESS', 'SHELTER', 'house']];
const STAND_COL = ['#6e9ef0', '#40b8b4', '#ff6b6b', '#f45f8c', '#7cf29b', '#c08ae0'];
const KIDS = ['theater1', 'theater2'];   // kids come from the real cast sprites (16x32 frames, row 0 = facing down)
export default {
  id: 'hockey',
  mount(root, api) {
    const W = 320, H = 200, SW = 72, LOOP = 392;
    const c = document.createElement('canvas'); c.width = W; c.height = H; c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;cursor:crosshair';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const NEED = 8;
    let done = api.saved ? api.saved.done | 0 : 0, finished = false, raf = 0, flash = null, last = performance.now(), ci = 0;
    const R = Math.random;
    const stand = () => ({ t: 'stand', ch: (ci++ * 3) % CHAR.length, col: STAND_COL[(ci * 5) % STAND_COL.length] });
    const kid = () => ({ t: 'kid', pal: (R() * KIDS.length) | 0, ph: R() * 6 });
    const rows = [0, 1, 2].map((r) => ({ y: 18 + r * 48, dir: r % 2 ? -1 : 1, speed: 20 + r * 6, slots: [] }));
    rows.forEach((row, r) => { for (let i = 0; i < 4; i++) row.slots.push({ x: i * 98 + r * 31, ...((i + r) % 3 === 1 ? kid() : stand()) }); });
    Object.assign(rows[1].slots[2], { t: 'safe' });   // the tax write-off rides along in the middle row
    const kids = () => rows.reduce((n, row) => n + row.slots.filter((s) => s.t === 'kid').length, 0);
    const deal = () => (done % 2 === 0 ? (R() < 0.6 ? 'cash' : 'ticket') : (R() < 0.6 ? 'ticket' : 'cash'));
    let item = deal();
    const lines = ['Charity is when I give the kids MY hockey tickets.', 'Cash? Write it off. Always write it off.', 'Giving money away is how you LOSE money.', 'My accountant calls this "philanthropy-adjacent".'];
    api.say(lines[(R() * lines.length) | 0]);
    const say = (t, col = '#ff6b6b') => { flash = { t, col, until: performance.now() + 900 }; };
    const good = () => {
      done++; api.sfx.pop(); api.progress(done / NEED, { done });
      if (done >= NEED) { finished = true; say('OPULENCE ACHIEVED.', '#7cf29b'); setTimeout(() => api.done(), 500); return; }
      item = deal();
      if (done === 4) api.say('My name will be on a hospital. Not a donation. Just the name.');
    };
    const sx = (s) => ((s.x % LOOP) + LOOP) % LOOP - SW;
    const click = (e) => {
      if (finished) return;
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) * (W / r.width), y = (e.clientY - r.top) * (H / r.height);
      for (const row of rows) for (const s of row.slots) {
        const bx = sx(s);
        if (x < bx + 2 || x > bx + SW - 2 || y < row.y || y > row.y + 44 || s.t === 'gone') continue;
        if (s.t === 'safe') { if (item === 'cash') { s.gulp = performance.now(); say('$ -> 0', '#7cf29b'); good(); } else api.mistake('NOT DEDUCTIBLE'); }
        else if (s.t === 'kid') { if (item === 'ticket') { s.t = 'gone'; s.left = performance.now(); s.lx = bx; say('GO HABS', '#7cf29b'); good(); } else api.mistake("HE'S 9"); }
        else api.mistake(item === 'cash' ? 'DONATED?!' : 'NOT A KID');
        return;
      }
    };
    c.addEventListener('mousedown', click);
    const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const icon = (kind, x, y) => {   // 10x10 pixel symbols
      switch (kind) {
        case 'food': px(x, y + 3, 10, 7, '#8a5a2b'); px(x + 1, y + 2, 8, 7, '#c9853a'); px(x + 2, y + 1, 6, 3, '#e8b46a'); px(x + 3, y + 5, 1, 1, '#fbf6ea'); px(x + 6, y + 6, 1, 1, '#fbf6ea'); break;
        case 'water': px(x + 4, y, 2, 2, '#2e5cc8'); px(x + 3, y + 2, 4, 2, '#2e5cc8'); px(x + 2, y + 4, 6, 5, '#2e5cc8'); px(x + 3, y + 9, 4, 1, '#2e5cc8'); px(x + 3, y + 4, 4, 4, '#6e9ef0'); px(x + 3, y + 5, 1, 2, '#cfe3ff'); break;
        case 'hospital': px(x, y + 1, 10, 9, '#c0392b'); px(x + 1, y + 2, 8, 7, '#fbf6ea'); px(x + 4, y + 3, 2, 5, '#ff4040'); px(x + 2, y + 4, 6, 2, '#ff4040'); break;
        case 'paw': px(x + 2, y + 5, 6, 4, '#5a3a20'); px(x + 3, y + 6, 4, 2, '#8a5a2b'); [[0, 3], [3, 1], [5, 1], [8, 3]].forEach(([a, b]) => px(x + a, y + b, 2, 2, '#8a5a2b')); break;
        case 'book': px(x, y + 1, 10, 8, '#1c3478'); px(x + 1, y + 2, 8, 6, '#6e9ef0'); px(x + 5, y + 1, 1, 8, '#1c1828'); px(x + 2, y + 3, 2, 1, '#fbf6ea'); px(x + 6, y + 3, 2, 1, '#fbf6ea'); px(x + 2, y + 5, 2, 1, '#fbf6ea'); break;
        case 'house': px(x + 1, y + 4, 8, 6, '#e0a020'); px(x + 2, y + 5, 6, 4, '#ffd84a'); px(x, y + 3, 10, 2, '#c0392b'); px(x + 2, y + 2, 6, 1, '#c0392b'); px(x + 4, y + 1, 2, 1, '#c0392b'); px(x + 4, y + 6, 2, 4, '#8a5a2b'); break;
        case 'tree': px(x + 2, y, 6, 7, '#1a5e2c'); px(x + 1, y + 2, 8, 4, '#2e9e4a'); px(x + 3, y + 1, 3, 2, '#7cf29b'); px(x + 4, y + 7, 2, 3, '#8a5a2b'); break;
        case 'heart': px(x + 1, y + 1, 3, 3, '#d23c6a'); px(x + 6, y + 1, 3, 3, '#d23c6a'); px(x, y + 2, 10, 3, '#d23c6a'); px(x + 1, y + 5, 8, 2, '#d23c6a'); px(x + 3, y + 7, 4, 2, '#d23c6a'); px(x + 2, y + 2, 1, 1, '#ffb0c8'); break;
      }
    };
    const text = (s, x, y, col, sz = 8) => { g.font = `${sz}px 'Press Start 2P'`; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = col; g.fillText(s, Math.round(x), Math.round(y)); };
    const kidImg = KIDS.map((id) => { const im = new Image(); im.src = `/assets/chars16/${id}.png`; return im; });
    const sprite = (k, frame, x, y, s = 2) => {   // draws rows 10..31 of a cast frame (the visible body) at integer scale s
      const im = kidImg[k]; if (!im.complete || !im.naturalWidth) return;
      g.imageSmoothingEnabled = false; g.drawImage(im, (frame % 8) * 16, 10, 16, 22, Math.round(x), Math.round(y), 16 * s, 22 * s);
    };
    const cash = (x, y) => { px(x, y, 18, 11, '#1f6b3a'); px(x + 1, y + 1, 16, 9, '#7cf29b'); px(x + 7, y + 3, 4, 5, '#1f6b3a'); px(x + 8, y + 2, 2, 7, '#1f6b3a'); };
    const ticket = (x, y) => { px(x, y, 22, 11, '#c0392b'); px(x + 1, y + 1, 20, 9, '#fbf6ea'); px(x + 15, y + 1, 1, 9, '#c0392b'); px(x + 3, y + 3, 9, 2, '#1c1828'); px(x + 3, y + 6, 6, 2, '#6e9ef0'); };
    const drawStand = (s, bx, y) => {
      const ch = CHAR[s.ch];
      px(bx, y + 4, SW, 40, '#1c1828'); px(bx + 2, y + 10, SW - 4, 32, '#fbf6ea');
      for (let k = 0; k < 9; k++) px(bx + 2 + k * 8, y + 6, Math.min(8, SW - 4 - k * 8), 5, k % 2 ? '#fbf6ea' : s.col);
      px(bx + 2, y + 11, SW - 4, 1, '#d8ccb4');
      icon(ch[2], bx + SW / 2 - 5, y + 13);
      text(ch[0], bx + SW / 2, y + 25, '#1c1828'); text(ch[1], bx + SW / 2, y + 34, s.col === '#7cf29b' ? '#1a5e2c' : '#1c1828');
    };
    const drawSafe = (s, bx, y, now) => {
      const gulp = s.gulp && now - s.gulp < 300, glow = item === 'cash' && Math.sin(now / 140) > 0;
      px(bx + 2, y + 38, SW - 4, 6, '#f4d58d'); px(bx + 2, y + 42, SW - 4, 2, '#40b8b4');                  // sand island
      px(bx + 3, y + 18, 2, 20, '#8a5a2b'); px(bx - 1, y + 15, 10, 3, '#2e9e4a'); px(bx + 1, y + 13, 6, 3, '#1a5e2c');   // palm tree
      if (glow) px(bx + 6, y + 1, 66, 39, '#fff3a0');
      px(bx + 8, y + 3, 62, 35, '#1c1828'); px(bx + 10, y + 5, 58, 31, '#a87a10'); px(bx + 11, y + 6, 56, 29, gulp ? '#fff3a0' : '#f1c40f');
      px(bx + 11, y + 6, 56, 2, '#ffe680');
      text('TAX', bx + 39, y + 9, '#1c1828'); text('WRITE-OFF', bx + 39, y + 20, '#1c1828', 6);
      px(bx + 33, y + 28, 12, 6, '#1c1828'); px(bx + 35, y + 29, 8, 4, '#a87a10');
    };
    const drawKid = (s, bx, y, now) => {
      const frame = ((now / 110 + s.ph * 10) | 0) % 8;   // bouncing in place (walk cycle)
      px(bx + 22, y + 42, 28, 2, 'rgba(0,0,0,.35)');
      sprite(s.pal, frame, bx + 20, y);
      if (item === 'ticket') { px(bx + 52, y + 2, 14, 11, '#1c1828'); px(bx + 53, y + 3, 12, 9, '#fbf6ea'); text('?', bx + 59, y + 4, '#d23c3c'); }
    };
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      px(0, 0, W, H, '#2b2340'); for (let i = 0; i < W; i += 16) px(i, 0, 8, H, '#30284a');
      for (let i = 0; i < NEED; i++) px(4 + i * 9, 4, 7, 7, i < done ? '#7cf29b' : '#4a3f5c');
      for (const row of rows) {
        px(0, row.y + 44, W, 3, '#1c1828');
        for (const s of row.slots) {
          if (!finished) {
            const before = sx(s); s.x += row.dir * row.speed * dt; const after = sx(s);
            if (Math.abs(after - before) > LOOP / 2 && s.t !== 'safe') Object.assign(s, kids() < 3 || R() < 0.3 ? kid() : stand(), { gulp: 0 });   // re-roll off-screen
          }
          const bx = Math.round(sx(s));
          if (s.t === 'stand') drawStand(s, bx, row.y);
          else if (s.t === 'safe') drawSafe(s, bx, row.y, now);
          else if (s.t === 'kid') drawKid(s, bx, row.y, now);
          else if (s.t === 'gone' && now - s.left < 500) { const k = (now - s.left) / 500; sprite(s.pal || 0, 0, bx + 20, row.y - k * 30); ticket(bx + 46, row.y + 10 - k * 30); }
        }
      }
      // hand slot: what you're holding -> where it goes
      px(4, 166, 116, 32, '#1c1828'); px(6, 168, 32, 28, '#fbf6ea');
      if (item === 'cash') cash(13, 176); else ticket(11, 176);
      px(44, 180, 10, 4, '#ffd84a'); g.fillStyle = '#ffd84a'; g.beginPath(); g.moveTo(54, 176); g.lineTo(60, 182); g.lineTo(54, 188); g.fill();
      if (item === 'cash') { px(66, 170, 26, 24, '#1c1828'); px(68, 172, 22, 20, '#f1c40f'); text('TAX', 79, 178, '#1c1828', 6); text('ONLY', 106, 178, '#ffd84a', 6); }
      else { sprite(0, 0, 70, 170, 1); text('KIDS', 98, 178, '#ffd84a', 6); }
      if (flash && now < flash.until) text(flash.t, 220, 178, flash.col, 10);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    root.__s = { rows, get item() { return item; }, get done() { return done; }, sx, SW };
    return { destroy() { cancelAnimationFrame(raf); c.removeEventListener('mousedown', click); } };
  },
};
