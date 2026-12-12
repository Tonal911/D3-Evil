// Chicken Magazine: "Write the Headline". Our readers are chickens. They can't read, so headlines are pictures.
// Each chicken in the focus group flashes what it craves (one after another). Then click the picture-words in the
// same order, left to right (or keys 1-8). Right word = that chicken goes nuts. Wrong word = confusion, they show you again.
// FOX makes everyone panic (unless that chicken is into true crime). Round 1: 3 words. Round 2: 4 words.
const TILES = ['corn', 'worm', 'egg', 'bug', 'bread', 'fox', 'kpi', 'wifi'];
const LABEL = { corn: 'CORN', worm: 'WORM', egg: 'EGG', bug: 'BUG', bread: 'BREAD', fox: 'FOX!', kpi: 'KPIs', wifi: 'WIFI' };
const FOOD = ['corn', 'worm', 'egg', 'bug', 'bread'];
const BODY = [
  '..........rr....', '.........rrrr...', '........kwwwwk..', '........kwwkwk..', '........kwwwwkyy', '........kwwwwkr.',
  'k.......kwwwwk..', 'kk.....kwwwwwk..', 'kwk...kwwwwwwk..', 'kwwkkkwwwwwwwk..', 'kwwwwwwggwwwwk..', '.kwwwwgggwwwk...',
  '..kwwwwggwwk....', '...kkkkkkkk.....', '.....y...y......', '....yy..yy......'];
