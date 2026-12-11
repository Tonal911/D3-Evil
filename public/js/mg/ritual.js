// FREE ROCKY BRO (finale, team): everyone at the cage hits the same rune together before the timer runs out.
// State comes from the server via api.ext.state(); key presses go back via api.ext.press().
const ARROW = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
export default {
  id: 'ritual',
  mount(root, api) {
    const wrap = document.createElement('div'); wrap.style.cssText = 'position:absolute;inset:0;background:#141026;color:#f4ecd8;font-family:VT323,monospace';
    wrap.innerHTML = `<img src="/assets/rocky_real.png" style="position:absolute;left:220px;top:70px;width:200px;opacity:.95">
      <div class="bars" style="position:absolute;left:205px;top:60px;width:230px;height:250px;background:repeating-linear-gradient(90deg,#3a3450 0 8px,transparent 8px 34px);border-top:10px solid #3a3450;border-bottom:10px solid #3a3450"></div>
      <div class="rune" style="position:absolute;left:0;right:0;top:120px;text-align:center;font:72px 'Press Start 2P',monospace;color:#ff3cc8;text-shadow:4px 4px 0 #000"></div>
      <div style="position:absolute;left:20px;right:20px;top:330px;height:12px;border:2px solid #f4ecd8"><i class="tim" style="display:block;height:100%;background:#ff3cc8;width:0"></i></div>
      <div class="top" style="position:absolute;left:12px;top:8px;font:10px 'Press Start 2P',monospace"></div>
      <div class="who" style="position:absolute;left:12px;right:12px;top:352px;font-size:20px;text-align:center"></div>`;
    root.appendChild(wrap);
    api.say(['Together. Or not at all.', 'Rocky Bro can sense hesitation.', 'Perfect calm. Perfect peace. Perfect evil.'][(Math.random() * 3) | 0]);
    const $ = (s) => wrap.querySelector(s);
    const off = api.onKey((e, down) => { if (down && ARROW[e.key]) { api.ext.press(e.key); api.sfx.pop(); } });
    const iv = setInterval(() => {
      const st = api.ext.state(); if (!st) return;
      api.progress(st.stage / st.need, { stage: st.stage });
      $('.top').textContent = `RITUAL ${st.stage}/${st.need}   PLAYERS AT THE CAGE ${st.pres.length}/${st.req.length}`;
      const waiting = st.pres.length < st.req.length;
      $('.rune').textContent = waiting ? '...' : (st.rune ? ARROW[st.rune] : '');
      $('.tim').style.width = waiting || !st.rune ? '0%' : Math.round((st.left / (st.win * 1000)) * 100) + '%';
      $('.who').innerHTML = waiting ? `Waiting for <b>${st.missing.join(', ')}</b> to come to the cage.` : `Hit the rune TOGETHER. ${st.hits.length}/${st.req.length} in. One miss and Rocky slips back.`;
    }, 60);
    return { destroy() { clearInterval(iv); off(); } };
  },
};
