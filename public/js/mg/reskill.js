// Reskill the Workforce: send each experienced candidate to the gig that uses NONE of their skills.
// Skills are icons; a gig sharing any icon with the card is a mistake. Keys 1-6, click, or arrows + Enter. 5 cards.
const ICONS = {
  // skills
  camera: ['..kkk...', 'kkkkkkkk', 'knnnnnnk', 'knnkknnk', 'knkbbknk', 'knnkknnk', 'knnnnnnk', 'kkkkkkkk'],
  fashion: ['........', '.pp..pp.', 'pppppppp', 'pppppppp', '.kpppp..', '..pppp..', '..pppp..', '..pppp..'],
  talking: ['.kkkkkk.', 'kwwwwwwk', 'kwkwwkwk', 'kwwwwwwk', '.kkkkkk.', '..kk....', '.kk.....', '........'],
  audio: ['..kkkk..', '.k....k.', 'k......k', 'k......k', 'rr....rr', 'rr....rr', 'rr....rr', '........'],
  nightlife: ['...kk...', '..mwmm..', '.mmwmwm.', 'mwmmwmmw', 'mmwmmwmm', '.mwmwmm.', '..mmwm..', '...mm...'],
  wiring: ['..k..k..', '..k..k..', '.kkkkkk.', '.kyyyyk.', '.kyyyyk.', '..kyyk..', '...kk...', '...k....'],
  driving: ['........', '..rrrr..', '.rbbbbr.', 'rrrrrrrr', 'rrrrrrrr', '.kk..kk.', '.kk..kk.', '........'],
  stamina: ['........', 'k......k', 'kk....kk', 'kkkkkkkk', 'kk....kk', 'k......k', '........', '........'],
  maps: ['..rrrr..', '.rrrrrr.', '.rrwwrr.', '.rrwwrr.', '.rrrrrr.', '..rrrr..', '...rr...', '...r....'],
  math: ['........', 'bbbbbbbb', '.b...b..', '.b...b..', '.b...b..', '.b...b..', 'b....bb.', '........'],
  finance: ['...g....', '.ggggg..', 'gg.g....', '.gggg...', '...g.gg.', 'ggggggg.', '...g....', '........'],
  tech: ['........', '.kkkkkk.', '.kttttk.', '.kttttk.', '.kkkkkk.', 'kkkkkkkk', 'nnnnnnnn', '........'],
  gaming: ['........', '.mmmmmm.', 'mmwmmmym', 'mwwwmrmm', 'mmwmmmmm', 'mmmmmmmm', '.mm..mm.', '........'],
  sales: ['...yyyyy', '..yyyyyy', '.yykyyyy', 'yyyyyyy.', '.yyyyy..', '..yyy...', '...y....', '........'],
  shipping: ['........', '.oooooo.', 'oooyyooo', 'oooyyooo', 'oooooooo', 'oooooooo', 'oooooooo', '........'],
  // jobs
  rocket: ['...ww...', '..wwww..', '..wbbw..', '..wwww..', '.rwwwwr.', 'rrwwwwrr', '...yy...', '..y..y..'],
  brain: ['........', '.pp.pp..', 'pppppppp', 'ppkpkppp', 'pppppkpp', 'pkppppkp', '.pppppp.', '...pp...'],
  bolt: ['....yyy.', '...yyy..', '..yyy...', '.yyyyyy.', '...yyy..', '..yyy...', '.yy.....', 'y.......'],
  fish: ['........', '..bbbb.b', '.bbbbbbb', 'bbkbbbb.', '.bbbbbbb', '..bbbb.b', '........', '........'],
  plane: ['...k....', '...kk...', 'nnnnnnn.', 'wwwwwwww', 'nnnnnnn.', '...kk...', '...k....', '........'],
  chef: ['.ww.ww..', 'wwwwwww.', 'wwwwwww.', '.wwwww..', '.wwwww..', '.nnnnn..', '........', '........'],
  book: ['.oooooo.', '.owwwwo.', '.owkkwo.', '.owwwwo.', '.owkkwo.', '.owwwwo.', '.oooooo.', '........'],
  hardhat: ['........', '...yy...', '..yyyy..', '.yyyyyy.', '.yyyyyy.', 'yyyyyyyy', '........', '........'],
  // gigs
  ring: ['..yyyy..', '.y....y.', 'y..kk..y', 'y..kk..y', '.y.kk.y.', '..yyyy..', '...nn...', '..nnnn..'],
  vinyl: ['..kkkk..', '.kkkkkk.', 'kkkddkkk', 'kkdrrdkk', 'kkdrrdkk', 'kkkddkkk', '.kkkkkk.', '..kkkk..'],
  scooter: ['......k.', '......k.', 'kkkkkkk.', 'rrrrkk..', 'rrrrk...', 'kk...kk.', 'kk...kk.', '........'],
  coin: ['..oooo..', '.oyyyyo.', 'oykkkyyo', 'oykyykyo', 'oykkkyyo', 'oykyykyo', '.ykkkyo.', '..oooo..'],
  stream: ['mmmmmmmm', 'mwwwwwwm', 'mwwrrwwm', 'mwwrrwwm', 'mwwwwwwm', 'mmmmmmmm', '...mm...', '..mmmm..'],
  dropship: ['.....k..', '.....kk.', 'kkkkkkkk', '.....kk.', '.oooook.', 'oooooo..', 'oyyooo..', 'oooooo..'],
};
const PAL = { k: '#1c1828', w: '#fbf6ea', y: '#ffd84a', r: '#ff6b6b', b: '#6e9ef0', g: '#2e9e4a', p: '#f45f8c', t: '#40b8b4', n: '#8a8396', d: '#4a4460', o: '#a8692c', m: '#9a6ad0', c: '#f4ecd8' };
const BINS = [['INFLUENCER', 'ring', ['camera', 'fashion', 'talking']], ['DJ', 'vinyl', ['audio', 'nightlife', 'wiring']], ['DELIVERY', 'scooter', ['driving', 'stamina', 'maps']],
  ['CRYPTO', 'coin', ['math', 'finance', 'tech']], ['STREAMER', 'stream', ['gaming', 'camera', 'tech']], ['DROPSHIP', 'dropship', ['sales', 'shipping', 'finance']]];
