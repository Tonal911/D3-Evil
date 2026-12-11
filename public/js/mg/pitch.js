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
    // CEO portrait: bald, gold chain, dollar eyes when happy
    const cv = el('canvas', 'position:absolute;left:24px;top:20px;width:160px;height:160px;image-rendering:pixelated;border:4px solid #ffd84a'); cv.width = cv.height = 20;
    const face = (mood) => { const g = cv.getContext('2d'), R = (s, x, y, w, h) => { g.fillStyle = s; g.fillRect(x, y, w, h); };
      R('#4a3a60', 0, 0, 20, 20); R('#1c1828', 3, 15, 14, 5); R('#ffd84a', 6, 15, 8, 1); R('#ffd84a', 9, 16, 2, 2);
      R('#f0b890', 5, 3, 10, 12); R('#f0b890', 4, 7, 1, 3); R('#f0b890', 15, 7, 1, 3); R('#fff4e0', 7, 4, 3, 1);
      const eye = mood > 0 ? '#7cf29b' : mood < 0 ? '#ff6b6b' : '#1c1828'; R(eye, 7, 8, 2, 2); R(eye, 11, 8, 2, 2);
      R('#1c1828', 6, mood < 0 ? 8 : 6, 3, 1); R('#1c1828', 11, mood < 0 ? 8 : 6, 3, 1);
      R('#a04040', 8, 12, 4, 1); if (mood > 0) { R('#a04040', 7, 11, 1, 1); R('#a04040', 12, 11, 1, 1); } if (mood < 0) { R('#a04040', 7, 13, 1, 1); R('#a04040', 12, 13, 1, 1); } };
    el('div', `position:absolute;left:24px;top:192px;font:8px ${P};color:#ffd84a`, 'MR. BIG BALD');
    const bub = el('div', `position:absolute;left:210px;top:20px;width:406px;min-height:90px;background:#fbf6ea;border:4px solid #1c1828;box-shadow:4px 4px 0 #ffd84a;box-sizing:border-box;padding:10px;font:26px ${V};color:#1c1828;visibility:hidden`);
    const asst = el('div', `position:absolute;left:210px;top:130px;width:406px;font:22px ${V};color:#9fe8e0`);
    const bar = el('div', 'position:absolute;left:210px;top:186px;height:6px;background:#ffd84a');
    const opts = [0, 1, 2].map((i) => { const b = el('div', `position:absolute;left:24px;top:${214 + i * 60}px;width:592px;height:48px;background:#f4ecd8;border:4px solid #1c1828;box-shadow:4px 4px 0 #f45f8c;box-sizing:border-box;padding:8px 12px;font:24px ${V};color:#1c1828;cursor:pointer;visibility:hidden`); b.onclick = () => choose(i); return b; });
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    const round = () => {
      const [line, ceo, rep] = qs[r]; ans = null; face(0); bub.style.visibility = 'hidden'; opts.forEach((o) => (o.style.visibility = 'hidden')); bar.style.width = 0;
      let k = 0; asst.textContent = 'ASSISTANT: ';
      const type = () => { if (k < line.length) { asst.textContent += line[k++]; later(type, 24 - mad * 5); } else interrupt(); };
      const interrupt = () => {
        asst.textContent += '-'; bub.textContent = ceo; bub.style.visibility = 'visible'; face(-1); api.sfx.alert();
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
    const tick = () => { if (ans !== null) { const f = 1 - (performance.now() - t0) / 3200; bar.style.width = Math.max(0, f) * 406 + 'px'; if (f <= 0) choose(-1); } raf = requestAnimationFrame(tick); };
    api.say('"I don\'t do sensible. Sensible is for people with hair."');
    if (r < 4) round(); raf = requestAnimationFrame(tick);
    return { destroy() { timers.forEach(clearTimeout); cancelAnimationFrame(raf); off(); } };
  },
};
