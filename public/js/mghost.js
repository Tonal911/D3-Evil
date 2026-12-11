// Minigame host: shows the overlay, wires keys, loads the module, relays progress/done/close.
import { MINIGAMES } from '../shared/game.js';
import { sfx } from './audio.js';

let current = null;
const $ = (s) => document.querySelector(s);

export function minigameOpen() { return !!current; }
export function closeMinigame(reason = 'bail') {
  if (!current) return;
  const c = current; current = null;
  try { c.inst && c.inst.destroy && c.inst.destroy(); } catch (e) { console.warn(e); }
  removeEventListener('keydown', c.kd, true); removeEventListener('keyup', c.ku, true);
  $('#mg').classList.remove('open', 'danger');
  $('#mg .mgroot').innerHTML = '';
  if (reason === 'bail' && c.opts.onClose) c.opts.onClose(c.lastState);
}
export function setDanger(on) { const m = $('#mg'); if (m) m.classList.toggle('danger', !!on); }

export async function mountMinigame(id, opts) {
  closeMinigame('replace');
  const def = MINIGAMES[id] || { client: '?', title: id };
  const box = $('#mg');
  box.querySelector('.mgclient').textContent = def.client;
  box.querySelector('.mgtitle').textContent = def.title;
  box.querySelector('.mgsay').textContent = '';
  box.querySelector('.mgbar i').style.width = Math.round(((opts.saved && opts.saved.__p) || 0) * 100) + '%';
  const root = box.querySelector('.mgroot'); root.innerHTML = '';
  box.classList.add('open');
  const subs = new Set();
  const cur = { id, opts, inst: null, lastState: opts.saved || null, finished: false };
  current = cur;
  cur.kd = (e) => {
    if (current !== cur) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'escape'].includes(k)) { if (!opts.noBail) { e.preventDefault(); closeMinigame('bail'); } return; }
    if (document.activeElement && document.activeElement.tagName === 'INPUT' && !root.contains(document.activeElement)) return;
    for (const f of subs) f(e, true);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'enter', 'tab'].includes(k)) e.preventDefault();
    e.stopPropagation();
  };
  cur.ku = (e) => { if (current !== cur) return; for (const f of subs) f(e, false); e.stopPropagation(); };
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
  let mod;
  try { mod = (await import(`./mg/${id}.js`)).default; }
  catch (e) { console.error('minigame load failed', id, e); root.textContent = `minigame "${id}" failed to load`; return; }
  if (current !== cur) return;
  try { cur.inst = mod.mount(root, api) || null; } catch (e) { console.error('minigame crashed', id, e); root.textContent = `minigame "${id}" crashed`; }
}
