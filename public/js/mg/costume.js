// Theater Kids: "Quick Costume Change".
// Backstage. The director's card shows a HAT, a CAPE and a MASK. Click the matching pieces on the costume rack (or press 1-9)
// to dress the kid (real theater1 / theater2 sprite; the props are drawn over it). Wrong piece = buzz. The curtain bar runs out =
// the curtain rises early: mistake, timer restarts, what they're wearing stays on. 3 shows.
const K = '#1c1828';
// a cape flaring from the shoulders (sprite-pixel units): ink outline, fill, darker lining at the edges
function cape(col, dark) {
  const out = [];
  for (let y = 12; y <= 22; y++) { const hw = 7 + (y - 12) * 0.35, x0 = 8 - hw; out.push([x0 - 1, y, hw * 2 + 2, 1, K]); }
  for (let y = 13; y <= 21; y++) { const hw = 7 + (y - 12) * 0.35, x0 = 8 - hw; out.push([x0, y, hw * 2, 1, col]); out.push([x0, y, 2, 1, dark]); out.push([x0 + hw * 2 - 2, y, 2, 1, dark]); }
  return out;
}
const PROPS = {
  hat: [
    { n: 'TOP HAT', r: [[4, -8, 8, 8, K], [5, -7, 6, 6, '#3a3a4a'], [5, -3, 6, 2, '#d23c3c'], [1, -1, 14, 3, K], [2, 0, 12, 1, '#3a3a4a']] },
    { n: 'CROWN', r: [[3, -5, 2, 3, K], [7, -6, 2, 4, K], [11, -5, 2, 3, K], [3, -2, 10, 4, K], [4, -1, 8, 2, '#ffd84a'], [7, -5, 2, 4, '#ffd84a'], [3, -4, 2, 2, '#ffd84a'], [11, -4, 2, 2, '#ffd84a'], [7, -1, 2, 1, '#d23c3c']] },
    { n: 'COWBOY', r: [[4, -5, 8, 5, K], [5, -4, 6, 4, '#a8743a'], [5, -2, 6, 1, K], [-1, -1, 18, 3, K], [0, 0, 16, 1, '#a8743a'], [-1, -3, 2, 2, K], [15, -3, 2, 2, K]] },
  ],
  cape: [
    { n: 'HERO', r: cape('#d23c3c', '#a8202c'), f: [[3, 12, 10, 1, '#d23c3c'], [7, 12, 2, 2, '#ffd84a']] },
    { n: 'VAMPIRE', r: [[0, 4, 3, 9, K], [13, 4, 3, 9, K], [1, 5, 1, 7, '#a8202c'], [14, 5, 1, 7, '#a8202c'], ...cape('#2a2a3a', '#6a1020')], f: [[3, 12, 10, 1, '#a8202c']] },
    { n: 'SEQUIN', r: [...cape('#ffd84a', '#c09a10'), [0, 15, 1, 1, '#fbf6ea'], [16, 18, 1, 1, '#fbf6ea'], [-1, 20, 1, 1, '#fbf6ea'], [17, 21, 1, 1, '#fbf6ea']], f: [[3, 12, 10, 1, '#ffd84a'], [7, 12, 2, 2, '#f45f8c']] },
  ],
  mask: [
    { n: 'PHANTOM', r: [[7, 4, 7, 9, K], [8, 5, 5, 7, '#ffffff'], [8, 11, 2, 1, K], [9, 8, 2, 2, K]] },
    { n: 'BANDIT', r: [[2, 7, 12, 4, K], [5, 8, 2, 2, '#fbf6ea'], [9, 8, 2, 2, '#fbf6ea'], [5, 9, 1, 1, K], [10, 9, 1, 1, K]] },
    { n: 'SHADES', r: [[3, 7, 10, 5, K], [4, 8, 3, 3, '#f45f8c'], [9, 8, 3, 3, '#f45f8c'], [7, 8, 2, 1, '#f45f8c'], [5, 9, 1, 1, '#fbf6ea'], [10, 9, 1, 1, '#fbf6ea']] },
  ],
};
const CATS = ['hat', 'cape', 'mask'];
const SHOWS = ['PHANTOM OF THE OPEN PLAN', 'CATS: THE REBRAND', 'LES MIS 2: MORE MIS', 'HAMLET (BUT HAPPY)', 'GUYS & DOLLS & KPIS'];
const KIDS = ['theater1', 'theater2'];
export default {
  id: 'costume',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 400; c.style.cssText = 'width:640px;height:400px;display:block;cursor:pointer';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random, sv = api.saved || {};
    const NEED = 3;
    const plan = sv.plan || Array.from({ length: NEED }, (_, i) => ({ want: [0, 1, 2].map(() => (R() * 3) | 0), show: (i * 2 + ((R() * 5) | 0)) % SHOWS.length }));
    let round = sv.r | 0, finished = false, raf = 0, last = performance.now(), wear = [-1, -1, -1], clock = 0, win = 0, order = [], bad = { i: -1, t: -9 };
    const timers = []; const later = (f, ms) => timers.push(setTimeout(f, ms));
    const load = (s) => { const i = new Image(); i.src = `/assets/chars16/${s}.png`; return i; };
    const imgs = KIDS.map(load), talks = KIDS.map((k) => load(k + '_talk'));
    const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const T = (s, x, y, sz, col, al = 'center', f = 'Press Start 2P') => { g.font = `${sz}px '${f}', monospace`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, Math.round(x), Math.round(y)); };
    const dur = () => 7.5 - round * 0.6;
    const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const deal = () => { wear = [-1, -1, -1]; clock = 0; win = 0; order = CATS.map(() => shuffle([0, 1, 2])); api.say(round === 0 ? 'Costume change in 7 seconds. We have rehearsed this NEVER.' : ['Faster! The understudy is circling.', 'Final show. The tote bags are already printed.'][round - 1]); };
    // a prop drawn in sprite-pixel units: ox, oy = top-left of the sprite's visible area (source row 10)
    const prop = (list, ox, oy, s) => list.forEach(([x, y, w, h, col]) => rect(ox + x * s, oy + y * s, w * s, h * s, col));
    const bbox = (p) => { let a = 1e9, b = 1e9, cc = -1e9, d = -1e9; [...p.r, ...(p.f || [])].forEach(([x, y, w, h]) => { a = Math.min(a, x); b = Math.min(b, y); cc = Math.max(cc, x + w); d = Math.max(d, y + h); }); return [a, b, cc - a, d - b]; };
    const icon = (cat, k, cx, cy, s) => { const p = PROPS[cat][k], [bx, by, bw, bh] = bbox(p); const ox = cx - (bx + bw / 2) * s, oy = cy - (by + bh / 2) * s; prop(p.r, ox, oy, s); if (p.f) prop(p.f, ox, oy, s); };
    const cell = (i) => { const row = (i / 3) | 0, col = i % 3; return [346 + col * 96, 54 + row * 114, 88, 106]; };
    const pick = (i) => {
      if (finished || win || i < 0 || i > 8) return;
      const row = (i / 3) | 0, k = order[row][i % 3], want = plan[round].want[row];
      if (k !== want) { bad = { i, t: performance.now() }; api.mistake('WRONG SHOW!'); api.say(`The ${PROPS[CATS[row]][k].n.toLowerCase()} is from a different show. A WORSE show.`); return; }
      if (wear[row] === k) return;
      wear[row] = k; api.sfx.pop();
      if (wear.every((w, j) => w === plan[round].want[j])) {
        win = performance.now(); round++; api.sfx.clap(); api.progress(round / NEED, { r: round, plan });
        later(() => { if (round >= NEED) { finished = true; api.say('Three shows, zero rehearsals. We are SO not a brand. Merch is in the lobby.'); later(() => api.done(), 300); } else deal(); }, 1100);
      } else api.progress((round + wear.filter((w, j) => w === plan[round].want[j]).length / 3) / NEED, { r: round, plan });
    };
    const click = (e) => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) * 640 / r.width, y = (e.clientY - r.top) * 400 / r.height;
      for (let i = 0; i < 9; i++) { const [cx, cy, w, h] = cell(i); if (x >= cx && x < cx + w && y >= cy && y < cy + h) pick(i); }
    };
    c.addEventListener('mousedown', click);
    const offKey = api.onKey((e, down) => { if (down && !e.repeat && /^[1-9]$/.test(e.key)) pick(+e.key - 1); });
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!finished && !win) {
        clock += dt;
        if (clock >= dur()) { clock = 0; api.mistake('CURTAIN UP!'); api.say('The curtain went up early. The audience saw a Tuesday. AGAIN!'); }
      }
      const p = plan[Math.min(round - (win ? 1 : 0), NEED - 1)], ki = Math.min(round - (win ? 1 : 0), NEED - 1) % 2;
      // backstage wall
      rect(0, 0, 640, 400, '#2b2340'); for (let x = 0; x < 640; x += 40) rect(x, 0, 2, 400, '#30284a');
      // director's card (clipboard)
      rect(10, 46, 152, 344, '#5a3a20'); rect(16, 52, 140, 332, '#fbf6ea'); rect(56, 40, 60, 16, '#9a9aa8'); rect(60, 44, 52, 8, '#6a6478');
      T("DIRECTOR'S", 86, 70, 8, '#c2185b'); T('CARD', 86, 84, 8, '#c2185b');
      const words = SHOWS[p.show].split(' '); let lines = [], cur = '';
      words.forEach((w) => { if ((cur + ' ' + w).trim().length > 12) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }); lines.push(cur);
      lines.forEach((l, j) => T(l, 86, 104 + j * 16, 20, '#1c1828', 'center', 'VT323'));
      CATS.forEach((cat, j) => {
        const y = 150 + j * 76, ok = wear[j] === p.want[j];
        rect(30, y, 112, 68, '#1c1828'); rect(33, y + 3, 106, 62, ok ? '#c8f5d4' : '#e8e0cc');
        icon(cat, p.want[j], 86, y + 34, j === 1 ? 3 : j === 2 ? 5 : 4);
        if (ok) { rect(116, y + 6, 20, 20, '#2e9e4a'); [[0, 2], [1, 3], [2, 4], [3, 3], [4, 2], [5, 1], [6, 0]].forEach(([a, b2]) => rect(119 + a * 2, y + 11 + b2 * 2, 2, 2, '#fbf6ea')); }
      });
      // the kid in the middle, dressed so far
      const S = 7, ox = 198, oy = 170, cheer = win && now - win < 1100, hop = cheer ? Math.round(Math.abs(Math.sin(now / 90)) * 10) : 0;
      rect(176, 330, 160, 10, '#1c1828'); rect(206, 326, 100, 6, 'rgba(0,0,0,.35)');
      const im = cheer ? talks[ki] : imgs[ki];
      if (wear[1] >= 0) prop(PROPS.cape[wear[1]].r, ox, oy - hop, S);
      if (im.complete && im.naturalWidth) g.drawImage(im, 0, 10, 16, 22, ox, oy - hop, 16 * S, 22 * S);
      if (wear[1] >= 0 && PROPS.cape[wear[1]].f) prop(PROPS.cape[wear[1]].f, ox, oy - hop, S);
      if (wear[2] >= 0) prop(PROPS.mask[wear[2]].r, ox, oy - hop, S);
      if (wear[0] >= 0) prop(PROPS.hat[wear[0]].r, ox, oy - hop, S);
      if (cheer) T('TA-DA!', 256, 100, 14, '#ffd84a');
      // curtain timer: the curtain creeping up
      const k = win ? 0 : Math.min(1, clock / dur());
      rect(176, 6, 160, 40, '#1c1828'); T('CURTAIN UP IN', 256, 16, 7, '#fbf6ea');
      rect(182, 26, 148, 14, '#4a3f5c'); rect(184, 28, Math.round(144 * (1 - k)), 10, k > 0.7 ? '#ff6b6b' : '#ffd84a');
      for (let i = 0; i < NEED; i++) { rect(206 + i * 36, 350, 28, 28, '#1c1828'); rect(209 + i * 36, 353, 22, 22, i < round ? '#7cf29b' : '#4a3f5c'); }
      // the rack: a rail with 3 rows (hats / capes / masks)
      rect(340, 8, 294, 384, '#1c1828'); rect(344, 12, 286, 376, '#3a3254'); T('COSTUME RACK', 487, 30, 10, '#ffd84a');
      for (let i = 0; i < 9; i++) {
        const [x, y, w, h] = cell(i), row = (i / 3) | 0, kk = order[row] ? order[row][i % 3] : 0, isBad = bad.i === i && now - bad.t < 450, on = wear[row] === kk;
        if (i % 3 === 0) rect(346, y + 4, 282, 4, '#9a9aa8');
        rect(x + w / 2 - 1, y + 4, 2, 12, '#9a9aa8');   // hanger
        rect(x, y + 14, w, h - 14, '#1c1828'); rect(x + 3, y + 17, w - 6, h - 20, isBad ? '#ff6b6b' : on ? '#c8f5d4' : '#e8e0cc');
        icon(CATS[row], kk, x + w / 2, y + 58, row === 1 ? 3 : row === 2 ? 5 : 4);
        rect(x + 4, y + 18, 16, 16, '#1c1828'); T(String(i + 1), x + 12, y + 27, 8, '#ffd84a');
      }
      raf = requestAnimationFrame(draw);
    };
    c.__st = () => ({ round, win: !!win, order, wear, want: plan[Math.min(round, NEED - 1)].want, NEED });
    if (round >= NEED) { finished = true; later(() => api.done(), 300); } else deal();
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); timers.forEach(clearTimeout); offKey(); c.removeEventListener('mousedown', click); } };
  },
};
