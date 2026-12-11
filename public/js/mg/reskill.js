// Reskill the Workforce: send each experienced candidate to the gig that uses NONE of their skills.
// A bin sharing any tag with the card is a mistake. Keys 1-6, click, or arrows + Enter. 5 cards.
const BINS = [['INFLUENCER', ['camera', 'fashion', 'talking']], ['DJ', ['audio', 'nightlife', 'wiring']], ['DELIVERY APP', ['driving', 'stamina', 'maps']],
  ['CRYPTO', ['math', 'finance', 'tech']], ['TWITCH STREAMER', ['gaming', 'camera', 'tech']], ['DROPSHIPPING', ['sales', 'shipping', 'finance']]];
const CARDS = [['40-year-old rocket scientist', ['math', 'tech', 'maps', 'wiring', 'talking']], ['Retired neurosurgeon', ['stamina', 'finance', 'nightlife', 'fashion']],
  ['Electrician, 20 yrs', ['wiring', 'driving', 'sales', 'tech']], ['Marine biologist, PhD', ['maps', 'camera', 'stamina', 'shipping', 'audio']],
  ['Veteran airline pilot', ['maps', 'talking', 'nightlife', 'tech']], ['Head chef, 15 yrs', ['nightlife', 'stamina', 'camera', 'sales']],
  ['Tenured history professor', ['talking', 'maps', 'gaming', 'finance']], ['Structural engineer', ['math', 'driving', 'camera', 'sales']]];
