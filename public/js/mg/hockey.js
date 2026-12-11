// Big Bald Capital: "Hockey Ticket Charity".
// Three rows of charity booths slide sideways; now and then a kid stands on one.
// Your inventory hands you CASH or a HOCKEY TICKET, one at a time.
//   CASH  -> click the TAX WRITE-OFF (his offshore shell company). Never a charity.
//   TICKET-> click a KID. That's his idea of charity.
// Hitting a charity with anything = mistake. 8 items. Never give money to charity.
export default {
  id: 'hockey',
  mount(root, api) {
    const W = 320, H = 200;
    const c = document.createElement('canvas'); c.width = W; c.height = H; c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;cursor:crosshair';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const NAMES = ['food', 'water', 'hospital', 'paw', 'book', 'house', 'tree', 'heart'];
    const COLS = ['#6e9ef0', '#40b8b4', '#ff6b6b', '#f45f8c', '#7cf29b', '#ffd84a'];
    const NEED = 8;
    let done = api.saved ? api.saved.done : 0, finished = false, raf = 0, flash = null, last = performance.now();
    const rows = [0, 1, 2].map((r) => ({ y: 40 + r * 42, dir: r % 2 ? -1 : 1, speed: 22 + r * 9, booths: [] }));
    rows.forEach((row, r) => { for (let i = 0; i < 4; i++) row.booths.push({ x: i * 90 + r * 30, name: NAMES[(i * 3 + r) % NAMES.length], col: COLS[(i + r) % COLS.length], kid: Math.random() < 0.3 ? 1 + ((Math.random() * 3) | 0) : 0 }); });
    const deal = () => (done % 2 === 0 ? (Math.random() < 0.65 ? 'cash' : 'ticket') : (Math.random() < 0.55 ? 'ticket' : 'cash'));
    let item = deal();
    const BOX = { x: 236, y: 164, w: 80, h: 32 };   // the tax write-off (offshore safe)
    const lines = ['Charity is when I give the kids MY hockey tickets.', 'Cash? Write it off. Always write it off.', 'Giving money away is how you LOSE money.', 'My accountant calls this "philanthropy-adjacent".'];
    api.say(lines[(Math.random() * lines.length) | 0]);
    const say = (t, col = '#ff6b6b') => { flash = { t, col, until: performance.now() + 900 }; };
    const good = () => {
      done++; api.sfx.pop(); api.progress(done / NEED, { done });
      if (done >= NEED) { finished = true; say('OPULENCE ACHIEVED.', '#7cf29b'); setTimeout(() => api.done(), 500); return; }
      item = deal();
      if (done === 4) api.say('My name will be on a hospital. Not a donation. Just the name.');
    };
    const click = (e) => {
      if (finished) return;
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) * (W / r.width), y = (e.clientY - r.top) * (H / r.height);
      if (x >= BOX.x && x <= BOX.x + BOX.w && y >= BOX.y && y <= BOX.y + BOX.h) {
        if (item === 'cash') { say('$ -> 0', '#7cf29b'); good(); } else { api.mistake('NOT DEDUCTIBLE'); }
        return;
      }
      for (const row of rows) for (const b of row.booths) {
        const bx = ((b.x % 360) + 360) % 360 - 40;
        if (x >= bx && x <= bx + 60 && y >= row.y - 14 && y <= row.y + 30) {
          const onKid = b.kid && x >= bx + 18 && x <= bx + 42 && y < row.y + 8;
          if (item === 'ticket' && onKid) { b.kid = 0; say('GO HABS', '#7cf29b'); good(); }
          else if (item === 'cash' && onKid) api.mistake("HE'S 9");
          else { api.mistake(item === 'cash' ? 'DONATED?!' : 'NOT A KID'); }
          return;
        }
      }
    };
    c.addEventListener('mousedown', click);
    // tiny pixel icons, so the screen reads as pictures, not words
    const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const icon = (kind, x, y) => {
      switch (kind) {
        case 'food': px(x, y + 3, 10, 7, '#c9853a'); px(x + 1, y + 1, 8, 3, '#e8b46a'); px(x + 2, y + 5, 2, 2, '#fbf6ea'); px(x + 6, y + 6, 2, 2, '#fbf6ea'); break;            // bread
        case 'water': px(x + 4, y, 2, 2, '#6e9ef0'); px(x + 3, y + 2, 4, 2, '#6e9ef0'); px(x + 2, y + 4, 6, 5, '#6e9ef0'); px(x + 3, y + 5, 2, 2, '#cfe3ff'); break;        // drop
        case 'hospital': px(x, y + 2, 10, 8, '#fbf6ea'); px(x + 4, y + 3, 2, 6, '#ff4040'); px(x + 2, y + 5, 6, 2, '#ff4040'); break;                                  // red cross
        case 'paw': px(x + 3, y + 5, 5, 4, '#8a5a2b'); [[1, 3], [4, 1], [7, 1], [9, 3]].forEach(([a, b]) => px(x + a, y + b, 2, 2, '#8a5a2b')); break;                 // paw
        case 'book': px(x, y + 2, 10, 7, '#6e9ef0'); px(x + 5, y + 2, 1, 7, '#1c1828'); px(x + 1, y + 3, 3, 1, '#fbf6ea'); px(x + 6, y + 3, 3, 1, '#fbf6ea'); break;    // book
        case 'house': px(x + 1, y + 4, 8, 6, '#ffd84a'); px(x, y + 3, 10, 1, '#c0392b'); px(x + 2, y + 2, 6, 1, '#c0392b'); px(x + 4, y + 1, 2, 1, '#c0392b'); px(x + 4, y + 6, 2, 4, '#8a5a2b'); break;
        case 'tree': px(x + 2, y, 6, 6, '#2e9e4a'); px(x + 1, y + 2, 8, 3, '#2e9e4a'); px(x + 4, y + 6, 2, 4, '#8a5a2b'); break;
        case 'heart': px(x + 1, y + 1, 3, 3, '#ff6b9a'); px(x + 6, y + 1, 3, 3, '#ff6b9a'); px(x, y + 2, 10, 3, '#ff6b9a'); px(x + 1, y + 5, 8, 2, '#ff6b9a'); px(x + 3, y + 7, 4, 2, '#ff6b9a'); break;
      }
    };
    const cash = (x, y, s = 1) => { px(x, y, 18 * s, 11 * s, '#1f6b3a'); px(x + s, y + s, 16 * s, 9 * s, '#7cf29b'); px(x + 7 * s, y + 3 * s, 4 * s, 5 * s, '#1f6b3a'); px(x + 8 * s, y + 2 * s, 2 * s, 7 * s, '#1f6b3a'); };
    const ticket = (x, y, s = 1) => { px(x, y, 22 * s, 11 * s, '#c0392b'); px(x + s, y + s, 20 * s, 9 * s, '#fbf6ea'); px(x + 15 * s, y + s, s, 9 * s, '#c0392b'); px(x + 3 * s, y + 3 * s, 9 * s, 2 * s, '#1c1828'); px(x + 3 * s, y + 6 * s, 6 * s, 2 * s, '#6e9ef0'); };
    const vault = (x, y) => {   // the offshore "write-off": a gold safe on a little palm island
      px(x - 4, y + 22, BOX.w + 8, 8, '#f4d58d'); px(x - 4, y + 28, BOX.w + 8, 2, '#40b8b4');
      px(x + 2, y + 4, 2, 18, '#8a5a2b'); px(x - 6, y, 14, 4, '#2e9e4a'); px(x - 2, y - 2, 6, 3, '#2e9e4a');      // palm tree
      px(x + 16, y, 46, 24, '#1c1828'); px(x + 18, y + 2, 42, 20, '#d4a017'); px(x + 20, y + 4, 38, 16, '#f1c40f');
      px(x + 33, y + 6, 12, 12, '#1c1828'); px(x + 35, y + 8, 8, 8, '#d4a017'); px(x + 38, y + 11, 2, 2, '#1c1828');   // dial
      const open = item === 'cash' && Math.sin(performance.now() / 160) > 0; if (open) cash(x + 66, y + 4);
    };
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      // backdrop: a gala ballroom floor
      px(0, 0, W, H, '#2b2340'); for (let i = 0; i < W; i += 16) px(i, 0, 8, H, '#30284a');
      // progress as tokens (top-left), not words
      for (let i = 0; i < NEED; i++) px(6 + i * 11, 5, 9, 9, i < done ? '#7cf29b' : '#4a3f5c');
      for (const row of rows) {
        px(0, row.y + 28, W, 3, '#1c1828');
        for (const b of row.booths) {
          if (!finished) { b.x += row.dir * row.speed * dt; if (Math.random() < dt * 0.12 && !b.kid) b.kid = 1 + ((Math.random() * 3) | 0); }
          const bx = Math.round(((b.x % 360) + 360) % 360 - 40);
          // a little charity stand: striped awning, counter, big icon
          px(bx, row.y + 6, 60, 22, '#1c1828'); px(bx + 2, row.y + 14, 56, 12, '#fbf6ea');
          for (let k = 0; k < 7; k++) px(bx + 2 + k * 8, row.y + 8, 8, 6, k % 2 ? '#fbf6ea' : b.col);
          icon(b.name, bx + 25, row.y + 15);
          if (b.kid) {   // kid in a hockey jersey, waving for a ticket
            const kx = bx + 24, ky = row.y - 12, wave = Math.sin(now / 120 + bx) > 0;
            px(kx, ky + 8, 12, 9, ['#c0392b', '#2e4fa0', '#2e9e4a'][b.kid - 1]); px(kx + 2, ky + 11, 8, 1, '#fbf6ea');
            px(kx + 2, ky, 8, 8, '#f4c89a'); px(kx + 2, ky, 8, 2, '#5a3a20'); px(kx + 4, ky + 4, 1, 1, '#1c1828'); px(kx + 7, ky + 4, 1, 1, '#1c1828');
            px(kx + (wave ? 12 : -3), ky + (wave ? 3 : 8), 3, 4, '#f4c89a');
          }
        }
      }
      vault(BOX.x, BOX.y);
      // hand slot: what you're holding, as a picture
      px(4, 160, 44, 36, '#1c1828'); px(6, 162, 40, 32, '#fbf6ea');
      if (item === 'cash') cash(9, 168, 2 / 1.1 > 1 ? 1 : 1), cash(12, 171); else ticket(8, 170);
      const arrowX = item === 'cash' ? BOX.x + 30 : 160; px(52, 176, 6, 2, '#ffd84a');
      g.fillStyle = '#ffd84a'; g.beginPath(); g.moveTo(58, 172); g.lineTo(64, 177); g.lineTo(58, 182); g.fill();
      if (flash && now < flash.until) { g.fillStyle = flash.col; g.font = "10px 'Press Start 2P'"; g.textAlign = 'center'; g.fillText(flash.t, W / 2, 152); }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    root.__s = { rows, get item() { return item; }, BOX, get done() { return done; } };
    return { destroy() { cancelAnimationFrame(raf); c.removeEventListener('mousedown', click); } };
  },
};
