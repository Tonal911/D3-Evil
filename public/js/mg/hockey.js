// Hockey Ticket Charity: click to fling tickets from the gold briefcase at passing kids (lead them!); avoid real-charity sign holders.
export default {
  id: 'hockey',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 200; c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;cursor:crosshair';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const NEED = 6, FLY = 550, BX = 160, BY = 178, LANES = [70, 102, 134];
    const S = { n: (api.saved && api.saved.n) || 0, people: [], tix: [], pops: [], cool: 0, done: false, FLY };
    root.__s = S;
    const SIGNS = ['FOOD BANK', 'CLEAN WATER', 'LITERACY', 'SHELTER'];
    let last = performance.now(), nextSpawn = 0, raf = 0, kidRun = 0;
    const spawn = (t) => {
      const dir = Math.random() < 0.5 ? 1 : -1, kid = kidRun > 2 || Math.random() < 0.62; kidRun = kid ? 0 : kidRun + 1;
      S.people.push({ x: dir > 0 ? -12 : 332, y: LANES[(Math.random() * 3) | 0], vx: dir * (22 + Math.random() * 30), kid, sign: SIGNS[(Math.random() * 4) | 0], col: ['#f45f8c', '#6e9ef0', '#7cf29b', '#ffd84a'][(Math.random() * 4) | 0], hit: 0 });
    };
    for (let i = 0; i < 3; i++) { spawn(0); S.people[i].x = 60 + i * 90; }
    api.say("Charity is when I give the kids MY hockey tickets. To watch ME at the game.");
    const down = (e) => {
      const t = performance.now(); if (S.done || t < S.cool) return; S.cool = t + 280;
      const r = c.getBoundingClientRect(); S.tix.push({ t0: t, tx: (e.clientX - r.left) / 2, ty: (e.clientY - r.top) / 2 }); api.sfx.step();
    };
    c.addEventListener('pointerdown', down);
    const land = (tk, t) => {
      const p = S.people.find((q) => !q.hit && Math.abs(q.x - tk.tx) < (q.kid ? 9 : 10) && tk.ty > q.y - (q.kid ? 16 : 30) && tk.ty < q.y + 4);
      if (!p) return S.pops.push({ x: tk.tx, y: tk.ty, s: 'miss', t });
      p.hit = t;
      if (p.kid) { S.n++; api.sfx.twinkle(); S.pops.push({ x: p.x, y: p.y - 22, s: 'HOCKEY!', t }); p.vx *= 3; api.progress(S.n / NEED, { n: S.n });
        api.say(['"Tax deductible. Probably."', '"Look at his little face. He knows who I am."', '"That one will name a library after me."', '"Ice is a human right."', '"The Big Bald Foundation thanks you."', '"Philanthropy complete. Lunch."'][S.n - 1]);
        if (S.n >= NEED) { S.done = true; api.sfx.clap(); setTimeout(() => api.done(), 500); } }
      else { api.mistake('THAT IS A REAL CHARITY'); api.say('"Ew. Actual help? Get that off my briefcase."'); S.pops.push({ x: p.x, y: p.y - 34, s: '?!', t }); p.hit = 0; }
    };
    const R = (s, x, y, w, h) => { g.fillStyle = s; g.fillRect(x | 0, y | 0, w, h); };
    const draw = () => {
      const t = performance.now(), dt = Math.min(0.05, (t - last) / 1000); last = t;
      if (t > nextSpawn && S.people.filter((p) => !p.hit).length < 6) { spawn(t); nextSpawn = t + 600 + Math.random() * 700; }
      for (const p of S.people) p.x += p.vx * dt;
      S.people = S.people.filter((p) => p.x > -30 && p.x < 350);
      S.tix = S.tix.filter((tk) => { if (t - tk.t0 >= FLY) { land(tk, t); return false; } return true; });
      R('#9fe8e0', 0, 0, 320, 200); R('#d8dde6', 0, 24, 320, 118); for (const y of LANES) R('#c4cad6', 0, y + 2, 320, 2);
      R('#f4ecd8', 0, 142, 320, 58);
      for (const p of [...S.people].sort((a, b) => a.y - b.y)) {
        const x = p.x, y = p.y, j = Math.sin(t / 80 + x) > 0 ? 1 : 0;
        if (p.kid) { R(p.col, x - 4, y - 10, 8, 8); R('#ffd8b0', x - 3, y - 16, 6, 6); R('#ff6b6b', x - 4, y - 17, 8, 2); R('#1c1828', x - 3, y - 2, 2, 2 + j); R('#1c1828', x + 1, y - 2, 2, 3 - j);
          if (p.hit) R('#ffd84a', x + 3, y - 12, 6, 4); }
        else { R('#6b6680', x - 5, y - 18, 10, 16); R('#ffd8b0', x - 4, y - 25, 8, 7); R('#1c1828', x - 4, y - 2, 3, 2 + j); R('#1c1828', x + 1, y - 2, 3, 3 - j);
          R('#8a5a2b', x - 1, y - 34, 2, 10); R('#fbf6ea', x - 25, y - 42, 50, 10); g.fillStyle = '#40b8b4'; g.font = "4px 'Press Start 2P'"; g.textAlign = 'center'; g.fillText(p.sign, x, y - 35); }
      }
      for (const tk of S.tix) { const f = (t - tk.t0) / FLY, x = BX + (tk.tx - BX) * f, y = BY + (tk.ty - BY) * f - Math.sin(f * Math.PI) * 30; R('#ffd84a', x - 4, y - 2, 8, 5); R('#1c1828', x - 1, y - 2, 1, 5); }
      R('#1c1828', BX - 22, BY - 8, 44, 24); R('#ffd84a', BX - 20, BY - 6, 40, 20); R('#c8a020', BX - 6, BY - 12, 12, 4); R('#fbf6ea', BX - 14, BY - 10, 28, 4);
      g.font = "8px 'Press Start 2P'"; g.textAlign = 'center';
      for (const pp of S.pops) { const a = t - pp.t; if (a < 700) { g.fillStyle = pp.s === 'miss' ? '#6b6680' : pp.s === '?!' ? '#ff6b6b' : '#f45f8c'; g.fillText(pp.s, pp.x, pp.y - a / 40); } }
      S.pops = S.pops.filter((pp) => t - pp.t < 700);
      g.fillStyle = '#1c1828'; g.textAlign = 'left'; g.fillText(`TICKETS LANDED ${S.n}/${NEED}`, 8, 16); g.textAlign = 'right'; g.fillText('CLICK TO FLING', 312, 16);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); c.removeEventListener('pointerdown', down); } };
  },
};