const OK = ['Perfect mismatch! The grant is ours.', 'Zero transferable skills. Beautiful.', 'Another success story for the brochure.', 'He will be streaming by Tuesday.'];
export default {
  id: 'reskill',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 200;
    c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;display:block;cursor:pointer';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random, sv = api.saved;
    const deck = sv && sv.deck ? sv.deck : [...CARDS.keys()].sort(() => R() - 0.5).slice(0, 5);
    let n = sv ? sv.n | 0 : 0, sel = 0, raf = 0, fin = false, bad = new Set(), fly = null, li = 0;
    const T = (s, x, y, sz, col, al = 'center', f = 'Press Start 2P') => { g.font = `${sz}px '${f}'`; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y); };
    const card = () => CARDS[deck[Math.min(n - (fly ? 1 : 0), 4)]];
    const shared = (b) => BINS[b][1].filter((t) => card()[1].includes(t));
    const bxy = (i) => [8 + (i % 3) * 104, 108 + ((i / 3) | 0) * 46];
    const send = (b) => {
      if (fin || fly || bad.has(b)) return; sel = b;
      const sh = shared(b);
      if (sh.length) { bad.add(b); api.mistake(`USES: ${sh[0].toUpperCase()}`); api.say(`A ${card()[0].toLowerCase()} in ${BINS[b][0]}? That's practically their field. ${sh[0]}!`); return; }
      fly = { b, t: performance.now() }; api.sfx.pop(); n++; api.progress(n / 5, { deck, n }); api.say(OK[li++ % 4]);
      setTimeout(() => { fly = null; bad = new Set(); if (n >= 5) { fin = true; api.say('Unemployment solved. Productivity... also solved, somehow.'); api.done(); } }, 300);
    };
    const off = api.onKey((e, down) => {
      if (!down) return; const k = e.key;
      if (k >= '1' && k <= '6') send(+k - 1);
      else if (k === 'ArrowLeft') sel = (sel + 5) % 6; else if (k === 'ArrowRight') sel = (sel + 1) % 6; else if (k === 'ArrowUp' || k === 'ArrowDown') sel = (sel + 3) % 6;
      else if (k === 'Enter' || k === ' ') send(sel);
    });
    const md = (e) => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) * 320 / r.width, y = (e.clientY - r.top) * 200 / r.height; for (let i = 0; i < 6; i++) { const [bx, by] = bxy(i); if (x > bx && x < bx + 100 && y > by && y < by + 42) send(i); } };
    c.addEventListener('mousedown', md);
    const chips = (tags, x, y, w, hl) => { g.font = "10px 'VT323'"; let cx = x, cy = y;
      tags.forEach((t) => { const tw = Math.ceil(g.measureText(t).width) + 4; if (cx + tw > x + w) { cx = x; cy += 11; }
        g.fillStyle = hl && hl.includes(t) ? '#ff6b6b' : '#1c1828'; g.fillRect(cx, cy, tw, 10); T(t, cx + 2, cy + 8, 10, '#fbf6ea', 'left', 'VT323'); cx += tw + 2; }); };
    const draw = (now) => {
      g.fillStyle = '#2f4a5a'; g.fillRect(0, 0, 320, 200); g.fillStyle = '#28404e'; for (let i = 0; i < 200; i += 8) g.fillRect(0, i, 320, 4);
      T(`CANDIDATE ${Math.min(n + 1, 5)}/5`, 6, 12, 6, '#ffd84a', 'left'); T('PICK THE MOST USELESS GIG', 314, 12, 5, '#9fe8e0', 'right');
      if (!fin) {
        const k = fly ? Math.min(1, (now - fly.t) / 300) : 0, [fx, fy] = fly ? bxy(fly.b) : [70, 20];
        const cx = 70 + (fx - 70) * k, cy = 20 + (fy - 20) * k;
        g.fillStyle = '#1c1828'; g.fillRect(cx, cy, 180, 78); g.fillStyle = '#fbf6ea'; g.fillRect(cx + 2, cy + 2, 176, 74);
        g.fillStyle = '#f2c9a8'; g.fillRect(cx + 8, cy + 10, 20, 22); g.fillStyle = '#8a5a2b'; g.fillRect(cx + 8, cy + 8, 20, 6); g.fillStyle = '#1c1828'; g.fillRect(cx + 12, cy + 18, 3, 3); g.fillRect(cx + 21, cy + 18, 3, 3); g.fillRect(cx + 13, cy + 26, 10, 2);
        T('GOV-FUNDED RE-ENTRY', cx + 36, cy + 14, 4, '#40b8b4', 'left');
        const words = card()[0].split(' '); let l1 = '', l2 = ''; for (const w of words) { if ((l1 + ' ' + w).length < 20 && !l2) l1 = (l1 + ' ' + w).trim(); else l2 = (l2 + ' ' + w).trim(); }
        T(l1, cx + 36, cy + 28, 16, '#1c1828', 'left', 'VT323'); T(l2, cx + 36, cy + 40, 16, '#1c1828', 'left', 'VT323');
        chips(card()[1], cx + 8, cy + 52, 166, null);
      } else T('EVERYONE IS AN INFLUENCER NOW', 160, 60, 7, '#7cf29b');
      for (let i = 0; i < 6; i++) {
        const [bx, by] = bxy(i), b = bad.has(i);
        g.fillStyle = i === sel ? '#ffd84a' : '#1c1828'; g.fillRect(bx, by, 100, 42); g.fillStyle = b ? '#8a8396' : ['#f45f8c', '#9a8cc8', '#7cf29b', '#ffd84a', '#6e9ef0', '#9fe8e0'][i]; g.fillRect(bx + 2, by + 2, 96, 38);
        T(`${i + 1} ${BINS[i][0]}`, bx + 50, by + 11, 5, '#1c1828'); chips(BINS[i][1], bx + 5, by + 16, 90, b && !fin ? shared(i) : null);
      }
      raf = requestAnimationFrame(draw);
    };
    api.say('Welcome to Back2Work! Your decades of expertise are now... content.');
    c.__st = () => ({ n, valid: fin ? [] : BINS.map((_, i) => i).filter((i) => !shared(i).length) });
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); off(); c.removeEventListener('mousedown', md); } };
  },
};
