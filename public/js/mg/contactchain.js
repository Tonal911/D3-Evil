// The Contact Chain: everyone you call just got fired; find their referral in the rolodex (lookalike names), 4 links, then press the button.
export default {
  id: 'contactchain',
  mount(root, api) {
    const P = "'Press Start 2P'", V = "'VT323'";
    const el = (tag, css, txt, par = root) => { const e = document.createElement(tag); e.style.cssText = css; if (txt) e.textContent = txt; par.appendChild(e); return e; };
    const FIRST = ['Linda', 'Marcus', 'Gary', 'Brenda', 'Todd', 'Denise', 'Carl', 'Sheila', 'Kevin', 'Pam', 'Ron', 'Trish', 'Dale', 'Wendy'];
    const LAST = ['Park', 'Bell', 'Hoff', 'Mills', 'Stone', 'Fisk', 'Lund', 'Crane', 'Moss', 'Pratt', 'Dunn', 'Ward', 'Rusk', 'Hale'];
    const pick = (a) => a[(Math.random() * a.length) | 0];
    const vow = (s) => { const i = [...s].findIndex((ch, j) => j > 0 && 'aeiou'.includes(ch)); return i < 0 ? s + 'e' : s.slice(0, i) + ({ a: 'e', e: 'a', i: 'y', o: 'a', u: 'o' })[s[i]] + s.slice(i + 1); };
    const N = 4, sv = api.saved || {};
    const chain = sv.chain || (() => { const f = [...FIRST].sort(() => Math.random() - 0.5), l = [...LAST].sort(() => Math.random() - 0.5); return f.slice(0, N).map((x, i) => [x, l[i]]); })();
    let i = sv.i || 0, busy = false;
    root.style.background = '#40b8b4';
    const phone = el('div', `position:absolute;left:16px;top:16px;width:270px;height:368px;background:#fbf6ea;border:4px solid #1c1828;box-shadow:4px 4px 0 #1c1828;box-sizing:border-box;padding:14px`);
    el('div', `font:10px ${P};color:#f45f8c;margin-bottom:12px`, 'DESK PHONE', phone);
    const msg = el('div', `font:24px ${V};color:#1c1828;line-height:1.1`, '', phone);
    const hint = el('div', `position:absolute;left:14px;bottom:12px;right:14px;font:8px ${P};color:#40b8b4;line-height:1.6`, 'SCROLL / ARROWS + CLICK THE CARD', phone);
    el('div', `position:absolute;left:310px;top:16px;font:10px ${P};color:#1c1828`, 'ROLODEX (A-Z BY LAST NAME)');
    const box = el('div', `position:absolute;left:310px;top:36px;width:314px;height:348px;overflow-y:scroll;background:#1c1828;border:4px solid #1c1828;box-sizing:border-box`);
    const FIRED = ["doesn't work here anymore.", 'was fired 4 minutes ago.', 'was escorted out mid-sentence.', 'is "pursuing other paper."', 'got let go. Over speakerphone.'];
    const tell = () => {
      if (i >= N) return;
      const prev = i === 0 ? 'Dave' : chain[i - 1][0], [f, l] = chain[i];
      msg.textContent = `${prev} ${pick(FIRED)} Try ${f} ${l}.`; api.say(`${prev} ${i === 0 ? 'handles the factory.' : 'knew a guy.'} Knew. Past tense.`);
      const names = new Set([`${f} ${l}`, `${vow(f)} ${l}`, `${f} ${l}s`, `${f} ${vow(l)}`, `${pick(FIRST)} ${l}`]);
      while (names.size < 16) names.add(`${pick(FIRST)} ${pick(LAST)}`);
      box.innerHTML = '';
      [...names].sort((a, b) => a.split(' ')[1].localeCompare(b.split(' ')[1]) || a.localeCompare(b)).forEach((n) => {
        const c = el('div', `margin:6px;height:44px;background:#f4ecd8;border-bottom:4px solid #ffd84a;font:24px ${V};color:#1c1828;padding:8px 10px;box-sizing:border-box;cursor:pointer`, n, box);
        c.dataset.ok = n === `${f} ${l}` ? 1 : 0; c.className = 'rcard';
        c.onclick = () => call(c, n);
      });
      box.scrollTop = Math.random() * 200;
    };
    const call = (c, n) => {
      if (busy) return;
      if (c.dataset.ok !== '1') { api.mistake('WRONG ' + n.split(' ')[0].toUpperCase()); msg.textContent = `${n}: "Who? Never heard of a factory." *click*  Try ${chain[i].join(' ')}.`; return; }
      busy = true; api.sfx.step(); msg.textContent = `Calling ${n}... ring... ring...`; i++;
      api.progress(i / (N + 1), { i, chain });
      setTimeout(() => { busy = false; i < N ? tell() : final(); }, 650);
    };
    const final = () => {
      box.innerHTML = ''; const [f] = chain[N - 1];
      msg.textContent = `${f}: "Oh, the factory? Yeah, just click this button." (${f} has been fired while saying this.)`; hint.textContent = '';
      api.say('Paper Bros: proudly understaffed since 1987.');
      const b = el('div', `margin:90px auto;width:240px;height:130px;border-radius:50%;background:#ff6b6b;border:6px solid #1c1828;box-shadow:0 10px 0 #a03030;font:12px ${P};color:#fbf6ea;display:flex;align-items:center;justify-content:center;text-align:center;cursor:pointer`, 'THE BUTTON', box);
      b.className = 'big'; b.onclick = () => { if (busy) return; busy = true; api.sfx.clap(); api.progress(1, { i, chain }); setTimeout(() => api.done(), 300); };
    };
    const off = api.onKey((e, d) => { if (!d) return; if (e.key === 'ArrowDown') box.scrollTop += 52; if (e.key === 'ArrowUp') box.scrollTop -= 52; });
    i < N ? tell() : final();
    return { destroy() { off(); } };
  },
};
