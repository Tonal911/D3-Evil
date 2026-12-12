// Make Us an Ad: read the theater kids' vibe brief, pick image/slogan/font that match it, then "make it more sparkle" (tap 5 sparkles fast). 2 ads.
const P = { k: '#1c1828', c: '#f4ecd8', w: '#fbf6ea', p: '#f45f8c', t: '#9fe8e0', T: '#40b8b4', y: '#ffd84a', g: '#7cf29b', r: '#ff6b6b', b: '#6e9ef0', n: '#8a8396', o: '#8a5a2b' };
const ICON = {
  sad: ['..........', '...nnnn...', '.nnnnnnnn.', 'nnnnnnnnnn', '.nnnnnnnn.', '..........', '.b..b..b..', '..b..b..b.', '.b..b..b..', '..........'],
  pop: ['....y.....', '....y.....', '.y.yyy.y..', '..yyyyy...', 'yyyyryyyy.', '..yyyyy...', '.y.yyy.y..', '....y.....', '....y.....', '..........'],
  broadway: ['..........', '...kkkk...', '...kkkk...', '...kkkk...', '...kkkk...', '...pppp...', '.kkkkkkkk.', '..........', '.y..y...y.', '..........'],
  linkedin: ['..........', '...oooo...', '...o..o...', '.oooooooo.', '.oooooooo.', '.ooooyooo.', '.oooooooo.', '.oooooooo.', '..........', '..........'],
  spooky: ['...wwww...', '..wwwwww..', '.wwkwwkww.', '.wwkwwkww.', '.wwwwwwww.', '.wwwkkwww.', '.wwwwwwww.', '.wwwwwwww.', '.ww.ww.ww.', '..........'],
  cottage: ['..........', '...rrrr...', '..rrwrrr..', '.rrrrrrwr.', '.rwrrrrrr.', '....cc....', '....cc....', '...cccc...', '.gggggggg.', '..........'],
  y2k: ['...bbbb...', '...bttb...', '...bttb...', '...bbbb...', '...nnnn...', '...nknn...', '...nnkn...', '...nknn...', '...nnnn...', '..........'],
};
const OPT = {
  sad: ['RAIN CLOUD', 'WE TRIED. WE CRIED.', 'WEEPY SERIF'], pop: ['STARBURST', 'WOW! YES! BUY!', 'BUBBLEGUM'],
  broadway: ['TOP HAT', 'ONE NIGHT ONLY. FOREVER.', 'MARQUEE'], linkedin: ['BRIEFCASE', 'THRILLED TO ANNOUNCE...', 'CORPORATE SANS'],
  spooky: ['GHOST', "IT'S BEHIND YOU. (DEALS)", 'DRIP'], cottage: ['MUSHROOM', 'SLOW LIVING. FAST SHIPPING.', 'HAND-LETTERED'],
  y2k: ['FLIP PHONE', 'TXT US L8R :)', 'CHROME'],
};
const STYLE = {
  sad: { f: 'italic {s}px Georgia, serif', fill: P.b }, pop: { f: "900 {s}px 'Arial Black', sans-serif", fill: P.p, stroke: P.k },
  broadway: { f: "{s}px 'Press Start 2P', monospace", fill: P.y, bg: P.k, dots: 1 }, linkedin: { f: '{s}px Arial, sans-serif', fill: '#2a5db0' },
  spooky: { f: "bold {s}px 'Courier New', monospace", fill: '#3fa95a', drip: 1 }, cottage: { f: 'italic {s}px cursive', fill: P.o },
  y2k: { f: "italic bold {s}px 'Trebuchet MS', sans-serif", fill: '#b8c4d8', stroke: P.T },
};
const BRIEFS = [
  ['Make it pop, but sad.', ['pop', 'sad']], ['Broadway, but make it LinkedIn.', ['broadway', 'linkedin']],
  ['Spooky, but like... cottagecore.', ['spooky', 'cottage']], ['Y2K, but emotionally devastating.', ['y2k', 'sad']],
  ['A haunted Broadway revival.', ['spooky', 'broadway']], ['Pop! But for the cottage.', ['pop', 'cottage']],
  ['Sad girl LinkedIn energy.', ['sad', 'linkedin']], ['Y2K Broadway. Jazz hands, dial-up.', ['y2k', 'broadway']],
];
const STEPS = ['IMAGE', 'SLOGAN', 'FONT'];
const VIBE = { sad: 'SAD', pop: 'POP', broadway: 'BROADWAY', linkedin: 'LINKEDIN', spooky: 'SPOOKY', cottage: 'COTTAGE', y2k: 'Y2K' };
const LINES = ['We are SO not a brand. Make us a brand.', 'Think Hamilton, but it sells oat milk.', 'Our last ad was a feeling. We need a thing.',
  'Can it be giving? Like, giving GIVING?', 'We workshopped this for 9 hours. Vibes only.', 'Our tagline is a jazz square.'];