const HUES = ['#fbf6ea', '#f0c890', '#fbf6ea', '#c8a070'];   // white, buff, white, brown hens
const ROUND_WORDS = [3, 4];
const DONE_LINES = ['Pulitzer. A Pulitzer for chickens.', 'They are crying. Chickens do not cry. That is the power of journalism.'];
export default {
  id: 'headline',
  mount(root, api) {
    const W = 320, H = 200;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;display:block;cursor:pointer';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random;
    let round = Math.min(2, (api.saved && api.saved.round) | 0), raf = 0, fin = false, phase = 'show', want = [], picked = [], tray = [], showT = 0, showIdx = -1;
    const react = [0, 0, 0, 0].map(() => ({ k: '', t: 0 }));
    let talkUntil = 0, panic = 0, stampT = 0, hoverTile = -1;
    const timers = []; const later = (f, ms) => timers.push(setTimeout(f, ms));
    const ed = new Image(); ed.src = '/assets/chars16/chickenmag.png';
    const edT = new Image(); edT.src = '/assets/chars16/chickenmag_talk.png';
    const say = (t) => { api.say(t); talkUntil = performance.now() + 1100; };
    const CX = (i) => 92 + i * 60;   // chicken x centres
    const startRound = () => {
      if (round >= 2) { fin = true; say(DONE_LINES[1]); later(() => api.done(), 700); return; }
      const nw = ROUND_WORDS[round], pool = FOOD.slice().sort(() => R() - 0.5);
      want = pool.slice(0, nw);
      if (round === 1) want[(R() * nw) | 0] = 'fox';   // one hen is really into true crime
      picked = []; tray = TILES.slice().sort(() => R() - 0.5);
      say(round === 0 ? 'Our readers cannot read. Give them a headline they can FEEL. Watch the focus group.' : 'Cover two. Four words. Bigger story. Watch them closely.');
      reshow(700);
    };
    const reshow = (delay = 250) => { phase = 'show'; showIdx = -1; showT = performance.now() + delay; };
    const pick = (ti) => {
      if (fin || phase !== 'pick' || ti < 0 || ti >= tray.length) return;
      const w = tray[ti], i = picked.length, now = performance.now();
      if (w === want[i]) {
        picked.push(w); react[i] = { k: 'love', t: now }; api.sfx.pop();
        if (w === 'fox') say('Bertha loves true crime. Do not ask.');
        api.progress((round + picked.length / want.length) / 2, { round });
        if (picked.length === want.length) {
          phase = 'done'; stampT = now; api.sfx.clap(); for (let k = 0; k < want.length; k++) react[k] = { k: 'love', t: now };
          say(round === 0 ? DONE_LINES[0] : 'They are EATING the magazine. That is a five-star review.');
          later(() => { round++; api.progress(round / 2, { round }); startRound(); }, 1300);
        }
        return;
      }
      if (w === 'fox') { panic = now; api.mistake('FOX!!!'); say('You put FOX on the cover?! Half of them fainted. The other half filed a complaint.'); for (let k = 0; k < 4; k++) react[k] = { k: 'panic', t: now }; }
      else { react[i] = { k: 'huh', t: now }; api.mistake(w === 'kpi' || w === 'wifi' ? 'THEY DON\'T DO ' + LABEL[w] : 'WRONG CRAVING'); say(w === 'kpi' ? 'KPIs? They are chickens. Their only KPI is corn.' : w === 'wifi' ? 'They do not have wifi. They have a barn.' : 'Wrong. She wanted something else. Look again.'); }
      picked = []; later(() => { if (!fin && phase === 'pick') reshow(); }, 650);
    };
    const tileRect = (i) => [6 + i * 39, 150, 35, 44];
    const at = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
    const hit = (x, y) => { for (let i = 0; i < 8; i++) { const [tx, ty, tw, th] = tileRect(i); if (x >= tx && x < tx + tw && y >= ty && y < ty + th) return i; } return -1; };
    const md = (e) => { const [x, y] = at(e); pick(hit(x, y)); };
    const mm = (e) => { const [x, y] = at(e); hoverTile = hit(x, y); };
    c.addEventListener('mousedown', md); c.addEventListener('mousemove', mm);
    const offKey = api.onKey((e, down) => { if (down && !e.repeat && e.key >= '1' && e.key <= '8') pick(+e.key - 1); });

    const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const T = (s, x, y, sz, col, al = 'center') => { g.font = `${sz}px 'Press Start 2P'`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'top'; g.fillText(s, Math.round(x), Math.round(y)); };
    const icon = (k, x, y, s = 1) => {   // ~20x18 picture-words, top-left at x, y
      const p = (a, b, w, h, col) => px(x + a * s, y + b * s, w * s, h * s, col);
      switch (k) {
        case 'corn': p(7, 0, 6, 16, '#1c1828'); p(8, 1, 4, 14, '#ffd84a'); for (let j = 0; j < 7; j++) p(9 + (j % 2), 2 + j * 2, 1, 1, '#e0a820'); p(4, 8, 4, 10, '#2e9e4a'); p(12, 8, 4, 10, '#2e9e4a'); p(5, 9, 2, 8, '#7cf29b'); p(13, 9, 2, 8, '#7cf29b'); break;
        case 'worm': [[2, 10], [5, 7], [8, 9], [11, 11], [14, 9], [16, 6]].forEach(([a, b]) => { p(a, b, 4, 4, '#a8325d'); p(a + 1, b + 1, 2, 2, '#f45f8c'); }); p(17, 6, 1, 1, '#1c1828'); break;
        case 'egg': p(6, 1, 8, 2, '#1c1828'); p(4, 3, 12, 12, '#1c1828'); p(5, 15, 10, 2, '#1c1828'); p(7, 2, 6, 2, '#fbf6ea'); p(5, 4, 10, 11, '#fbf6ea'); p(6, 15, 8, 1, '#fbf6ea'); p(7, 5, 2, 3, '#ffffff'); break;
        case 'bug': p(5, 4, 10, 11, '#1c1828'); p(6, 5, 8, 9, '#2e9e4a'); p(9, 5, 1, 9, '#1c1828'); p(7, 1, 6, 4, '#1c1828'); for (let j = 0; j < 3; j++) { p(2, 6 + j * 3, 3, 1, '#1c1828'); p(15, 6 + j * 3, 3, 1, '#1c1828'); } p(7, 7, 1, 1, '#7cf29b'); break;
        case 'bread': p(3, 2, 14, 15, '#1c1828'); p(4, 3, 12, 13, '#c9853a'); p(5, 5, 10, 10, '#f4dca0'); p(3, 2, 3, 4, '#1c1828'); p(14, 2, 3, 4, '#1c1828'); p(4, 3, 3, 3, '#c9853a'); p(13, 3, 3, 3, '#c9853a'); break;
        case 'fox': p(3, 1, 3, 5, '#1c1828'); p(14, 1, 3, 5, '#1c1828'); p(3, 4, 14, 9, '#1c1828'); p(5, 13, 10, 3, '#1c1828'); p(4, 2, 1, 3, '#f08030'); p(15, 2, 1, 3, '#f08030'); p(4, 5, 12, 7, '#f08030'); p(6, 12, 8, 3, '#fbf6ea');
          p(4, 9, 3, 3, '#fbf6ea'); p(13, 9, 3, 3, '#fbf6ea'); p(7, 7, 2, 2, '#1c1828'); p(11, 7, 2, 2, '#1c1828'); p(9, 14, 2, 2, '#1c1828'); break;
        case 'kpi': p(2, 15, 16, 1, '#1c1828'); p(3, 10, 3, 5, '#6e9ef0'); p(8, 7, 3, 8, '#6e9ef0'); p(13, 3, 3, 12, '#6e9ef0'); p(3, 7, 2, 1, '#ff6b6b'); p(5, 5, 4, 1, '#ff6b6b'); p(9, 3, 4, 1, '#ff6b6b'); p(13, 1, 3, 1, '#ff6b6b'); break;
        case 'wifi': g.strokeStyle = '#2e5cc8'; g.lineWidth = 2 * s; for (let j = 1; j <= 3; j++) { g.beginPath(); g.arc(x + 10 * s, y + 15 * s, j * 4 * s, -2.4, -0.74); g.stroke(); } p(9, 14, 3, 3, '#2e5cc8'); break;
      }
    };
    const hen = (cx, by, s, hue, dir, now, r) => {   // feet at (cx, by)
      const pal = { k: '#1c1828', w: hue, g: '#d8c8a8', r: '#e03a3a', y: '#f0a030' };
      let ox = 0, oy = 0; const age = now - r.t;
      if (r.k === 'love' && age < 900) oy = -Math.abs(Math.sin(age / 90)) * 6;
      if (r.k === 'panic' && age < 1100) { ox = Math.sin(age / 20) * 3; oy = -Math.abs(Math.sin(age / 60)) * 4; }
      const x0 = Math.round(cx - 8 * s + ox), y0 = Math.round(by - 16 * s + oy);
      BODY.forEach((row, j) => { for (let i = 0; i < 16; i++) { const ch = row[i]; if (ch === '.') continue; const cxp = dir > 0 ? i : 15 - i; px(x0 + cxp * s, y0 + j * s, s, s, pal[ch]); } });
      if (r.k === 'love' && age < 900) { for (let k = 0; k < 2; k++) { const hy = y0 - 6 - (age / 900) * 14 - k * 6, hx = x0 + 6 + k * 14; px(hx, hy, 2, 2, '#f45f8c'); px(hx + 3, hy, 2, 2, '#f45f8c'); px(hx - 1, hy + 1, 7, 2, '#f45f8c'); px(hx + 1, hy + 3, 3, 2, '#f45f8c'); } }
      if (r.k === 'panic' && age < 1100) for (let k = 0; k < 4; k++) { const a = k * 1.6 + age / 200; px(cx + Math.cos(a) * (10 + age / 40), by - 20 + Math.sin(a) * 8 + age / 60, 3, 2, '#fbf6ea'); }
      if (r.k === 'huh' && age < 900) T('?', cx + 12, y0 - 10, 8, '#ffd84a');
    };
    const bubble = (cx, y, content, now) => {
      px(cx - 15, y, 30, 26, '#1c1828'); px(cx - 14, y + 1, 28, 24, '#fbf6ea'); px(cx - 3, y + 26, 4, 3, '#1c1828'); px(cx - 1, y + 29, 2, 2, '#1c1828');
      if (content === '?') T('?', cx, y + 9, 8, '#a89a78');
      else if (content === '...') T('...', cx + 1, y + 10, 6, '#a89a78');
      else if (content) icon(content, cx - 10, y + 4);
    };
    const draw = (now) => {
      // show phase: reveal cravings one at a time, then hide them
      if (phase === 'show' && now > showT) {
        showIdx++; showT = now + (showIdx < want.length ? 560 : 0);
        if (showIdx < want.length) api.sfx.step();
        else { phase = 'pick'; showIdx = -1; }
      }
      px(0, 0, W, H, '#2b2340');
      // the cover: masthead + headline slots
      px(4, 4, 312, 56, '#1c1828'); px(6, 6, 308, 52, '#fbf6ea');
      px(6, 6, 308, 14, '#f45f8c'); T('CHICKEN MAGAZINE', 160, 9, 8, '#fbf6ea');
      T(`COVER ${Math.min(round + 1, 2)}/2`, 310, 9, 5, '#fbf6ea', 'right');
      const nw = want.length;
      for (let i = 0; i < nw; i++) {
        const sw = 56, sx = 160 - (nw * (sw + 6) - 6) / 2 + i * (sw + 6), sy = 24, w = picked[i];
        px(sx, sy, sw, 32, w ? '#ffd84a' : '#e8dfc6'); px(sx, sy + 31, sw, 1, '#1c1828');
        if (w) { icon(w, sx + 4, sy + 6); T(LABEL[w], sx + 39, sy + 13, 5, '#1c1828'); }
        else if (phase === 'pick' && i === picked.length) { const b = Math.floor(now / 300) % 2; px(sx + sw / 2 - 1, sy + 8, 2, 16, b ? '#1c1828' : '#e8dfc6'); }
      }
      if (phase === 'done' && now - stampT < 1300) { g.save(); g.translate(262, 40); g.rotate(-0.2); g.strokeStyle = '#2e9e4a'; g.lineWidth = 2; g.strokeRect(-34, -9, 68, 18); T('PRINT IT', 0, -4, 6, '#2e9e4a'); g.restore(); }
      // the focus group, on a perch
      px(56, 136, 260, 6, '#1c1828'); px(58, 137, 256, 4, '#8a5a2b');
      for (let i = 0; i < 4; i++) {
        const cx = CX(i), active = i < nw;
        hen(cx, 137, 2, HUES[i], i % 2 ? -1 : 1, now, react[i]);
        if (!active) { T('z', cx + 14, 92 + Math.sin(now / 300) * 2, 6, '#9a94b0'); continue; }
        let content = '';
        if (phase === 'show') content = showIdx === i ? want[i] : showIdx > i ? '...' : '';
        else if (phase === 'pick') content = i < picked.length ? picked[i] : i === picked.length ? '?' : '';
        else content = want[i];
        if (content) bubble(cx, 70, content, now);
        if (phase === 'pick' && i === picked.length) { const b = Math.round(Math.sin(now / 120) * 2); g.fillStyle = '#ffd84a'; g.beginPath(); g.moveTo(cx - 4, 140 + b); g.lineTo(cx + 4, 140 + b); g.lineTo(cx, 146 + b); g.fill(); }
      }
      if (now - panic < 400) { g.fillStyle = `rgba(255,107,107,${0.3 * (1 - (now - panic) / 400)})`; g.fillRect(0, 0, W, H); }
      // the editor
      const tk = talkUntil > now && Math.floor(now / 140) % 2;
      if (ed.complete && ed.naturalWidth) g.drawImage(tk ? edT : ed, 0, 0, 16, 32, 10, 70, 32, 64);
      px(4, 134, 48, 8, '#1c1828'); px(6, 135, 44, 6, '#4a3f5c');
      // the tray of picture-words
      for (let i = 0; i < 8; i++) {
        const [tx, ty, tw, th] = tileRect(i), w = tray[i], live = phase === 'pick';
        const up = live && hoverTile === i ? -2 : 0;
        px(tx, ty + up, tw, th, '#1c1828'); px(tx + 1, ty + 1 + up, tw - 2, th - 2, live ? '#fbf6ea' : '#c8c0ac');
        if (w) { icon(w, tx + 7, ty + 5 + up); T(LABEL[w], tx + tw / 2, ty + 29 + up, 5, '#1c1828'); }
        T(String(i + 1), tx + 3, ty + 3 + up, 4, '#a89a78', 'left');
      }
      if (phase === 'show') { px(0, 146, W, 54, 'rgba(28,24,40,.45)'); T('WATCH THE HENS...', 160, 166, 8, '#ffd84a'); }
      raf = requestAnimationFrame(draw);
    };
    startRound();
    raf = requestAnimationFrame(draw);
    c.__st = () => ({ round, phase, want, picked: picked.length, tray, tileRect: [0, 1, 2, 3, 4, 5, 6, 7].map(tileRect) });
    return { destroy() { cancelAnimationFrame(raf); timers.forEach(clearTimeout); c.removeEventListener('mousedown', md); c.removeEventListener('mousemove', mm); offKey(); } };
  },
};
