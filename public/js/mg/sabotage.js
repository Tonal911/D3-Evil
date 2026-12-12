// Office sabotage (anyone, any team): a quick fiddle at an office object. Punch in the arrow sequence fast;
// each correct arrow visibly does a bit more damage (the plug comes out, paper gets stuffed in, the fish goes in...).
// api.ext.sab = station type: C coffee machine, R copier, M microwave, F fridge, w water cooler.
const KINDS = {
  C: { name: 'UNPLUG THE COFFEE MACHINE', say: 'No coffee = slow facilitators. For a while.', done: 'Unplugged. Decaf for everyone.' },
  R: { name: 'JAM THE COPIER', say: 'Stuff it. Someone will come running to fix it.', done: 'PAPER JAM IN TRAY 2. Forever.' },
  M: { name: 'MICROWAVE A FISH', say: 'Leftover fish. 5 minutes. Walk away.', done: 'The whole floor smells. They will come sniffing.' },
  F: { name: 'SWAP THE FRIDGE LABELS', say: "Everyone's lunch is now someone else's lunch.", done: 'Lunch chaos. Beautiful.' },
  w: { name: 'SALT THE WATER COOLER', say: 'Just a pinch. Okay, the whole shaker.', done: 'Hydration is now a choice.' },
};
const ARW = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
const GLY = { ArrowUp: '↑', ArrowRight: '→', ArrowDown: '↓', ArrowLeft: '←' };

