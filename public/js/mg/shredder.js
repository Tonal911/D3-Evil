// Paper Bros: "Shred the Evidence". Documents ride a conveyor toward the end. Deal with the FRONT one:
// evil (red EVIL stamp, money bag, skull, a "DO NOT SHRED" note) -> UP: the shredder.
// boring (coffee ring, cat meme, lunch menu, birthday card)        -> DOWN: the filing cabinet.
// Clicking the shredder / cabinet works too. Wrong call bounces the page back; a page that falls off the end = mistake.
const EVIL = ['stamp', 'money', 'noshred', 'skull'], BORING = ['coffee', 'cat', 'menu', 'cake'];
const NEED = 9, DW = 44, DH = 52, END = 232, GATE = 150, BY = 136;
const SHRED_LINES = ['Rest in pieces, little guy.', 'Shredded paper is still paper. Paper wins.', 'Confetti for the auditor. Party.'];
const FILE_LINES = ['Filed. Paper in its natural habitat.', 'Alphabetical. Under B for Boring.', 'Beautiful. Never look at it again.'];
export default {
  id: 'shredder',
  mount(root, api) {
    const W = 320, H = 200;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;display:block;cursor:pointer';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random;
    let n = Math.min(NEED, (api.saved && api.saved.n) | 0), raf = 0, last = performance.now(), fin = false, belt = [], fly = [], strips = [], beltOff = 0;
    let drawer = 0, chomp = 0, talkUntil = 0, deck = [], ls = 0, lf = 0;
    const timers = []; const later = (f, ms) => timers.push(setTimeout(f, ms));
    const bro = new Image(); bro.src = '/assets/chars16/paperbros.png';
    const broT = new Image(); broT.src = '/assets/chars16/paperbros_talk.png';
    const next = () => {   // shuffled bag: roughly half evil, never 3 of a kind in a row
      if (!deck.length) { deck = [...EVIL, ...BORING, EVIL[(R() * 4) | 0], BORING[(R() * 4) | 0]].sort(() => R() - 0.5); }
      return deck.pop();
    };
    const spawn = (x) => { const k = next(); belt.push({ k, evil: EVIL.includes(k), x, tilt: (R() - 0.5) * 0.08, wig: 0 }); };
    for (let i = 0; i < 4; i++) spawn(GATE - 20 - i * (DW + 14));
    api.say(n ? 'Back to shredding. The auditor is in the lobby.' : 'The auditor is coming. Shred the evil. File the boring. Bro.');
    const front = () => belt.reduce((a, b) => (!a || b.x > a.x ? b : a), null);
    const talk = (t) => { api.say(t); talkUntil = performance.now() + 900; };
    const act = (shred) => {
      const f = front(); if (!f || fin || f.x < -DW) return;
      if (f.evil !== shred) {
        f.x -= 26; f.wig = performance.now();
        if (shred) { api.mistake('THAT WAS BORING!'); talk(f.k === 'menu' ? 'That was the LUNCH MENU, bro.' : f.k === 'cat' ? 'Not the cat meme. That was morale.' : 'Why shred boring paper? Boring paper is innocent.'); }
        else { api.mistake('YOU FILED EVIDENCE'); talk(f.k === 'noshred' ? 'It SAYS do not shred. That is exactly why. Shred it.' : 'Evidence. In a cabinet. Labelled. Bro.'); }
        return;
      }
      belt.splice(belt.indexOf(f), 1);
      fly.push({ ...f, y: BY - DH, t0: performance.now(), shred });
      n++; api.progress(n / NEED, { n }); api.sfx.pop();
      if (shred) { chomp = performance.now() + 600; } else drawer = performance.now() + 500;
      if (n >= NEED) { fin = true; talk('Clean. The auditor will find only paper we LIKE.'); later(() => api.done(), 700); }
      else if (n % 3 === 0) talk(shred ? SHRED_LINES[ls++ % 3] : FILE_LINES[lf++ % 3]);
    };
    const offKey = api.onKey((e, down) => { if (!down) return; if (e.key === 'ArrowUp') act(true); else if (e.key === 'ArrowDown') act(false); });
    const click = (e) => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
      if (x >= 236 && y < 96) act(true); else if (x >= 236 && y >= 120) act(false);
    };
    c.addEventListener('mousedown', click);

    const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const T = (s, x, y, sz, col, al = 'center') => { g.font = `${sz}px 'Press Start 2P'`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'top'; g.fillText(s, Math.round(x), Math.round(y)); };
    const tri = (x, y, s, up, col) => { g.fillStyle = col; g.beginPath(); if (up) { g.moveTo(x, y - s); g.lineTo(x + s, y + s / 2); g.lineTo(x - s, y + s / 2); } else { g.moveTo(x, y + s); g.lineTo(x + s, y - s / 2); g.lineTo(x - s, y - s / 2); } g.fill(); };
    // icons, drawn in a ~24x24 box with its top-left at x, y (scale s for the legend minis)
    const icon = (k, x, y, s = 1) => {
      const p = (a, b, w, h, col) => px(x + a * s, y + b * s, Math.max(1, w * s), Math.max(1, h * s), col);
      switch (k) {
        case 'stamp': g.save(); g.translate(x + 12 * s, y + 12 * s); g.rotate(-0.3); g.strokeStyle = '#d42a2a'; g.lineWidth = 2 * s; g.strokeRect(-13 * s, -7 * s, 26 * s, 14 * s); g.font = `${Math.round(6 * s)}px 'Press Start 2P'`; g.fillStyle = '#d42a2a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EVIL', 0, 1); g.restore(); break;
        case 'money': p(9, 1, 6, 2, '#1c1828'); p(10, 3, 4, 3, '#8a5a2b'); p(8, 5, 8, 2, '#1c1828'); p(4, 7, 16, 16, '#1c1828'); p(5, 8, 14, 14, '#c9a060'); p(3, 10, 18, 11, '#1c1828'); p(4, 11, 16, 9, '#c9a060');
          p(11, 9, 2, 12, '#1f6b3a'); p(9, 10, 6, 2, '#1f6b3a'); p(8, 11, 2, 3, '#1f6b3a'); p(9, 14, 6, 2, '#1f6b3a'); p(14, 15, 2, 3, '#1f6b3a'); p(9, 18, 6, 2, '#1f6b3a'); break;
        case 'noshred': p(1, 1, 22, 22, '#c09a10'); p(1, 1, 21, 21, '#ffd84a'); g.font = `${Math.round(5 * s)}px 'Press Start 2P'`; g.fillStyle = '#d42a2a'; g.textAlign = 'center'; g.textBaseline = 'top';
          g.fillText('DO', x + 12 * s, y + 4 * s); g.fillText('NOT', x + 12 * s, y + 10 * s); g.fillText('SHRED', x + 12 * s, y + 16 * s); break;
        case 'skull': p(5, 2, 14, 13, '#1c1828'); p(6, 3, 12, 11, '#fbf6ea'); p(7, 14, 10, 6, '#1c1828'); p(8, 14, 8, 5, '#fbf6ea'); p(8, 6, 3, 3, '#d42a2a'); p(13, 6, 3, 3, '#d42a2a'); p(11, 10, 2, 2, '#1c1828');
          p(9, 16, 1, 3, '#1c1828'); p(11, 16, 1, 3, '#1c1828'); p(13, 16, 1, 3, '#1c1828'); p(2, 20, 20, 2, '#d42a2a'); p(2, 2, 2, 2, '#d42a2a'); p(20, 2, 2, 2, '#d42a2a'); break;
        case 'coffee': g.strokeStyle = '#8a5a2b'; g.lineWidth = 2.5 * s; g.beginPath(); g.arc(x + 12 * s, y + 12 * s, 8 * s, 0.3, 6.0); g.stroke(); p(18, 17, 2, 4, '#a8743c'); p(18, 21, 2, 2, '#8a5a2b'); break;
        case 'cat': p(4, 4, 4, 5, '#1c1828'); p(16, 4, 4, 5, '#1c1828'); p(5, 5, 2, 4, '#f0a040'); p(17, 5, 2, 4, '#f0a040'); p(3, 8, 18, 14, '#1c1828'); p(4, 9, 16, 12, '#f0a040');
          p(7, 12, 3, 3, '#1c1828'); p(14, 12, 3, 3, '#1c1828'); p(11, 16, 2, 2, '#f45f8c'); p(9, 18, 6, 1, '#1c1828'); p(1, 16, 5, 1, '#1c1828'); p(18, 16, 5, 1, '#1c1828'); break;
        case 'menu': p(2, 6, 20, 5, '#1c1828'); p(3, 7, 18, 3, '#e8b46a'); p(2, 11, 20, 3, '#2e9e4a'); p(3, 14, 18, 2, '#ff6b6b'); p(2, 16, 20, 2, '#ffd84a'); p(2, 18, 20, 4, '#1c1828'); p(3, 18, 18, 3, '#e8b46a'); break;
        case 'cake': p(11, 1, 2, 3, '#ffd84a'); p(11, 4, 2, 5, '#6e9ef0'); p(3, 9, 18, 13, '#1c1828'); p(4, 10, 16, 11, '#fbf6ea'); p(4, 10, 16, 3, '#f45f8c'); p(6, 13, 2, 2, '#f45f8c'); p(12, 13, 2, 2, '#f45f8c'); p(4, 17, 16, 1, '#f45f8c'); break;
      }
    };
    const doc = (d, x, y, now, clipBottom) => {
      x = Math.round(x); y = Math.round(y);
      const wig = d.wig && now - d.wig < 300 ? Math.sin((now - d.wig) / 25) * 3 : 0;
      g.save(); if (clipBottom != null) { g.beginPath(); g.rect(x - 4, y - 10, DW + 8, clipBottom - y + 10); g.clip(); }
      g.translate(x + DW / 2 + wig, y + DH); g.rotate(d.tilt); g.translate(-DW / 2, -DH);
      px(0, 0, DW, DH, '#1c1828'); px(1, 1, DW - 2, DH - 2, '#fbf6ea');
      for (let k = 0; k < 4; k++) px(5, 33 + k * 4, DW - 10 - (k % 2) * 8, 1, '#c8c0ac');
      icon(d.k, 10, 5);
      g.restore();
    };
    const sprite = (im, x, y, s, flip) => { if (!im.complete || !im.naturalWidth) return; g.save(); if (flip) { g.translate(x + 16 * s, 0); g.scale(-1, 1); x = 0; } g.drawImage(im, 0, 0, 16, 32, Math.round(x), Math.round(y), 16 * s, 32 * s); g.restore(); };
    const shredder = (now) => {
      const x = 240, y = 14, on = chomp > now, jig = on ? Math.round(Math.sin(now / 20)) : 0;
      px(x + 4, y + 44, 68, 36, '#1c1828'); px(x + 6, y + 46, 64, 32, 'rgba(159,232,224,.35)');   // clear bin
      strips.forEach((s) => px(s.x, s.y, 2, 6, s.col));
      px(x + jig, y, 76, 46, '#1c1828'); px(x + 2 + jig, y + 2, 72, 42, '#4a3f5c'); px(x + 2 + jig, y + 2, 72, 4, '#6a5f7c');
      px(x + 10 + jig, y + 4, 56, 4, '#0c0a14');   // mouth
      px(x + 48 + jig, y + 14, 8, 8, on ? '#7cf29b' : '#2e9e4a');
      tri(x + 22 + jig, y + 24, 8, true, '#ffd84a'); T('SHRED', x + 38 + jig, y + 32, 6, '#ffd84a');
      // legend: what goes in here
      EVIL.forEach((k, i) => { px(x - 2 + i * 20, y - 13, 18, 12, '#fbf6ea'); icon(k, x - 1 + i * 20, y - 13, 0.5); });
    };
    const cabinet = (now) => {
      const x = 244, y = 124, open = drawer > now ? 1 : 0;
      px(x, y, 70, 72, '#1c1828'); px(x + 2, y + 2, 66, 68, '#6e9ef0');
      [[6, 30], [50, 18]].forEach(([oy, h], k) => { const dy = y + oy, ox = k === 0 && open ? 8 : 0; px(x + 6 + ox, dy, 58, h, '#1c1828'); px(x + 8 + ox, dy + 2, 54, h - 4, '#a8c4f8'); px(x + 28 + ox, dy + 6, 14, 4, '#1c1828'); });
      tri(x + 18, y + 42, 6, false, '#1c1828'); T('FILE', x + 44, y + 39, 6, '#1c1828');
      BORING.forEach((k, i) => { px(x - 6 + i * 20, y - 16, 18, 13, '#fbf6ea'); icon(k, x - 5 + i * 20, y - 16, 0.5); });
    };
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      px(0, 0, W, H, '#2b2340'); for (let i = 0; i < W; i += 16) px(i, 0, 8, H, '#30284a');
      // the bros supervise
      const tk = talkUntil > now && Math.floor(now / 140) % 2;
      sprite(tk ? broT : bro, 8, 2, 2, false); sprite(bro, 44, 2, 2, true);
      for (let i = 0; i < NEED; i++) px(90 + i * 11, 6, 9, 9, i < n ? '#7cf29b' : '#4a3f5c');
      // belt
      const f = front();
      const sp = fin ? 0 : !f || f.x < GATE ? 140 : 24 + n * 3.2;
      beltOff = (beltOff + sp * dt) % 12;
      px(0, BY, END + 8, 12, '#1c1828'); for (let i = -12; i < END; i += 12) px(i + beltOff, BY + 2, 6, 8, '#4a3f5c');
      px(0, BY + 12, END + 8, 4, '#0c0a14'); for (let i = 8; i < END; i += 40) { px(i, BY + 16, 8, 40, '#1c1828'); }
      for (let i = GATE + DW; i < END + 8; i += 8) px(i, BY - 2, 4, 2, '#ffd84a');   // the danger zone
      px(END + 4, BY - 8, 4, 20, '#ff6b6b');
      // move + draw documents
      for (const d of belt) d.x += sp * dt;
      for (let i = belt.length - 1; i >= 0; i--) {
        const d = belt[i];
        if (d.x > END - DW / 2) {
          belt.splice(i, 1); fly.push({ ...d, y: BY - DH, t0: now, fall: true });
          api.mistake(d.evil ? 'THE AUDITOR SAW IT' : 'DROPPED IT'); api.say(d.evil ? 'It fell off. The auditor is LOOKING at it, bro.' : 'Pick up the pace. Paper waits for no bro.');
        }
      }
      const minX = belt.reduce((m, d) => Math.min(m, d.x), Infinity);
      if (!fin && (belt.length < 5) && (minX > -DW + 2 || !belt.length)) spawn(Math.min(minX, 40) - DW - 14);
      belt.slice().sort((a, b) => a.x - b.x).forEach((d) => doc(d, d.x, BY - DH, now));
      if (f && !fin) {   // highlight the front page + hint arrows
        const fx = Math.round(f.x), bob = Math.round(Math.sin(now / 120) * 2);
        g.strokeStyle = '#ffd84a'; g.lineWidth = 2; g.strokeRect(fx - 3, BY - DH - 3, DW + 6, DH + 5);
        tri(fx + DW / 2, BY - DH - 14 + bob, 5, false, '#ffd84a');
      }
      // flying pages
      for (let i = fly.length - 1; i >= 0; i--) {
        const d = fly[i], t = (now - d.t0) / 1000;
        if (d.fall) { doc(d, d.x + t * 40, BY - DH + t * t * 500, now); if (t > 0.6) fly.splice(i, 1); continue; }
        if (d.shred) {
          const tx = 256, ty = 18 - DH;
          if (t < 0.18) doc(d, d.x + (tx - d.x) * t / 0.18, d.y + (ty - d.y) * t / 0.18, now);
          else if (t < 0.6) { doc(d, tx, ty + (t - 0.18) / 0.42 * DH, now, 18); if (R() < 0.7) strips.push({ x: 248 + R() * 60, y: 60, col: R() < 0.5 ? '#fbf6ea' : (d.k === 'stamp' || d.k === 'skull' ? '#ff6b6b' : '#c8c0ac') }); }
          else fly.splice(i, 1);
        } else {
          const tx = 258, ty = 128;
          if (t < 0.25) doc(d, d.x + (tx - d.x) * t / 0.25, d.y + (ty - d.y) * t / 0.25 + Math.sin(t / 0.25 * 3.14) * -20, now);
          else fly.splice(i, 1);
        }
      }
      strips.forEach((s) => { s.y = Math.min(88 + (s.x % 5), s.y + dt * 60); });
      if (strips.length > 120) strips.splice(0, strips.length - 120);
      shredder(now); cabinet(now);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    c.__st = () => { const f = front(); return { n, front: f && { evil: f.evil, k: f.k, x: f.x }, GATE }; };
    return { destroy() { cancelAnimationFrame(raf); timers.forEach(clearTimeout); c.removeEventListener('mousedown', click); offKey(); } };
  },
};
