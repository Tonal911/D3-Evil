// Plant It (He Will Un-Plant It): plant the highlighted cells in order; slap his hand away (click it) before he un-plants one.
export default {
  id: 'plantit',
  mount(root, api) {
    const P = "'Press Start 2P'", V = "'VT323'";
    const el = (tag, css, txt, par = root) => { const e = document.createElement(tag); e.style.cssText = css; if (txt) e.textContent = txt; par.appendChild(e); return e; };
    const sv = api.saved || {};
    const NEED = 9, ord = sv.ord || [...Array(16).keys()].sort(() => Math.random() - 0.5).slice(0, NEED);
    const pl = new Set(sv.pl || []);
    let hand = null, steals = 0, timers = [], fin = false;
    root.style.background = '#7cf29b';
    el('div', `position:absolute;left:24px;top:24px;width:150px;font:8px ${P};color:#1c1828;line-height:1.8`, 'PLANT THE GLOWING SPOT. CLICK HIS HAND TO SLAP IT AWAY.');
    const cnt = el('div', `position:absolute;left:24px;top:330px;font:10px ${P};color:#1c1828`);
    const tray = el('div', `position:absolute;left:200px;top:24px;width:352px;height:352px;background:#8a5a2b;border:4px solid #1c1828;box-shadow:6px 6px 0 #1c1828;box-sizing:border-box`);
    const cells = [...Array(16).keys()].map((i) => { const c = el('div', `position:absolute;left:${8 + (i % 4) * 84}px;top:${8 + ((i / 4) | 0) * 84}px;width:78px;height:78px;background:#5a3a1a;box-sizing:border-box;cursor:pointer`, '', tray); c.dataset.i = i; c.onpointerdown = () => click(i); return c; });
    const sprout = (c) => { const s = el('div', 'position:absolute;left:33px;top:28px;width:12px;height:34px;background:#40b8b4', '', c); el('div', 'position:absolute;left:-16px;top:0;width:16px;height:10px;background:#7cf29b', '', s); el('div', 'position:absolute;left:12px;top:8px;width:16px;height:10px;background:#7cf29b', '', s); };
    const handEl = el('div', 'position:absolute;width:56px;height:60px;pointer-events:none;display:none;z-index:3', '', tray);
    el('div', 'position:absolute;left:0;top:20px;width:56px;height:40px;background:#ffd8b0;border:3px solid #1c1828;box-sizing:border-box', '', handEl);
    for (let k = 0; k < 4; k++) el('div', `position:absolute;left:${2 + k * 13}px;top:0;width:10px;height:24px;background:#ffd8b0;border:3px solid #1c1828;border-bottom:0;box-sizing:border-box`, '', handEl);
    const next = () => ord.find((i) => !pl.has(i));
    const render = () => {
      const n = next();
      cells.forEach((c, i) => { c.innerHTML = ''; c.style.boxShadow = 'inset 0 0 0 4px #3a240e'; c.style.background = '#5a3a1a';
        if (pl.has(i)) sprout(c); else if (i === n) { c.style.background = '#7a5228'; c.style.boxShadow = 'inset 0 0 0 4px #ffd84a'; } c.dataset.next = i === n ? 1 : 0; });
      cnt.textContent = `PLANTED ${pl.size}/${NEED}`;
    };
    const save = () => api.progress(pl.size / NEED, { ord, pl: [...pl] });
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    const click = (i) => {
      if (fin) return;
      if (hand && hand.i === i) { // slap
        api.sfx.clap(); api.say(['"Hey! I was helping."', '"Seeds respect a firm hand. Not yours."', '"Fine. FINE. That one is okay. For now."'][steals++ % 3]); hide(); return;
      }
      if (pl.has(i)) return;
      if (i !== next()) return api.mistake('WRONG SPOT');
      pl.add(i); api.sfx.pop(); save(); render();
      if (pl.size === NEED) { fin = true; hide(); api.say('"...Okay. I would have done it the same. But better."'); later(() => api.done(), 450); }
    };
    const hide = () => { if (hand) clearTimeout(hand.tm); hand = null; handEl.style.display = 'none'; schedule(); };
    const schedule = () => later(() => {
      if (fin || hand) return; const cand = [...pl]; if (!cand.length) return schedule();
      const i = cand[(Math.random() * cand.length) | 0]; hand = { i };
      handEl.style.left = 8 + (i % 4) * 84 + 11 + 'px'; handEl.style.top = 8 + ((i / 4) | 0) * 84 - 4 + 'px'; handEl.style.display = 'block';
      api.sfx.alert(); api.say('"Hmm. Hmmmm. Wrong spot."');
      hand.tm = setTimeout(() => { if (!hand || fin) return; pl.delete(i); api.mistake('UN-PLANTED'); api.say(['"Wrong spot."', '"No. Seeds face NORTH."', '"I am the regional seed authority. Self-appointed."'][(Math.random() * 3) | 0]); save(); render(); hand = null; handEl.style.display = 'none'; schedule(); }, 850);
    }, 700 + Math.random() * 600);
    api.say('"Plant it. I will tell you if it is wrong. It will be wrong."');
    render(); schedule();
    return { destroy() { timers.forEach(clearTimeout); if (hand) clearTimeout(hand.tm); } };
  },
};