export default {
  id: 'sabotage',
  mount(root, api) {
    const P = "'Press Start 2P', monospace", V = "'VT323', monospace";
    const type = (api.ext && api.ext.sab) || 'C'; const K = KINDS[type] || KINDS.C;
    root.style.background = '#2a2238';
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 200;
    cv.style.cssText = 'position:absolute;left:0;top:0;width:640px;height:400px;image-rendering:pixelated'; root.appendChild(cv);
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    const N = 6; const seq = Array.from({ length: N }, () => ARW[(Math.random() * 4) | 0]);
    let i = (api.saved && api.saved.i) || 0, flash = 0, wrong = 0, raf = 0, fin = false;
    api.say(`"${K.say}"`);
    api.onKey((e, down) => {
      if (!down || fin || !ARW.includes(e.key)) return;
      if (e.key === seq[i]) { i++; flash = performance.now(); api.sfx.pop(); api.progress(i / N, { i }); if (i >= N) { fin = true; api.say(`"${K.done}"`); api.sfx.done(); setTimeout(() => api.done(), 700); } }
      else { wrong = performance.now(); api.mistake(); }
    });
    const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const T = (t, x, y, c, f, al = 'center') => { g.font = f; g.fillStyle = c; g.textAlign = al; g.textBaseline = 'top'; g.fillText(t, x, y); };
    function prop(k, now) {   // the object, getting more sabotaged as k goes 0 -> 1
      const cx = 160, by = 150;
      if (type === 'C') {   // coffee machine + plug being pulled from the wall socket
        R('#3a3a44', cx - 40, by - 80, 56, 80); R('#55555f', cx - 36, by - 76, 48, 20); R('#c8352f', cx - 30, by - 70, 8, 8); R(k < 1 ? '#7cf29b' : '#333', cx - 18, by - 70, 6, 6);
        R('#ddd', cx - 28, by - 30, 20, 22); R('#6a3a1a', cx - 26, by - 26, 16, 6);
        R('#d8d0c0', cx + 60, by - 40, 22, 28); R('#222', cx + 66, by - 32, 3, 6); R('#222', cx + 73, by - 32, 3, 6);
        const px = cx + 58 - k * 50; g.strokeStyle = '#1c1828'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx + 16, by - 20); g.quadraticCurveTo(cx + 30, by + 10, px - 8, by - 26); g.stroke();
        R('#1c1828', px - 14, by - 32, 14, 12); R('#aaa', px, by - 30, 6, 2); R('#aaa', px, by - 25, 6, 2);
      } else if (type === 'R') {   // copier swallowing more and more paper
        R('#e2dccc', cx - 60, by - 60, 120, 60); R('#f4f0e6', cx - 60, by - 60, 120, 6); R('#505060', cx - 44, by - 50, 88, 12); R('#c8352f', cx + 40, by - 48, 6, 6);
        for (let j = 0; j < Math.floor(k * 8); j++) { g.save(); g.translate(cx - 30 + j * 8, by - 66 - (j % 3) * 4); g.rotate((j % 2 ? 0.3 : -0.25)); R('#ffffff', -6, -10, 14, 18); R('#9aa', -4, -6, 8, 1); g.restore(); }
        if (k >= 1) T('JAM!', cx, by - 100, '#ff6b6b', `14px ${P}`);
      } else if (type === 'M') {   // microwave with a fish going in, stink lines grow
        R('#e8e8ee', cx - 56, by - 64, 112, 64); R('#202028', cx - 50, by - 58, 70, 52); R('#9fe8e0', cx + 26, by - 56, 22, 10);
        const fx = cx - 100 + k * 85; R('#7ab0c8', fx, by - 36, 30, 14); R('#7ab0c8', fx + 30, by - 40, 8, 22); R('#1c1828', fx + 4, by - 32, 3, 3);
        for (let j = 0; j < Math.floor(k * 5); j++) { g.strokeStyle = `rgba(160,200,80,${0.6})`; g.lineWidth = 2; g.beginPath(); const sx = cx - 40 + j * 20; g.moveTo(sx, by - 70); g.quadraticCurveTo(sx + 8, by - 85 - Math.sin(now / 200 + j) * 4, sx, by - 100); g.stroke(); }
      } else if (type === 'F') {   // fridge with lunch boxes whose name labels get swapped around
        R('#e8dcc0', cx - 46, by - 110, 92, 110); R('#d0c4a8', cx - 46, by - 60, 92, 2); R('#a09478', cx + 36, by - 100, 3, 30);
        const names = ['GARY', 'DEB', 'MINE', 'NOT YOURS']; names.forEach((n, j) => { const sw = j < Math.floor(k * 4) ? names[(j + 1) % 4] : n; R(['#f45f8c', '#6e9ef0', '#ffd84a', '#7cf29b'][j], cx - 40 + (j % 2) * 42, by - 50 + Math.floor(j / 2) * 22, 36, 18); T(sw, cx - 22 + (j % 2) * 42, by - 46 + Math.floor(j / 2) * 22, '#1c1828', `8px ${V}`); });
      } else {   // water cooler + a salt shaker pouring
        R('#d8d8e0', cx - 20, by - 50, 40, 50); g.fillStyle = 'rgba(120,190,248,.85)'; g.beginPath(); g.ellipse(cx, by - 74, 22, 26, 0, 0, Math.PI * 2); g.fill();
        R('#f4f4f4', cx + 30, by - 120 + k * 10, 14, 22); R('#888', cx + 30, by - 122 + k * 10, 14, 4);
        for (let j = 0; j < Math.floor(k * 12); j++) R('#ffffff', cx + 22 - (j % 4) * 4, by - 96 + (j * 7) % 26, 2, 2);
      }
    }
    function draw(now) {
      R('#2a2238', 0, 0, 320, 200); R('#3a3048', 0, 150, 320, 50);
      T(K.name, 160, 8, '#ffd84a', `8px ${P}`);
      prop(i / N, now);
      // the arrow sequence
      const w = 26, x0 = 160 - (N * w) / 2;
      seq.forEach((k, j) => { const done = j < i, cur = j === i; R(done ? '#7cf29b' : cur ? (now - wrong < 250 ? '#ff6b6b' : '#ffd84a') : '#4a4060', x0 + j * w + 2, 162, w - 4, 24); T(GLY[k], x0 + j * w + w / 2, 166, done ? '#1c1828' : '#1c1828', `14px ${V}`); });
      T('press the arrows, fast', 160, 190, '#9a94b0', `7px ${V}`);
      raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); } };
  },
};
