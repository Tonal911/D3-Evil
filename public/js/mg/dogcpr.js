// Dog CPR: Space on the ~110bpm beat for 15 compressions on a perfectly healthy dog, then 2 timed nose boops (also Space: one key the whole way).
export default {
  id: 'dogcpr',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 200; c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const BEAT = 545, WIN = 140, NEED = 15, sv = api.saved || {};
    const S = { n: sv.n || 0, b: sv.b || 0, t0: performance.now() + 900, last: -99, squish: 0, boopT: performance.now(), fx: 0, done: false };
    root.__s = S;
    const lines = ["He's perfectly healthy. That's not the point.", 'Staying alive! Staying alive!', 'Biscuit, stay with me! (He is napping.)', 'I read about this on a forum.', 'Breathe for him. No, not like that.'];
    api.say(lines[0]);
    S.beat = (t) => Math.round((t - S.t0) / BEAT);
    S.off = (t) => Math.abs(t - S.t0 - S.beat(t) * BEAT);
    S.ring = (t) => 5 + Math.abs(Math.sin((t - S.boopT) / 420)) * 42;
    const save = () => api.progress((S.n + S.b * 2.5) / (NEED + 5), { n: S.n, b: S.b });
    const off = api.onKey((e, down) => {
      if (!down || S.done || e.repeat) return; const t = performance.now();
      if (e.key === ' ' && S.n < NEED) {
        const k = S.beat(t);
        if (S.off(t) > WIN || t < S.t0 - WIN) return api.mistake('OFF BEAT!');
        if (k === S.last) return api.mistake('TOO FAST!');
        S.last = k; S.n++; S.squish = t; api.sfx.step(); save();
        if (S.n % 5 === 0) api.say(lines[(S.n / 5) % lines.length | 0]);
        if (S.n >= NEED) { S.boopT = t; api.say('Now the nose. Boop with intention.'); }
      } else if (e.key === ' ' && S.n >= NEED) {
        if (S.ring(t) > 13) return api.mistake('THAT WAS HIS EYE');
        S.b++; S.fx = t; S.boopT = t + 300; api.sfx.twinkle(); save();
        if (S.b >= 2) { S.done = true; api.say("He's alive! (He was always alive.)"); api.sfx.clap(); setTimeout(() => api.done(), 500); }
        else api.say('One more boop. For closure.');
      }
    });
    let raf = 0;
    const R = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const draw = () => {
      const t = performance.now();
      R('#f4ecd8', 0, 0, 320, 200); R('#e0d4b8', 0, 120, 320, 80);
      for (let i = 0; i < 320; i += 32) R('#d4c6a6', i, 120, 2, 80);
      const sq = t - S.squish < 160 ? 4 : 0;
      // dog on its back, legs up
      R('#a0602c', 90, 108 + sq, 130, 34 - sq); R('#c88a4a', 110, 112 + sq, 90, 14 - sq);
      for (const lx of [100, 128, 180, 206]) R('#a0602c', lx, 92 + sq * 1.5, 8, 18);
      R('#a0602c', 220, 100, 44, 36); R('#7a4420', 226, 92, 12, 14); R('#7a4420', 250, 92, 12, 14);
      R('#1c1828', 230, 110, 4, t % 3000 < 150 ? 1 : 4); R('#1c1828', 250, 110, 4, 4);
      R('#1c1828', 262, 116, 8, 6); R('#f45f8c', 244, 128, 6, 8); R('#a0602c', 70, 118, 22, 6);
      // hands
      if (S.n < NEED) { R('#ffd8b0', 140, 82 + sq * 3, 30, 12); R('#ffd8b0', 146, 70 + sq * 3, 18, 14); }
      g.font = "8px 'Press Start 2P'"; g.textAlign = 'center';
      if (S.n < NEED) {
        R('#1c1828', 20, 20, 280, 26); R('#ffd84a', 58, 18, 4, 30);
        for (let k = S.beat(t) - 1; k < S.beat(t) + 7; k++) {
          const x = 60 + (S.t0 + k * BEAT - t) / BEAT * 38; if (x < 20 || x > 296 || S.t0 + k * BEAT < S.t0) continue;
          R(k <= S.last ? '#7cf29b' : '#f45f8c', x - 4, 29, 8, 8);
        }
        R('#1c1828', 0, 178, 320, 22); g.fillStyle = '#f4ecd8';
        g.fillText(`SPACE ON THE BEAT  ${S.n}/${NEED}`, 160, 192);
        if (t < S.t0) { g.fillStyle = '#1c1828'; g.fillText('READY...', 160, 66); }
      } else {
        const r = S.ring(t); g.strokeStyle = r <= 13 ? '#7cf29b' : '#40b8b4'; g.lineWidth = 2;
        g.beginPath(); g.arc(266, 119, r, 0, 7); g.stroke();
        g.strokeStyle = '#ffd84a'; g.setLineDash([2, 2]); g.beginPath(); g.arc(266, 119, 13, 0, 7); g.stroke(); g.setLineDash([]);
        if (t - S.fx < 400) { g.fillStyle = '#f45f8c'; g.fillText('BOOP!', 266, 84); }
        R('#1c1828', 0, 178, 320, 22); g.fillStyle = '#f4ecd8';
        g.fillText(`SPACE WHEN RING HITS NOSE  ${S.b}/2`, 160, 192);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); off(); } };
  },
};