const CARDS = [['ROCKET SCIENTIST', 'rocket', ['math', 'tech', 'maps', 'wiring', 'talking']], ['NEUROSURGEON', 'brain', ['stamina', 'finance', 'nightlife', 'fashion']],
  ['ELECTRICIAN', 'bolt', ['wiring', 'driving', 'sales', 'tech']], ['MARINE BIOLOGIST', 'fish', ['maps', 'camera', 'stamina', 'shipping', 'audio']],
  ['AIRLINE PILOT', 'plane', ['maps', 'talking', 'nightlife', 'tech']], ['HEAD CHEF', 'chef', ['nightlife', 'stamina', 'camera', 'sales']],
  ['HISTORY PROF', 'book', ['talking', 'maps', 'gaming', 'finance']], ['ENGINEER', 'hardhat', ['math', 'driving', 'camera', 'sales']]];
const OK = ['Perfect mismatch! The grant is ours.', 'Zero transferable skills. Beautiful.', 'Another success story for the brochure.', 'He will be streaming by Tuesday.'];
const BCOL = ['#f45f8c', '#9a8cc8', '#7cf29b', '#ffd84a', '#6e9ef0', '#9fe8e0'];
const FACES = ['staffA', 'staffB', 'staffC', 'staffD', 'back2work'];
export default {
  id: 'reskill',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 400;
    c.style.cssText = 'width:640px;height:400px;display:block;cursor:pointer';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random, sv = api.saved;
    const deck = sv && sv.deck ? sv.deck : [...CARDS.keys()].sort(() => R() - 0.5).slice(0, 5);
    let n = sv ? sv.n | 0 : 0, sel = 0, raf = 0, fin = false, bad = new Set(), fly = null, li = 0;
    const faces = FACES.map((f) => { const im = new Image(); im.src = `/assets/chars16/${f}.png`; return im; });
    const T = (s, x, y, sz, col, al = 'center', f = 'Press Start 2P') => { g.font = `${sz}px '${f}', monospace`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); };
    const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const icon = (k, x, y, s) => ICONS[k].forEach((row, j) => { for (let i = 0; i < 8; i++) if (row[i] !== '.') rect(x + i * s, y + j * s, s, s, PAL[row[i]]); });
    const card = () => CARDS[deck[Math.min(n - (fly ? 1 : 0), 4)]];
    const shared = (b) => BINS[b][2].filter((t) => card()[2].includes(t));
    const bxy = (i) => [12 + (i % 3) * 208, 214 + ((i / 3) | 0) * 92];
    const send = (b) => {
      if (fin || fly || bad.has(b)) return; sel = b;
      const sh = shared(b);
      if (sh.length) { bad.add(b); api.mistake('SAME SKILL!'); api.say(`A ${card()[0].toLowerCase()} doing ${BINS[b][0].toLowerCase()}? That's practically their field.`); return; }
      fly = { b, t: performance.now() }; api.sfx.pop(); n++; api.progress(n / 5, { deck, n }); api.say(OK[li++ % 4]);
      setTimeout(() => { fly = null; bad = new Set(); if (n >= 5) { fin = true; api.say('Unemployment solved. Productivity... also solved, somehow.'); api.done(); } }, 320);
    };
    const off = api.onKey((e, down) => {
      if (!down) return; const k = e.key;
      if (k >= '1' && k <= '6') send(+k - 1);
      else if (k === 'ArrowLeft') sel = (sel + 5) % 6; else if (k === 'ArrowRight') sel = (sel + 1) % 6; else if (k === 'ArrowUp' || k === 'ArrowDown') sel = (sel + 3) % 6;
      else if (k === 'Enter' || k === ' ') send(sel);
    });
    const md = (e) => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) * 640 / r.width, y = (e.clientY - r.top) * 400 / r.height; for (let i = 0; i < 6; i++) { const [bx, by] = bxy(i); if (x > bx && x < bx + 200 && y > by && y < by + 84) send(i); } };
    c.addEventListener('mousedown', md);
    const chip = (k, x, y, s, hl) => { rect(x - 3, y - 3, 8 * s + 6, 8 * s + 6, hl ? '#ff6b6b' : '#1c1828'); rect(x - 1, y - 1, 8 * s + 2, 8 * s + 2, hl ? '#ffd0d0' : '#f4ecd8'); icon(k, x, y, s); };
    const draw = (now) => {
      rect(0, 0, 640, 400, '#2f4a5a'); for (let i = 0; i < 400; i += 16) rect(0, i, 640, 8, '#2b4452');
      for (let i = 0; i < 5; i++) { rect(12 + i * 22, 10, 16, 16, '#1c1828'); rect(14 + i * 22, 12, 12, 12, i < n ? '#7cf29b' : '#4a6474'); }
      T('NO MATCHING ICONS', 628, 18, 10, '#9fe8e0', 'right');
      if (!fin) {
        const k = fly ? Math.min(1, (now - fly.t) / 320) : 0, [fx, fy] = fly ? bxy(fly.b) : [140, 34];
        const sc = 1 - k * 0.6, cx = 140 + (fx - 140) * k, cy = 34 + (fy - 34) * k;
        g.save(); g.translate(cx, cy); g.scale(sc, sc);
        const cd = card();
        rect(0, 0, 360, 166, '#1c1828'); rect(4, 4, 352, 158, '#fbf6ea');
        // portrait + job badge
        rect(14, 14, 84, 100, '#9fe8e0'); const im = faces[deck[Math.min(n - (fly ? 1 : 0), 4)] % faces.length];
        if (im.complete && im.naturalWidth) { g.imageSmoothingEnabled = false; g.drawImage(im, 0, 9, 16, 20, 18, 16, 76, 95); }
        rect(70, 80, 44, 44, '#1c1828'); rect(73, 83, 38, 38, '#3a5a6c'); icon(cd[1], 76, 86, 4);
        T(cd[0], 124, 34, 12, '#1c1828', 'left');
        T('SKILLS', 124, 62, 8, '#8a8396', 'left');
        cd[2].forEach((t, j) => chip(t, 128 + j * 44, 76, 4, false));
        T('20 YRS EXPERIENCE', 124, 140, 8, '#40b8b4', 'left');
        g.restore();
      } else T('EVERYONE IS AN INFLUENCER NOW', 320, 110, 14, '#7cf29b');
      for (let i = 0; i < 6; i++) {
        const [bx, by] = bxy(i), b = bad.has(i), sh = b && !fin ? shared(i) : [];
        rect(bx, by, 200, 84, i === sel ? '#ffd84a' : '#1c1828'); rect(bx + 4, by + 4, 192, 76, b ? '#8a8396' : BCOL[i]);
        rect(bx + 10, by + 10, 46, 46, '#1c1828'); rect(bx + 12, by + 12, 42, 42, '#fbf6ea'); icon(BINS[i][1], bx + 13, by + 13, 5);
        T(String(i + 1), bx + 33, by + 68, 8, '#1c1828');
        T(BINS[i][0], bx + 64, by + 22, 9, '#1c1828', 'left');
        BINS[i][2].forEach((t, j) => chip(t, bx + 68 + j * 42, by + 40, 4, sh.includes(t)));
        if (b) { g.strokeStyle = '#ff6b6b'; g.lineWidth = 5; g.beginPath(); g.moveTo(bx + 8, by + 8); g.lineTo(bx + 192, by + 76); g.moveTo(bx + 192, by + 8); g.lineTo(bx + 8, by + 76); g.stroke(); }
      }
      raf = requestAnimationFrame(draw);
    };
    api.say('Welcome to Back2Work! Your decades of expertise are now... content.');
    c.__st = () => ({ n, valid: fin ? [] : BINS.map((_, i) => i).filter((i) => !shared(i).length) });
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); off(); c.removeEventListener('mousedown', md); } };
  },
};
