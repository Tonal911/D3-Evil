// Dog Moms Inc.: "Pupachino Barista".
// A dog sits at the counter; its order bubble shows: cup size (S/M/L), foam (1-3 dollops), bones (0-3, or a crossed-out bone).
// Build it: click a cup, click the FOAM machine once per dollop, click the BONE jar once per bone, ring the BELL.
// Keys work too: 1/2/3 cups, F foam, B bone, Enter bell. Wrong cup / too much = mistake (the cup gets tossed). 3 dogs.
const DOGS = ['poodle', 'pug', 'doxie'];
const SAY = {
  start: 'Our dogs are our babies. Our babies want pupachinos.',
  next: ['Biscuit is lactose intolerant. Biscuit does not care.', 'Extra care. He\'s an influencer. 40k followers.', 'She only drinks out of a LARGE. Self-esteem.'],
  bad: ['Do you WANT her to bark at us?', 'That is NOT what she ordered. Read the bubble.', 'Tossed. That\'s $14 of foam. Gone.'],
  notyet: 'She\'s not done ordering with her EYES yet. Check the bubble.',
  done: 'Three happy babies. That\'s $14 each. Plus tip.',
};
export default {
  id: 'pupachino',
  mount(root, api) {
    const W = 320, H = 200, NEED = 3, COUNTER = 98;
    const c = document.createElement('canvas'); c.width = W; c.height = H; c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;cursor:pointer';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = Math.random, sv = api.saved || {};
    const plan = sv.plan || (() => {
      const d = DOGS.slice().sort(() => R() - 0.5);
      return d.map((dog, i) => ({ dog, size: i === 0 ? (R() * 3) | 0 : (R() * 3) | 0, foam: 1 + ((R() * 3) | 0), bones: i === 0 ? 1 + ((R() * 2) | 0) : (R() * 4) | 0 }));
    })();
    let served = Math.min(NEED, sv.n | 0), cup = null, finished = false, raf = 0, arriveT = performance.now(), leaveT = 0, toss = null, press = {}, talkT = 0;
    const mom = Object.assign(new Image(), { src: '/assets/chars16/dogmom.png' }), momTalk = Object.assign(new Image(), { src: '/assets/chars16/dogmom_talk.png' });
    const say = (t) => { api.say(t); talkT = performance.now(); };
    say(served ? 'You\'re back. The babies are waiting. Impatiently.' : SAY.start);
    const save = () => api.progress(served / NEED, { n: served, plan });
    const order = () => plan[Math.min(served, NEED - 1)];
    // hot zones (canvas units)
    const CUPS = [[22, 'S'], [60, 'M'], [98, 'L']];   // x centres; buttons at y 112..192
    const Z = { foam: [126, 112, 68, 30], bone: [204, 120, 40, 60], bell: [258, 140, 54, 50] };
    const inZ = (z, x, y) => x >= z[0] && x < z[0] + z[2] && y >= z[1] && y < z[1] + z[3];
    const bad = (msg) => { if (cup) toss = { ...cup, t: performance.now() }; cup = null; api.mistake(msg); say(SAY.bad[(R() * SAY.bad.length) | 0]); };
    const act = (what, arg) => {
      if (finished || leaveT) return; const o = order(), now = performance.now(); press[what + (arg ?? '')] = now;
      if (what === 'cup') {
        if (cup) return bad('ONE CUP');
        if (arg !== o.size) return bad('WRONG SIZE');
        cup = { size: arg, foam: 0, bones: 0 }; api.sfx.pop(); return;
      }
      if (!cup) { api.mistake('CUP FIRST'); return; }
      if (what === 'foam') { if (cup.bones) return bad('FOAM ON BONES?!'); cup.foam++; api.sfx.whisper && api.sfx.whisper(); api.sfx.pop(); if (cup.foam > o.foam) bad('TOO FOAMY'); return; }
      if (what === 'bone') { if (o.bones === 0) return bad('NO BONES!'); cup.bones++; api.sfx.dish(); if (cup.bones > o.bones) bad('TOO MANY BONES'); return; }
      if (what === 'bell') {
        if (cup.foam !== o.foam || cup.bones !== o.bones) { api.mistake('NOT DONE'); say(SAY.notyet); return; }
        api.sfx.alert(); leaveT = now;
        setTimeout(() => {
          served++; cup = null; leaveT = 0; arriveT = performance.now(); save();
          if (served >= NEED) { finished = true; say(SAY.done); api.sfx.clap(); setTimeout(() => api.done(), 700); }
          else say(SAY.next[(served - 1 + plan.length) % SAY.next.length]);
        }, 900);
      }
    };
    const click = (e) => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
      for (let i = 0; i < 3; i++) if (Math.abs(x - CUPS[i][0]) < 17 && y > 110 && y < 194) return act('cup', i);
      if (inZ(Z.foam, x, y)) return act('foam'); if (inZ(Z.bone, x, y)) return act('bone'); if (inZ(Z.bell, x, y)) return act('bell');
    };
    c.addEventListener('mousedown', click);
    const off = api.onKey((e, down) => {
      if (!down || e.repeat) return; const k = e.key.toLowerCase();
      if (k === '1' || k === '2' || k === '3') act('cup', +k - 1); else if (k === 'f') act('foam'); else if (k === 'b') act('bone'); else if (k === 'enter') act('bell');
    });
    // ---------- art
    const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const text = (s, x, y, col, sz = 8, al = 'center') => { g.font = `${sz}px 'Press Start 2P', monospace`; g.textAlign = al; g.textBaseline = 'top'; g.fillStyle = col; g.fillText(s, Math.round(x), Math.round(y)); };
    const blob = (ox, oy, k, cx, cy, rx, ry, col) => {   // pixel ellipse in art units (scale k) -> crisp round shapes
      for (let dy = -ry; dy <= ry; dy++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy / (ry + 0.5)) ** 2))); px(ox + (cx - w) * k, oy + (cy + dy) * k, (2 * w + 1) * k, k, col); }
    };
    const CUPH = [12, 17, 22];
    const boneArt = (x, y, k = 1) => { const P = (a, b, w, h, col) => px(x + a * k, y + b * k, w * k, h * k, col); P(1, 1, 8, 4, '#1c1828'); P(0, 0, 4, 3, '#1c1828'); P(6, 0, 4, 3, '#1c1828'); P(0, 3, 4, 3, '#1c1828'); P(6, 3, 4, 3, '#1c1828'); P(1, 1, 2, 1, '#fbf6ea'); P(7, 1, 2, 1, '#fbf6ea'); P(1, 4, 2, 1, '#fbf6ea'); P(7, 4, 2, 1, '#fbf6ea'); P(2, 2, 6, 2, '#fbf6ea'); };
    const dollop = (cx, y, w, k) => { px(cx - w / 2 - k, y - k, w + 2 * k, 5 * k, '#1c1828'); px(cx - w / 2, y, w, 4 * k, '#fff8ea'); px(cx - w / 2, y + 3 * k, w, k, '#e8d8b8'); px(cx - w / 2 + k, y, w / 3, k, '#ffffff'); };
    const cupArt = (cx, b, size, k = 1, foam = 0, bones = 0) => {   // cup centred at cx, bottom b, at integer scale k
      const h = CUPH[size] * k, wt = (12 + size * 2) * k, wb = (9 + size * 2) * k;
      for (let r = 0; r < h; r += k) { const w = Math.round((wt - (wt - wb) * r / h) / k) * k; px(cx - w / 2 - k, b - h + r, w + 2 * k, k, '#1c1828'); px(cx - w / 2, b - h + r, w, k, r < 2 * k ? '#ffe0ea' : '#fbf6ea'); }
      px(cx - wt / 2, b - h + 5 * k, wt, 3 * k, '#f45f8c');
      blob(cx - k, b - h + 10 * k + size * k, k, 0, 0, 1, 1, '#f45f8c');
      for (let i = 0; i < foam; i++) dollop(cx, b - h - 4 * k - i * 4 * k, wt - 2 * k - i * 3 * k, k);
      const top = b - h - 4 * k - Math.max(0, foam - 1) * 4 * k;
      for (let i = 0; i < bones; i++) boneArt(cx - 15 + i * 10, top - 7 - (i % 2) * 3, 1);
    };
    const DOGART = {
      poodle(o, k, P, B) { B(13, 27, 11, 6, '#ff8ab0'); B(4, 14, 4, 7, '#f45f8c'); B(22, 14, 4, 7, '#f45f8c'); B(13, 12, 8, 8, '#ffc8da'); B(13, 3, 5, 3, '#ffc8da'); B(13, 16, 4, 3, '#ffe0ea');
        P(9, 10, 2, 2, '#1c1828'); P(16, 10, 2, 2, '#1c1828'); P(12, 14, 3, 2, '#1c1828'); P(6, 21, 15, 2, '#6e9ef0'); P(12, 23, 3, 2, '#ffd84a'); },
      pug(o, k, P, B) { B(13, 27, 11, 6, '#e0b878'); B(5, 6, 3, 3, '#3a2818'); B(21, 6, 3, 3, '#3a2818'); B(13, 13, 9, 8, '#e8c088'); B(13, 17, 5, 4, '#3a2818');
        P(10, 7, 7, 1, '#c89a60'); P(11, 9, 5, 1, '#c89a60'); B(9, 12, 2, 2, '#1c1828'); B(17, 12, 2, 2, '#1c1828'); P(8, 11, 1, 1, '#fbf6ea'); P(16, 11, 1, 1, '#fbf6ea'); P(12, 16, 3, 1, '#1c1828'); P(5, 22, 17, 2, '#f45f8c'); },
      doxie(o, k, P, B) { B(12, 27, 11, 6, '#40b8b4'); for (let i = 0; i < 6; i++) P(3 + i * 4, 25, 2, 2, '#fbf6ea'); B(11, 13, 7, 7, '#a0602c'); B(19, 16, 6, 3, '#a0602c');
        P(24, 14, 2, 2, '#1c1828'); B(7, 16, 3, 6, '#6a3a18'); P(13, 11, 2, 2, '#1c1828'); P(5, 21, 13, 2, '#ffd84a'); },
    };
    const dogArt = (kind, x, b, now, happy) => {   // 26 x 34 art units at x2, bottom on the counter
      const k = 2, oy = b - 34 * k, P = (a, bb, w, h, col) => px(x + a * k, oy + bb * k, w * k, h * k, col);
      const B = (cx, cy, rx, ry, col) => { blob(x, oy, k, cx, cy, rx + 1, ry + 1, '#1c1828'); blob(x, oy, k, cx, cy, rx, ry, col); };
      g.save(); if (happy && ((now / 120) | 0) % 2) g.translate(0, -2);
      DOGART[kind](null, k, P, B);
      if (happy) { P(kind === 'doxie' ? 20 : 12, 18, 3, 3, '#ff6b6b'); }
      g.restore();
    };
    const bubble = (o, x, y) => {
      const w = 172, h = 60;
      px(x, y, w, h, '#1c1828'); px(x + 2, y + 2, w - 4, h - 4, '#fbf6ea');
      px(x - 8, y + 40, 10, 6, '#1c1828'); px(x - 2, y + 42, 6, 3, '#fbf6ea');   // tail towards the dog
      // 1. cup size
      px(x + 6, y + 6, 44, 48, '#ffe0ea'); cupArt(x + 26, y + 52, o.size, 2); text('SML'[o.size], x + 44, y + 9, '#a8325d', 7);
      // 2. foam tower
      px(x + 56, y + 6, 40, 48, '#eef4f8'); for (let i = 0; i < o.foam; i++) dollop(x + 76, y + 44 - i * 10, 26 - i * 4, 2);
      text(`${o.foam}`, x + 90, y + 9, '#6a6478', 7);
      // 3. bones
      px(x + 102, y + 6, 64, 48, '#fff4d8');
      if (o.bones === 0) { boneArt(x + 124, y + 22, 2); g.strokeStyle = '#ff3c3c'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 116, y + 44); g.lineTo(x + 152, y + 14); g.stroke(); }
      else for (let i = 0; i < o.bones; i++) boneArt(x + 106 + (i % 2) * 28 + (i === 2 ? 14 : 0), y + 12 + (i >= 2 ? 22 : (i % 2) * 6), 2);
      text(`${o.bones}`, x + 160, y + 9, '#6a6478', 7);
    };
    const btn = (x, y, w, h, hot, col = '#fbf6ea') => { const d = hot ? 2 : 0; px(x, y + 3, w, h, '#1c1828'); px(x, y + d, w, h, '#1c1828'); px(x + 2, y + 2 + d, w - 4, h - 4, col); };
    const draw = (now) => {
      const o = order();
      // café wall
      px(0, 0, W, COUNTER, '#f4ecd8'); for (let i = 0; i < W; i += 24) px(i, 0, 12, COUNTER, '#f8f0de');
      px(2, 2, 82, 15, '#1c1828'); px(4, 4, 78, 11, '#2b3a2e'); text('PUP CAFE', 43, 6, '#ffd84a', 6);
      // the dog mom (manager), watching
      const talk = now - talkT < 900 && ((now / 150) | 0) % 2, mi = talk ? momTalk : mom;
      if (mi.complete && mi.naturalWidth) g.drawImage(mi, 0, 0, 16, 30, 280, COUNTER - 58, 32, 60);
      for (let i = 0; i < NEED; i++) { const on = i < served + (leaveT ? 1 : 0); blob(282 + i * 11, 22, 1, 0, 0, 4, 4, '#1c1828'); blob(282 + i * 11, 22, 1, 0, 0, 3, 3, on ? '#7cf29b' : '#4a3f5c'); }
      // dog at the counter + order bubble
      if (served < NEED) {
        const k = Math.min(1, (now - arriveT) / 400), lk = leaveT ? Math.min(1, (now - leaveT) / 900) : 0;
        const dx = -60 + k * 76 + lk * 320;
        dogArt(o.dog, dx, COUNTER + 4, now, !!leaveT);
        if (k >= 1 && !leaveT) bubble(o, 82, 12);
        if (leaveT) { text('<3', dx + 26, 20 - lk * 10, '#f45f8c', 10); }
      }
      // counter
      px(0, COUNTER, W, 8, '#1c1828'); px(0, COUNTER + 1, W, 5, '#8a5a2b'); px(0, COUNTER + 1, W, 1, '#c9853a');
      px(0, COUNTER + 8, W, H - COUNTER - 8, '#5a3a2a'); for (let i = 0; i < W; i += 20) px(i, COUNTER + 8, 1, 94, '#4a2e20');
      // cups
      CUPS.forEach(([x, l], i) => { const hot = now - (press['cup' + i] || 0) < 120, d = hot ? 2 : 0; btn(x - 17, 112, 34, 80, hot, '#ffe0ea'); cupArt(x, 182 + d, i, 2); text(l, x, 118 + d, '#a8325d', 8); });
      // foam machine + the cup being built
      const fh = now - (press.foam || 0) < 150, fd = fh ? 2 : 0;
      btn(Z.foam[0], Z.foam[1], Z.foam[2], 34, fh, '#c8c4d8'); text('FOAM', 160, 120 + fd, '#1c1828', 7); px(130, 132 + fd, 60, 3, '#9a94b0');
      px(154, 146, 12, 6 + fd, '#1c1828'); px(156, 146, 8, 4 + fd, '#9a94b0');
      if (fh) px(158, 154, 4, 10, '#fff8ea');
      px(126, 192, 68, 4, '#1c1828'); px(128, 190, 64, 3, '#c8c4d8');   // drip tray
      if (cup) cupArt(160, 190, cup.size, 2, cup.foam, cup.bones);
      else { px(146, 160, 28, 28, 'rgba(0,0,0,.2)'); text('CUP?', 160, 170, '#c9a07a', 6); }
      if (toss && now - toss.t < 600) { const k = (now - toss.t) / 600; g.save(); g.translate(160 + k * 90, 190 - Math.sin(k * Math.PI) * 70); g.rotate(k * 6); cupArt(0, 0, toss.size, 2, toss.foam, toss.bones); g.restore(); }
      // bone jar
      const bh = now - (press.bone || 0) < 150, bd = bh ? 2 : 0;
      btn(Z.bone[0], Z.bone[1], Z.bone[2], Z.bone[3], bh, '#cfe8f0');
      px(209, 128 + bd, 30, 5, '#1c1828'); px(211, 129 + bd, 26, 3, '#f45f8c');
      for (let i = 0; i < 4; i++) boneArt(210 + (i % 2) * 14, 142 + ((i / 2) | 0) * 10 + bd, 1);
      text('BONE', 224, 168 + bd, '#1c1828', 6);
      // bell
      const lh = now - (press.bell || 0) < 150, ld = lh ? 2 : 0;
      px(258, 184, 52, 6, '#1c1828'); px(262, 182, 44, 3, '#a87a10');
      g.fillStyle = '#1c1828'; g.beginPath(); g.arc(284, 180 + ld, 20, Math.PI, 0); g.fill();
      g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(284, 180 + ld, 18, Math.PI, 0); g.fill(); px(272, 168 + ld, 6, 3, '#fff3a0');
      px(281, 156 + ld, 6, 4, '#1c1828');
      text('SERVE', 284, 140, '#ffd84a', 7);
      if (lh) { px(254, 152, 3, 3, '#ffd84a'); px(312, 152, 3, 3, '#ffd84a'); }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    root.__s = { plan, get served() { return served; }, get cup() { return cup; }, get busy() { return !!leaveT || performance.now() - arriveT < 450; } };
    return { destroy() { cancelAnimationFrame(raf); c.removeEventListener('mousedown', click); off(); } };
  },
};
