// Minigame host: shows the overlay, wires keys, loads the module, relays progress/done/close.
import { MINIGAMES } from '../shared/game.js';
import { sfx } from './audio.js';

let current = null;
// who you're working for: client -> sprite id (drawn in the header)
const CLIENT_SPRITE = { 'Dog Moms Inc.': 'dogmom', 'Paper Bros': 'paperbros', 'Big Bald Capital': 'baldcap', 'Seed Guy': 'seedguy', 'Chicken Magazine': 'chickenmag', 'Womanhood Inc.': 'womanold', 'Theater Kids': 'theater1', 'Plastic Girls': 'plasticgirl', 'Back2Work': 'back2work', 'God': 'god', 'The Office': 'sugarjeff', 'Workshop': 'labaddie', 'Monday Team Building': 'wgj', 'Rocky Bro': null };
const spriteCache = {};
function drawFace(cv, client) {
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, cv.width, cv.height);
  const id = CLIENT_SPRITE[client];
  const src = id ? `/assets/chars16/${id}.png` : '/assets/rocky.png';
  const paint = (im) => { g.clearRect(0, 0, cv.width, cv.height); if (id) g.drawImage(im, 0, 8, 16, 19, 2, 2, 16, 19); else g.drawImage(im, 0, 0, im.width, im.height, 1, 1, 19, 19); };   // head-and-shoulders bust in a portrait box
  if (spriteCache[src]) return paint(spriteCache[src]);
  const im = new Image(); im.onload = () => { spriteCache[src] = im; paint(im); }; im.src = src;
}
const $ = (s) => document.querySelector(s);

export function minigameOpen() { return !!current; }
export function closeMinigame(reason = 'bail') {
  if (!current) return;
  const c = current; current = null;
  try { c.inst && c.inst.destroy && c.inst.destroy(); } catch (e) { console.warn(e); }
  removeEventListener('keydown', c.kd, true); removeEventListener('keyup', c.ku, true);
  $('#mg').classList.remove('open', 'danger');
  $('#mg .mgroot').innerHTML = '';
  if (reason === 'bail') { sfx.close(); if (c.opts.onClose) c.opts.onClose(c.lastState); }
}
export function setDanger(on) { const m = $('#mg'); if (!m) return; if (on && current && !m.classList.contains('danger')) sfx.danger(); m.classList.toggle('danger', !!on); }

export async function mountMinigame(id, opts) {
  closeMinigame('replace');
  const def = MINIGAMES[id] || { client: '?', title: id };
  const box = $('#mg');
  const client = (opts.ext && opts.ext.client) || def.client;
  box.querySelector('.mgclient').textContent = client;
  drawFace(box.querySelector('.mgface'), client);
  const how = box.querySelector('.mghow'); how.classList.add('hidden'); how.innerHTML = `<b>HOW TO PLAY</b><p>${def.how || ''}</p><small>click or press SPACE to close</small>`;
  box.querySelector('.mghelp').onclick = () => how.classList.toggle('hidden');
  how.onclick = () => how.classList.add('hidden');
  box.querySelector('.mgtitle').textContent = def.title;
  box.querySelector('.mgsay').textContent = '';
  box.querySelector('.mgbar i').style.width = Math.round(((opts.saved && opts.saved.__p) || 0) * 100) + '%';
  const root = box.querySelector('.mgroot'); root.innerHTML = '';
  box.classList.add('open'); if (!opts.noIntro) sfx.open();
  const subs = new Set();
  const cur = { id, opts, inst: null, lastState: opts.saved || null, finished: false };
  current = cur;
  cur.kd = (e) => {
    if (current !== cur) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'escape'].includes(k)) { if (!opts.noBail) { e.preventDefault(); closeMinigame('bail'); } return; }
    if (document.activeElement && document.activeElement.tagName === 'INPUT' && !root.contains(document.activeElement)) return;
    const hw = box.querySelector('.mghow'); if (!hw.classList.contains('hidden') && (e.key === ' ' || e.key === 'Escape')) { hw.classList.add('hidden'); e.preventDefault(); return; }
    for (const f of subs) f(e, true);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'enter', 'tab'].includes(k)) e.preventDefault();
    e.stopPropagation();
  };
  cur.ku = (e) => { if (current !== cur) return; for (const f of subs) f(e, false); };   // let keyup through so the game never thinks a key is still held
  addEventListener('keydown', cur.kd, true); addEventListener('keyup', cur.ku, true);
  const api = {
    saved: opts.saved || null,
    ext: opts.ext || {},
    rng: Math.random,
    sfx,
    progress(p, state) {
      if (current !== cur || cur.finished) return;
      p = Math.max(0, Math.min(1, p || 0));
      cur.lastState = { ...(state || {}), __p: p };
      box.querySelector('.mgbar i').style.width = Math.round(p * 100) + '%';
      opts.onProgress && opts.onProgress(p, cur.lastState);
    },
    done() {
      if (current !== cur || cur.finished) return;
      cur.finished = true; sfx.done();
      box.querySelector('.mgbar i').style.width = '100%';
      opts.onDone && opts.onDone();
      setTimeout(() => { if (current === cur) closeMinigame('done'); }, 450);
    },
    mistake(msg) {
      sfx.bonk(); box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
      if (msg) { const f = document.createElement('div'); f.className = 'mgflash'; f.textContent = msg; root.appendChild(f); setTimeout(() => f.remove(), 900); }
    },
    say(text) { box.querySelector('.mgsay').textContent = text; },
    onKey(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
  if (!opts.noIntro && def.how) {
    await new Promise((res) => {
      const card = document.createElement('div'); card.className = 'mgintro';
      // read first: the START button unlocks after a short reading time (shorter when resuming), then you click it
      const readMs = opts.saved ? 700 : Math.min(4000, 1500 + def.how.length * 12);
      card.innerHTML = `<div class="mgintro-in"><div class="mgintro-t">${def.title}</div><p>${def.how}</p><button disabled><i></i><span>READ THIS...</span></button><small>click START when you're ready</small></div>`;
      root.appendChild(card);
      const btn = card.querySelector('button'), fill = btn.querySelector('i'), lab = btn.querySelector('span');
      fill.style.transition = `width ${readMs}ms linear`; requestAnimationFrame(() => { fill.style.width = '100%'; });
      const unlock = setTimeout(() => { btn.disabled = false; lab.textContent = 'START'; btn.classList.add('ready'); }, readMs);
      const go = () => { if (!card.isConnected || btn.disabled) return; clearTimeout(unlock); card.remove(); res(); };
      btn.onclick = go;
    });
    if (current !== cur) return;
  }
  let mod;
  try { mod = (await import(`./mg/${id}.js`)).default; }
  catch (e) { console.error('minigame load failed', id, e); root.textContent = `minigame "${id}" failed to load`; return; }
  if (current !== cur) return;
  try { cur.inst = mod.mount(root, api) || null; } catch (e) { console.error('minigame crashed', id, e); root.textContent = `minigame "${id}" crashed`; }
}
