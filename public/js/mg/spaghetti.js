// Monday team building: SPAGHETTI TOWER. A spaghetti layer slides back and forth; Space drops it.
// Only the overlap with the layer below survives. Marshmallow goes on top at the end. Score = layers.
export default {
  id: 'spaghetti',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 200; c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const layers = [{ x: 110, w: 100 }]; let cur = { x: 0, w: 100, dir: 1 }, speed = 1.6, raf = 0, over = false, t0 = performance.now(), msg = '';
    api.say(['Collaborate! But also: win.', 'This exercise is about TRUST. And spaghetti.', 'The marshmallow represents our values.'][(Math.random() * 3) | 0]);
    const finish = (why) => { if (over) return; over = true; msg = why; const score = layers.length - 1; api.progress(1, { score }); api.ext.report && api.ext.report(score); setTimeout(() => api.done(), 900); };
    const drop = () => {
      if (over) return;
      const below = layers[layers.length - 1]; const l = Math.max(cur.x, below.x), r = Math.min(cur.x + cur.w, below.x + below.w);
      if (r - l < 4) { api.mistake('IT FELL'); finish('THE TOWER FELL.'); return; }
      api.sfx.pop(); layers.push({ x: l, w: r - l }); speed += 0.25;
      api.progress(Math.min(1, (layers.length - 1) / 10), { score: layers.length - 1 });
      if (layers.length - 1 >= 10) { finish('MARSHMALLOW PLACED. SYNERGY.'); return; }
      cur = { x: layers.length % 2 ? 0 : 320 - (r - l), w: r - l, dir: layers.length % 2 ? 1 : -1 };
    };
    const off = api.onKey((e, down) => { if (down && (e.key === ' ' || e.key === 'Enter')) drop(); });
    c.addEventListener('mousedown', drop);
    const draw = () => {
      if (!over) { cur.x += cur.dir * speed; if (cur.x < 0 || cur.x + cur.w > 320) cur.dir *= -1; if (performance.now() - t0 > 24000) finish('TIME. THE TOWER STANDS.'); }
      g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, 320, 200);
      g.fillStyle = '#d9cfba'; g.fillRect(0, 186, 320, 14);
      const top = Math.max(0, layers.length - 14);
      layers.slice(top).forEach((L, i) => { const y = 180 - i * 12; g.fillStyle = '#e9c46a'; g.fillRect(L.x, y, L.w, 4); g.fillStyle = '#c99a3a'; g.fillRect(L.x, y + 4, L.w, 2); g.fillStyle = '#9fe8e0'; g.fillRect(L.x + L.w / 2 - 3, y - 6, 6, 6); });
      const cy = 180 - (layers.length - top) * 12;
      if (!over) { g.fillStyle = '#e9c46a'; g.fillRect(cur.x, cy, cur.w, 4); g.fillStyle = '#c99a3a'; g.fillRect(cur.x, cy + 4, cur.w, 2); }
      if (over && msg.startsWith('MARSH')) { const L = layers[layers.length - 1]; g.fillStyle = '#ffffff'; g.fillRect(L.x + L.w / 2 - 6, cy + 2, 12, 10); }
      g.fillStyle = '#1c1828'; g.font = "8px 'Press Start 2P'"; g.textAlign = 'left';
      g.fillText(`LAYERS ${layers.length - 1}/10`, 8, 14); g.textAlign = 'right'; g.fillText('SPACE: DROP', 312, 14);
      if (msg) { g.textAlign = 'center'; g.fillStyle = '#f45f8c'; g.fillText(msg, 160, 40); }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); off(); c.removeEventListener('mousedown', drop); } };
  },
};
