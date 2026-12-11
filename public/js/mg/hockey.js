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
    const NAMES = ['FOOD BANK', 'CLEAN WATER', 'KIDS HOSPITAL', 'ANIMAL SHELTER', 'LITERACY', 'SHELTER', 'TREES', 'SCHOLARSHIP'];
    const COLS = ['#6e9ef0', '#40b8b4', '#ff6b6b', '#f45f8c', '#7cf29b', '#ffd84a'];
    const NEED = 8;
    let done = api.saved ? api.saved.done : 0, finished = false, raf = 0, flash = null, last = performance.now();
    const rows = [0, 1, 2].map((r) => ({ y: 40 + r * 42, dir: r % 2 ? -1 : 1, speed: 22 + r * 9, booths: [] }));
    rows.forEach((row, r) => { for (let i = 0; i < 4; i++) row.booths.push({ x: i * 90 + r * 30, name: NAMES[(i * 3 + r) % NAMES.length], col: COLS[(i + r) % COLS.length], kid: Math.random() < 0.3 ? 1 + ((Math.random() * 3) | 0) : 0 }); });
    const deal = () => (done % 2 === 0 ? (Math.random() < 0.65 ? 'cash' : 'ticket') : (Math.random() < 0.55 ? 'ticket' : 'cash'));
    let item = deal();
    const BOX = { x: 236, y: 166, w: 80, h: 30 };   // the tax write-off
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
        if (item === 'cash') { say('WRITTEN OFF.', '#7cf29b'); good(); } else { api.mistake('A TICKET IS NOT A TAX DEDUCTION'); }
        return;
      }
      for (const row of rows) for (const b of row.booths) {
        const bx = ((b.x % 360) + 360) % 360 - 40;
        if (x >= bx && x <= bx + 70 && y >= row.y - 4 && y <= row.y + 30) {
          const onKid = b.kid && x >= bx + 24 && x <= bx + 46 && y < row.y + 14;
          if (item === 'ticket' && onKid) { b.kid = 0; say('A KID GOT A TICKET!', '#7cf29b'); good(); }
          else if (item === 'cash' && onKid) api.mistake("HE'S 9. HE CAN'T LAUNDER.");
          else { api.mistake(item === 'cash' ? `YOU DONATED TO ${b.name}?!` : 'THAT IS A CHARITY, NOT A CHILD'); }
          return;
        }
      }
    };
    c.addEventListener('mousedown', click);
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      g.fillStyle = '#efe7d2'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#1c1828'; g.font = "8px 'Press Start 2P'"; g.textAlign = 'left'; g.fillText(`DONE ${done}/${NEED}`, 6, 12);
      g.textAlign = 'right'; g.fillText('NEVER GIVE TO CHARITY', W - 6, 12);
      for (const row of rows) {
        g.fillStyle = '#d9cfba'; g.fillRect(0, row.y + 26, W, 4);
        for (const b of row.booths) {
          if (!finished) { b.x += row.dir * row.speed * dt; if (Math.random() < dt * 0.12 && !b.kid) b.kid = 1 + ((Math.random() * 3) | 0); }
          const bx = Math.round(((b.x % 360) + 360) % 360 - 40);
          g.fillStyle = b.col; g.fillRect(bx, row.y + 10, 70, 18); g.fillStyle = '#1c1828'; g.fillRect(bx, row.y + 10, 70, 2);
          g.fillStyle = '#fbf6ea'; g.fillRect(bx + 3, row.y + 15, 64, 9); g.fillStyle = '#1c1828'; g.font = "5px 'Press Start 2P'"; g.textAlign = 'center'; g.fillText(b.name, bx + 35, row.y + 22);
          if (b.kid) {   // a little kid standing on the booth, waving
            const kx = bx + 30, ky = row.y - 4, wave = Math.sin(now / 120 + bx) > 0 ? 1 : 0;
            g.fillStyle = ['#ffd84a', '#7cf29b', '#9fe8e0'][b.kid - 1]; g.fillRect(kx, ky + 7, 10, 8);
            g.fillStyle = '#f4c89a'; g.fillRect(kx + 1, ky, 8, 7); g.fillStyle = '#1c1828'; g.fillRect(kx + 3, ky + 3, 1, 1); g.fillRect(kx + 6, ky + 3, 1, 1);
            g.fillStyle = '#f4c89a'; g.fillRect(kx + (wave ? 10 : -2), ky + (wave ? 4 : 8), 2, 3);
            g.fillStyle = '#4a3f5c'; g.fillRect(kx + 1, ky + 15, 3, 2); g.fillRect(kx + 6, ky + 15, 3, 2);
          }
        }
      }
      // the tax write-off
      g.fillStyle = '#1c1828'; g.fillRect(BOX.x - 2, BOX.y - 2, BOX.w + 4, BOX.h + 4); g.fillStyle = '#2e7d4a'; g.fillRect(BOX.x, BOX.y, BOX.w, BOX.h);
      g.fillStyle = '#ffd84a'; g.font = "5px 'Press Start 2P'"; g.textAlign = 'center'; g.fillText('TAX WRITE-OFF', BOX.x + BOX.w / 2, BOX.y + 12); g.fillText('(CAYMAN) INC.', BOX.x + BOX.w / 2, BOX.y + 22);
      // inventory: the current item
      g.fillStyle = '#1c1828'; g.fillRect(4, 164, 120, 32); g.fillStyle = '#fbf6ea'; g.fillRect(6, 166, 116, 28);
      g.fillStyle = '#1c1828'; g.font = "6px 'Press Start 2P'"; g.textAlign = 'left'; g.fillText('IN HAND:', 10, 177);
      if (item === 'cash') { g.fillStyle = '#2e7d4a'; g.fillRect(70, 170, 22, 14); g.fillStyle = '#7cf29b'; g.fillRect(72, 172, 18, 10); g.fillStyle = '#1c1828'; g.fillText('$', 78, 180); g.fillText('CASH', 10, 189); }
      else { g.fillStyle = '#ff6b6b'; g.fillRect(70, 171, 26, 12); g.fillStyle = '#fbf6ea'; g.fillRect(72, 173, 22, 8); g.fillStyle = '#1c1828'; g.fillRect(83, 171, 1, 12); g.fillText('TICKET', 10, 189); }
      g.fillStyle = '#4a3f5c'; g.font = "5px 'Press Start 2P'"; g.fillText(item === 'cash' ? '-> write it off' : '-> give to a KID', 98, 189);
      if (flash && now < flash.until) { g.fillStyle = flash.col; g.font = "8px 'Press Start 2P'"; g.textAlign = 'center'; g.fillText(flash.t, W / 2, 156); }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    root.__s = { rows, get item() { return item; }, BOX, get done() { return done; } };
    return { destroy() { cancelAnimationFrame(raf); c.removeEventListener('mousedown', click); } };
  },
};
