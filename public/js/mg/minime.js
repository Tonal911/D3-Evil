// Mini-Me: pick the exactly matching dog-size miniature of each of her things (colour / stripe colour / stripe count).
export default {
  id: 'minime',
  mount(root, api) {
    const P = "'Press Start 2P'", V = "'VT323'";
    const el = (tag, css, txt, par = root) => { const e = document.createElement(tag); e.style.cssText = css; if (txt) e.textContent = txt; par.appendChild(e); return e; };
    const COLS = ['#f45f8c', '#40b8b4', '#ffd84a', '#6e9ef0', '#7cf29b', '#ff6b6b'];
    const KINDS = ['bed', 'lamp', 'sweater', 'mug'];
    const pick = (a) => a[(Math.random() * a.length) | 0];
    const draw = (cv, kind, it, sc) => {
      cv.width = cv.height = 16; Object.assign(cv.style, { width: 16 * sc + 'px', height: 16 * sc + 'px', imageRendering: 'pixelated' });
      const g = cv.getContext('2d'), R = (s, x, y, w, h) => { g.fillStyle = s; g.fillRect(x, y, w, h); }, A = COLS[it.a], B = COLS[it.b];
      if (kind === 'bed') { R(A, 1, 3, 2, 10); R(A, 1, 8, 14, 5); R('#1c1828', 1, 13, 1, 2); R('#1c1828', 14, 13, 1, 2); R('#fbf6ea', 3, 6, 3, 2); R('#f4ecd8', 6, 5, 9, 4); for (let i = 0; i < it.n; i++) R(B, 6 + Math.round((i + 0.5) * 9 / it.n) - 1, 5, 1, 4); }
      if (kind === 'lamp') { R(A, 3, 1, 10, 7); for (let i = 0; i < it.n; i++) R(B, 3 + Math.round((i + 0.5) * 10 / it.n), 1, 1, 7); R('#1c1828', 7, 8, 2, 5); R('#1c1828', 4, 13, 8, 2); }
      if (kind === 'sweater') { R(A, 4, 3, 8, 11); R(A, 1, 3, 3, 9); R(A, 12, 3, 3, 9); R('#fbf6ea', 6, 3, 4, 1); for (let i = 0; i < it.n; i++) R(B, 1, 5 + i * 2, 14, 1); }
      if (kind === 'mug') { R(A, 2, 4, 9, 10); R(A, 11, 6, 3, 1); R(A, 13, 6, 1, 5); R(A, 11, 10, 3, 1); for (let i = 0; i < it.n; i++) R(B, 2, 5 + i * 2, 9, 1); R('#fbf6ea', 4, 1, 1, 2); R('#fbf6ea', 7, 0, 1, 2); }
    };
    let r = (api.saved && api.saved.r) || 0, target = null, kinds = [...KINDS].sort(() => Math.random() - 0.5), t0 = 0, lock = false, raf = 0;
    const LIMIT = 4500;
    root.style.background = '#f4ecd8';
    const top = el('div', `position:absolute;left:0;top:0;width:640px;height:190px;background:#fbf6ea;border-bottom:4px solid #1c1828`);
    el('div', `position:absolute;left:24px;top:16px;font:10px ${P};color:#f45f8c`, "HER STUFF", top);
    const big = el('canvas', 'position:absolute;left:340px;top:16px', '', top);
    const lab = el('div', `position:absolute;left:24px;top:40px;width:200px;font:22px ${V};color:#1c1828`, '', top);
    const bar = el('div', 'position:absolute;left:24px;top:170px;height:8px;background:#40b8b4', '', top);
    el('div', `position:absolute;left:24px;top:206px;font:10px ${P};color:#1c1828`, "PICK THE DOG'S EXACT MATCH (CLICK OR 1/2/3)");
    const opts = [0, 1, 2].map((i) => {
      const b = el('div', `position:absolute;left:${40 + i * 200}px;top:236px;width:160px;height:150px;background:#fbf6ea;border:4px solid #1c1828;box-shadow:4px 4px 0 #1c1828;cursor:pointer;display:flex;align-items:center;justify-content:center`);
      el('div', `position:absolute;left:6px;top:4px;font:10px ${P};color:#40b8b4`, String(i + 1), b);
      b.cv = el('canvas', '', '', b); b.onclick = () => choose(i); return b;
    });
    const NAMES = { bed: 'Orthopedic bed', lamp: 'Reading lamp', sweater: 'Cable-knit sweater', mug: '"MOM" mug' };
    const round = (keep) => {
      if (!keep) { const a = (Math.random() * 6) | 0; let b; do b = (Math.random() * 6) | 0; while (b === a); target = { a, b, n: 1 + ((Math.random() * 4) | 0) }; }
      const k = kinds[r]; draw(big, k, target, 9.5); lab.textContent = NAMES[k] + '. The dog needs one. Identical.';
      const muts = [['a'], ['b'], ['n']].sort(() => Math.random() - 0.5).slice(0, 2).map(([f]) => {
        const m = { ...target };
        if (f === 'n') m.n = target.n === 1 ? 2 : target.n === 4 ? 3 : target.n + pick([-1, 1]);
        else do m[f] = (Math.random() * 6) | 0; while (m[f] === target[f] || m.a === m.b);
        return m;
      });
      const all = [target, ...muts].sort(() => Math.random() - 0.5);
      opts.forEach((o, i) => { draw(o.cv, k, all[i], 6); o.dataset.ok = all[i] === target ? 1 : 0; });
      t0 = performance.now(); lock = false;
    };
    const LINES = ['We have the same bed. Obviously.', "He gets cold. Emotionally.", 'Matching is how he knows I love him.', 'Mommy and me. Mostly me.'];
    const choose = (i) => {
      if (lock) return;
      if (opts[i].dataset.ok !== '1') { api.mistake('THAT IS A KNOCKOFF'); api.say('That stripe is wrong. He will notice. He notices everything.'); return round(true); }
      lock = true; api.sfx.twinkle(); r++; api.progress(r / 4, { r }); api.say(LINES[r - 1]);
      if (r >= 4) { api.sfx.clap(); setTimeout(() => api.done(), 400); } else setTimeout(() => round(), 350);
    };
    const off = api.onKey((e, d) => { if (d && '123'.includes(e.key) && e.key) choose(+e.key - 1); });
    const tick = () => {
      const f = 1 - (performance.now() - t0) / LIMIT; bar.style.width = Math.max(0, f) * 592 + 'px';
      if (f <= 0 && !lock) { api.mistake('TOO SLOW'); api.say("He's shivering. Faster. (It is 26 degrees.)"); round(true); }
      raf = requestAnimationFrame(tick);
    };
    api.say('We have the same bed. Obviously.');
    if (r < 4) round(); raf = requestAnimationFrame(tick);
    return { destroy() { cancelAnimationFrame(raf); off(); } };
  },
};
