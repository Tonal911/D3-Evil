// Steal God's Stapler: steer the grabber (mouse or arrows) across the desk without touching papers, lamp or mug.
// Grab (Space/Enter/click) ONLY while God's tapping hand is lifted, then pull it back to the left edge.
const OBS = [[70, 26, 30, 86, 'paper'], [130, 88, 30, 98, 'paper'], [190, 16, 34, 68, 'lamp'], [198, 126, 30, 40, 'mug']];
const ST = { x: 262, y: 106 };
const LINES = ['Thou shalt not covet... no, that one is fine actually.', 'God is in a meeting. With himself. Mostly agreeing.', 'He has had this stapler since the Flood.'];
export default {
  id: 'stapler',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 200;
    c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;display:block;cursor:crosshair';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random, SP = 100, held = new Set();
    let started = !!(api.saved && api.saved.carry), trail = [[0, 100]], tip = { x: 18, y: 100 }, tgt = null, carry = !!(api.saved && api.saved.carry), lifted = false, phaseEnd = 0, t = 0, last = 0, raf = 0, fin = false, inv = 0, li = 0;
    if (carry) tip = { x: 18, y: 100 };
    const T = (s, x, y, sz, col, al = 'center', f = 'Press Start 2P') => { g.font = `${sz}px '${f}'`; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y); };
    const reset = (msg, say) => { api.mistake(msg); api.say(say); tip = { x: 18, y: 100 }; trail = [[0, 100]]; tgt = null; held.clear(); inv = performance.now() + 500; if (carry) { carry = false; api.progress(0.1, { carry: false }); } };
    const BTN = { x: 2, y: 88, w: 30, h: 24 };   // START sits where the grabber begins, to the left
    const grab = () => {
      if (!started || fin || carry || Math.hypot(tip.x - ST.x, tip.y - ST.y) > 12) return;
      if (!lifted) { api.mistake('HE NOTICED'); api.say('Hm? ...No. Nobody touches the stapler.'); tip.x -= 30; tgt = null; return; }
      carry = true; api.sfx.pop(); api.progress(0.5, { carry: true }); api.say('Got it! Now ease it back. Gently. He is omniscient-ish.');
    };
    const off = api.onKey((e, down) => {
      if (!started) { if (down && (e.key === ' ' || e.key === 'Enter')) started = true; return; }
      if (e.key.startsWith('Arrow')) { tgt = null; down ? held.add(e.key) : held.delete(e.key); }
      else if (down && (e.key === ' ' || e.key === 'Enter')) grab();
    });
    const xy = (e) => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * 320 / r.width, y: (e.clientY - r.top) * 200 / r.height }; };
    const mm = (e) => { if (started) tgt = xy(e); }, md = (e) => { const p = xy(e); if (!started) { if (p.x >= BTN.x && p.x <= BTN.x + BTN.w && p.y >= BTN.y && p.y <= BTN.y + BTN.h) { started = true; api.sfx.pop(); } return; } tgt = p; grab(); };
    c.addEventListener('mousemove', mm); c.addEventListener('mousedown', md);
    const draw = (now) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; t += dt;
      if (now > phaseEnd) { lifted = !lifted; phaseEnd = now + (lifted ? 1100 + R() * 400 : 1300 + R() * 900); }
      const warnDown = lifted && phaseEnd - now < 320;
      if (!fin) {
        let dx = 0, dy = 0;
        if (held.has('ArrowLeft')) dx--; if (held.has('ArrowRight')) dx++; if (held.has('ArrowUp')) dy--; if (held.has('ArrowDown')) dy++;
        if (!dx && !dy && tgt) { const ex = tgt.x - tip.x, ey = tgt.y - tip.y, d = Math.hypot(ex, ey); if (d > 1.5) { dx = ex / d * Math.min(1, d / 6); dy = ey / d * Math.min(1, d / 6); } }
        const m = Math.max(1, Math.hypot(dx, dy)); tip.x = Math.max(6, Math.min(300, tip.x + dx / m * SP * dt)); tip.y = Math.max(8, Math.min(192, tip.y + dy / m * SP * dt));
      }
      const L = trail.length, b = trail[L - 2], a = trail[L - 1];
      if (b && Math.hypot(tip.x - b[0], tip.y - b[1]) < 6) trail.pop(); else if (Math.hypot(tip.x - a[0], tip.y - a[1]) > 6) trail.push([tip.x, tip.y]);
      const jx = tip.x + Math.sin(t * 7) * 1.5, jy = tip.y + Math.cos(t * 9.3) * 1.5;
      if (!fin && now > inv) for (const [ox, oy, ow, oh, k] of OBS) if (jx > ox - 4 && jx < ox + ow + 4 && jy > oy - 4 && jy < oy + oh + 4) {
        reset(k === 'mug' ? 'MUG WOBBLE' : k === 'lamp' ? 'LAMP CLANK' : 'PAPERS RUSTLE', LINES[li++ % 3]); break; }
      if (carry && !fin && tip.x < 24) { fin = true; api.sfx.twinkle(); api.say('You stole from God. He will notice in about a thousand years.'); setTimeout(() => api.done(), 500); }
      g.fillStyle = '#8a5a2b'; g.fillRect(0, 0, 320, 200); g.fillStyle = '#7a4c22'; for (let i = 0; i < 200; i += 12) g.fillRect(0, i, 320, 2);
      g.fillStyle = '#40b8b4'; g.fillRect(0, 84, 24, 32); T('OUT', 12, 103, 5, '#1c1828');
      g.fillStyle = '#fbf6ea'; g.fillRect(286, 0, 34, 200); g.fillStyle = '#ffd84a'; g.fillRect(290, 0, 30, 200); g.fillStyle = '#fff6c0'; g.fillRect(296, 0, 24, 200);
      for (const [ox, oy, ow, oh, k] of OBS) {
        g.fillStyle = '#1c1828'; g.fillRect(ox, oy, ow, oh);
        if (k === 'paper') { for (let i = 0; i < oh - 4; i += 4) { g.fillStyle = i % 8 ? '#fbf6ea' : '#d8d0c0'; g.fillRect(ox + 2, oy + 2 + i, ow - 4, 4); } }
        else if (k === 'lamp') { g.fillStyle = '#6e9ef0'; g.fillRect(ox + 2, oy + 2, ow - 4, oh - 4); g.fillStyle = '#ffd84a'; g.fillRect(ox + 8, oy + 10, ow - 16, oh - 20); }
        else { g.fillStyle = '#fbf6ea'; g.fillRect(ox + 2, oy + 2, ow - 4, oh - 4); g.fillStyle = '#5a3a1a'; g.fillRect(ox + 6, oy + 6, ow - 12, oh - 12); }
      }
      if (!carry) { g.fillStyle = '#1c1828'; g.fillRect(ST.x - 12, ST.y - 5, 24, 10); g.fillStyle = '#ff6b6b'; g.fillRect(ST.x - 11, ST.y - 4, 22, 4); g.fillStyle = '#8a8396'; g.fillRect(ST.x - 11, ST.y, 22, 4); }
      const hy = lifted ? (warnDown ? 70 + (1 - (phaseEnd - now) / 320) * 14 : 58) : 84 + (((now / 140) | 0) % 2) * 4, hs = lifted ? 1.3 : 1;
      g.fillStyle = 'rgba(28,24,40,.3)'; g.fillRect(268, 92, 24 / hs, 10 / hs);
      g.fillStyle = '#1c1828'; g.fillRect(266, hy - 2, 30, 20); g.fillStyle = '#ffe9c8'; g.fillRect(268, hy, 26, 16); g.fillStyle = '#f2c9a8'; for (let i = 0; i < 4; i++) g.fillRect(268 + i * 6, hy + 14, 4, lifted ? 4 : 8 + ((i === 1 && !lifted) ? (((now / 140) | 0) % 2) * 4 : 0));
      g.fillStyle = '#fbf6ea'; g.fillRect(286, hy + 2, 34, 12);
      T(lifted ? (warnDown ? 'COMING DOWN!' : 'HAND UP: GRAB!') : 'TAP TAP TAP', 250, 12, 6, lifted ? (warnDown ? '#ffd84a' : '#7cf29b') : '#ff6b6b');
      g.strokeStyle = '#1c1828'; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath(); trail.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.lineTo(jx, jy); g.stroke(); g.strokeStyle = '#c9c3d8'; g.lineWidth = 3; g.stroke();
      g.fillStyle = '#1c1828'; g.fillRect(jx - 5, jy - 5, 10, 10); g.fillStyle = Math.hypot(tip.x - ST.x, tip.y - ST.y) < 12 && !carry ? '#7cf29b' : '#ffd84a'; g.fillRect(jx - 3, jy - 3, 6, 6);
      if (carry) { g.fillStyle = '#1c1828'; g.fillRect(jx - 12, jy + 4, 24, 9); g.fillStyle = '#ff6b6b'; g.fillRect(jx - 11, jy + 5, 22, 4); }
      T(carry ? 'BACK TO THE LEFT EDGE' : 'REACH, WAIT, SPACE TO GRAB', 120, 196, 5, '#fbf6ea');
      if (!started) { g.fillStyle = 'rgba(28,24,40,.45)'; g.fillRect(0, 0, 320, 200); const pulse = Math.sin(now / 200) > 0; g.fillStyle = '#1c1828'; g.fillRect(BTN.x - 1, BTN.y - 1, BTN.w + 2, BTN.h + 2); g.fillStyle = pulse ? '#7cf29b' : '#5bd67d'; g.fillRect(BTN.x, BTN.y, BTN.w, BTN.h); T('GO', BTN.x + BTN.w / 2, BTN.y + 15, 7, '#1c1828'); T('CLICK GO TO START (FROM THE LEFT)', 170, 104, 7, '#fbf6ea'); }
      raf = requestAnimationFrame(draw);
    };
    api.say(LINES[(Math.random() * 3) | 0]);
    c.__st = () => ({ tip, carry, lifted, left: phaseEnd - performance.now() });
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); off(); c.removeEventListener('mousemove', mm); c.removeEventListener('mousedown', md); } };
  },
};
