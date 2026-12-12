// The Contact Chain: everyone you call just got fired; find their referral in the rolodex (lookalike names), 4 links, then press the button.
// Profile cards: one generic silhouette, recoloured per contact. Fired = red X stamp, then a grey "deleted account".
const SIL = [   // 16x16 generic profile silhouette
  '................',
  '......xxxx......',
  '.....xxxxxx.....',
  '....xxxxxxxx....',
  '....xxxxxxxx....',
  '....xxxxxxxx....',
  '....xxxxxxxx....',
  '.....xxxxxx.....',
  '......xxxx......',
  '................',
  '....xxxxxxxx....',
  '..xxxxxxxxxxxx..',
  '.xxxxxxxxxxxxxx.',
  '.xxxxxxxxxxxxxx.',
  '.xxxxxxxxxxxxxx.',
  '................',
];
const COLS = [['#f45f8c', '#ffd0dc'], ['#40b8b4', '#cff4f0'], ['#6e9ef0', '#d6e4ff'], ['#e0a020', '#fff0b8'], ['#2e9e4a', '#c8f5d2'], ['#c060d0', '#f0d4f6'], ['#ff6b6b', '#ffd8d0'], ['#8a5a2b', '#f0dcc4']];
const DEL = ['#8c9ab0', '#c8d0de'];
export default {
  id: 'contactchain',
  mount(root, api) {
    const P = "'Press Start 2P'", V = "'VT323'";
    const el = (tag, css, txt, par = root) => { const e = document.createElement(tag); e.style.cssText = css; if (txt) e.textContent = txt; par.appendChild(e); return e; };
    const FIRST = ['Linda', 'Marcus', 'Gary', 'Brenda', 'Todd', 'Denise', 'Carl', 'Sheila', 'Kevin', 'Pam', 'Ron', 'Trish', 'Dale', 'Wendy'];
    const LAST = ['Park', 'Bell', 'Hoff', 'Mills', 'Stone', 'Fisk', 'Lund', 'Crane', 'Moss', 'Pratt', 'Dunn', 'Ward', 'Rusk', 'Hale'];
    const pick = (a) => a[(Math.random() * a.length) | 0];
    const vow = (s) => { const i = [...s].findIndex((ch, j) => j > 0 && 'aeiou'.includes(ch)); return i < 0 ? s + 'e' : s.slice(0, i) + ({ a: 'e', e: 'a', i: 'y', o: 'a', u: 'o' })[s[i]] + s.slice(i + 1); };
    const hash = (s) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
    const N = 4, sv = api.saved || {};
    const chain = sv.chain || (() => { const f = [...FIRST].sort(() => Math.random() - 0.5), l = [...LAST].sort(() => Math.random() - 0.5); return f.slice(0, N).map((x, i) => [x, l[i]]); })();
    let i = sv.i || 0, busy = false;
    const timers = []; const later = (f, ms) => timers.push(setTimeout(f, ms));
    root.style.background = '#40b8b4';
    // avatar: a tiny canvas, silhouette recoloured; `x` stamps a red X
    const avatar = (par, name, size, css = '') => {
      const c = el('canvas', `width:${size}px;height:${size}px;image-rendering:pixelated;display:block;margin:0 auto;${css}`, '', par); c.width = c.height = 16;
      c.paint = (mode) => {   // mode: 'ok' | 'x' | 'del'
        const g = c.getContext('2d'), [fg, bg] = mode === 'del' ? DEL : COLS[hash(name) % COLS.length];
        g.fillStyle = bg; g.fillRect(0, 0, 16, 16);
        SIL.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'x') { g.fillStyle = fg; g.fillRect(x, y, 1, 1); } }));
        if (mode !== 'del') { g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(6, 2, 2, 2); }
        if (mode === 'x') { g.fillStyle = '#d01818'; for (let k = 1; k < 15; k++) { g.fillRect(k - 1, k - 1, 3, 2); g.fillRect(15 - k - 1, k - 1, 3, 2); } }
      };
      c.paint('ok'); return c;
    };
    // fire a card: big red X stamps over it, then it turns into a deleted account
    const fire = (card, av, nameEl, done) => {
      const x = el('div', `position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:64px ${P};color:#d01818;text-shadow:3px 3px 0 #1c1828;transform:scale(2.4);opacity:0;transition:transform .14s ease-in,opacity .14s;pointer-events:none`, 'X', card);
      requestAnimationFrame(() => { x.style.transform = 'scale(1)'; x.style.opacity = 1; });
      later(() => { api.sfx.bonk(); card.style.transform = 'rotate(-3deg)'; }, 150);
      later(() => { x.remove(); card.style.transform = ''; av.paint('del'); card.style.background = '#dde3ee'; card.style.borderColor = '#8c9ab0';
        nameEl.innerHTML = `<s style="color:#8c9ab0">${nameEl.textContent}</s><br><span style="font:7px ${P};color:#8c9ab0">DELETED</span>`; done && done(); }, 520);
    };
    // left: desk phone with the person you just called
    const phone = el('div', `position:absolute;left:16px;top:16px;width:270px;height:368px;background:#fbf6ea;border:4px solid #1c1828;box-shadow:4px 4px 0 #1c1828;box-sizing:border-box;padding:12px`);
    el('div', `font:10px ${P};color:#f45f8c;margin-bottom:10px`, 'ON THE PHONE', phone);
    const who = el('div', `position:relative;width:124px;margin:0 auto;padding:8px 0;background:#fbf6ea;border:4px solid #1c1828;text-align:center;transition:transform .1s`, '', phone);
    let whoAv = null; const whoName = el('div', `font:22px ${V};color:#1c1828;line-height:1`, '', who);
    const msg = el('div', `font:24px ${V};color:#1c1828;line-height:1.05;margin-top:12px;text-align:center`, '', phone);
    const next = el('div', `position:absolute;left:12px;right:12px;bottom:12px;background:#ffd84a;border:3px solid #1c1828;padding:6px;text-align:center`, '', phone);
    const showWho = (name, mode) => { if (whoAv) whoAv.remove(); whoAv = avatar(who, name, 96); who.insertBefore(whoAv, whoName); whoAv.paint(mode); whoName.textContent = name; who.style.background = mode === 'del' ? '#dde3ee' : '#fbf6ea'; };
    el('div', `position:absolute;left:310px;top:16px;font:10px ${P};color:#1c1828`, 'ROLODEX  A-Z');
    const box = el('div', `position:absolute;left:310px;top:36px;width:314px;height:348px;overflow-y:scroll;background:#1c1828;border:4px solid #1c1828;box-sizing:border-box;padding:4px 0 4px 4px`);
    const FIRED = ['fired.', 'escorted out.', 'let go. On speaker.', '"pursuing other paper."', 'gone. Desk empty.'];
    const tell = () => {
      if (i >= N) return;
      const prev = i === 0 ? 'Dave Boss' : chain[i - 1].join(' '), [f, l] = chain[i];
      showWho(prev, 'del'); msg.textContent = `${prev.split(' ')[0]}: ${pick(FIRED)}`;
      next.innerHTML = `<div style="font:8px ${P};color:#1c1828;margin-bottom:4px">CALL NEXT:</div><div style="font:30px ${V};color:#1c1828;line-height:1">${f} ${l}</div>`;
      api.say(`${prev.split(' ')[0]} ${i === 0 ? 'handles the factory.' : 'knew a guy.'} Knew. Past tense.`);
      const names = new Set([`${f} ${l}`, `${vow(f)} ${l}`, `${f} ${l}s`, `${f} ${vow(l)}`, `${pick(FIRST)} ${l}`]);
      while (names.size < 15) names.add(`${pick(FIRST)} ${pick(LAST)}`);
      box.innerHTML = '';
      [...names].sort((a, b) => a.split(' ')[1].localeCompare(b.split(' ')[1]) || a.localeCompare(b)).forEach((n) => {
        const c = el('div', `position:relative;display:inline-block;vertical-align:top;margin:0 4px 4px 0;width:90px;height:104px;background:#fbf6ea;border:3px solid #ffd84a;box-sizing:border-box;padding-top:6px;text-align:center;cursor:pointer;transition:transform .1s`, '', box);
        const av = avatar(c, n, 48); const [a, b] = n.split(' ');
        const nm = el('div', `font:20px ${V};color:#1c1828;line-height:.95;margin-top:4px`, '', c); nm.innerHTML = `${a}<br>${b}`;
        c.dataset.ok = n === `${f} ${l}` ? 1 : 0; c.className = 'rcard';
        c.onclick = () => call(c, n, av, nm);
      });
      box.scrollTop = Math.random() * 160;
    };
    const call = (c, n, av, nm) => {
      if (busy || c.dataset.dead) return;
      if (c.dataset.ok !== '1') { api.mistake('WRONG ' + n.split(' ')[0].toUpperCase()); c.style.borderColor = '#ff6b6b'; msg.textContent = `${n}: "Who?" *click*`; return; }
      busy = true; c.dataset.dead = 1; api.sfx.step(); showWho(n, 'ok'); msg.textContent = 'ring... ring... "Hello?"'; i++;
      api.progress(i / (N + 1), { i, chain });
      later(() => { msg.textContent = `${n.split(' ')[0]}: ${pick(FIRED)}`; fire(c, av, nm); fire(who, whoAv, whoName); }, 380);
      later(() => { busy = false; i < N ? tell() : final(); }, 1150);
    };
    const final = () => {
      box.innerHTML = ''; const n = chain[N - 1].join(' ');
      showWho(n, 'del'); msg.textContent = `"Just press the button." (fired mid-sentence)`; next.innerHTML = `<div style="font:10px ${P};color:#1c1828;padding:10px 0">PRESS IT &#9654;</div>`;
      api.say('Paper Bros: proudly understaffed since 1987.');
      const b = el('div', `margin:90px auto;width:240px;height:130px;border-radius:50%;background:#ff6b6b;border:6px solid #1c1828;box-shadow:0 10px 0 #a03030;font:12px ${P};color:#fbf6ea;display:flex;align-items:center;justify-content:center;text-align:center;cursor:pointer`, 'THE BUTTON', box);
      b.className = 'big'; b.onclick = () => { if (busy) return; busy = true; api.sfx.clap(); api.progress(1, { i, chain }); later(() => api.done(), 300); };
    };
    const off = api.onKey((e, d) => { if (!d) return; if (e.key === 'ArrowDown') box.scrollTop += 108; if (e.key === 'ArrowUp') box.scrollTop -= 108; });
    i < N ? tell() : final();
    return { destroy() { off(); timers.forEach(clearTimeout); } };
  },
};
