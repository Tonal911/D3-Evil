// Fix the Factory With a Paperclip: steer the clip through the jammed conveyor maze to the gear without touching walls.
export default {
  id: 'paperclip',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 200; c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;cursor:crosshair';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const PATH = [[10, 163, 130, 14], [124, 100, 14, 77], [40, 102, 98, 12], [40, 30, 12, 84], [40, 32, 140, 12], [166, 32, 12, 128], [166, 146, 134, 12], [288, 40, 12, 118]];
    const CPS = [[20, 170], [46, 108], [172, 38], [294, 152]], GEAR = [294, 50];
    const S = { cp: (api.saved && api.saved.cp) || 0, x: 0, y: 0, held: false, flash: 0, done: false, t0: performance.now() };
    root.__s = S; [S.x, S.y] = CPS[S.cp];
    S.piston = (t) => 21 + 21 * Math.sin((t - S.t0) / 280); // length from y=118 down; blocks corridor y>=144
    const inRect = (x, y, [rx, ry, w, h]) => x >= rx && x < rx + w && y >= ry && y < ry + h;
    const free = (x, y, t) => [[-2, -2], [2, -2], [-2, 2], [2, 2]].every(([dx, dy]) => PATH.some((r) => inRect(x + dx, y + dy, r)) && !inRect(x + dx, y + dy, [226, 118, 12, S.piston(t)]));
    const BONK = ['BONK', 'CLANG', 'ZAP'], LINES = ['The factory runs on one paperclip. Always has.', "Don't touch the sides. The sides are load-bearing.", 'Dave usually does this. Dave was fired.', 'Gentle. Like folding a memo.'];
    api.say(LINES[0]);
    const pos = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / 2, (e.clientY - r.top) / 2]; };
    const bonk = () => { S.held = false; S.flash = performance.now(); [S.x, S.y] = CPS[S.cp]; api.mistake(BONK[(Math.random() * 3) | 0]); api.say(LINES[1 + ((Math.random() * 3) | 0)]); };
    const down = (e) => { const [x, y] = pos(e); if (!S.done && Math.hypot(x - S.x, y - S.y) < 12) { S.held = true; api.sfx.pop(); } };
    const move = (e) => {
      if (!S.held || S.done) return; const [x, y] = pos(e), t = performance.now();
      const n = Math.ceil(Math.hypot(x - S.x, y - S.y) / 2); // sweep so fast flicks can't tunnel through walls
      for (let k = 1; k <= n; k++) { const px = S.x + (x - S.x) * k / n, py = S.y + (y - S.y) * k / n; if (!free(px, py, t)) return bonk(); }
      S.x = x; S.y = y;
      const nx = CPS[S.cp + 1];
      if (S.cp < 2 && Math.hypot(x - nx[0], y - nx[1]) < 8) { S.cp++; api.sfx.twinkle(); api.progress(S.cp / 3, { cp: S.cp }); api.say('Checkpoint. The machine hums approvingly.'); }
      if (S.cp === 2 && Math.hypot(x - GEAR[0], y - GEAR[1]) < 8) { S.done = true; S.held = false; api.sfx.clap(); api.say('It works! Nobody touch anything ever again.'); setTimeout(() => api.done(), 450); }
    };
    c.addEventListener('pointerdown', down); addEventListener('pointermove', move);
    let raf = 0;
    const R = (s, x, y, w, h) => { g.fillStyle = s; g.fillRect(x, y, w, h); };
    const draw = () => {
      const t = performance.now();
      R(t - S.flash < 150 ? '#ff6b6b' : '#3a3450', 0, 0, 320, 200);
      for (let i = 0; i < 320; i += 16) for (let j = (i / 16) % 2 * 8; j < 200; j += 16) R('#332d47', i, j, 8, 8);
      for (const [x, y, w, h] of PATH) R('#1c1828', x - 2, y - 2, w + 4, h + 4);
      for (const [x, y, w, h] of PATH) { R('#6b6680', x, y, w, h); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); for (let k = -200; k < 320; k += 8) R('#5a5570', x + ((k + t / 60) % 320), y, 3, h); g.restore(); }
      CPS.slice(1, 3).forEach(([x, y], k) => { R(S.cp > k ? '#7cf29b' : '#ffd84a', x - 3, y - 3, 6, 6); });
      const pl = S.piston(t); R('#ff6b6b', 226, 118, 12, pl); R('#1c1828', 222, 114 + pl - 4, 20, 4); R('#ffd84a', 222, 110, 20, 8);
      g.save(); g.translate(GEAR[0], GEAR[1]); g.rotate(S.done ? t / 100 : 0.2);
      for (let k = 0; k < 8; k++) { g.rotate(Math.PI / 4); R('#ffd84a', -2, -9, 4, 4); } R('#ffd84a', -6, -6, 12, 12); R('#1c1828', -2, -2, 4, 4); g.restore();
      // the clip
      g.strokeStyle = '#d8dde6'; g.lineWidth = 1; g.strokeRect(S.x - 2.5, S.y - 4.5, 5, 9); g.strokeRect(S.x - 1, S.y - 3, 2, 6);
      if (!S.held && !S.done) { g.strokeStyle = '#ffd84a'; g.beginPath(); g.arc(S.x, S.y, 7 + Math.sin(t / 150) * 2, 0, 7); g.stroke(); }
      g.font = "7px 'Press Start 2P'"; g.fillStyle = '#f4ecd8'; g.textAlign = 'left';
      g.fillText(S.held ? 'STEADY... TO THE GEAR' : 'CLICK THE CLIP TO GRAB', 8, 14);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); c.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); } };
  },
};
