// Big Bald Capital: "Golden Parachute".
// The CEO floats down between two office towers on his golden parachute. LEFT / RIGHT arrows steer him.
// Gold bars float up past him: grab 10. Tax auditors pop up in the tower windows and throw paper planes across:
// a hit = "AUDITED", he drops a bar (costs time, never the whole task). 10 bars -> soft landing on his yacht.
const SAY = {
  start: 'We put the \'capital\' in capitalism. And the \'bald\'. Catch the gold.',
  gold: ['Golden. Like my parachute. Like my handshake.', 'Every bar is a tiny yacht.', 'That one\'s for my third house.', 'I don\'t pay taxes. I pay gravity.'],
  hit: ['An AUDITOR?! Shred it. Shred it mid-air.', 'Tell him I\'m in a meeting. In the sky.', 'Paperwork is violence.'],
  done: 'Soft landing. On a yacht. As intended.',
};
export default {
  id: 'goldbars',
  mount(root, api) {
    const W = 320, H = 200, NEED = 10, L = 44, Rx = 276, CY = 92;   // play area between the towers; CEO's head height
    const c = document.createElement('canvas'); c.width = W; c.height = H; c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = Math.random, sv = api.saved || {};
    let got = Math.min(NEED, sv.n | 0), finished = false, raf = 0, last = performance.now(), scroll = 0, landT = 0, hurtT = -9999, flash = null, talkT = 0;
    const ceo = { x: 160, v: 0 };
    const keys = { l: false, r: false };
    const bars = [], planes = [], auditors = [], fx = [];
    let barT = 0.3, audT = 1.4;
    const im = (id) => Object.assign(new Image(), { src: `/assets/chars16/${id}.png` });
    const IMG = { ceo: im('baldcap'), ceoT: im('baldcap_talk'), aud: im('staffD'), aud2: im('staffA') };
    const say = (t) => { api.say(t); talkT = performance.now(); };
    say(got ? 'Back in the air. The gold won\'t catch itself.' : SAY.start);
    const save = () => api.progress(got / NEED, { n: got });
    const off = api.onKey((e, down) => {
      if (e.key === 'ArrowLeft') keys.l = down; else if (e.key === 'ArrowRight') keys.r = down;
    });
    // ---------- drawing helpers
    const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const text = (s, x, y, col, sz = 8, al = 'center') => { g.font = `${sz}px 'Press Start 2P', monospace`; g.textAlign = al; g.textBaseline = 'top'; g.fillStyle = col; g.fillText(s, Math.round(x), Math.round(y)); };
    const goldBar = (x, y) => {   // 20 x 10, centred
      x = Math.round(x - 10); y = Math.round(y - 5);
      px(x, y + 2, 20, 8, '#1c1828'); px(x + 3, y, 14, 4, '#1c1828');
      px(x + 1, y + 3, 18, 6, '#e0a020'); px(x + 4, y + 1, 12, 3, '#ffd84a'); px(x + 5, y + 1, 5, 1, '#fff3a0'); px(x + 2, y + 7, 16, 1, '#a87a10');
    };
    const plane = (p) => {   // paper plane pointing in p.dir
      const x = Math.round(p.x), y = Math.round(p.y), d = p.dir;
      g.save(); g.translate(x, y); g.scale(d, 1);
      g.fillStyle = '#1c1828'; g.beginPath(); g.moveTo(11, 0); g.lineTo(-10, -7); g.lineTo(-6, 0); g.lineTo(-10, 6); g.closePath(); g.fill();
      g.fillStyle = '#fbf6ea'; g.beginPath(); g.moveTo(8, 0); g.lineTo(-8, -5); g.lineTo(-5, 0); g.lineTo(-8, 4); g.closePath(); g.fill();
      g.fillStyle = '#c8c4d8'; g.fillRect(-5, 0, 12, 1);
      g.fillStyle = '#ff3c3c'; g.fillRect(-6, -3, 4, 3);   // TAX stamp
      g.restore();
    };
    const tower = (x0, w, side) => {
      px(x0, 0, w, H, '#3a3e5a'); px(side < 0 ? x0 + w - 3 : x0, 0, 3, H, '#1c1828');
      const off = scroll % 40;
      for (let y = -40; y < H + 40; y += 40) for (let k = 0; k < 2; k++) {
        const wx = x0 + 5 + k * 19, wy = Math.round(y - off);
        px(wx, wy, 15, 22, '#1c1828'); px(wx + 1, wy + 1, 13, 20, '#6e9ef0'); px(wx + 2, wy + 2, 3, 8, '#9fc4ff');
      }
    };
    const drawCEO = (now) => {
      const x = Math.round(ceo.x), hurt = now - hurtT < 900, blink = hurt && ((now / 80) | 0) % 2;
      const tilt = Math.max(-0.25, Math.min(0.25, ceo.v / 400));
      g.save(); g.translate(x - Math.round(tilt * 40), CY - 40);   // canopy lags behind when he steers (no rotation: stays crisp)
      // strings
      g.strokeStyle = '#1c1828'; g.lineWidth = 1; g.beginPath();
      const sh = Math.round(tilt * 40);
      [[-28, -2, -8, 52], [-12, 0, -6, 52], [12, 0, 6, 52], [28, -2, 8, 52]].forEach(([a, b, cc, d]) => { g.moveTo(a, b); g.lineTo(cc + sh, d); }); g.stroke();
      // canopy (pixel half-ellipse with gold gores)
      for (let r = 0; r < 22; r++) {
        const w = Math.round(32 * Math.sqrt(1 - ((22 - r) / 22) ** 2));
        px(-w - 1, -22 + r, 2 * w + 2, 1, '#1c1828');
        for (let s = -w; s < w; s++) { const gore = Math.floor((s + 32) / 8) % 2; if (s === -w || s === w - 1) continue; px(s, -22 + r, 1, 1, r < 3 ? '#fff3a0' : gore ? '#ffd84a' : '#e0a020'); }
      }
      px(-33, -1, 66, 2, '#1c1828');
      text('$', 0, -16, '#a87a10', 8);
      g.restore();
      if (!blink) {
        const talk = now - talkT < 900 && ((now / 150) | 0) % 2, row = ceo.v < -40 ? 1 : ceo.v > 40 ? 2 : 0;
        const img = talk && row === 0 ? IMG.ceoT : IMG.ceo;
        if (img.complete && img.naturalWidth) g.drawImage(img, 0, row * 32, 16, 30, x - 16, CY - 26, 32, 60);
      }
      if (hurt) text('AUDITED', x, CY - 78, '#ff6b6b', 6);
    };
    const drawAuditor = (a, now) => {   // a big open office window with a tax auditor leaning out
      const img = a.kind ? IMG.aud2 : IMG.aud, wy = Math.round(a.y) - 5, wx = a.side < 0 ? L - 31 : Rx + 3;
      px(wx, wy - 4, 28, 40, '#1c1828'); px(wx + 2, wy - 2, 24, 36, '#ffe8a0'); px(wx + 2, wy + 28, 24, 6, '#c8b070');
      if (img.complete && img.naturalWidth) { g.save(); g.beginPath(); g.rect(wx + 2, wy - 2, 24, 36); g.clip(); g.drawImage(img, 0, 0, 16, 32, wx - 2, wy - 20, 32, 64); g.restore(); }
      px(wx - 1, wy + 33, 30, 3, '#9a94b0');
      if (!a.thrown && now > a.warnAt && ((now / 120) | 0) % 2) { const tx = a.side < 0 ? wx + 36 : wx - 8; px(tx - 4, wy + 2, 8, 16, '#1c1828'); text('!', tx, wy + 5, '#ff3c3c', 8); }
    };
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const speed = landT ? 30 : 58;
      scroll += speed * dt;
      // steering
      const acc = 900, maxV = 150;
      if (!landT) {
        if (keys.l && !keys.r) ceo.v -= acc * dt; else if (keys.r && !keys.l) ceo.v += acc * dt; else ceo.v *= Math.pow(0.0015, dt);
        ceo.v = Math.max(-maxV, Math.min(maxV, ceo.v)); ceo.x += ceo.v * dt;
        if (ceo.x < L + 18) { ceo.x = L + 18; ceo.v = 0; } if (ceo.x > Rx - 18) { ceo.x = Rx - 18; ceo.v = 0; }
      }
      if (!finished) {
        barT -= dt; audT -= dt;
        if (barT <= 0) { bars.push({ x: L + 24 + R() * (Rx - L - 48), y: H + 10 }); barT = 0.55 + R() * 0.3; }
        if (audT <= 0 && auditors.length < 2) {
          const side = R() < 0.5 ? -1 : 1;
          const gy = Math.ceil((H + 8 + scroll) / 40) * 40 - scroll;
          auditors.push({ side, y: gy, throwY: CY - 4 + R() * 56, kind: (R() * 2) | 0, thrown: false, warnAt: Infinity });
          audT = 1.5 + R() * 0.9;
        }
      }
      for (const b of bars) b.y -= speed * dt;
      for (const a of auditors) {
        a.y -= speed * dt;
        if (!a.thrown && a.y < a.throwY + 26 && a.warnAt === Infinity) a.warnAt = now;
        if (!a.thrown && a.y <= a.throwY && !finished) { a.thrown = true; planes.push({ x: a.side < 0 ? L : Rx, y: a.y + 12, dir: -a.side, vx: -a.side * 130 }); }
      }
      for (const p of planes) { p.x += p.vx * dt; p.y -= speed * dt * 0.3; }
      // collisions (CEO body box)
      const bx0 = ceo.x - 13, bx1 = ceo.x + 13, by0 = CY - 10, by1 = CY + 34;
      if (!finished) {
        for (let i = bars.length - 1; i >= 0; i--) {
          const b = bars[i];
          if (b.x + 10 > bx0 && b.x - 10 < bx1 && b.y + 5 > by0 - 6 && b.y - 5 < by1) {
            bars.splice(i, 1); got++; api.sfx.pop(); fx.push({ x: b.x, y: b.y, t: now, s: '+$' }); save();
            if (got % 3 === 0 && got < NEED) say(SAY.gold[(R() * SAY.gold.length) | 0]);
            if (got >= NEED) { finished = true; landT = now; say(SAY.done); api.sfx.twinkle(); setTimeout(() => api.done(), 1500); }
          }
        }
        if (now - hurtT > 900) for (let i = planes.length - 1; i >= 0; i--) {
          const p = planes[i];
          if (p.x + 10 > bx0 && p.x - 10 < bx1 && p.y + 6 > by0 - 20 && p.y - 6 < by1) {
            planes.splice(i, 1); hurtT = now; api.mistake('AUDITED'); say(SAY.hit[(R() * SAY.hit.length) | 0]);
            if (got > 0) { got--; save(); fx.push({ x: ceo.x, y: CY, t: now, s: '-$', lost: true }); }
          }
        }
      }
      for (const arr of [bars, planes, auditors]) for (let i = arr.length - 1; i >= 0; i--) { const o = arr[i]; if (o.y < -40 || o.x < -30 || o.x > W + 30) arr.splice(i, 1); }
      draw(now);
      raf = requestAnimationFrame(frame);
    };
    const draw = (now) => {
      // sky
      const bands = ['#6ec6f0', '#7ccff2', '#8ad6f4', '#9adcf4', '#aee4f6'];
      bands.forEach((col, i) => px(0, i * 40, W, 40, col));
      const cl = (x, y) => { px(x, y + 4, 40, 8, '#ffffff'); px(x + 8, y, 20, 6, '#ffffff'); px(x + 4, y + 10, 30, 3, '#dceefa'); };
      for (let i = 0; i < 4; i++) cl(60 + ((i * 97) % 170), ((i * 70 - scroll * 0.4) % 280 + 280) % 280 - 40);
      // the yacht at the bottom once he has enough
      if (landT) { const k = Math.min(1, (now - landT) / 1300), y = H + 30 - k * 86; px(70, y + 20, 180, 30, '#1c1828'); px(74, y + 22, 172, 14, '#fbf6ea'); px(74, y + 36, 172, 10, '#2e5cc8'); px(120, y + 4, 80, 18, '#1c1828'); px(124, y + 6, 72, 14, '#fbf6ea'); for (let i = 0; i < 4; i++) px(130 + i * 16, y + 10, 8, 5, '#6e9ef0'); text('S.S. WRITE-OFF', 160, y + 26, '#1c1828', 6); px(0, y + 46, W, 60, '#2e5cc8'); }
      tower(0, L, -1); tower(Rx, W - Rx, 1);
      for (const a of auditors) drawAuditor(a, now);
      for (const b of bars) goldBar(b.x, b.y);
      for (const p of planes) plane(p);
      drawCEO(now);
      for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i], k = (now - f.t) / 600; if (k > 1) { fx.splice(i, 1); continue; } text(f.s, f.x, f.y - 10 - k * 16, f.lost ? '#ff3c3c' : '#ffd84a', 8); }
      // HUD: bars collected
      px(L + 4, 4, Rx - L - 8, 16, 'rgba(28,24,40,.75)');
      for (let i = 0; i < NEED; i++) { const x = L + 14 + i * 22; if (i < got) goldBar(x, 12); else { px(x - 9, 9, 18, 7, '#4a3f5c'); } }
      if (!got && !landT && now % 2000 < 1400) { text('< >  STEER', 160, 180, '#1c1828', 8); }
    };
    raf = requestAnimationFrame(frame);
    root.__s = { ceo, bars, planes, get got() { return got; }, CY };
    return { destroy() { cancelAnimationFrame(raf); off(); } };
  },
};