const WRONG = ['That is NOT the vibe. That is A vibe.', 'Too literal. Can you un-literal it?', 'Hmm. It reads... community theater.', 'No. But keep that energy. Elsewhere.'];
const MORE = ['Love it. Now make it more ✨.', 'Okay but... more ✨?', 'It needs ✨. It needs ✨✨.'];

export default {
  id: 'makead',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 400; c.style.cssText = 'width:640px;height:400px;display:block;cursor:pointer';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random, rnd = (n) => (R() * n) | 0;
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const sv = api.saved;
    const st = sv && sv.briefs ? { briefs: sv.briefs, ad: sv.ad || 0, step: Math.min(sv.step || 0, 3), ch: sv.ch || [] }
      : { briefs: shuffle([...BRIEFS.keys()]).slice(0, 2), ad: 0, step: 0, ch: [] };
    let opts = [], crossed = new Set(), sel = 0, hits = 0, sp = null, lock = 0, finished = false, raf = 0, flashOk = 0, line = 0;
    const brief = () => BRIEFS[st.briefs[st.ad]];
    const say = (arr) => api.say(arr[(line++) % arr.length]);
    const prog = () => api.progress((st.ad * 4 + st.step + (st.step === 3 ? hits / 5 : 0)) / 8, { briefs: st.briefs, ad: st.ad, step: st.step, ch: st.ch });
    const newOpts = () => {
      const tags = brief()[1], good = tags[rnd(2)];
      const bad = shuffle(Object.keys(OPT).filter((t) => !tags.includes(t))).slice(0, 2);
      opts = shuffle([good, ...bad]); crossed = new Set(); sel = 0;
    };
    const spawn = (now) => { sp = { x: 40 + R() * 560, y: 80 + R() * 300, t0: now + 120, life: st.ad ? 950 : 1150 }; };
    const enter = () => { if (st.step < 3) { newOpts(); if (st.step === 0 && brief()) api.say(`"${brief()[0]}" ${LINES[(line++) % LINES.length]}`); } else { hits = 0; sp = null; say(MORE); } };
    const pick = (i) => {
      if (finished || st.step > 2 || crossed.has(i) || !opts[i]) return;
      if (brief()[1].includes(opts[i])) { st.ch[st.step] = opts[i]; st.step++; api.sfx.pop(); flashOk = performance.now(); enter(); prog(); }
      else { crossed.add(i); api.mistake('NOT THE VIBE'); say(WRONG); if (sel === i) sel = [0, 1, 2].find((k) => !crossed.has(k)); }
    };
    const click = (e) => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) * 640 / r.width, y = (e.clientY - r.top) * 400 / r.height, now = performance.now();
      if (finished) return;
      if (st.step < 3) { for (let i = 0; i < 3; i++) if (x > 250 && x < 620 && y > 110 + i * 92 && y < 190 + i * 92) pick(i); return; }
      if (now < lock) return;
      if (sp && now > sp.t0 && Math.hypot(x - sp.x, y - sp.y) < 26) {
        hits++; api.sfx.twinkle ? api.sfx.twinkle() : api.sfx.pop(); sp = null; prog();
        if (hits >= 5) {
          api.sfx.clap && api.sfx.clap(); st.ad++; st.step = 0; st.ch = [];
          if (st.ad >= 2) { finished = true; api.say('It is giving. It is GIVING. Standing ovation.'); setTimeout(() => api.done(), 500); return; }
          api.say('ICONIC. Okay, next one. New vibe.'); enter(); prog();
        }
      } else { lock = now + 250; api.mistake('MISSED'); }
    };
    c.addEventListener('mousedown', click);
    const off = api.onKey((e, down) => {
      if (!down || finished || st.step > 2) return;
      if (e.key >= '1' && e.key <= '3') pick(+e.key - 1);
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { const d = e.key === 'ArrowUp' ? 2 : 1; for (let k = 0; k < 3; k++) { sel = (sel + d) % 3; if (!crossed.has(sel)) break; } }
      else if (e.key === 'Enter' || e.key === ' ') pick(sel);
    });
    const T = (s, x, y, sz, col, al = 'left', f = 'VT323') => { g.font = `${sz}px '${f}', monospace`; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y); };
    const icon = (tag, x, y, b) => { ICON[tag].forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') { g.fillStyle = P[ch]; g.fillRect(x + i * b, y + j * b, b, b); } })); };
    const wrap = (s, maxW) => { const out = []; let cur = ''; for (const w of s.split(' ')) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; } out.push(cur); return out; };
    const styled = (tag, s, cx, y, sz, maxW) => {
      const S = STYLE[tag]; g.font = S.f.replace('{s}', sz); g.textAlign = 'center';
      const ls = wrap(s, maxW);
      ls.forEach((l, i) => {
        const yy = y + i * (sz + 6), w = g.measureText(l).width;
        if (S.bg) { g.fillStyle = S.bg; g.fillRect(cx - w / 2 - 6, yy - sz - 4, w + 12, sz + 10); if (S.dots) for (let d = cx - w / 2 - 4; d < cx + w / 2 + 4; d += 8) { g.fillStyle = P.y; g.fillRect(d, yy - sz - 4, 3, 3); g.fillRect(d, yy + 3, 3, 3); } }
        if (S.stroke) { g.lineWidth = 4; g.strokeStyle = S.stroke; g.strokeText(l, cx, yy); }
        g.fillStyle = S.fill; g.fillText(l, cx, yy);
        if (S.drip) for (let d = 0; d < w; d += 13) g.fillRect(cx - w / 2 + d, yy, 3, 4 + ((d * 7) % 9));
      });
    };
    const box = (x, y, w, h, fill, bd = P.k) => { g.fillStyle = bd; g.fillRect(x, y, w, h); g.fillStyle = fill; g.fillRect(x + 4, y + 4, w - 8, h - 8); };
    const star = (x, y, s, col) => { g.fillStyle = col; g.fillRect(x - s, y - s / 4, s * 2, s / 2); g.fillRect(x - s / 4, y - s, s / 2, s * 2); g.fillRect(x - s / 2, y - s / 2, s, s); };
    const draw = (now) => {
      g.fillStyle = '#2b2640'; g.fillRect(0, 0, 640, 400);
      for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#8b2b4f' : '#a8325d'; g.fillRect(i * 40, 0, 40, 64); }
      box(10, 6, 620, 56, P.w);
      T('VIBE', 22, 40, 10, P.p, 'left', 'Press Start 2P'); T(`AD ${Math.min(st.ad + 1, 2)}/2`, 618, 40, 10, P.n, 'right', 'Press Start 2P');
      { const vb = BRIEFS[st.briefs[Math.min(st.ad, 1)]][1];
        vb.forEach((tag, k) => { const x = 82 + k * 250; box(x, 8, 48, 50, '#c8bfe0'); icon(tag, x + 4, 13, 4); T(VIBE[tag], x + 58, 44, 16, P.k, 'left', 'Press Start 2P'); });
        T('+', 312, 44, 20, P.p, 'center', 'Press Start 2P'); }
      // poster
      box(20, 76, 210, 314, now - flashOk < 200 ? P.y : P.c);
      const pb = BRIEFS[st.briefs[Math.min(st.ad, 1)]];
      if (st.ch[0]) { g.fillStyle = '#c8bfe0'; g.fillRect(55, 96, 140, 140); icon(st.ch[0], 55, 96, 14); } else { g.fillStyle = '#d9cfba'; g.fillRect(55, 96, 140, 140); T('?', 125, 186, 48, P.n, 'center', 'Press Start 2P'); }
      if (st.ch[1]) styled(st.ch[2] || 'linkedin', OPT[st.ch[1]][1], 125, 276, st.ch[2] ? 22 : 18, 190); else { g.fillStyle = '#d9cfba'; g.fillRect(40, 258, 170, 50); T('?', 125, 300, 28, P.n, 'center', 'Press Start 2P'); }
      T('THEATER KIDS(TM)', 125, 378, 8, P.n, 'center', 'Press Start 2P');
      if (st.step < 3 && !finished) {
        T(`${STEPS[st.step]}`, 250, 98, 12, P.y, 'left', 'Press Start 2P'); for (let k = 0; k < 3; k++) { g.fillStyle = k < st.step ? P.g : k === st.step ? P.y : '#4a4460'; g.fillRect(560 + k * 22, 86, 16, 12); }
        opts.forEach((tag, i) => {
          const y = 110 + i * 92, x = 250;
          box(x, y, 370, 80, crossed.has(i) ? '#6a6478' : sel === i ? P.t : P.w, sel === i ? P.p : P.k);
          T(String(i + 1), x + 22, y + 50, 16, P.k, 'center', 'Press Start 2P');
          if (st.step === 0) { g.fillStyle = P.k; g.fillRect(x + 142, y + 6, 76, 68); g.fillStyle = '#c8bfe0'; g.fillRect(x + 146, y + 10, 68, 60); icon(tag, x + 150, y + 10, 6); }
          else if (st.step === 1) styled('linkedin', OPT[tag][1], x + 200, y + 46, 20, 300);
          else styled(tag, 'Aa Bb Cc', x + 200, y + 52, 30, 300);
          if (crossed.has(i)) { g.fillStyle = P.r; for (let d = 0; d < 360; d += 6) g.fillRect(x + 6 + d, y + 10 + d * 60 / 360, 8, 6); }
        });
      } else if (!finished) {
        T('MAKE IT MORE SPARKLE!', 250, 98, 12, P.y, 'left', 'Press Start 2P');
        for (let i = 0; i < 5; i++) star(270 + i * 34, 160, 10, i < hits ? P.y : '#4a4460');
        if (!sp) spawn(now);
        else if (now > sp.t0) {
          const a = (now - sp.t0) / sp.life;
          if (a > 1) { sp = null; lock = 0; api.mistake('TOO SLOW'); api.say('Less sparkle?? In THIS economy??'); }
          else { const s = 10 + Math.sin(a * Math.PI) * 10; star(sp.x, sp.y, s + 4, P.k); star(sp.x, sp.y, s, a > 0.7 ? P.p : P.y); g.fillStyle = P.w; g.fillRect(sp.x - 2, sp.y - 2, 4, 4); }
        }
      } else T('STANDING OVATION', 425, 220, 14, P.y, 'center', 'Press Start 2P');
      raf = requestAnimationFrame(draw);
    };
    c.__st = () => ({ st, opts, sp, hits, tags: brief() && brief()[1] });
    enter();
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); off(); c.removeEventListener('mousedown', click); } };
  },
};
