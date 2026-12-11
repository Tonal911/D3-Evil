// Leave a dirty dish: smear it with gunk by scrubbing left/right (arrow keys or mouse wiggle), then drop it on the pile.
export default {
  id: 'dish',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 200; c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    let gunk = api.saved ? api.saved.gunk : 0, last = 0, raf = 0, finished = false, mx = null;
    const need = 12;
    api.say(['The sink is a shared space.', 'Nobody will know.', 'Just one. Okay, one more.'][(Math.random() * 3) | 0]);
    const scrub = (dir) => {
      if (finished || dir === last) return; last = dir; gunk++; api.sfx.pop();
      api.progress(gunk / need, { gunk });
      if (gunk >= need) { finished = true; api.sfx.dish(); setTimeout(() => api.done(), 350); }
    };
    const off = api.onKey((e, down) => { if (!down) return; if (e.key === 'ArrowLeft') scrub(-1); if (e.key === 'ArrowRight') scrub(1); });
    const mm = (e) => { if (mx !== null && Math.abs(e.offsetX - mx) > 40) { scrub(Math.sign(e.offsetX - mx)); mx = e.offsetX; } if (mx === null) mx = e.offsetX; };
    c.addEventListener('mousemove', mm);
    const draw = (t) => {
      g.fillStyle = '#c0d0e0'; g.fillRect(0, 0, 320, 200);
      g.fillStyle = '#fbf6ea'; g.beginPath(); g.ellipse(160, 104, 90, 60, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#d8dde6'; g.beginPath(); g.ellipse(160, 104, 60, 38, 0, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < gunk * 3; i++) { const a = i * 2.4, r = (i * 7) % 52; g.fillStyle = i % 3 ? '#8a5a2b' : '#c08a3a'; g.fillRect(160 + Math.cos(a) * r - 3, 104 + Math.sin(a) * r * 0.65 - 2, 6, 4); }
      g.fillStyle = '#1c1828'; g.font = "10px 'Press Start 2P'"; g.textAlign = 'center';
      g.fillText(finished ? 'PERFECT. DISGUSTING.' : 'SCRUB  < >  TO SMEAR IT', 160, 186);
      const bx = 160 + Math.sin(t / 90) * 30 * (last || 1); g.fillStyle = '#ffd84a'; g.fillRect(bx - 14, 30, 28, 12); g.fillStyle = '#40b8b4'; g.fillRect(bx - 14, 24, 28, 6);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); off(); c.removeEventListener('mousemove', mm); } };
  },
};
