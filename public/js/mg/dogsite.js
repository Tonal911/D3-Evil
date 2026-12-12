// Fix Her Website: drag logo, ADOPT button and dog photo into the wireframe while closing horoscope pop-ups.
export default {
  id: 'dogsite',
  mount(root, api) {
    const P = "'Press Start 2P'", V = "'VT323'";
    const el = (tag, css, txt, par = root) => { const e = document.createElement(tag); e.style.cssText = css; if (txt) e.textContent = txt; par.appendChild(e); return e; };
    const wrap = el('div', `position:absolute;inset:0;background:#9fe8e0;font-family:${V}`);
    const placed = new Set((api.saved && api.saved.placed) || []);
    const ITEMS = {
      nav: { lab: 'HOME  DOGS  ABOUT', css: `background:#1c1828;color:#9fe8e0;font:7px ${P};width:130px;height:28px`, slot: [372, 58, 236, 40], src: 50 },
      logo: { lab: 'DOG MOMS', css: `background:#f45f8c;color:#fbf6ea;font:10px ${P};width:130px;height:40px`, slot: [200, 54, 150, 50], src: 94 },
      photo: { lab: '', css: 'background:#6e9ef0;width:110px;height:80px', slot: [200, 122, 260, 140], src: 150 },
      paw: { lab: '', css: 'background:#fbf6ea;width:64px;height:60px', slot: [480, 130, 120, 110], src: 246 },
      adopt: { lab: 'ADOPT', css: `background:#ffd84a;color:#1c1828;font:12px ${P};width:90px;height:34px`, slot: [480, 280, 120, 50], src: 324 },
    };
    el('div', `position:absolute;left:180px;top:20px;width:444px;height:360px;background:#fbf6ea;border:4px solid #1c1828;box-shadow:6px 6px 0 #1c1828`, '', wrap);
    el('div', `position:absolute;left:184px;top:24px;width:444px;height:22px;background:#1c1828;color:#f4ecd8;font:8px ${P};line-height:22px;padding-left:8px;box-sizing:border-box`, 'dogmoms.biz/HOME', wrap);
    el('div', `position:absolute;left:200px;top:278px;width:250px;font:18px ${V};color:#1c1828`, 'Welcome to Dog Moms! We are moms. Of dogs. Not of people. Please stop asking.', wrap);
    el('div', `position:absolute;left:14px;top:22px;width:160px;font:8px ${P};color:#1c1828;line-height:1.6`, '', wrap).innerHTML = 'DRAG &#9654; BOXES';
    const slots = {}, srcs = {};
    for (const [k, it] of Object.entries(ITEMS)) {
      const [x, y, w, h] = it.slot;
      slots[k] = el('div', `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;border:3px dashed #40b8b4;box-sizing:border-box;display:flex;align-items:center;justify-content:center`, '', wrap);
      slots[k].dataset.slot = k;
      srcs[k] = el('div', `position:absolute;left:20px;top:${it.src}px;display:flex;align-items:center;justify-content:center;cursor:grab;border:3px solid #1c1828;box-shadow:3px 3px 0 #1c1828;${it.css}`, it.lab, wrap);
      srcs[k].dataset.item = k;
      if (k === 'photo') dogPic(srcs[k]); if (k === 'paw') pawPic(srcs[k]);
      const ghost = cloneItem(k); ghost.removeAttribute('data-item'); ghost.style.cssText += ';position:static;opacity:.28;box-shadow:none;cursor:default;pointer-events:none'; slots[k].appendChild(ghost);
    }
    function cloneItem(k) { const e = srcs[k].cloneNode(true); e.querySelectorAll('canvas').forEach((x) => x.remove()); if (k === 'photo') dogPic(e); if (k === 'paw') pawPic(e); return e; }
    function pawPic(box) { // pixel paw print
      const c = document.createElement('canvas'); c.width = 12; c.height = 12; c.style.cssText = 'width:48px;height:48px;image-rendering:pixelated'; box.appendChild(c);
      const g = c.getContext('2d'); g.fillStyle = '#f45f8c'; [[1, 3, 2, 3], [4, 1, 2, 3], [7, 1, 2, 3], [10, 3, 2, 3], [3, 6, 7, 4], [4, 10, 5, 1]].forEach(([x, y, w, h]) => g.fillRect(x - 0.5 | 0, y, w, h));
    }
    function dogPic(box) { // tiny pixel dog
      const c = document.createElement('canvas'); c.width = 22; c.height = 16; c.style.cssText = 'width:88px;height:64px;image-rendering:pixelated'; box.appendChild(c);
      const g = c.getContext('2d'); const R = (s, x, y, w, h) => { g.fillStyle = s; g.fillRect(x, y, w, h); };
      R('#a0602c', 4, 7, 12, 6); R('#a0602c', 14, 3, 6, 6); R('#7a4420', 14, 2, 2, 4); R('#1c1828', 19, 5, 2, 1); R('#1c1828', 16, 4, 1, 1);
      R('#a0602c', 5, 13, 2, 3); R('#a0602c', 13, 13, 2, 3); R('#a0602c', 1, 6, 3, 2);
    }
    const fill = (k) => { const s = slots[k]; s.textContent = ''; s.style.border = '3px solid #1c1828'; s.style.cssText += ';' + ITEMS[k].css.replace(/width:\d+px;height:\d+px/, ''); s.textContent = ITEMS[k].lab; if (k === 'photo') dogPic(s); if (k === 'paw') pawPic(s); srcs[k].style.visibility = 'hidden'; };
    placed.forEach(fill);
    // pop-ups
    const ADS = ['Is your dog a Capricorn?', 'Your dog has 3 new messages', 'Rate your dog 1-10 (it must be 11)', 'Hot single dogs in your area', 'Subscribe to Paw-sitive Vibes!', 'Does your dog know about crypto?'];
    const pops = [];
    const spawn = () => {
      if (pops.length >= 2) return;
      const free = Object.keys(ITEMS).filter((k) => !placed.has(k)); if (!free.length) return;
      const [x, y, w, h] = ITEMS[free[(Math.random() * free.length) | 0]].slot;
      const p = el('div', `position:absolute;left:${Math.min(440, x + w / 2 - 90 + (Math.random() * 40 - 20))}px;top:${Math.min(300, y + h / 2 - 40)}px;width:180px;height:80px;background:#fbf6ea;border:3px solid #1c1828;box-shadow:4px 4px 0 #f45f8c;z-index:5;font:20px ${V};color:#1c1828;padding:24px 8px 4px;box-sizing:border-box`, ADS[(Math.random() * ADS.length) | 0], wrap);
      p.className = 'pop'; el('div', 'position:absolute;left:0;top:0;right:0;height:18px;background:#f45f8c', '', p);
      const x0 = el('div', `position:absolute;right:2px;top:1px;width:16px;height:16px;background:#ff6b6b;color:#fbf6ea;font:8px ${P};line-height:16px;text-align:center;cursor:pointer;border:1px solid #1c1828`, 'X', p);
      x0.className = 'x'; x0.onpointerdown = (e) => { e.stopPropagation(); p.remove(); pops.splice(pops.indexOf(p), 1); api.sfx.pop(); };
      pops.push(p); api.sfx.alert();
    };
    const timers = [setTimeout(spawn, 900), setInterval(spawn, 1800)];
    api.say("We need a website. Dogs can't use websites. That's not the point.");
    let drag = null;
    const rp = (e) => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const down = (e) => {
      const k = e.target.closest('[data-item]')?.dataset.item; if (!k || placed.has(k)) return;
      const gh = cloneItem(k); gh.style.pointerEvents = 'none'; gh.style.zIndex = 9; gh.style.opacity = 0.85; wrap.appendChild(gh);
      drag = { k, gh }; move(e);
    };
    const move = (e) => { if (!drag) return; const [x, y] = rp(e); drag.gh.style.left = x - 30 + 'px'; drag.gh.style.top = y - 15 + 'px'; };
    const up = (e) => {
      if (!drag) return; const { k, gh } = drag; drag = null; gh.remove();
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      if (hit && hit.closest('.pop')) return api.mistake('POP-UP IN THE WAY');
      const s = hit && hit.closest('[data-slot]'); if (!s) return;
      if (s.dataset.slot !== k) return api.mistake('WRONG SLOT');
      placed.add(k); fill(k); api.sfx.pop(); api.progress(placed.size / 5, { placed: [...placed] });
      api.say(['Perfect. Mercury is in retrograde but perfect.', 'Bigger. The dog wants it bigger.', 'Can the menu bark? No? Fine.', 'The paw is our brand. We own paws now.', 'Adopt? Our dogs? No. Adopt OTHER dogs.'][placed.size - 1]);
      if (placed.size === 5) { api.sfx.clap(); setTimeout(() => api.done(), 400); }
    };
    root.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up);
    return { destroy() { timers.forEach((t) => { clearTimeout(t); clearInterval(t); }); root.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); } };
  },
};
