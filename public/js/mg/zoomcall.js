// Stakeholder Interview (any mandator): a video call with the client's stakeholder, who is SO bored.
// Their attention drains fast. Keep it up by: mashing keys to type a stupid question + ENTER to send it,
// shaking your mouse like a maniac over the call, or yelling into your mic. Attention hits zero: they leave. You're alone.
// Survive 15 seconds of their attention to finish. Sprites: the candidate and you are real cast sprites.
const SURVIVE = 15;
const QUESTIONS = [
  'if you were a sandwich what sandwich', 'do you dream in excel', 'rate your handshake 1 to 10',
  'what is your spirit vegetable', 'are you a morning person or a liar', 'can you juggle (metaphorically)',
  'where do you see yourself in 5 minutes', 'have you ever been a dog', 'what would you name a boat',
  'is a hotdog a sandwich. defend', 'how many ducks could you fight', 'whats your biggest weakness (be honest) (dont)',
];
const WAKE = ['HUH? sorry. yes.', '...oh. hi.', 'sorry my wifi', 'wait what', 'mhm mhm totally', '*jolts awake*'];
const LEAVE = ['Stakeholder has left the meeting.'];

export default {
  id: 'zoomcall',
  mount(root, api) {
    const P = "'Press Start 2P', monospace", V = "'VT323', monospace";
    root.style.background = '#16161c';
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 200;
    cv.style.cssText = 'position:absolute;left:0;top:0;width:640px;height:400px;image-rendering:pixelated';
    root.appendChild(cv); const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    const load = (src) => { const i = new Image(); i.src = src; return i; };
    const CLIENT_CID = { 'Dog Moms Inc.': 'dogmom', 'Paper Bros': 'paperbros', 'Big Bald Capital': 'baldcap', 'Seed Guy': 'seedguy', 'Chicken Magazine': 'chickenmag', 'Womanhood Inc.': 'womanold', 'Theater Kids': 'theater1', 'Plastic Girls': 'plasticgirl', 'Back2Work': 'back2work' };
    const company = (api.ext && api.ext.client) || 'Back2Work';
    const who = CLIENT_CID[company] || ['womanyoung', 'staffB', 'staffD', 'theater2', 'staffA'][(Math.random() * 5) | 0];
    const cand = load(`/assets/chars16/${who}.png`), candTalk = load(`/assets/chars16/${who}_talk.png`);
    const me = load(`/assets/chars16/${(api.ext && api.ext.cid) || 'bolo'}.png`);

    const sv = api.saved || {};
    let att = 70, survived = sv.s || 0, left = false, leftT = 0, raf = 0, last = performance.now(), finished = false;
    let typed = '', q = QUESTIONS[(Math.random() * QUESTIONS.length) | 0], chat = [], wake = null, shake = 0, lastMouse = null, yell = 0, phoneX = 0;
    const say = (t) => api.say(t);
    say(`"Stakeholder interview with ${company}. They're... a little checked out. Keep them engaged."`);

    const boost = (v) => { if (left || finished) return; const before = att; att = Math.min(100, att + v); if (before < 35 && att >= 35) { wake = { t: performance.now(), text: WAKE[(Math.random() * WAKE.length) | 0] }; api.sfx.pop(); } };

    // 1) mash keys: types the next letters of a dumb question; ENTER sends it
    api.onKey((e, down) => {
      if (!down || left || finished) return;
      if (e.key === 'Enter') {
        if (typed.length >= 6) { chat.push({ me: true, text: typed + '?' }); chat = chat.slice(-4); boost(30); api.sfx.twinkle(); typed = ''; q = QUESTIONS[(Math.random() * QUESTIONS.length) | 0]; setTimeout(() => { if (!left && !finished) { chat.push({ me: false, text: ['uh. good question', 'lol what', 'hmm. sourdough?', '...pass', 'is this part of the test'][(Math.random() * 5) | 0] }); chat = chat.slice(-4); } }, 900); }
        return;
      }
      if (e.key.length === 1 || e.key === ' ') { const n = 1 + ((Math.random() * 2) | 0); typed = q.slice(0, Math.min(q.length, typed.length + n)); boost(1.2); }
    });
    // 2) shake the mouse over the call
    const mm = (e) => { const r = root.getBoundingClientRect(); const p = { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() };
      if (lastMouse) { const d = Math.hypot(p.x - lastMouse.x, p.y - lastMouse.y), dt = Math.max(8, p.t - lastMouse.t); const sp = d / dt; if (sp > 1.2) { shake = Math.min(1, shake + sp * 0.04); boost(sp * 0.35); } }
      lastMouse = p; };
    root.addEventListener('mousemove', mm);
    // 3) yell into the mic (read from the game's voice-activity meter)
    const mic = () => (typeof window.__micLevel === 'function' ? window.__micLevel() : 0);

    const reset = () => { left = false; att = 70; survived = 0; chat = []; typed = ''; api.progress(0, { s: 0 }); say('"...they rejoined. Try again. ENGAGE THEM."'); };

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!left && !finished) {
        const lv = mic(); yell = yell * 0.85 + lv * 0.15;
        if (lv > 0.06) boost(dt * 90 * Math.min(1, lv * 6));
        att -= dt * (17 + survived * 0.6);                     // they get MORE bored as it goes
        shake *= Math.pow(0.05, dt);
        if (att <= 0) { att = 0; left = true; leftT = now; api.mistake('THEY LEFT THE CALL'); say('"' + LEAVE[0] + ' You are alone."'); setTimeout(() => { if (!finished) reset(); }, 2200); }
        else { survived += dt; if (Math.floor(survived * 4) !== Math.floor((survived - dt) * 4)) api.progress(survived / SURVIVE, { s: Math.floor(survived) }); }
        if (survived >= SURVIVE) { finished = true; say('"Great chat. We\'ll be in touch. (We won\'t.)"'); api.sfx.done(); setTimeout(() => api.done(), 600); }
      }
      draw(now);
      raf = requestAnimationFrame(frame);
    };

    const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const T = (t, x, y, c = '#e8e8f0', f = `8px ${V}`, al = 'left') => { g.font = f; g.fillStyle = c; g.textAlign = al; g.textBaseline = 'top'; g.fillText(t, x, y); };
    function draw(now) {
      R('#16161c', 0, 0, 320, 200);
      // top bar
      R('#232330', 0, 0, 320, 12); T(`${company} · Stakeholder Interview`, 4, 2, '#c8c8d8', `8px ${V}`); R('#e0404a', 290, 4, 4, 4); T('REC', 296, 2, '#e0404a', `8px ${V}`);
      // candidate tile
      const tx = 6, ty = 16, tw = 200, th = 150;
      R('#0c0c12', tx, ty, tw, th);
      if (!left) {
        // their bedroom background
        R('#3a3046', tx + 1, ty + 1, tw - 2, th - 2); R('#4a3c58', tx + 1, ty + 1, tw - 2, 70); R('#6c5a3c', tx + 140, ty + 20, 40, 30); R('#9fe8e0', tx + 143, ty + 23, 34, 24);
        R('#2a2232', tx + 20, ty + 30, 30, 40);
        const bored = att < 60, asleep = att < 30;
        const bob = asleep ? Math.sin(now / 500) * 3 + 6 : bored ? 2 : 0;
        const tilt = asleep ? 0.18 : 0;
        const img = (!bored && Math.floor(now / 160) % 3 === 0 && candTalk.complete && candTalk.naturalWidth) ? candTalk : cand;
        g.save(); g.translate(tx + 100, ty + 60 + bob); g.rotate(tilt);
        if (img.complete && img.naturalWidth) g.drawImage(img, 0, 8, 16, 24, -48, -24, 96, 144);
        if (asleep && cand.complete) { g.fillStyle = sampleSkin(); g.fillRect(-48 + 6 * 6, -24 + 11 * 6, 6, 12); g.fillRect(-48 + 9 * 6, -24 + 11 * 6, 6, 12); g.fillStyle = '#1c1828'; g.fillRect(-48 + 6 * 6, -24 + 12.5 * 6, 6, 2); g.fillRect(-48 + 9 * 6, -24 + 12.5 * 6, 6, 2); }
        g.restore();
        if (bored && !asleep) {   // scrolling their phone, glow on the face
          phoneX = Math.min(1, phoneX + 0.08);
          const px = tx + 120, py = ty + 128 - phoneX * 26;
          R('#1c1828', px, py, 22, 34); R('#4a78e0', px + 2, py + 3, 18, 26); R('#ffffff', px + 4, py + 6, 14, 3); R('#cfe0ff', px + 4, py + 12, 10, 2); R('#cfe0ff', px + 4, py + 16, 12, 2); R('#cfe0ff', px + 4, py + 20 + ((now / 120) % 6), 9, 2);
          T('scrolling...', tx + 6, ty + th - 14, '#9fb4ff');
        } else phoneX = Math.max(0, phoneX - 0.1);
        if (asleep) { const z = (now / 600) % 1; T('z', tx + 150, ty + 50 - z * 20, `rgba(255,255,255,${1 - z})`, `10px ${P}`); T('Z', tx + 160, ty + 36 - z * 20, `rgba(255,255,255,${1 - z})`, `12px ${P}`); }
        if (wake && now - wake.t < 1500) { R('#fbf6ea', tx + 6, ty + 6, 110, 16); T(wake.text, tx + 10, ty + 9, '#1c1828'); }
        R('#00000088', tx, ty + th - 12, 70, 12); T('stakeholder', tx + 3, ty + th - 11, '#ffffff');
      } else {
        T('Stakeholder has left', tx + tw / 2, ty + 52, '#9a94b0', `6px ${P}`, 'center'); T('the meeting.', tx + tw / 2, ty + 64, '#9a94b0', `6px ${P}`, 'center'); T('you are alone.', tx + tw / 2, ty + 80, '#6a6480', `10px ${V}`, 'center');
      }
      // your tile (shakes when you shake the mouse)
      const sx = 214 + (Math.random() - 0.5) * shake * 10, sy = 16 + (Math.random() - 0.5) * shake * 8;
      R('#0c0c12', 212, 14, 102, 62); R('#2a3a4a', 213, 15, 100, 60);
      if (me.complete && me.naturalWidth) g.drawImage(me, 0, 8, 16, 24, sx + 30, sy + 2, 40, 60);
      if (yell > 0.03) { T('!!', 290, 20, '#ffd84a', `10px ${P}`); }
      R('#00000088', 212, 64, 40, 11); T('you', 215, 65, '#ffffff');
      // attention meter
      T('ATTENTION', 214, 82, '#c8c8d8', `6px ${P}`);
      R('#0c0c12', 214, 92, 100, 10); const col = att > 60 ? '#7cf29b' : att > 30 ? '#ffd84a' : '#ff6b6b';
      R(col, 215, 93, Math.max(0, att) * 0.98, 8);
      T(`kept them ${Math.floor(survived)}/${SURVIVE}s`, 214, 106, '#9a94b0', `8px ${V}`);
      // chat
      R('#232330', 212, 118, 102, 48);
      chat.forEach((c, i) => T((c.me ? 'you: ' : 'them: ') + c.text.slice(0, 26), 215, 120 + i * 9, c.me ? '#9fe8e0' : '#f4ecd8', `8px ${V}`));
      R('#0c0c12', 6, 170, 308, 14); T('> ' + (typed || '(mash any keys to type a question...)') + (Math.floor(now / 400) % 2 ? '_' : ''), 9, 172, typed ? '#ffffff' : '#6a6480', `9px ${V}`);
      T('MASH KEYS + ENTER: ask   |   SHAKE THE MOUSE   |   YELL (mic, V)', 160, 188, '#9a94b0', `8px ${V}`, 'center');
    }
    let skinC = null;
    function sampleSkin() {
      if (skinC) return skinC;
      try { const c = document.createElement('canvas'); c.width = 16; c.height = 32; const x = c.getContext('2d'); x.drawImage(cand, 0, 0, 16, 32, 0, 0, 16, 32); const d = x.getImageData(5, 19, 1, 1).data; skinC = `rgb(${d[0]},${d[1]},${d[2]})`; } catch { skinC = '#e8b890'; }
      return skinC;
    }
    raf = requestAnimationFrame(frame);
    return { destroy() { cancelAnimationFrame(raf); root.removeEventListener('mousemove', mm); } };
  },
};
