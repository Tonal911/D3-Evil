// The Pitch Meeting: the assistant types something sensible, the bald CEO interrupts with madness; pick the most flattering reply in ~3 s.
export default {
  id: 'pitch',
  mount(root, api) {
    const P = "'Press Start 2P'", V = "'VT323'";
    const el = (tag, css, txt, par = root) => { const e = document.createElement(tag); e.style.cssText = css; if (txt) e.textContent = txt; par.appendChild(e); return e; };
    const Q = [
      ['We could trim the travel budget by 4% if we', 'What if the moon had my face on it. Carved. Lit at night.', ["The moon doesn't deserve you, sir.", "We'd need NASA's permission.", 'A smaller moon could work.']],
      ['Our charity budget could fund 200 school lun', 'Charity is hockey tickets. For me. Courtside.', ['Generosity begins at home, visionary.', 'Those are for children, sir.', 'Hockey has no courtside.']],
      ['The university only asked for a modest dona', 'Rename it. Every building. The dirt. The dean.', ['Even the dirt will be honored, sir.', 'Maybe just the parking lot?', 'The dean has a name already.']],
      ['Revenue is down slightly, so maybe we hold o', 'Buy a second yacht. To keep my first yacht company.', ['Yachts get lonely. Brilliant, sir.', 'Revenue is down, sir.', 'Would a canoe suffice?']],
      ['Shareholders had questions about the gold toi', "Two gold toilets. His and His. Both mine.", ['Symmetry worthy of a pharaoh, sir.', 'Plumbing says no.', 'Gold is cold to sit on.']],
      ['HR suggests we stop calling interns "peasan', 'My portrait. In every bathroom. Watching.', ['Your gaze inspires productivity, sir.', 'Legally risky.', 'Maybe just the lobby.']],
    ].sort(() => Math.random() - 0.5);
    const sv = api.saved || {}; let r = sv.r || 0, mad = 0, timers = [], ans = null, t0 = 0, raf = 0;
    const qs = sv.qs ? sv.qs.map((k) => Q.find((q) => q[1] === k) || Q[0]) : Q.slice(0, 4);
    root.style.background = '#2a2238';
    // CEO portrait: the real Big Bald Capital sprite (bust crop), with mood marks: $$ when pleased, an anger vein when not
    const cv = el('canvas', 'position:absolute;left:24px;top:20px;width:160px;height:160px;image-rendering:pixelated;border:4px solid #ffd84a'); cv.width = cv.height = 20;
    const cimg = new Image(); cimg.src = '/assets/chars16/baldcap.png'; let mood0 = 0;
    const face = (mood) => { mood0 = mood; const g = cv.getContext('2d'), R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
      g.imageSmoothingEnabled = false; R('#4a3a60', 0, 0, 20, 20); R('#3a2e50', 0, 15, 20, 5);
      if (cimg.complete && cimg.naturalWidth) g.drawImage(cimg, 0, 6, 16, 20, 2, 2, 16, 20);
      if (mood > 0) { R('#1c1828', 0, 0, 5, 6); R('#7cf29b', 1, 1, 3, 1); R('#7cf29b', 1, 2, 1, 1); R('#7cf29b', 1, 3, 3, 1); R('#7cf29b', 3, 4, 1, 1); R('#7cf29b', 1, 5, 3, 0.6); R('#7cf29b', 2, 0, 1, 6); }
      if (mood < 0) { R('#ff6b6b', 15, 1, 1, 3); R('#ff6b6b', 17, 1, 1, 3); R('#ff6b6b', 14, 2, 5, 1); R('#ff6b6b', 15, 3, 3, 1); }
    };
    cimg.onload = () => face(mood0);
    el('div', `position:absolute;left:24px;top:192px;font:8px ${P};color:#ffd84a`, 'MR. BIG BALD');
    const bub = el('div', `position:absolute;left:200px;top:20px;width:416px;min-height:84px;background:#fbf6ea;border:4px solid #1c1828;box-shadow:4px 4px 0 #ffd84a;box-sizing:border-box;padding:10px;font:26px ${V};color:#1c1828;visibility:hidden`);
    // the assistant (bottom-right, framed), trying to get a sentence out
    const af = el('div', 'position:absolute;left:540px;top:104px;width:76px;height:98px;background:#9fe8e0;border:4px solid #1c1828;box-shadow:4px 4px 0 #40b8b4;box-sizing:border-box;overflow:hidden');
    const ac = el('canvas', 'position:absolute;left:2px;top:2px;width:64px;height:88px;image-rendering:pixelated', '', af); ac.width = 16; ac.height = 22;
    el('div', `position:absolute;left:540px;top:206px;width:76px;text-align:center;font:7px ${P};color:#9fe8e0`, 'ASSISTANT');
    const aimg = new Image(); aimg.src = '/assets/chars16/assistant.png';
    let aMouth = 0, aCut = false;
    const paintA = () => {
      const g = ac.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, 16, 22);
      g.fillStyle = '#9fe8e0'; g.fillRect(0, 0, 16, 22); g.fillStyle = '#7fd0c8'; g.fillRect(0, 16, 16, 6);
      if (aimg.complete && aimg.naturalWidth) g.drawImage(aimg, 0, 9, 16, 22, 0, 0, 16, 22);
      if (aMouth || aCut) { g.fillStyle = '#5a1020'; g.fillRect(6, 12, 4, aCut ? 2 : 1); g.fillStyle = '#fbf6ea'; g.fillRect(7, 12, 2, 1); }
      if (aCut) { g.fillStyle = '#6e9ef0'; g.fillRect(13, 7, 2, 3); g.fillRect(13, 6, 1, 1); g.fillStyle = '#d0e4ff'; g.fillRect(13, 8, 1, 1); g.fillStyle = '#34241e'; g.fillRect(5, 8, 2, 1); g.fillRect(9, 8, 2, 1); }
    };
    aimg.onload = paintA;
    const asst = el('div', `position:absolute;left:200px;top:122px;width:322px;height:58px;background:#e8f8f6;border:4px solid #1c1828;box-sizing:border-box;padding:4px 10px;font:22px ${V};color:#1c1828;line-height:1;overflow:hidden;transition:opacity .2s`);
    const tail = el('div', 'position:absolute;left:522px;top:140px;width:0;height:0;border-top:10px solid transparent;border-bottom:10px solid transparent;border-left:16px solid #1c1828');
    const cut = el('div', `position:absolute;left:470px;top:110px;font:12px ${P};color:#ff6b6b;transform:rotate(-12deg);text-shadow:2px 2px 0 #1c1828;visibility:hidden`, 'CUT OFF!');
    const bar = el('div', 'position:absolute;left:200px;top:190px;height:8px;background:#ffd84a');
    const opts = [0, 1, 2].map((i) => { const b = el('div', `position:absolute;left:24px;top:${222 + i * 58}px;width:592px;height:48px;background:#f4ecd8;border:4px solid #1c1828;box-shadow:4px 4px 0 #f45f8c;box-sizing:border-box;padding:8px 12px;font:24px ${V};color:#1c1828;cursor:pointer;visibility:hidden`); b.onclick = () => choose(i); return b; });
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    const round = () => {
      const [line, ceo, rep] = qs[r]; ans = null; face(0); bub.style.visibility = 'hidden'; opts.forEach((o) => (o.style.visibility = 'hidden')); bar.style.width = 0;
      let k = 0; asst.textContent = ''; asst.style.opacity = 1; asst.style.textDecoration = ''; aCut = false; cut.style.visibility = 'hidden';
      const type = () => { if (k < line.length) { asst.textContent += line[k++]; aMouth = k % 3 ? 1 : 0; paintA(); later(type, 24 - mad * 5); } else interrupt(); };
      const interrupt = () => {
        asst.textContent += '-'; aCut = true; aMouth = 1; paintA(); asst.style.opacity = 0.55; cut.style.visibility = 'visible'; bub.textContent = ceo; bub.style.visibility = 'visible'; face(-1); api.sfx.alert();
        const ord = [0, 1, 2].sort(() => Math.random() - 0.5); ans = ord.indexOf(0);
        opts.forEach((o, i) => { o.textContent = `${i + 1}. ${rep[ord[i]]}`; o.dataset.ok = ord[i] === 0 ? 1 : 0; o.style.visibility = 'visible'; });
        t0 = performance.now();
      };
      later(type, 250);
    };
    const choose = (i) => {
      if (ans === null) return;
      const ok = i === ans; ans = null;
      if (ok) { face(1); api.sfx.clap(); r++; api.progress(r / 4, { r, qs: qs.map((q) => q[1]) }); api.say(['"Finally, someone gets it."', '"Put this person on a plaque."', '"Give them a hockey ticket. Just one."', '"Meeting adjourned. Name it after me."'][r - 1]); later(() => (r >= 4 ? api.done() : round()), 650); }
      else { mad = Math.min(2, mad + 1); api.mistake(i < 0 ? 'TOO SLOW' : 'NOT FLATTERING ENOUGH'); api.say('"Who invited the realist?"'); later(round, 700); }
    };
    const off = api.onKey((e, d) => { if (d && '123'.includes(e.key) && e.key) choose(+e.key - 1); });
    const tick = () => { if (ans !== null) { const f = 1 - (performance.now() - t0) / 3200; bar.style.width = Math.max(0, f) * 330 + 'px'; if (f <= 0) choose(-1); } raf = requestAnimationFrame(tick); };
    api.say('"I don\'t do sensible. Sensible is for people with hair."');
    if (r < 4) round(); raf = requestAnimationFrame(tick);
    return { destroy() { timers.forEach(clearTimeout); cancelAnimationFrame(raf); off(); } };
  },
};
