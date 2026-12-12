// Seed Guy: "Smuggle Seeds Past Customs". Boxes ride the belt under Seed Guy. SPACE / click drops his seed packet.
// It has to land IN a box, and only while the customs officer (a staff sprite) looks AWAY (big eye = green).
// A "?" over the officer means he's about to turn back. Caught = packet confiscated (costs time). 5 packets.
const NEED = 5, BELT = 150, DROPX = 92, BW = 44, BH = 28;
const LABELS = ['SOCKS', 'BOOKS', 'NOT SEEDS', 'GRANDMA', 'ROCKS'];
const CAUGHT = ['"Sir. Are those seeds?" "...They are a spectrum."', 'He saw. Act natural. Whistle. Like this: fweee.', 'Confiscated. I have more. I always have more.'];
const GOOD = ['In the box. The box is a citizen now.', 'Fweee. Nothing to declare.', 'Regulated? In THIS economy?'];
export default {
  id: 'seedsmuggle',
  mount(root, api) {
    const W = 320, H = 200;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;display:block;cursor:pointer';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random;
    let n = Math.min(NEED, (api.saved && api.saved.n) | 0), raf = 0, last = performance.now(), fin = false;
    let boxes = [], drop = null, ready = true, reloadAt = 0, beltOff = 0, li = 0, conf = null, stareUntil = 0;
    const timers = []; const later = (f, ms) => timers.push(setTimeout(f, ms));
    const load = (s) => { const i = new Image(); i.src = s; return i; };
    const guy = load('/assets/chars16/seedguy.png'), guyT = load('/assets/chars16/seedguy_talk.png'), cop = load('/assets/chars16/staffA.png'), copT = load('/assets/chars16/staffA_talk.png');
    let talkUntil = 0; const say = (t) => { api.say(t); talkUntil = performance.now() + 1100; };
    // the officer: watch (faces Seed Guy) / glance (faces you) = DANGER. phone (faces right) / poster (faces the wall) = clear.
    let face = 'left', faceEnd = performance.now() + 1100, warn = false;
    const watching = () => face === 'left' || face === 'down';
    const nextFace = (now) => {
      if (watching()) { face = R() < 0.5 ? 'up' : 'right'; faceEnd = now + 1500 + R() * 1100; warn = false; }
      else { face = R() < 0.7 ? 'left' : 'down'; faceEnd = now + 700 + R() * 700; warn = false; }
    };
    for (let x = DROPX - 110; x > -200; x -= 56 + R() * 18) boxes.push({ x, lab: LABELS[(R() * LABELS.length) | 0], full: false });
    for (let x = DROPX + 40; x < W; x += 80) boxes.push({ x, lab: LABELS[(R() * LABELS.length) | 0], full: false });
    say(n ? 'Back in line. Different hat. He will never know.' : 'Customs. Be cool. Drop it in a box when he looks away.');
    const tryDrop = () => {
      if (fin || !ready || conf) return;
      ready = false; drop = { x: DROPX, y: 54, vy: 0, seen: watching() };
    };
    const offKey = api.onKey((e, down) => { if (down && !e.repeat && (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown')) tryDrop(); });
    c.addEventListener('mousedown', tryDrop);
    const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const T = (s, x, y, sz, col, al = 'center') => { g.font = `${sz}px 'Press Start 2P'`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'top'; g.fillText(s, Math.round(x), Math.round(y)); };
    const packet = (x, y) => {   // 16x20 seed packet
      x = Math.round(x); y = Math.round(y);
      px(x, y, 16, 20, '#1c1828'); px(x + 1, y + 1, 14, 18, '#7cf29b'); px(x + 1, y + 1, 14, 4, '#2e9e4a');
      px(x + 7, y + 8, 2, 8, '#2e9e4a'); px(x + 3, y + 8, 4, 3, '#2e9e4a'); px(x + 9, y + 6, 4, 3, '#2e9e4a'); px(x + 5, y + 15, 6, 3, '#8a5a2b');
    };
    const box = (b) => {
      const x = Math.round(b.x), y = BELT - BH;
      if (!b.full) { px(x - 4, y - 6, 8, 8, '#c49a5a'); px(x + BW - 4, y - 6, 8, 8, '#c49a5a'); }   // open flaps
      px(x, y, BW, BH, '#1c1828'); px(x + 1, y + 1, BW - 2, BH - 2, '#d8aa66'); px(x + 1, y + 1, BW - 2, 3, b.full ? '#c49a5a' : '#5a3a20');
      if (b.full) { px(x + BW / 2 - 1, y, 2, 8, '#c8b89a'); px(x + 10, y - 5, 8, 6, '#7cf29b'); }
      px(x + 4, y + 11, BW - 8, 10, '#fbf6ea'); T(b.lab, x + BW / 2, y + 13, b.lab.length > 6 ? 4 : 5, '#1c1828');
    };
    const sprite = (im, row, x, y, s) => { if (im.complete && im.naturalWidth) g.drawImage(im, 0, row * 32, 16, 32, Math.round(x), Math.round(y), 16 * s, 32 * s); };
    const eye = (x, y, open) => {   // the big status eye: red + open = watching, green + shut = clear
      px(x - 15, y - 9, 30, 18, '#1c1828'); px(x - 13, y - 7, 26, 14, open ? '#ff6b6b' : '#7cf29b');
      if (open) { px(x - 9, y - 4, 18, 8, '#fbf6ea'); px(x - 3, y - 4, 6, 8, '#1c1828'); px(x - 2, y - 3, 2, 2, '#fbf6ea'); }
      else { px(x - 9, y, 18, 2, '#1c1828'); for (let k = 0; k < 3; k++) px(x - 7 + k * 6, y + 2, 2, 3, '#1c1828'); }
    };
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!fin && !conf && now > faceEnd) nextFace(now);
      if (!watching() && !conf && faceEnd - now < 450) warn = true;
      // airport hall
      px(0, 0, W, H, '#b8c8d8'); px(0, 0, W, 20, '#8aa0b8'); for (let i = 0; i < W; i += 40) px(i, 20, 2, 110, '#a8b8cc');
      px(0, 128, W, 72, '#6a7a90'); for (let i = 0; i < W; i += 20) px(i, 128, 10, 72, '#647488');
      // signs: CUSTOMS + duty free + the poster on the back wall
      px(118, 30, 64, 14, '#1c1828'); px(120, 32, 60, 10, '#2e5cc8'); T('ARRIVALS', 150, 34, 5, '#fbf6ea');
      px(200, 4, 104, 18, '#1c1828'); px(202, 6, 100, 14, '#ffd84a'); T('CUSTOMS', 252, 9, 8, '#1c1828');
      px(282, 34, 34, 40, '#1c1828'); px(284, 36, 30, 36, '#e86a4a'); T('DUTY', 299, 40, 5, '#fbf6ea'); T('FREE', 299, 47, 5, '#fbf6ea');
      g.fillStyle = '#ffd84a'; g.beginPath(); g.moveTo(287, 68); g.lineTo(311, 68); g.lineTo(299, 56); g.fill();   // a giant toblerone
      px(204, 30, 30, 38, '#1c1828'); px(206, 32, 26, 34, '#fbf6ea'); T('NO', 219, 35, 5, '#d42a2a'); px(213, 44, 12, 14, '#8a5a2b'); px(215, 46, 8, 10, '#c87a4a'); g.strokeStyle = '#d42a2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(209, 60); g.lineTo(229, 42); g.stroke();
      // the officer behind his booth
      const row = { down: 0, left: 1, right: 2, up: 3 }[face];
      const stare = stareUntil > now;
      sprite(stare && Math.floor(now / 150) % 2 ? copT : cop, stare ? 0 : row, 236, 40, 2);
      px(206, 100, 92, 50, '#1c1828'); px(208, 102, 88, 46, '#5a6a8a'); px(208, 102, 88, 4, '#7a8aaa'); T('NOTHING TO', 252, 110, 5, '#fbf6ea'); T('DECLARE?', 252, 118, 5, '#fbf6ea');
      // vision cone
      if (!fin && (watching() || stare)) {
        g.fillStyle = 'rgba(255,216,74,.22)'; g.beginPath();
        if (face === 'left' || stare) { g.moveTo(248, 74); g.lineTo(40, 40); g.lineTo(40, 150); } else { g.moveTo(252, 78); g.lineTo(30, 196); g.lineTo(310, 196); }
        g.closePath(); g.fill();
      } else if (!fin && face === 'right') { g.fillStyle = 'rgba(255,216,74,.18)'; g.beginPath(); g.moveTo(262, 74); g.lineTo(318, 50); g.lineTo(318, 80); g.closePath(); g.fill(); }
      eye(252, 36, watching() || stare);
      if (warn && !watching()) { const b = Math.round(Math.sin(now / 60) * 2); px(272, 48 + b, 14, 16, '#1c1828'); px(274, 50 + b, 10, 12, '#fbf6ea'); T('?', 279, 52 + b, 8, '#d42a2a'); }
      if (face === 'up' && !stare && !fin) { const b = Math.round(Math.sin(now / 200) * 3); px(278, 52 + b, 2, 9, '#1c1828'); px(280, 52 + b, 4, 2, '#1c1828'); px(275, 59 + b, 4, 3, '#1c1828'); }   // humming
      // belt
      const sp = fin ? 0 : 56;
      beltOff = (beltOff + sp * dt) % 10;
      px(0, BELT, W, 10, '#1c1828'); for (let i = -10; i < W; i += 10) px(i + beltOff, BELT + 2, 5, 6, '#4a4a5c');
      for (const b of boxes) b.x += sp * dt;
      boxes = boxes.filter((b) => b.x < W + 20);
      const minX = boxes.reduce((m, b) => Math.min(m, b.x), 999);
      if (minX > -BW) boxes.push({ x: minX - 56 - R() * 18, lab: LABELS[(R() * LABELS.length) | 0], full: false });
      // Seed Guy behind the belt
      const tk = talkUntil > now && Math.floor(now / 140) % 2;
      sprite(tk ? guyT : guy, 0, DROPX - 16, 44, 2);
      px(0, 102, 204, 48, '#1c1828'); px(0, 104, 202, 46, '#8a96a8'); px(0, 104, 202, 3, '#a8b4c4'); for (let i = 12; i < 200; i += 36) px(i, 112, 20, 3, '#7a8698');   // baggage ledge
      boxes.forEach(box);
      px(0, BELT + 10, W, 4, '#3a3a4c');
      // the packet: ready over his head, falling, or being confiscated
      if (ready && !fin && !conf) packet(DROPX - 8, 44 + Math.round(Math.sin(now / 180) * 2));
      if (!ready && !drop && !conf && now > reloadAt) ready = true;
      if (drop) {
        drop.vy += 900 * dt; drop.y += drop.vy * dt;
        if (drop.seen) {   // caught the moment it left his hand
          conf = { x: drop.x, y: drop.y, t: now }; drop = null; stareUntil = now + 1100; api.mistake('ARE THOSE SEEDS?'); api.sfx.alert(); say(CAUGHT[li++ % CAUGHT.length]);
          faceEnd = Math.max(faceEnd, now + 1100);
        } else if (drop.y >= BELT - BH - 8) {
          const b = boxes.find((q) => !q.full && DROPX >= q.x + 2 && DROPX <= q.x + BW - 2);
          if (b) { b.full = true; n++; api.sfx.pop(); api.progress(n / NEED, { n }); drop = null; reloadAt = now + 300;
            if (n >= NEED) { fin = true; say('Five packets through. Seeds. Unregulated. Living their truth.'); later(() => api.done(), 700); }
            else say(GOOD[li++ % GOOD.length]); }
          else if (drop.y > BELT - 4) { drop = null; reloadAt = now + 300; api.mistake('MISSED THE BOX'); say('On the FLOOR? That is littering. Littering is illegal.'); }
        }
        if (drop) packet(drop.x - 8, drop.y - 10);
      }
      if (conf) {
        const k = Math.min(1, (now - conf.t) / 500);
        packet(conf.x - 8 + (252 - conf.x) * k, conf.y - 10 + (100 - conf.y) * k - Math.sin(k * 3.14) * 30);
        if (now - conf.t > 1100) { conf = null; reloadAt = now + 200; }
      }
      for (let i = 0; i < NEED; i++) { const x = 6 + i * 20; if (i < n) packet(x, 4); else { px(x, 4, 16, 20, '#1c1828'); px(x + 1, 5, 14, 18, '#8aa0b8'); } }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    c.__st = () => ({ n, face, watching: watching(), warn, ready: ready && !conf, conf: !!conf, faceLeft: faceEnd - performance.now(), boxes: boxes.map((b) => ({ x: b.x, full: b.full })), DROPX, BW });
    return { destroy() { cancelAnimationFrame(raf); timers.forEach(clearTimeout); c.removeEventListener('mousedown', tryDrop); offKey(); } };
  },
};
