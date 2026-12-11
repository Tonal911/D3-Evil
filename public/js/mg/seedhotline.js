// Regional Seed Regulator Hotline: fill the form (region, code, checkbox), submit... and Seed Guy changes his mind. Three loops.
const CH = 'BCEFGHJKLMNPQRTUVXYZ2346789';
const REG = ['PRAIRIE', 'COASTAL', 'NORTHERN', 'SWAMP', 'TUNDRA'];
const LOOPS = [
  { form: 'FORM 27-B: SEED CONCERN', box: 'I am not a seed', pre: false, rev: false, after: 'Oh. Actually use the OTHER form.' },
  { form: 'FORM 27-B (THE OTHER ONE)', box: 'I am STILL not a seed', pre: false, rev: true, after: 'Hm. Call the Prairie regulator instead. And undo that.' },
  { form: 'FORM 0: UNDO FORM 27-B', box: 'Do NOT tick this', pre: true, rev: false, region: 'PRAIRIE', after: 'Great. The seeds are... regulated? Thanks, team.' },
];
export default {
  id: 'seedhotline',
  mount(root, api) {
    let loop = (api.saved && api.saved.loop) | 0, finished = false, busy = false, raf = 0, cur = null;
    const timers = [];
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    root.innerHTML = `<style>
.sh{position:absolute;inset:0;background:#40b8b4;font-family:'VT323',monospace;color:#1c1828}
.sh canvas{position:absolute;left:14px;top:60px;width:160px;height:240px;image-rendering:pixelated}
.sh .tag{position:absolute;left:10px;top:12px;width:170px;font:8px/1.5 'Press Start 2P',monospace;color:#fbf6ea;text-align:center}
.sh .f{position:absolute;left:192px;top:14px;width:424px;height:364px;background:#fbf6ea;border:4px solid #1c1828;box-shadow:6px 6px 0 #1c1828;padding:10px 14px;box-sizing:border-box}
.sh h3{font:10px 'Press Start 2P',monospace;margin:2px 0 10px;color:#c2185b}
.sh .case{background:#ffd84a;border:3px solid #1c1828;padding:4px 8px;font-size:24px;margin-bottom:12px}
.sh .case b{font-family:'Press Start 2P',monospace;font-size:13px}
.sh .row{display:flex;align-items:center;gap:10px;margin:10px 0;font-size:24px;position:relative}
.sh .lab{font:9px 'Press Start 2P',monospace;width:76px}
.sh .dd{font:10px 'Press Start 2P',monospace;background:#f4ecd8;border:3px solid #1c1828;padding:7px 8px;width:170px;cursor:pointer}
.sh .ls{position:absolute;left:86px;top:34px;z-index:3;background:#fbf6ea;border:3px solid #1c1828;width:188px;box-shadow:4px 4px 0 #1c1828}
.sh .ls div{font:10px 'Press Start 2P',monospace;padding:6px 8px;cursor:pointer}.sh .ls div:hover{background:#9fe8e0}
.sh .cb{display:inline-block;width:30px;height:30px;border:3px solid #1c1828;background:#f4ecd8;text-align:center;font:16px/30px 'Press Start 2P',monospace;margin-right:4px}
.sh .cbs{cursor:pointer}.sh .cbx{width:22px;height:22px;line-height:22px;font-size:14px}
.sh .bad{background:#ff6b6b!important}
.sh .sub{position:absolute;right:14px;bottom:12px;font:12px 'Press Start 2P',monospace;background:#f45f8c;color:#fff;border:3px solid #1c1828;box-shadow:3px 3px 0 #1c1828;padding:10px 16px;cursor:pointer}
.sh .hint{position:absolute;left:14px;bottom:14px;font-size:18px;color:#6a6478}
.sh .hold{position:absolute;inset:0;background:rgba(28,24,40,.85);color:#ffd84a;font:12px/2 'Press Start 2P',monospace;display:flex;align-items:center;justify-content:center;text-align:center;z-index:5}
</style><div class="sh"><div class="tag">SEED GUY<br>(entire company)</div><canvas width="40" height="60"></canvas><div class="f"></div></div>`;
    const cv = root.querySelector('canvas'), g = cv.getContext('2d'), F = root.querySelector('.f'), wrap = root.querySelector('.sh');
    api.say(['It\'s a national seed problem. I\'m one guy.', 'The regulator only takes forms. Paper-ish forms.', 'Seeds are everywhere. That\'s the problem.'][(api.rng() * 3) | 0]);
    const pick = (s) => s[(api.rng() * s.length) | 0];
    const setup = () => {
      const L = LOOPS[loop];
      const code = Array.from({ length: 3 }, () => pick(CH)).join('');
      const opts = REG.slice().sort(() => api.rng() - 0.5).slice(0, 4);
      const region = L.region || pick(opts); if (!opts.includes(region)) opts[0] = region;
      cur = { L, code, want: L.rev ? code.split('').reverse().join('') : code, region, opts, sel: null, typed: '', box: L.pre, open: false };
      render();
    };
    const render = () => {
      const s = cur, L = s.L;
      F.innerHTML = `<h3>${L.form}</h3>
<div class="case">YOUR CASE: region <b>${s.region}</b> &middot; code <b>${s.code}</b>${L.rev ? ' <i>(type it BACKWARDS)</i>' : ''}</div>
<div class="row"><span class="lab">REGION</span><span class="dd" data-k="dd">${s.sel || 'SELECT...'} &#9660;</span></div>
${s.open ? `<div class="ls">${s.opts.map((o) => `<div data-k="opt" data-v="${o}">${o}</div>`).join('')}</div>` : ''}
<div class="row"><span class="lab">CODE</span>${[0, 1, 2].map((i) => `<span class="cb cbc">${s.typed[i] || ''}</span>`).join('')}<span style="font-size:18px;color:#6a6478">type it</span></div>
<div class="row"><span class="lab">CONSENT</span><span class="cb cbs cbx" data-k="box">${s.box ? 'X' : ''}</span><span data-k="box" style="cursor:pointer">${L.box}</span></div>
<div class="hint">Enter = submit &middot; Backspace = oops</div>
<button class="sub" data-k="sub">SUBMIT</button>`;
    };
    const flag = (sel, msg) => { api.mistake(msg); const el = F.querySelector(sel); if (el) el.classList.add('bad'); };
    const submit = () => {
      const s = cur; if (busy || finished) return;
      if (s.sel !== s.region) return flag('.dd', 'WRONG REGION');
      if (s.typed !== s.want) { s.typed = ''; render(); return flag('.cbc', s.L.rev ? 'BACKWARDS!' : 'WRONG CODE'); }
      if (s.box === s.L.pre) return flag('.cbs', s.L.pre ? 'UNTICK IT' : 'TICK THE BOX');
      api.sfx.twinkle(); loop++; api.progress(loop / LOOPS.length, { loop }); api.say(s.L.after);
      busy = true;
      const h = document.createElement('div'); h.className = 'hold';
      h.innerHTML = loop >= LOOPS.length ? 'SUBMITTED.<br>SEEDS: REGULATED.' : '&#9742; RING RING...<br>*hold music*';
      wrap.appendChild(h);
      if (loop >= LOOPS.length) { finished = true; later(() => api.done(), 500); return; }
      later(() => { h.remove(); busy = false; setup(); }, 650);
    };
    const click = (e) => {
      if (busy || finished) return; const t = e.target.closest('[data-k]'); if (!t) { if (cur.open) { cur.open = false; render(); } return; }
      const k = t.dataset.k;
      if (k === 'dd') { cur.open = !cur.open; api.sfx.pop(); }
      else if (k === 'opt') { cur.sel = t.dataset.v; cur.open = false; api.sfx.pop(); }
      else if (k === 'box') { cur.box = !cur.box; api.sfx.pop(); }
      else if (k === 'sub') return submit();
      render();
    };
    F.addEventListener('click', click);
    const off = api.onKey((e, down) => {
      if (!down || busy || finished) return;
      if (e.key === 'Enter') return submit();
      if (e.key === 'Backspace') { cur.typed = cur.typed.slice(0, -1); render(); return; }
      if (e.key.length === 1 && /[a-z0-9]/i.test(e.key) && cur.typed.length < 3) { cur.typed += e.key.toUpperCase(); api.sfx.step(); render(); }
    });
    const R = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const drawGuy = (now) => {
      const b = Math.sin(now / 160) > 0.6 ? 1 : 0, talk = busy && Math.sin(now / 60) > 0;
      g.clearRect(0, 0, 40, 60);
      R('#1c1828', 8, 22 + b, 24, 38); R('#7cf29b', 10, 24 + b, 20, 36); R('#40b8b4', 18, 28 + b, 4, 4);
      R('#1c1828', 10, 4, 20, 20); R('#f4c8a0', 11, 5, 18, 18); R('#40b8b4', 9, 2, 22, 6); R('#40b8b4', 27, 6, 8, 2); R('#ffd84a', 18, 3, 4, 3);
      R('#1c1828', 14, 11, 2, 3); R('#1c1828', 22, 11, 2, 3); R('#1c1828', 15, talk ? 17 : 18, 8, talk ? 3 : 1);
      R('#1c1828', 4, 10, 6, 12); R('#6e9ef0', 5, 11, 4, 10);
      for (let i = 0; i < 3; i++) R('#c08a3a', 4 + ((now / 7 + i * 13) % 34), 56 - ((now / 11 + i * 9) % 8), 2, 3);
      raf = requestAnimationFrame(drawGuy);
    };
    raf = requestAnimationFrame(drawGuy);
    root.__st = () => cur;
    if (loop >= LOOPS.length) { finished = true; later(() => api.done(), 200); } else setup();
    return { destroy() { cancelAnimationFrame(raf); timers.forEach(clearTimeout); off(); F.removeEventListener('click', click); } };
  },
};
