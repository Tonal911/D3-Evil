// 3D Evil Residency — client.
import {
  TILE, MAP_W, MAP_H, MAP_ROWS, TABLE_LAYOUTS, CHARS, PLAYABLE, COOLDOWNS, SPEED, LIGHT, CONE_RANGE, CONE_HALF, HEAR_VOICE, WHISPER_RANGE,
  BLOCKS_SIGHT, DAY_SECONDS, METER_GOAL, BIBLE, WEEK_DAYS, DAY_NAMES, DAY_LONG, DIFFICULTY, MINIGAMES, SPECIALS, STRESS_LEVELS, stressLevel, makeGrid, moveWithCollision, los, tileAt, fmtClock, dirFrom, findStations, findHides, HIDE_NAMES, MANDATORS, SABOTAGE,
} from '../shared/game.js';
import { initAudio, sfx, speak, setTension, toggleMusic, toggleTTS, footstep, audioCtx } from './audio.js';
import { Voice } from './voice.js';
import { mountMinigame, closeMinigame, minigameOpen, setDanger } from './mghost.js';

const $ = (s) => document.querySelector(s);
const cv = $('#game'), ctx = cv.getContext('2d');
const FW = 36, FH = 52;
const RITUAL = [{ x: 25.5, y: 8.5 }, { x: 28.5, y: 7.5 }, { x: 26.5, y: 9.5 }];
const ITEMS = ['banana', 'paper', 'fish', 'cigarette', 'taco', 'dish', 'deck', 'seed', 'plastic', 'coffee', 'lightning', 'note'];
const STATIONS = findStations(); const HIDES = findHides();

// ------------------------------------------------------------------ assets
const img = {};
function load(key, src) { return new Promise((res) => { const i = new Image(); i.onload = () => { img[key] = i; res(); }; i.onerror = () => res(); i.src = src; }); }
let meta = {};
async function loadAll() {
  meta = await (await fetch('/assets/chars_meta.json')).json();
  const jobs = [load('map', '/assets/map.png'), load('rocky', '/assets/rocky.png'), load('cat', '/assets/caterpillar.png'), load('catboss', '/assets/caterpillar_boss.png'), load('bat', '/assets/batman_tiny.png'), load('items', '/assets/items.png')];
  for (const cid of new Set([...Object.keys(meta), ...Object.keys(CHARS)])) {
    jobs.push(load('c_' + cid, `/assets/chars/${cid}.png`), load('p_' + cid, `/assets/portraits/${cid}.png`), load('n_' + cid, `/assets/chars16/${cid}.png`), load('np_' + cid, `/assets/chars16/${cid}_power.png`), load('nt_' + cid, `/assets/chars16/${cid}_talk.png`));
    if (meta[cid] && meta[cid].power) jobs.push(load('cp_' + cid, `/assets/chars/${cid}_power.png`));
  }
  await Promise.all(jobs);
}

// ------------------------------------------------------------------ state
const S = {
  cid: null, myEid: null, name: localStorage.getItem('d3name') || '', roster: [], phase: 'lobby', layout: 0, grid: makeGrid(0),
  snaps: [], ents: new Map(), tasks: [], meter: 0, day: 0, dishes: 0, smokes: [], proj: [], cat: null, rit: null, cage: 0, ws: null, me: null,
  bubbles: new Map(), fx: [], reveal: new Map(), intelUntil: 0, intelIds: [], hr: null, toasts: [],
};
const local = { x: 0, y: 0, dir: 0, fp: -1, moving: false, active: false };
const keys = new Set(); let mouse = { x: 0, y: 0 };
let ws = null, voice = null, Z = 3, camX = 0, camY = 0, lastStep = 0, hbT = 0;

// ------------------------------------------------------------------ net
function connect() {
  const room = new URLSearchParams(location.search).get('room') || 'main';
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws?room=' + encodeURIComponent(room));
  ws.onopen = () => { if (S.name) send({ t: 'hello', name: S.name }); };
  ws.onmessage = (e) => onMsg(JSON.parse(e.data));
  ws.onclose = () => { toast('Disconnected. Reconnecting...', 'warn'); setTimeout(connect, 1500); };
}
function send(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }
window.__send = send; // debugging hook (debug cmds only work in rooms named dev*)
window.__S = S; // debugging hook

function onMsg(m) {
  switch (m.t) {
    case 'welcome': S.cid = m.cid; voice.myCid = m.cid; setLayout(m.layout); break;
    case 'roster': {
      S.roster = m.players; S.phase = m.phase; if (m.week) S.week = m.week; S.host = m.host; S.autoRoll = m.autoRoll;
      const mine = m.players.find((p) => p.cid === S.cid); S.myEid = mine ? mine.eid : null; if (S.myEid && !localStorage.getItem('d3tut')) showTutorial();
      if (!S.myEid) local.active = false;
      renderLobby(); $('#online').textContent = `${m.players.length} online`;
      voice.syncPeers(m.players.filter((p) => p.eid).map((p) => p.cid));
      break;
    }
    case 's': onSnap(m); break;
    case 'toast': toast(m.text, m.kind); break;
    case 'hr': onHR(m); break;
    case 'hid': S.hiding = m.on ? { kind: m.kind, until: performance.now() + m.max * 1000 } : null; keys.clear(); if (m.on) sfx.close(); break;
    case 'reveal': for (const [id, a] of m.list) S.reveal.set(id, { a, until: performance.now() + m.dur * 1000 }); break;
    case 'intel': S.intelUntil = performance.now() + m.dur * 1000; S.intelIds = m.ids; toast('INTEL: facilitators revealed for 8s', 'good'); break;
    case 'rtc': voice.onSignal(m.from, m.data); break;
    case 'peerleft': voice.drop(m.cid); break;
    case 'err': toast(m.text, 'warn'); break;
    case 'mgdeny': closeMinigame('server'); break;
    case 'mgclose': closeMinigame('server'); break;
    case 'mgreset': delete mgCache[m.n]; toast(m.text, 'warn'); break;
  }
}

function setLayout(i) { if (i == null) return; S.layout = i; S.grid = makeGrid(i); }

function onSnap(m) {
  const now = performance.now();
  S.snaps.push({ t: now, ents: m.ents }); if (S.snaps.length > 6) S.snaps.shift();
  if (m.ph !== S.phase) { S.phase = m.ph; }
  if (m.lay !== undefined && m.lay !== S.layout) setLayout(m.lay);
  S.meter = m.m; S.day = m.day; S.wd = m.wd || 1; S.cr = m.cr || CONE_RANGE; S.flapOn = m.fl; S.wr = m.wr || 0; S.stress = m.st || 0; S.bolo = m.bolo || 0; S.broken = m.br || []; S.chf = m.chf || CONE_HALF; S.ob = m.ob || null; S.ci = m.ci || null; S.dishes = m.dishes; S.smokes = m.sm; S.proj = m.pr; S.cat = m.cat; S.rit = m.rit; S.cage = m.cage; S.ws = m.ws;
  if (m.tasks) S.allTasks = m.tasks;
  if (S.allTasks) { const tm = myTeam(); S.tasks = S.allTasks.filter((t) => t.team == null || t.team === tm); }
  S.me = m.me || null;
  for (const e of m.ents) {
    const [id, cid, x, y, dir, anim, fl, fa, fp] = e;
    let o = S.ents.get(id); if (!o) { o = { id, cid }; S.ents.set(id, o); }
    Object.assign(o, { sx: x / 100, sy: y / 100, dir, anim, fl, fa: fa / 100, fp });
    if (id === S.myEid) {
      if (S.wr && local.active) { local.x = x / 100; local.y = y / 100; local.moving = false; }
      if (!local.active || fp !== local.fp) { if (local.active) keys.clear(); local.x = x / 100; local.y = y / 100; local.fp = fp; local.active = true; local.dir = dir; }
    }
  }
  for (const ev of m.ev || []) onEvent(ev);
}

function onEvent(ev) {
  const me = S.ents.get(S.myEid);
  const near = (x, y, r = 12) => !me || Math.hypot(x - local.x, y - local.y) < r;
  switch (ev.k) {
    case 'say': {
      const e = S.ents.get(ev.id);
      const pos = e ? { x: e.sx, y: e.sy } : { x: ev.x, y: ev.y };
      if (ev.kind === 'whisper' && me && Math.hypot(pos.x - local.x, pos.y - local.y) > (ev.range || WHISPER_RANGE + 2)) break;
      S.bubbles.set(ev.id === -1 ? 'cat' : ev.id, { text: ev.text, kind: ev.kind, until: performance.now() + Math.min(6000, 1800 + ev.text.length * 70), x: ev.x, y: ev.y });
      if (ev.kind === 'whisper' && near(pos.x, pos.y, 4)) sfx.whisper();
      if (e && near(pos.x, pos.y, 9)) ttsFor(e.cid, ev.text, ev.kind);
      break;
    }
    case 'toast': if (!ev.to || ev.to === S.cid) toast(ev.text, ev.kind); break;
    case 'alert': { const t = S.ents.get(ev.target); if (ev.target === S.myEid) { sfx.alert(); shake(6); } else if (t && near(t.sx, t.sy, 10)) sfx.alert(); break; }
    case 'fx': addFx(ev); break;
    case 'dish': if (near(20.5, 23.5, 10)) sfx.dish(); break;
    case 'phase':
      if (ev.layout !== undefined) setLayout(ev.layout);
      if (ev.phase === 'end') {
        S.wrathBoom = null;
        $('#endscreen').classList.remove('hidden');
        const txt = ev.kind === 'win' ? `ROCKY BRO IS FREE.<br><small>(on ${ev.day})</small><br><br>perfect calm. perfect peace. perfect evil.<br><br>no sweatpants please.`
          : ev.kind === 'fired' ? `GAME OVER.<br><br>YOU'RE FIRED.<br><br><small>max office stress. god exploded.<br>the meter is cut in half. new week, monday.</small>`
          : ev.kind === 'weeklost' ? `FRIDAY, 5:00PM.<br><br>the week is over.<br>rocky bro stays in the cage.<br><br>new week starts monday.`
          : `${ev.day.toUpperCase()}, 5:00PM.<br><br>+${ev.gained}% evil today${ev.ai ? ` (AI coworkers: +${ev.ai}%)` : ''} · ${ev.caught} fishbowl trips<br>evil meter: ${ev.meter}%<br><br>see you ${ev.next}.`;
        $('#endtext').innerHTML = txt; ev.win ? sfx.win() : sfx.lose();
      }
      else $('#endscreen').classList.add('hidden');
      if (ev.phase === 'lobby') { S.tasks = []; S.allTasks = []; S.reveal.clear(); }
      if (ev.phase === 'finale') { sfx.alert(); shake(10); S.godReveal = performance.now() + 4000; eventCard('finale', 'GOD MODE', 'The meter is full. Everyone to Rocky Bro\'s cage: all free players hit the same rune together.', 'E at the cage'); }
      break;
    case 'workshop': if (ev.on) { sfx.workshop(); eventCard('workshop', 'MANDATORY WORKSHOP', `"${escapeHtml(ev.topic || '')}"<br>Type evil while La Baddie faces the board. When she turns around, MASH KEYS: look busy.`, 'everyone attends'); } break;
    case 'special': {
      const n = CHARS[ev.cid] ? CHARS[ev.cid].name : ''; toast(`${n}: ${ev.name}!`, 'big'); sfx.alert(); shake(6);
      if (ev.cid === 'jackie') { S.fx.push({ fx: 'bleastboom', id: ev.id, t0: performance.now(), dur: 650 }); sfx.boom(); shake(12); }
      if (ev.cid === 'papa') S.screenFx = { kind: 'papa', until: performance.now() + 8000 };
      break;
    }
    case 'bolo': sfx.boom(); shake(14); break;
    case 'wrath':
      if (ev.stage === 'start') { sfx.lightning(); shake(10); closeMinigame('server'); }
      if (ev.stage === 'charge') { sfx.alert(); shake(16); }
      if (ev.stage === 'boom') { sfx.boom(); sfx.boom(); sfx.lightning(); shake(40); S.wrathBoom = { t0: performance.now(), x: ev.x, y: ev.y }; }
      break;
    case 'stress': sfx.alert(); if (ev.level >= 3) eventCard('stress' + ev.level, STRESS_LEVELS[ev.level].name, ev.level >= 4 ? 'Facilitators are sprinting on coffee. Lay low.' : 'Facilitators see further and move faster.'); break;
    case 'checkin': if (ev.on) {
      S.pods = ev.pods; sfx.workshop();
      const myPod = me ? (ev.pods || []).find((p) => p.includes(me.cid)) || [] : [];
      const podTxt = myPod.map((c) => escapeHtml(CHARS[c].name)).join(' · ');
      if (ev.monday) eventCard('monday', 'MONDAY KICKOFF', `Your new team: ${podTxt}<br>Sync clap together, then meet your MANDATOR for the week. Low engagement raises office stress.`, 'SPACE = clap');
      else eventCard('checkin', 'MORNING CHECK-IN', `Your pod: ${podTxt}<br>Sit tight and look engaged. It ends when the facilitator leaves.`);
    } break;
    case 'clapcue': { const at = performance.now() + ev.in; clapCue = at; S.clapShow = { at, round: ev.round }; setTimeout(() => flashCard('CLAP! (SPACE)'), ev.in - 120); setTimeout(() => { if (clapCue === at) setTimeout(() => { if (clapCue === at) clapCue = null; }, 1500); }, ev.in); break; }
    case 'mandators': S.week = Object.assign(S.week || {}, { teams: ev.teams, mand: ev.mand }); break;
    case 'mandator': {
      const mine = me && ev.team.includes(me.cid); const M = MANDATORS[ev.cid];
      if (mine) eventCard(null, 'YOUR MANDATOR THIS WEEK', `<canvas class="mface" width="32" height="32" data-cid="${ev.cid}"></canvas><br><b>${escapeHtml(M.company)}</b><br>Your team only gets ${escapeHtml(M.company)} tasks this week. Friday you pitch to them.`);
      for (const c of document.querySelectorAll('#evcard canvas.mface')) { const im = new Image(); im.onload = () => { const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 8, 16, 16, 0, 0, 32, 32); }; im.src = `/assets/chars16/${c.dataset.cid}.png`; }
      break;
    }
    case 'tbgame': if (ev.game) startMg(ev.game, { kind: 'tb' }, null, { report: (score) => send({ t: 'tb', score }) }); else closeMinigame('server'); break;
    case 'nod': sfx.alert(); flashCard('"...RIGHT?"<br>NOD! (SPACE)'); break;
    case 'onboard': if (ev.on) { sfx.workshop(); eventCard('onboard', 'MONDAY ONBOARDING', `Last week failed, so ${escapeHtml(CHARS[ev.cid] ? CHARS[ev.cid].name : 'a client')} owns your morning (9am-1pm).<br>Nod when they ask "right?"`, 'SPACE = nod'); } break;
    case 'flap': if (ev.on) showFlap(ev.data); else $('#flap').classList.add('hidden'); break;
    case 'wswarn': break;
  }
}

function ttsFor(cid, text, kind) {
  const map = { wiggler: [/^bro/i, 0, 1, 0.8], batman: [/^Bat\./, 3, 0.9, 0.6], bolo: [/fish too/i, 2, 0.8, 0.7], mama: [/BELMONTS/i, 4, 1.1, 0.8], jackie: [/BLEAST/i, 5, 1.1, 1], sniper: [/TACO/i, 6, 1.2, 1.1], sugarjeff: [/./, 7, 0.85, 0.7], va: [/MWAHA/i, 8, 0.9, 0.4], wgj: [/APPLAUSE/, 1, 1, 1.4], god: [/./, 9, 0.7, 0.3], labaddie: [/own the whole/i, 10, 1, 1.2], wigglerOlder: [/older/, 0, 1, 0.8] };
  if (text === "she's an older") return speak(text, 0, 1, 0.8);
  const m = map[cid]; if (!m) return;
  if (m[0].test(text)) speak(text.replace(/\*/g, ''), m[1], m[2], m[3]);
  if (cid === 'jeffonica') sfx.sing();
  if (cid === 'va' && /MWAHA/.test(text)) sfx.laugh();
}

// ------------------------------------------------------------------ fx
function addFx(ev) {
  const t = performance.now();
  const near = !local.active || Math.hypot((ev.x ?? local.x) - local.x, (ev.y ?? local.y) - local.y) < 14;
  S.fx.push({ ...ev, t0: t, dur: ev.fx === 'strikewarn' ? 1400 : undefined });
  if (!near) return;
  switch (ev.fx) {
    case 'boom': sfx.boom(); shake(ev.big ? 16 : 8); break;
    case 'kick': sfx.kick(); shake(5); break;
    case 'flip': S.fx.push({ fx: 'bleastboom', id: ev.id, t0: performance.now(), dur: 500 }); sfx.boom(); break;
    case 'lightning': sfx.lightning(); shake(12); break;
    case 'applause': sfx.clap(); shake(6); break;
    case 'laser': sfx.shot(); break;
    case 'taco': sfx.boom(); sfx.pop(); shake(6); break;
    case 'twinkle': sfx.twinkle(); break;
    case 'bonk': sfx.bonk(); break;
    case 'done': sfx.done(); break;
    case 'hit': sfx.pop(); break;
    case 'sing': sfx.sing(); break;
    case 'laugh': sfx.laugh(); break;
  }
  if (ev.fx === 'smoke') for (let i = 0; i < 30; i++) S.fx.push({ fx: 'puff', x: ev.x + (Math.random() - 0.5) * ev.r * 1.6, y: ev.y + (Math.random() - 0.5) * ev.r * 1.6, t0: t + Math.random() * 600, dur: ev.dur * 1000 });
}
let shakeAmt = 0; function shake(a) { shakeAmt = Math.max(shakeAmt, a); }

// ------------------------------------------------------------------ input
addEventListener('keydown', (e) => {
  if (document.activeElement && document.activeElement.tagName === 'INPUT') {
    if (e.key === 'Enter' && document.activeElement.id === 'chat') { const v = e.target.value.trim(); if (v) send({ t: 'chat', text: v }); e.target.value = ''; e.target.blur(); }
    if (e.key === 'Escape') document.activeElement.blur();
    return;
  }
  initAudio();
  const k = e.key.toLowerCase();
  if (k === 'enter') { $('#chat').focus(); e.preventDefault(); return; }
  if (S.hiding && ['e', 'w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'escape'].includes(k) && !keys.has(k)) { send({ t: 'unhide' }); keys.add(k); e.preventDefault(); return; }
  if (!keys.has(k)) {
    if (k === 'f' || k === 'g') usePower(k.toUpperCase());
    if (k === 'q') send({ t: 'whisper' });
    if (k === 'e') openNearestMinigame();
    if (k === ' ' && S.ob) { send({ t: 'nod' }); }
    if (k === ' ' && S.ci && clapCue) { send({ t: 'clap', off: Math.round(performance.now() - clapCue) }); clapCue = null; sfx.clap(); }
    if (k === 'v') toggleMic();
    if (k === 'h') $('#help').classList.toggle('hidden');
    if (k === 'm') toast('Music ' + (toggleMusic() ? 'on' : 'off'));
    if (k === 'n') toast('Voices ' + (toggleTTS() ? 'on' : 'off'));
    if (k === 'escape') $('#help').classList.add('hidden');
  }
  keys.add(k);
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
cv.addEventListener('mousemove', (e) => { mouse = { x: e.clientX * devicePixelRatio, y: e.clientY * devicePixelRatio }; });
cv.addEventListener('mousedown', () => initAudio());

function aimAngle() {
  const px = (local.x * TILE - camX) * Z, py = ((local.y - 0.5) * TILE - camY) * Z;
  return Math.atan2(mouse.y - py, mouse.x - px);
}
function usePower(k) {
  const me = S.ents.get(S.myEid); if (!me) return;
  if (k === 'G') { if (SPECIALS[me.cid]) send({ t: 'power', k, ax: aimAngle() }); return; }
  const cd = COOLDOWNS[me.cid]; if (!cd || !cd[k]) return;
  send({ t: 'power', k, ax: aimAngle() });
}
async function toggleMic() {
  initAudio();
  const b = $('#micbtn');
  if (!voice.stream || !voice.enabled) { const ok = await voice.enable(); if (!ok) { toast('Mic blocked. Allow microphone access in your browser.', 'warn'); return; } b.textContent = 'MIC ON'; b.classList.add('on'); }
  else { voice.setMuted(true); b.textContent = 'MIC OFF'; b.classList.remove('on'); }
}
$('#micbtn').onclick = toggleMic;
$('#helpbtn').onclick = () => $('#help').classList.toggle('hidden');
$('#swapbtn').onclick = () => { send({ t: 'unpick' }); };
$('#help').onclick = () => $('#help').classList.add('hidden');

// ------------------------------------------------------------------ lobby UI
function renderLobby() {
  const inGame = !!S.myEid;
  $('#lobby').classList.toggle('hidden', inGame);
  $('#hud').classList.toggle('hidden', !inGame);
  const grid = $('#chargrid'); grid.innerHTML = '';
  const claims = new Map(S.roster.filter((p) => p.char).map((p) => [p.char, p]));
  for (const cid of PLAYABLE) {
    const c = CHARS[cid]; const by = claims.get(cid);
    const d = document.createElement('div');
    d.className = 'card' + (by ? (by.cid === S.cid ? ' mine' : ' taken') : '');
    d.innerHTML = `<canvas width="96" height="96" data-cid="${cid}"></canvas><div class="chg"><i></i></div><div class="n">${c.name}</div><div class="b">${c.blurb}</div>${by ? `<div class="who">${escapeHtml(by.name)}</div>` : ''}`;
    d.onmouseenter = () => { cardHover = { cid, t0: performance.now() }; }; d.onmouseleave = () => { if (cardHover && cardHover.cid === cid) cardHover = null; };
    d.onclick = () => { if (by && by.cid !== S.cid) return; initAudio(); saveName(); send({ t: 'pick', char: cid }); };
    grid.appendChild(d);
  }
  const st = $('#startbtn');
  const isHost = S.host === S.cid; const hostP = S.roster.find((p) => p.cid === S.host);
  st.disabled = S.phase !== 'lobby' || !isHost;
  const wk = S.week || { day: 1, meter: 0, log: [] };
  st.textContent = isHost ? `START ${DAY_LONG[wk.day - 1].toUpperCase()}` : `HOST STARTS THE DAY`;
  $('#resetweek').style.display = isHost ? '' : 'none';
  renderLobbyBar(isHost, hostP, wk);
  $('#diff').innerHTML = 'DIFFICULTY: ' + Object.entries(DIFFICULTY).map(([k, d]) => `<button class="db${(wk.diff || 'medium') === k ? ' on' : ''}" data-k="${k}" title="${d.blurb}">${d.label}</button>`).join(' ') + ` <span>${(DIFFICULTY[wk.diff || 'medium']).blurb}</span>`;
  for (const b of document.querySelectorAll('#diff .db')) { b.disabled = !isHost; b.onclick = () => send({ t: 'difficulty', v: b.dataset.k }); }
  $('#weekinfo').innerHTML = `<b>WEEK ${wk.num || 1}${wk.level ? ` <span class="esc">ESCALATION ${'!'.repeat(wk.level)}</span>` : ''}:</b> ${DAY_NAMES.map((d, i) => `<span class="${i + 1 < wk.day ? 'past' : i + 1 === wk.day ? 'now' : ''}">${d}</span>`).join(' ')} &nbsp; <b>EVIL METER:</b> ${wk.meter}% ${wk.log.length ? '&nbsp; <i>' + wk.log.map((l) => `${DAY_NAMES[l.day - 1]} +${l.gained}%`).join(' · ') + '</i>' : ''}${wk.onboarding ? '<br><i>Last week failed: the meter got cut in half, and Monday morning belongs to a client.</i>' : ''}${wk.level ? `<br><i>Facilitators are ${wk.level === 1 ? 'more intense' : wk.level === 2 ? 'MUCH more intense' : 'UNHINGED'}: faster, sharper eyes, and your cooldowns are longer.</i>` : ''}`;
  $('#lobbyhint').textContent = S.phase === 'lobby' ? `Pick a character. ${isHost ? 'You are the HOST: you start the day.' : `${hostP ? escapeHtml(hostP.name) : 'The host'} starts the day.`} Unpicked characters are played by AI.` : `A workday is in progress (${S.phase}). Pick a free character to jump in (you take over from the AI).`;
}
// lobby cards: the real sprite. Hover = walk loop; hover 5s = the charge fills and they transform.
let cardHover = null; const cardImg = {};
function cardSheet(key, src) { if (!cardImg[key]) { const im = new Image(); im.src = src; cardImg[key] = im; } return cardImg[key].complete && cardImg[key].naturalWidth ? cardImg[key] : null; }
function animCards(t) {
  if (!$('#lobby').classList.contains('hidden')) for (const cv2 of document.querySelectorAll('#chargrid canvas')) {
    const cid = cv2.dataset.cid, g = cv2.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, 96, 96);
    const n = cardSheet('n_' + cid, `/assets/chars16/${cid}.png`), p = cardSheet('p_' + cid, `/assets/chars16/${cid}_power.png`);
    const hov = cardHover && cardHover.cid === cid ? (t - cardHover.t0) / 1000 : -1;
    const bar = cv2.parentElement.querySelector('.chg i'); if (bar) bar.style.width = (hov < 0 ? 0 : Math.min(100, hov / 5 * 100)) + '%';
    if (hov >= 5 && p) { g.drawImage(p, (Math.floor(t / 140) % 4) * 40, 0, 40, 40, 8, 14, 80, 80); continue; }
    if (!n) continue;
    const col = hov >= 0 ? 1 + (Math.floor(t / 150) % 4) : 0;
    g.drawImage(n, col * 16, 0, 16, 32, 24, 0, 48, 96);
  }
  requestAnimationFrame(animCards);
}
requestAnimationFrame(animCards);
function renderLobbyBar(isHost, hostP, wk) {
  const bar = $('#lobbybar');
  const show = !!S.myEid && (S.phase === 'lobby' || S.phase === 'end');
  bar.classList.toggle('hidden', !show); if (!show) return;
  const players = S.roster.filter((p) => p.char); const rdy = players.filter((p) => p.ready).length;
  const mine = S.roster.find((p) => p.cid === S.cid); const iamReady = !!(mine && mine.ready);
  const next = DAY_LONG[wk.day - 1].toUpperCase();
  bar.innerHTML = `<button id="lbready" class="${iamReady ? 'on' : ''}">${iamReady ? 'READY ✓' : S.phase === 'end' ? 'READY FOR TOMORROW' : 'READY'}</button>`
    + `<span class="rd">${rdy}/${players.length} ready</span>`
    + (isHost ? `<button id="lbstart" class="go" ${S.phase !== 'lobby' ? 'disabled' : ''}>START ${next}</button><button id="lbauto" class="${S.autoRoll ? 'on' : ''}" title="Start automatically when everyone is ready">AUTO-START ${S.autoRoll ? 'ON' : 'OFF'}</button>`
      : `<span class="who">host: ${hostP ? escapeHtml(hostP.name) : '?'}${S.autoRoll ? ' · starts when everyone is ready' : ''}</span>`);
  $('#lbready').onclick = () => { initAudio(); if (!iamReady) sfx.ready(); else sfx.ui(); send({ t: 'ready', v: !iamReady }); };
  if (isHost) { $('#lbstart').onclick = () => { initAudio(); send({ t: 'start' }); }; $('#lbauto').onclick = () => { sfx.ui(); send({ t: 'autoroll', v: !S.autoRoll }); }; }
}
function saveName() { const n = $('#name').value.trim() || 'evil resident'; S.name = n; localStorage.setItem('d3name', n); send({ t: 'hello', name: n }); }
$('#name').value = S.name;
$('#name').addEventListener('change', saveName);
$('#startbtn').onclick = () => { initAudio(); saveName(); send({ t: 'start' }); };
// ------------------------------------------------------------------ minigame review: play every minigame in rotation (offline, no evil)
const REVIEW = [...Object.keys(MINIGAMES).filter((k) => !['ritual', 'spaghetti', 'notes', 'sabotage'].includes(k)).sort((a, b) => (MINIGAMES[a].client || '').localeCompare(MINIGAMES[b].client || '')),
  ...['C', 'R', 'M', 'F', 'w'].map((t) => 'sabotage:' + t), 'notes'];
let rvI = +(localStorage.getItem('d3review') || 0) % REVIEW.length, rvDone = new Set(JSON.parse(localStorage.getItem('d3reviewDone') || '[]'));
function reviewPlay() {
  const key = REVIEW[rvI]; const [id, sab] = key.split(':'); const def = MINIGAMES[id] || {};
  localStorage.setItem('d3review', rvI);
  $('#rvinfo').innerHTML = `<b>${rvI + 1} / ${REVIEW.length}</b> ${rvDone.has(key) ? '<span class="ok">✔</span>' : ''}<br>${escapeHtml(def.client === '*' ? 'any mandator' : def.client || '')} · ${escapeHtml(def.title || id)}${sab ? ' (' + SABOTAGE[sab].label + ')' : ''}`;
  let face = false, ft = null;
  const ext = { cid: S.ents.get(S.myEid)?.cid || 'bolo', client: def.client === '*' ? 'Big Bald Capital' : undefined, sab };
  if (id === 'notes') { ext.facing = () => face; ext.warn = () => false; ext.tick = () => {}; ext.noteDone = () => {}; ft = setInterval(() => { face = !face; }, 4000); }
  mountMinigame(id, { saved: null, ext, noBail: true,
    onDone: () => { rvDone.add(key); localStorage.setItem('d3reviewDone', JSON.stringify([...rvDone])); $('#rvinfo .ok') || ($('#rvinfo b').insertAdjacentHTML('afterend', ' <span class="ok">✔ DONE</span>')); if (ft) clearInterval(ft); },
    onClose: () => { if (ft) clearInterval(ft); } });
}
function reviewOpen() { initAudio(); document.body.classList.add('reviewing'); $('#review').classList.remove('hidden'); reviewPlay(); }
function reviewClose() { closeMinigame('server'); document.body.classList.remove('reviewing'); $('#review').classList.add('hidden'); }
$('#reviewbtn').onclick = reviewOpen;
$('#rvnext').onclick = () => { rvI = (rvI + 1) % REVIEW.length; reviewPlay(); };
$('#rvprev').onclick = () => { rvI = (rvI - 1 + REVIEW.length) % REVIEW.length; reviewPlay(); };
$('#rvagain').onclick = () => reviewPlay();
$('#rvclose').onclick = reviewClose;
$('#resetweek').onclick = () => { if (confirm('Start a brand new week? The evil meter goes back to 0.')) send({ t: 'resetweek' }); };
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
$('#quote').textContent = '"' + BIBLE[(Math.random() * BIBLE.length) | 0] + '"';

// ------------------------------------------------------------------ minigames
const mgCache = {};   // task n -> saved minigame state (resume where you left off)
let mgSendT = 0, mgKind = null;
function nearestTask() { let best = null, bd = 1.9; for (const k of S.tasks) { const d = Math.hypot(k.sx - local.x, k.sy - local.y); if (d < bd) { bd = d; best = k; } } return best; }
function nearSink() { return STATIONS.find((s) => s.type === 'S' && Math.hypot(s.x - local.x, s.y - local.y) < 1.7); }
const CAGE_C = { x: 26.5, y: 9.8 };
function nearRitual() { if (!S.rit) return -1; return Math.hypot(CAGE_C.x - local.x, CAGE_C.y - local.y) < 2.6 ? 0 : -1; }
let ritualOpen = false;
function syncRitual() {
  const me = S.ents.get(S.myEid); const want = !!S.rit && me && !(me.fl & 8) && nearRitual() === 0;
  if (want && !ritualOpen && !minigameOpen()) { ritualOpen = true; startMg('ritual', { kind: 'team' }, null, { state: () => S.rit && { ...S.rit, missing: S.rit.req.filter((id) => !S.rit.pres.includes(id)).map((id) => { const p = S.roster.find((r) => r.eid === id); return p ? p.name : '?'; }) }, press: (k) => send({ t: 'rune', k }) }); }
  else if (!want && ritualOpen) { ritualOpen = false; closeMinigame('server'); }
}
function isBrokenAt(x, y) { return (S.broken || []).includes(`${Math.floor(x)},${Math.floor(y)}`); }
function openNearestMinigame() {
  const me = S.ents.get(S.myEid); if (!me || !local.active || minigameOpen()) return;
  if (me.fl & (4 | 8 | 32) || S.flapOn || S.ob) return;
  if (S.phase !== 'work' && S.phase !== 'finale') { toast('Tasks start when the workday starts.'); return; }
  const ri = nearRitual();
  const t = nearestTask();
  if (t) { if (isBrokenAt(t.x, t.y)) { toast('That machine is broken. Give it a minute.', 'warn'); return; } return startMg(t.mg || 'dish', { kind: 'task', n: t.n }, mgCache[t.n] || null, { client: t.client }); }
  if (nearSink()) return startMg('dish', { kind: 'dish' }, null);
  const sb = nearSab(); if (sb) { if (isBrokenAt(sb.x, sb.y)) { toast('Already sabotaged. Give it a couple of minutes.', 'warn'); return; } return startMg(SABOTAGE[sb.type].mg, { kind: 'sab', type: sb.type }, null, { sab: sb.type, client: 'The Office' }); }
  if (nearHide()) return send({ t: 'hide' });
}
function nearSab() { return STATIONS.find((s) => SABOTAGE[s.type] && (SABOTAGE[s.type].tx == null || s.tx === SABOTAGE[s.type].tx) && Math.hypot(s.sx - local.x, s.sy - local.y) < 1.5); }
function myTeam() { const me = S.ents.get(S.myEid); const tm = S.week && S.week.teams; return me && tm ? tm.findIndex((p) => p.includes(me.cid)) : -1; }
function myMandator() { const t = myTeam(); return t >= 0 && S.week.mand ? MANDATORS[S.week.mand[t]] : null; }
function nearHide() { return HIDES.find((h) => Math.hypot(h.ax - local.x, h.ay - local.y) < 1.4); }
function startMg(id, open, saved, ext = {}) {
  keys.clear(); initAudio(); if (open.kind !== 'tb' && open.kind !== 'team') send({ t: 'mg', ev: 'open', ...open }); mgKind = open;
  mountMinigame(id, {
    saved, ext: { ritual: open.i || 0, cid: (S.ents.get(S.myEid) || {}).cid, ...ext },
    noBail: open.kind === 'notes' || open.kind === 'tb',
    noIntro: open.kind === 'notes' || open.kind === 'tb' || open.kind === 'team',
    onProgress: (p, st) => { if (open.kind === 'task') mgCache[open.n] = st; const now = performance.now(); if (now - mgSendT > 400) { mgSendT = now; send({ t: 'mg', ev: 'progress' }); } },
    onDone: () => { keys.clear(); if (open.kind !== 'tb' && open.kind !== 'team') send({ t: 'mg', ev: 'done' }); if (open.kind === 'task') delete mgCache[open.n]; mgKind = null; },
    onClose: () => { keys.clear(); if (open.kind === 'team') ritualOpen = false; else send({ t: 'mg', ev: 'close' }); mgKind = null; },
  });
}
let notesOpen = false; let clapCue = null;
function syncWorkshopNotes() {
  const me = S.ents.get(S.myEid);
  const want = !!S.ws && me && !(me.fl & 8);
  if (want && !notesOpen) {
    notesOpen = true;
    startMg('notes', { kind: 'notes' }, null, { cid: me.cid, facing: () => !!(S.ws && S.ws.facing), warn: () => !!(S.ws && S.ws.warn), tick: () => send({ t: 'mg', ev: 'tick' }), noteDone: () => send({ t: 'mg', ev: 'note' }) });
  } else if (!want && notesOpen) { notesOpen = false; closeMinigame('server'); }
}

// ------------------------------------------------------------------ the FLAP (Friday 4pm)
let flapTimer = null;
function showFlap(d) {
  sfx.workshop();
  const box = $('#flap'); box.classList.remove('hidden');
  const nm = (r) => r ? `${escapeHtml(r.name)}${r.player ? ` <i>(${escapeHtml(r.player)})</i>` : ''}` : '-';
  const rows = d.rows.slice().sort((a, b) => b.evil - a.evil);
  const slides = [
    `<h2>WE'RE FLAPPING.</h2><div class="big">F · L · A · P</div><p>Failures, Lessons, Acknowledgements, Progress.</p><p>Friday, 4:00pm. Phones down. Hearts open.</p>`,
    `<h2>F · FAILURES</h2><div class="big">Rocky Bro is still in the cage.</div><p>Evil meter: <b>${d.meter}%</b>. That's <b>${Math.max(0, Math.round((100 - d.meter) * 10) / 10)}%</b> of evil left on the table.</p>${d.openTasks.length ? `<p>Evil that never got done:</p><ul>${d.openTasks.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>` : ''}<p>The dish pile: ${d.dishes} dishes. Still there.</p>`,
    `<h2>L · LESSONS</h2><ul class="lessons">${d.lessons.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>`,
    `<h2>A · ACKNOWLEDGEMENTS</h2><table><tr><th></th><th>evil tasks</th><th>evil %</th><th>dishes</th><th>fishbowl</th><th>spotted</th><th>actual work</th></tr>${rows.map((r) => `<tr><td><img src="/assets/portraits/${r.cid}.png"> ${nm(r)}</td><td>${r.tasks}</td><td>${(r.evil || 0).toFixed(1)}</td><td>${r.dishes}</td><td>${r.fishbowl}</td><td>${r.spotted}</td><td>${Math.round((r.workSec || 0) / 60)} min</td></tr>`).join('')}</table>
      <p class="awards">MOST EVIL: ${nm(d.mvp)} · FISHBOWL REGULAR: ${nm(d.fishiest)} · DISH ARTIST: ${nm(d.dishChamp)} · ACTUALLY WORKED: ${nm(d.worker)} · MOST SPOTTED: ${nm(d.spotted)}</p>`,
    `<h2>P · PROGRESS</h2><div class="bars">${['MON', 'TUE', 'WED', 'THU', 'FRI'].map((dn, i) => { const l = d.log.find((x) => x.day === i + 1); const g = l ? l.gained : (i === 4 ? null : 0); return `<div class="bar"><i style="height:${Math.max(2, (g || 0) * 4)}px"></i><span>${dn}</span><b>${g === null ? 'today' : '+' + g + '%'}</b></div>`; }).join('')}</div><p>Total: <b>${d.meter}%</b> of 100. Difficulty: ${DIFFICULTY[d.diff || 'medium'].label}.</p><p>Have a restful weekend. Rocky Bro will be here on Monday.</p>`,
  ];
  let i = 0;
  const render = () => { box.innerHTML = `<div class="deck"><div class="slide">${slides[i]}</div><div class="pg">slide ${i + 1}/${slides.length}</div></div>`; };
  render(); clearInterval(flapTimer);
  flapTimer = setInterval(() => { i++; if (i >= slides.length) { clearInterval(flapTimer); return; } render(); sfx.pop(); }, 9000);
}

// ------------------------------------------------------------------ HR minigame
function onHR(m) {
  keys.clear();
  const box = $('#hr');
  if (m.done) { box.classList.add('hidden'); S.hr = null; if (m.why) toast(m.why, 'good'); return; }
  S.hr = m;
  box.classList.remove('hidden');
  $('#hrface').src = m.room === 'fishbowl' ? '/assets/portraits/wgj.png' : '/assets/portraits/labaddie.png';
  $('#hrtitle').textContent = m.room === 'fishbowl' ? 'THE FISHBOWL · one-on-one with White Girl Jesus' : 'QUICK ONE-ON-ONE · the quiet room';
  if (m.correct === false) { sfx.clap(); shake(8); }
  if (m.correct === true) sfx.done();
  if (m.qi === 0 && m.correct === undefined) sfx.caught();
  const a = $('#hra'); a.innerHTML = '';
  if (m.q) {
    $('#hrq').textContent = m.q[0];
    m.q[1].forEach((txt, i) => { const b = document.createElement('button'); b.textContent = txt; b.onclick = () => send({ t: 'answer', i }); a.appendChild(b); });
  } else {
    $('#hrq').textContent = m.room === 'fishbowl' ? 'Thank you for holding space. Now wait for Suster-Chan.' : 'Great check-in. Back to work, leader.';
  }
}

// ------------------------------------------------------------------ toasts
const toastMap = new Map();   // text -> {el, n, timer}
function toast(text, kind = 'info') {
  const box = $('#toasts'); const life = kind === 'big' ? 8000 : 5000;
  let o = toastMap.get(text);
  if (o && o.el.isConnected) { o.n++; o.el.querySelector('.x').textContent = 'x' + o.n; clearTimeout(o.timer); box.prepend(o.el); }
  else {
    const d = document.createElement('div'); d.className = 'toast ' + kind; d.textContent = text;
    const x = document.createElement('span'); x.className = 'x'; d.appendChild(x);
    o = { el: d, n: 1 }; toastMap.set(text, o); box.prepend(d);
    while (box.children.length > 3) box.lastChild.remove();
  }
  o.timer = setTimeout(() => { o.el.remove(); toastMap.delete(text); }, life);
}

// ------------------------------------------------------------------ first-time tutorial
const TUT = [
  ['YOU ARE SECRETLY EVIL', 'Everyone here works at the residency. Your team secretly wants to free Rocky Bro. Fill the <b>EVIL METER</b> before Friday 5pm. It carries over day to day.'],
  ['DO EVIL TASKS', 'Walk to a machine with a glowing <b>yellow outline</b> and press <kbd>E</kbd>. Each one is a quick minigame for one of the clients.'],
  ['DON\'T GET SEEN', 'Facilitators have flashlight eyes. While a minigame is open you glow. Press <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or <kbd>Esc</kbd> to bail and look busy. Your progress is saved. Get caught: a one-on-one in the Fishbowl.'],
  ['YOUR TOOLS', '<kbd>G</kbd> charged special (fills as you do evil) · <kbd>F</kbd> power · <kbd>Q</kbd> whisper "no sweatpants please" · <kbd>V</kbd> mic (people near you hear you) · hover anyone to see who they are · <kbd>H</kbd> help'],
];
function showTutorial() {
  if ($('#tut')) return;
  let i = 0; const d = document.createElement('div'); d.id = 'tut'; document.body.appendChild(d);
  const draw = () => { d.innerHTML = `<div class="panel"><div class="st">${i + 1}/${TUT.length}</div><div class="t">${TUT[i][0]}</div><div class="b">${TUT[i][1]}</div><button>${i < TUT.length - 1 ? 'NEXT (SPACE)' : 'GOT IT. LET\'S BE EVIL.'}</button></div>`; d.querySelector('button').onclick = next; };
  const next = () => { sfx.ui(); i++; if (i >= TUT.length) { d.remove(); localStorage.setItem('d3tut', '1'); window.removeEventListener('keydown', kd, true); } else draw(); };
  const kd = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); next(); } };
  window.addEventListener('keydown', kd, true); draw();
}

// ------------------------------------------------------------------ event cards
// Big centre card when something happens. The first time ever (per browser) it's bigger and stays longer;
// after that it's quick. While the event lasts, a one-line note sits under the top bar.
const seen = new Set(JSON.parse(localStorage.getItem('d3seen') || '[]'));
let cardTimer = 0, cardFade = 0;
function eventCard(key, title, body = '', hint = '') {
  const first = key && !seen.has(key); sfx.card();
  if (first) { seen.add(key); localStorage.setItem('d3seen', JSON.stringify([...seen])); }
  const c = $('#evcard');
  c.className = first ? 'first' : '';
  c.innerHTML = `<div class="t">${title}</div>${body ? `<div class="b">${body}</div>` : ''}${hint ? `<div class="k">${hint}</div>` : ''}`;
  clearTimeout(cardTimer); clearTimeout(cardFade);
  cardTimer = setTimeout(() => { c.classList.add('fade'); cardFade = setTimeout(() => c.classList.add('hidden'), 650); }, first ? 5500 : 3000);
}
function flashCard(title) {
  const c = $('#evcard'); c.className = 'flash'; c.innerHTML = `<div class="t">${title}</div>`;
  clearTimeout(cardTimer); clearTimeout(cardFade);
  cardTimer = setTimeout(() => { c.classList.add('fade'); cardFade = setTimeout(() => c.classList.add('hidden'), 650); }, 1100);
}

// ------------------------------------------------------------------ simulation (local player)
let sendT = 0;
function updateLocal(dt) {
  const me = S.ents.get(S.myEid);
  if (!me || !local.active) return;
  const locked = (me.fl & (4 | 8 | 32)) || !!S.ws || !!S.flapOn || !!S.ob || !!S.ci || minigameOpen();
  let dx = 0, dy = 0;
  if (!locked && document.activeElement.tagName !== 'INPUT') {
    if (keys.has('w') || keys.has('arrowup')) dy -= 1;
    if (keys.has('s') || keys.has('arrowdown')) dy += 1;
    if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
    if (keys.has('d') || keys.has('arrowright')) dx += 1;
  }
  const holding = false;
  if (dx || dy) {
    const l = Math.hypot(dx, dy); const sp = SPEED * (holding ? 0 : 1);
    if (sp) { moveWithCollision(S.grid, local, (dx / l) * sp * dt, (dy / l) * sp * dt); local.dir = dirFrom(dx, dy, local.dir); }
    local.moving = !!sp;
    if (performance.now() - lastStep > 330 && sp) { lastStep = performance.now(); sfx.step(); }
  } else local.moving = false;
  sendT -= dt;
  if (sendT <= 0) { sendT = 0.05; send({ t: 'in', x: +local.x.toFixed(3), y: +local.y.toFixed(3), dir: local.dir, moving: local.moving, hold: holding, fp: local.fp, aim: aimAngle() }); }
}

// interpolated entity positions
function lerpEnts() {
  const now = performance.now() - 110;
  const sn = S.snaps; if (sn.length < 2) { for (const e of S.ents.values()) { e.x = e.sx; e.y = e.sy; } return; }
  let a = sn[0], b = sn[1];
  for (let i = 0; i < sn.length - 1; i++) if (sn[i].t <= now && sn[i + 1].t >= now) { a = sn[i]; b = sn[i + 1]; }
  if (now > sn[sn.length - 1].t) { a = sn[sn.length - 2]; b = sn[sn.length - 1]; }
  const k = Math.max(0, Math.min(1, (now - a.t) / Math.max(1, b.t - a.t)));
  const pa = new Map(a.ents.map((e) => [e[0], e]));
  for (const eb of b.ents) {
    const e = S.ents.get(eb[0]); if (!e) continue;
    const ea = pa.get(eb[0]) || eb;
    const ax = ea[2] / 100, ay = ea[3] / 100, bx = eb[2] / 100, by = eb[3] / 100;
    if (Math.hypot(bx - ax, by - ay) > (S.wr ? 99 : 2)) { e.x = bx; e.y = by; } else { e.x = ax + (bx - ax) * k; e.y = ay + (by - ay) * k; }
  }
  const me = S.ents.get(S.myEid);
  if (me && local.active) { me.x = local.x; me.y = local.y; me.dir = local.dir; if (!(me.fl & 1) && !(me.fl & 2)) me.anim = local.moving ? 1 : me.anim === 1 ? 0 : me.anim; }
}

// ------------------------------------------------------------------ rendering helpers
const W2S = (x, y) => [Math.round((x * TILE - camX) * Z), Math.round((y * TILE - camY) * Z)];
function visible(x, y) {
  if (!fogOn()) return true;
  const d = Math.hypot(x - local.x, y - local.y);
  return d < lightRadius() && los(local.x, local.y, x, y);
}
function fogOn() {
  const now = performance.now();
  if (S.bolo > 0 || S.wr) return false;                                                    // BOLO: everyone sees everything
  if (S.screenFx && S.screenFx.kind === 'papa' && now < S.screenFx.until) return false;   // Papa's salute: same
  if (S.godReveal && now < S.godReveal) return false;                              // God Mode kicks in: a few seconds of full sight
  return local.active && (S.phase === 'work' || S.phase === 'finale');
}
function lightRadius() {
  const me = S.ents.get(S.myEid);
  let r = LIGHT; if (me && me.cid === 'bolo' && !local.moving && (me.anim === 0 || me.anim === 2)) r += 3; // universe sense
  return r;
}

function drawChar(e, t) {
  const cid = e.cid; const fl = e.fl || 0;
  if (fl & 32) return;
  let [sx, sy] = W2S(e.x, e.y);
  const floaty = cid === 'deadwife' || (cid === 'god' && fl & 1) || (cid === 'bolo' && fl & 1);
  if (floaty) sy -= Math.round((cid === 'god' ? 10 : 6) + Math.sin(t / 300 + e.id) * 3) * Z;
  // shadow
  ctx.fillStyle = 'rgba(20,16,30,.35)'; ctx.beginPath(); ctx.ellipse(sx, Math.round((e.y * TILE - camY) * Z), 10 * Z, 3.5 * Z, 0, 0, Math.PI * 2); ctx.fill();
  if (fl & 64) { const b = img.bat; if (b) ctx.drawImage(b, sx - (b.width * Z) / 2, sy - b.height * Z, b.width * Z, b.height * Z); return; }
  // auras
  if (fl & 1) {
    const col = { god: '255,220,90', bolo: '110,200,255', jackie: '255,140,20', rager: '250,220,60', va: '220,40,40', mama: '200,200,200', doc: '120,255,170', papa: '255,240,160' }[cid];
    if (col) { const g = ctx.createRadialGradient(sx, sy - 26 * Z, 2, sx, sy - 26 * Z, 30 * Z); g.addColorStop(0, `rgba(${col},.55)`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.fillRect(sx - 30 * Z, sy - 56 * Z, 60 * Z, 60 * Z); }
    if (cid === 'bolo') for (let i = 0; i < 6; i++) { const a = t / 400 + i; ctx.fillStyle = 'rgba(180,230,255,.8)'; ctx.fillRect(sx + Math.cos(a) * 20 * Z, sy - 26 * Z + Math.sin(a) * 14 * Z, 3 * Z, 3 * Z); }
  }
  if (fl & 2048) { ctx.strokeStyle = 'rgba(220,40,40,.8)'; ctx.lineWidth = Z; ctx.strokeRect(sx - 14 * Z, sy - 52 * Z, 28 * Z, 54 * Z); }
  if (fl & 2 && !(fl & 1)) { const g = ctx.createRadialGradient(sx, sy - 22 * Z, 2, sx, sy - 22 * Z, 26 * Z); g.addColorStop(0, 'rgba(255,60,140,.45)'); g.addColorStop(1, 'rgba(255,60,140,0)'); ctx.fillStyle = g; ctx.fillRect(sx - 26 * Z, sy - 50 * Z, 52 * Z, 52 * Z); }
  // facilitators radiate; God glows blinding white wherever she goes
  if (cid === 'god' || cid === 'wgj' || cid === 'labaddie') {
    const big = cid === 'god', pulse = 0.85 + Math.sin(t / 260 + e.id) * 0.15;
    const r = (big ? 46 : 26) * Z * pulse, col = big ? '255,255,240' : cid === 'wgj' ? '255,236,170' : '255,170,220';
    const g = ctx.createRadialGradient(sx, sy - 16 * Z, 2, sx, sy - 16 * Z, r);
    g.addColorStop(0, `rgba(${col},${big ? 0.75 : 0.4})`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g; ctx.fillRect(sx - r, sy - 16 * Z - r, r * 2, r * 2);
    if (big) for (let i = 0; i < 8; i++) { const a = t / 900 + i * Math.PI / 4; ctx.strokeStyle = `rgba(255,255,230,${0.25 * pulse})`; ctx.lineWidth = 2 * Z; ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * 12 * Z, sy - 16 * Z + Math.sin(a) * 12 * Z); ctx.lineTo(sx + Math.cos(a) * 40 * Z, sy - 16 * Z + Math.sin(a) * 40 * Z); ctx.stroke(); }
    else for (let i = 0; i < 3; i++) { const a = t / 500 + i * 2.1; ctx.fillStyle = `rgba(${col},.9)`; ctx.fillRect(sx + Math.cos(a) * 11 * Z, sy - 30 * Z + Math.sin(a * 1.4) * 4 * Z, 2 * Z, 2 * Z); }
  }
  if ((fl & 1) && (cid === 'god' || cid === 'papa')) {
    const gold = cid === 'papa', R = (gold ? 110 : 170) * Z, cy0 = sy - 18 * Z;
    const g = ctx.createRadialGradient(sx, cy0, 4 * Z, sx, cy0, R);
    g.addColorStop(0, gold ? 'rgba(255,214,80,.55)' : 'rgba(255,255,235,.7)'); g.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = g; ctx.fillRect(sx - R, cy0 - R, R * 2, R * 2);
    for (let i = 0; i < 14; i++) {                    // long rays that flicker and fizzle at the tips
      const a = t / (gold ? 1400 : 900) + i * (Math.PI * 2 / 14), len = R * (0.65 + 0.35 * Math.sin(t / 170 + i * 1.7));
      ctx.strokeStyle = gold ? 'rgba(255,220,90,.35)' : 'rgba(255,255,240,.45)'; ctx.lineWidth = (i % 2 ? 3 : 6) * Z;
      ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * 14 * Z, cy0 + Math.sin(a) * 14 * Z); ctx.lineTo(sx + Math.cos(a) * len, cy0 + Math.sin(a) * len); ctx.stroke();
      ctx.fillStyle = gold ? '#ffe9a0' : '#ffffff'; const fz = (t / 60 + i * 7) % 12; ctx.fillRect(sx + Math.cos(a) * (len + fz * Z) - Z, cy0 + Math.sin(a) * (len + fz * Z) - Z, 2 * Z, 2 * Z);
    }
  }
  const SC = Math.max(2, Math.round(Z * 1.5));   // new 16x32 sprites draw a bit bigger than the map's pixels (Pokemon proportions)
  const n16 = img['n_' + cid], np16 = img['np_' + cid];
  const rageTwitch = cid === 'rager' && ((t + e.id * 777) % 5300) < 45; // 2-3 frames: blink and you miss it
  ctx.save();
  const flip = S.fx.find((f) => f.fx === 'flip' && f.id === e.id && t - f.t0 < 450);
  if (flip) { const k = (t - flip.t0) / 450; ctx.translate(sx, sy - 26 * Z - Math.sin(k * Math.PI) * 26 * Z); ctx.rotate(-k * Math.PI * 2); ctx.translate(-sx, -(sy - 26 * Z)); }
  if (fl & 4) { ctx.translate(sx, sy); ctx.rotate(Math.sin(t / 80) * 0.12); ctx.translate(-sx, -sy); }
  if (cid === 'deadwife') ctx.globalAlpha = 0.85;
  if (n16) {
    if ((fl & 1 || rageTwitch) && np16) {            // transformed: 4-frame 40x40 loop
      const fr = Math.floor(t / 140) % 4;
      ctx.drawImage(np16, fr * 40, 0, 40, 40, sx - 20 * SC, sy - 38 * SC, 40 * SC, 40 * SC);
    } else {
      let col = 0;
      switch (e.anim) { case 1: col = 1 + (Math.floor(t / 150 + e.id) % 4); break; case 2: col = Math.floor(t / 260 + e.id) % 3 === 0 ? 0 : 5; break; case 3: col = 6; break; case 4: col = 7; break; default: col = 0; }
      if (cid === 'deadwife' && col === 0) col = 1 + (Math.floor(t / 220 + e.id) % 4);  // always floating
      const nt = img['nt_' + cid];
      if ((fl & 512) && nt && !(e.dir || 0) && (col === 0 || col === 5) && Math.floor(t / 110 + e.id) % 3 !== 0) ctx.drawImage(nt, 0, 0, 16, 32, sx - 8 * SC, sy - 31 * SC, 16 * SC, 32 * SC);   // talking: mouth flaps
      else ctx.drawImage(n16, col * 16, (e.dir || 0) * 32, 16, 32, sx - 8 * SC, sy - 31 * SC, 16 * SC, 32 * SC);
    }
  } else {
    let sheet = img['c_' + cid];
    if ((fl & 1 || rageTwitch) && img['cp_' + cid]) sheet = img['cp_' + cid];
    if (sheet) {
      let col = 0;
      switch (e.anim) { case 1: col = 1 + (Math.floor(t / 120 + e.id) % 4); break; case 2: col = Math.floor(t / 260 + e.id) % 3 === 0 ? 0 : 5; break; case 3: col = 6; break; case 4: col = 7; break; default: col = 0; }
      ctx.drawImage(sheet, col * FW, (e.dir || 0) * FH, FW, FH, sx - (FW * Z) / 2, sy - FH * Z + 2 * Z, FW * Z, FH * Z);
    }
  }
  ctx.restore();
  if (fl & 4) for (let i = 0; i < 3; i++) { const a = t / 200 + (i * Math.PI * 2) / 3; drawText('*', sx + Math.cos(a) * 10 * Z, sy - 54 * Z + Math.sin(a) * 3 * Z, '#ffd84a', 8); }
  if (fl & 256) drawText('!', sx, sy - 58 * Z, '#ff4040', 14);
  if (fl & 4096) { item('coffee', sx + 12 * Z, sy - 26 * Z + Math.sin(t / 60) * 2 * Z, 0.8); }
  if (e.id === S.myEid && S.me && S.me.charge >= 100 && SPECIALS[cid]) { ctx.strokeStyle = `rgba(124,242,155,${0.5 + Math.sin(t / 120) * 0.5})`; ctx.lineWidth = 2 * Z; ctx.beginPath(); ctx.ellipse(sx, Math.round((e.y * TILE - camY) * Z), 13 * Z, 5 * Z, 0, 0, Math.PI * 2); ctx.stroke(); }
  // revealed allegiance
  const rv = S.reveal.get(e.id);
  if (rv && rv.until > performance.now()) drawText(rv.a === 'ally' ? '✔' : rv.a === 'snitch' ? '!' : '?', sx + 12 * Z, sy - 50 * Z, rv.a === 'ally' ? '#7cf29b' : rv.a === 'snitch' ? '#ff6b6b' : '#bbb', 10);
  // human names
  if (fl & 512 && e.id !== S.myEid) { const p = S.roster.find((r) => r.eid === e.id); if (p) drawText(p.name, sx, sy - 56 * Z, '#9fe8e0', 6); }
}

// coffee-pot girl's wired earbuds leak music: little coloured pixel notes drifting up
const NOTE_COLS = ['#ff5a5a', '#ffb84a', '#ffe14a', '#7cf26b', '#4ae0ff', '#6b7bff', '#d06bff', '#ff6bc8'];
function drawNotes(e, t) {
  const SC = Math.max(2, Math.round(Z * 1.5)); const [px, py] = W2S(e.x, e.y); const u = SC;
  for (let k = 0; k < 3; k++) {
    const ph = (t / 1600 + k / 3) % 1, n = Math.floor(t / 1600 + k / 3);
    const x = px + 5 * SC + Math.sin(ph * 6 + n) * 3 * SC + (n % 3) * SC, y = py - 30 * SC - ph * 16 * SC;
    ctx.globalAlpha = Math.min(1, (1 - ph) * 1.6); ctx.fillStyle = '#1c1828';
    ctx.fillRect(x - u, y + 3 * u, 4 * u, 3 * u); ctx.fillRect(x + 2 * u, y - 2 * u, 2 * u, 7 * u);
    ctx.fillStyle = NOTE_COLS[(n * 3 + k) % NOTE_COLS.length];
    ctx.fillRect(x - u + 1, y + 3 * u + 1, 4 * u - 2, 3 * u - 2); ctx.fillRect(x + 2 * u + 1, y - 2 * u + 1, u, 6 * u); ctx.fillRect(x + 3 * u, y - 2 * u + 1, 2 * u, u);
  }
  ctx.globalAlpha = 1;
}
// hover a character: name + what they are, colour-coded (green = evil resident, red = facilitator, gold = client, grey = everyone else)
function drawHover() {
  if (minigameOpen() || !S.myEid) return;
  const SC = Math.max(2, Math.round(Z * 1.5));
  let best = null, bd = 1e9;
  for (const e of S.ents.values()) {
    if (e.x === undefined || (e.id !== S.myEid && !visible(e.x, e.y))) continue;
    const [px, py] = W2S(e.x, e.y);
    if (Math.abs(mouse.x - px) < 8 * SC && mouse.y < py + 2 * SC && mouse.y > py - 30 * SC) { const d = Math.abs(mouse.x - px) + Math.abs(mouse.y - (py - 14 * SC)); if (d < bd) { bd = d; best = e; } }
  }
  if (!best) return;
  const c = CHARS[best.cid] || {}; const pl = S.roster.find((p) => p.eid === best.id);
  const [kind, col] = best.id === S.myEid ? ['YOU', '#7cf29b'] : c.role === 'resident' ? [pl ? 'RESIDENT · ' + pl.name : 'RESIDENT (AI)', '#7cf29b'] : c.role === 'facilitator' ? ['FACILITATOR · avoid their eyes', '#ff6b6b'] : c.client ? ['CLIENT', '#ffd84a'] : ['COWORKER', '#c9c3d8'];
  const sz = Math.max(14, Z * 5); ctx.save();
  ctx.font = `${sz * 0.6}px 'Press Start 2P', monospace`;
  const name = c.name || best.cid; const w = Math.max(ctx.measureText(name).width, ctx.measureText(kind).width) + 18;
  let x = mouse.x + 18, y = mouse.y + 18; if (x + w > cv.width) x = mouse.x - w - 10; if (y + sz * 2.2 > cv.height) y = mouse.y - sz * 2.4;
  ctx.fillStyle = 'rgba(28,24,40,.94)'; ctx.fillRect(x, y, w, sz * 2.1); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, sz * 2.1);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = col; ctx.fillText(name, x + 9, y + sz * 0.62);
  ctx.font = `${sz * 0.42}px 'Press Start 2P', monospace`; ctx.fillStyle = '#f4ecd8'; ctx.fillText(kind, x + 9, y + sz * 1.45);
  ctx.restore();
}
function drawText(s, x, y, color = '#fff', size = 8, align = 'center') {
  ctx.font = `${size * Z * 0.5}px 'Press Start 2P', monospace`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(2, Z * 1.2); ctx.strokeStyle = '#1c1828'; ctx.strokeText(s, x, y); ctx.fillStyle = color; ctx.fillText(s, x, y);
}

function wrap(text, max) {
  const words = text.split(' '); const lines = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).trim().length > max) { lines.push(cur.trim()); cur = w; } else cur += ' ' + w; }
  if (cur.trim()) lines.push(cur.trim()); return lines;
}
function drawBubble(x, y, text, kind) {
  const fs = Math.max(14, Math.round(Z * 6.5));
  ctx.font = `${kind === 'whisper' ? 'italic ' : ''}${fs}px 'VT323', monospace`;
  const lines = wrap(text, 26); const lh = fs * 0.95;
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 12; const h = lines.length * lh + 8;
  const bx = Math.round(x - w / 2), by = Math.round(y - h - 8);
  ctx.fillStyle = kind === 'shout' ? '#fff1b8' : kind === 'whisper' ? '#e4d9ff' : kind === 'sing' ? '#ffd6ec' : '#fbf6ea';
  ctx.strokeStyle = '#1c1828'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.rect(bx, by, w, h); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 5, by + h); ctx.lineTo(x, by + h + 7); ctx.lineTo(x + 5, by + h); ctx.fill();
  ctx.fillStyle = '#1c1828'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, x, by + 4 + i * lh));
}

function item(name, x, y, s = 1, rot = 0) {
  const i = ITEMS.indexOf(name); if (i < 0 || !img.items) return;
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
  ctx.drawImage(img.items, i * 16, 0, 16, 16, -8 * Z * s, -8 * Z * s, 16 * Z * s, 16 * Z * s); ctx.restore();
}

// visibility polygon for the fog
function visPoly(cx, cy, R) {
  const pts = []; const N = 220;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a);
    let d = 0;
    while (d < R) { d += 0.1; const x = cx + dx * d, y = cy + dy * d; if (BLOCKS_SIGHT.has(tileAt(x | 0, y | 0))) { d += 0.35; break; } }
    pts.push([cx + dx * Math.min(d, R), cy + dy * Math.min(d, R)]);
  }
  return pts;
}
function conePoly(e) {
  const pts = [[e.x, e.y]]; const N = 22;
  for (let i = 0; i <= N; i++) {
    const H = S.chf || CONE_HALF; const a = e.fa - H + (i / N) * H * 2, dx = Math.cos(a), dy = Math.sin(a);
    let d = 0;
    while (d < (S.cr || CONE_RANGE)) { d += 0.15; const x = e.x + dx * d, y = e.y + dy * d; if (BLOCKS_SIGHT.has(tileAt(x | 0, y | 0))) break; if (S.smokes.some((s) => (x - s[0] / 10) ** 2 + (y - s[1] / 10) ** 2 < s[2] * s[2])) break; }
    pts.push([e.x + dx * d, e.y + dy * d]);
  }
  return pts;
}

const fog = document.createElement('canvas'), fctx = fog.getContext('2d');

// ------------------------------------------------------------------ frame
let lastT = performance.now();
function frame(t) {
  const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
  resize();
  updateLocal(dt);
  lerpEnts();
  const me = S.ents.get(S.myEid);
  // camera
  const fx = me && local.active ? local.x : 20, fy = me && local.active ? local.y - 0.7 : 30;
  const vw = cv.width / Z, vh = cv.height / Z;
  camX = Math.round(Math.max(-vw / 2 + 4 * TILE, Math.min(MAP_W * TILE - vw / 2 - 4 * TILE, fx * TILE - vw / 2)) );
  camY = Math.round(Math.max(-vh / 3, Math.min(MAP_H * TILE - vh / 1.5, fy * TILE - vh / 2)));
  if (shakeAmt > 0.3) { camX += (Math.random() - 0.5) * shakeAmt / Z; camY += (Math.random() - 0.5) * shakeAmt / Z; shakeAmt *= 0.85; }
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#16141f'; ctx.fillRect(0, 0, cv.width, cv.height);
  if (img.map) ctx.drawImage(img.map, Math.round(-camX * Z), Math.round(-camY * Z), img.map.width * Z, img.map.height * Z);
  drawWorldObjects(t);
  // facilitator cones (under sprites)
  if (S.phase === 'work' || S.phase === 'finale') for (const e of S.ents.values()) {
    if (CHARS[e.cid]?.role !== 'facilitator' || e.fl & 4) continue;
    if (fogOn() && !visible(e.x, e.y) && Math.hypot(e.x - local.x, e.y - local.y) > lightRadius() + CONE_RANGE) continue;
    const poly = conePoly(e);
    ctx.fillStyle = e.fl & 256 ? 'rgba(255,60,60,.22)' : 'rgba(255,236,140,.17)';
    ctx.beginPath(); poly.forEach(([x, y], i) => { const [px, py] = W2S(x, y); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.closePath(); ctx.fill();
  }
  // entities
  const list = [...S.ents.values()].filter((e) => e.x !== undefined && (e.id === S.myEid || visible(e.x, e.y)));
  list.sort((a, b) => a.y - b.y);
  for (const e of list) drawChar(e, t);
  for (const e of list) if (e.cid === 'coffeegirl') drawNotes(e, t);
  drawCaterpillar(t);
  drawProjectiles(t);
  drawFx(t);
  // fog of war
  if (fogOn()) {
    fog.width = cv.width; fog.height = cv.height;
    fctx.fillStyle = 'rgba(30,18,10,.84)'; fctx.fillRect(0, 0, fog.width, fog.height);
    fctx.globalCompositeOperation = 'destination-out';
    const R = lightRadius(); const poly = visPoly(local.x, local.y - 0.2, R);
    const [cx, cy] = W2S(local.x, local.y - 0.2);
    const g = fctx.createRadialGradient(cx, cy, R * TILE * Z * 0.55, cx, cy, R * TILE * Z);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    fctx.fillStyle = g; fctx.beginPath(); poly.forEach(([x, y], i) => { const [px, py] = W2S(x, y); i ? fctx.lineTo(px, py) : fctx.moveTo(px, py); }); fctx.closePath(); fctx.fill();
    fctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(fog, 0, 0);
    // intel: facilitators shown through walls
    if (performance.now() < S.intelUntil) for (const id of S.intelIds) { const e = S.ents.get(id); if (e) { const [px, py] = W2S(e.x, e.y); ctx.strokeStyle = '#b478ff'; ctx.lineWidth = 2 * Z; ctx.strokeRect(px - 10 * Z, py - 46 * Z, 20 * Z, 46 * Z); drawText(CHARS[e.cid].name, px, py - 50 * Z, '#b478ff', 6); } }
  }
  // hiding spots: faint dashed outline when you're close
  if (fogOn() && !S.hiding) for (const h of HIDES) { const d = Math.hypot(h.x - local.x, h.y - local.y); if (d > 4) continue; const [hx, hy] = W2S(h.x - 0.5, h.y - 0.5); ctx.save(); ctx.globalAlpha = 0.25 + 0.5 * (1 - d / 4); ctx.strokeStyle = '#9fe8e0'; ctx.lineWidth = 2 * Z; ctx.setLineDash([3 * Z, 3 * Z]); ctx.strokeRect(hx + Z, hy - (h.kind === 'booth' || h.kind === 'cupboard' ? 12 * Z : 0), TILE * Z - 2 * Z, TILE * Z + (h.kind === 'booth' || h.kind === 'cupboard' ? 12 * Z : 0)); ctx.restore(); }
  // task markers (on top of fog so you can navigate)
  const pulse = 0.8 + Math.sin(t / 180) * 0.2;
  for (const tk of S.tasks) {
    const broken = isBrokenAt(tk.x, tk.y);
    const col = broken ? `rgba(255,120,60,${pulse})` : `rgba(255,216,74,${pulse})`;
    const T = TILE * Z, [mx, my] = W2S(Math.floor(tk.x), Math.floor(tk.y)), [cx, cy] = W2S(Math.floor(tk.sx), Math.floor(tk.sy));
    ctx.save(); ctx.lineWidth = 5 * Z; ctx.strokeStyle = 'rgba(20,16,30,.8)'; ctx.strokeRect(mx + Z, my - 6 * Z, T - 2 * Z, T + 4 * Z);
    ctx.lineWidth = 3 * Z; ctx.strokeStyle = col; ctx.shadowColor = '#ffd84a'; ctx.shadowBlur = 10 * Z;
    ctx.strokeRect(mx + Z, my - 6 * Z, T - 2 * Z, T + 4 * Z);                     // the machine
    ctx.setLineDash([4 * Z, 3 * Z]); ctx.strokeRect(cx + 2 * Z, cy + 2 * Z, T - 4 * Z, T - 4 * Z);   // where to stand
    ctx.restore();
    const b = Math.sin(t / 200) * 2 * Z; drawText(broken ? 'x' : '!', mx + T / 2, my - 12 * Z + b, broken ? '#ff7a3c' : '#ffd84a', 9);
  }
  // bubbles
  for (const [id, b] of S.bubbles) {
    if (b.until < performance.now()) { S.bubbles.delete(id); continue; }
    let x, y;
    if (id === 'cat') { if (!S.cat) continue; x = S.cat[0] / 100; y = S.cat[1] / 100; }
    else { const e = S.ents.get(id); if (!e || e.x === undefined) continue; x = e.x; y = e.y; }
    const vis = visible(x, y) || b.kind === 'shout' && Math.hypot(x - local.x, y - local.y) < 11;
    if (!vis) continue;
    const [px, py] = W2S(x, y);
    drawBubble(px, py - 52 * Z, b.text, b.kind);
  }
  drawHUD(t);
  syncWorkshopNotes();
  syncRitual();
  if (minigameOpen() && me) { let near = false; for (const e of S.ents.values()) if (CHARS[e.cid]?.role === 'facilitator' && !(e.fl & 32) && Math.hypot(e.x - local.x, e.y - local.y) < 6 && los(e.x, e.y, local.x, local.y)) near = true; setDanger(near && !S.ws); }
  drawBolo(t);
  drawScreenFx(t);
  drawHiding(t);
  drawWrath(t);
  drawHover();
  updateVAD();
  // proximity voice volumes + tension
  if (me && local.active) {
    const vol = {};
    for (const p of S.roster) { if (!p.eid || p.cid === S.cid) continue; const e = S.ents.get(p.eid); if (!e) continue; const d = Math.hypot(e.x - local.x, e.y - local.y); let v = Math.max(0, Math.min(1, 1 - (d - 2) / (HEAR_VOICE - 2))); if (v > 0 && !los(local.x, local.y, e.x, e.y)) v *= 0.35; vol[p.cid] = v; }
    voice.setVolumes(vol);
    let tension = 0;
    for (const e of S.ents.values()) {
      if (CHARS[e.cid]?.role !== 'facilitator' || e.x === undefined || (e.fl & 32)) continue;
      const d = Math.hypot(e.x - local.x, e.y - local.y);
      if (d < 9) tension = Math.max(tension, 1 - d / 9);
      if ((e.fl & 256) && d < 14) tension = Math.max(tension, 0.8 + 0.2 * (1 - d / 14));          // someone is being chased nearby
      // footsteps: you hear them coming, through walls
      if (fogOn() && e.anim === 1 && d < 13) {
        const gap = (e.fl & 256) ? 210 : 340; e._stepT = e._stepT || 0;
        if (t > e._stepT) { e._stepT = t + gap; footstep(Math.pow(1 - d / 13, 1.6), (e.x - local.x) / 7, e.cid === 'labaddie' ? 'heel' : 'thud', !los(local.x, local.y, e.x, e.y)); }
      }
    }
    if (me.fl & 2) tension = Math.min(1, tension * 1.6);
    tension = Math.max(tension, (stressLevel(S.stress || 0)) * 0.08);
    if (S.wr) tension = 1;
    setTension(S.wr ? 1 : fogOn() ? tension : (S.phase === 'work' || S.phase === 'finale') ? 0.15 : 0);
    if (fogOn() && tension > 0.35 && t > hbT) { hbT = t + 900 - tension * 450; sfx.heartbeat(tension); }
  }
  requestAnimationFrame(frame);
}

function drawWorldObjects(t) {
  // briefing tables for current layout
  for (const [tx, ty, w, h] of TABLE_LAYOUTS[S.layout].tables) {
    const [px, py] = W2S(tx, ty);
    ctx.fillStyle = '#e9e3d4'; ctx.fillRect(px + 2 * Z, py + 2 * Z, w * TILE * Z - 4 * Z, h * TILE * Z - 4 * Z);
    ctx.fillStyle = '#c9c1ad'; ctx.fillRect(px + 2 * Z, py + h * TILE * Z - 6 * Z, w * TILE * Z - 4 * Z, 4 * Z);
    ctx.strokeStyle = '#1c1828'; ctx.lineWidth = Z; ctx.strokeRect(px + 2 * Z, py + 2 * Z, w * TILE * Z - 4 * Z, h * TILE * Z - 4 * Z);
    const cols = ['#f45f8c', '#40b8b4', '#fac83c', '#6e9ef0'];
    for (let i = 0; i < w; i++) { ctx.fillStyle = cols[(tx + i) % 4]; ctx.fillRect(px + (i * TILE + 7) * Z, py - 6 * Z, 10 * Z, 6 * Z); ctx.fillRect(px + (i * TILE + 7) * Z, py + h * TILE * Z, 10 * Z, 6 * Z); }
  }
  // dish pile
  const n = Math.min(S.dishes, 60);
  for (let i = 0; i < n; i++) { const [px, py] = W2S(20.6 + ((i * 37) % 9) / 10 - 0.4, 23.6); item('dish', px, py - i * 2.2 * Z, 0.8, ((i * 13) % 7 - 3) * 0.05); }
  if (S.dishes > 0) { const [px, py] = W2S(21, 23); if (S.dishes >= 10) drawText(`${S.dishes}`, px, py - n * 2.2 * Z - 12 * Z, '#fff', 6); }
  // Rocky Bro's cage
  const [cx, cy] = W2S(27, 8.9);
  if (img.rocky) {
    const free = S.cage === 1; const bounce = free ? Math.abs(Math.sin(t / 180)) * 14 * Z : Math.sin(t / 900) * Z;
    const ox = free ? Math.sin(t / 700) * 20 * Z : 0;
    ctx.drawImage(img.rocky, cx - (img.rocky.width * Z) / 2 + ox, cy - img.rocky.height * Z - bounce, img.rocky.width * Z, img.rocky.height * Z);
    if (!free) { ctx.fillStyle = '#3a3a44'; for (let i = 0; i <= 8; i++) ctx.fillRect(cx - 24 * Z + i * 6 * Z, cy - 54 * Z, 2 * Z, 54 * Z); ctx.fillRect(cx - 25 * Z, cy - 56 * Z, 52 * Z, 4 * Z); ctx.fillRect(cx - 25 * Z, cy - 2 * Z, 52 * Z, 4 * Z); drawText('ROCKY BRO', cx, cy - 62 * Z, '#ffd84a', 6); }
  }
  // the team ritual ring around Rocky Bro's cage
  if (S.rit) {
    const [px, py] = W2S(CAGE_C.x, CAGE_C.y); const p = S.rit.stage / S.rit.need;
    ctx.strokeStyle = `rgba(255,60,200,${0.5 + Math.sin(t / 150) * 0.3})`; ctx.lineWidth = 3 * Z;
    ctx.beginPath(); ctx.ellipse(px, py, 2.6 * TILE * Z, 1.3 * TILE * Z, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#7cf29b'; ctx.lineWidth = 5 * Z; ctx.beginPath(); ctx.ellipse(px, py, 2.6 * TILE * Z, 1.3 * TILE * Z, 0, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); ctx.stroke();
  }
  // broken machines: sparks
  for (const k of S.broken || []) { const [bx, by] = k.split(',').map(Number); const [px, py] = W2S(bx + 0.5, by + 0.3); for (let i = 0; i < 3; i++) { const a = t / 90 + i * 2.1; ctx.fillStyle = i % 2 ? '#ffd84a' : '#ff8c14'; ctx.fillRect(px + Math.cos(a) * 8 * Z, py + Math.sin(a * 1.3) * 5 * Z - 6 * Z, 2 * Z, 2 * Z); } if (Math.sin(t / 120 + bx) > 0.6) { ctx.fillStyle = 'rgba(80,80,90,.5)'; ctx.beginPath(); ctx.arc(px, py - 14 * Z - (t / 20 % 10) * Z, 4 * Z, 0, 7); ctx.fill(); } }
  // smoke
  for (const s of S.smokes) { const [px, py] = W2S(s[0] / 10, s[1] / 10); const g = ctx.createRadialGradient(px, py, 0, px, py, s[2] * TILE * Z); g.addColorStop(0, 'rgba(200,200,205,.75)'); g.addColorStop(1, 'rgba(200,200,205,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, s[2] * TILE * Z, 0, Math.PI * 2); ctx.fill(); }
}

// Caterpillar-dog: a chain of pixel body segments that follow the head's trail, so it slithers any direction.
const catTrail = []; let catHead = null;
function pixSprite(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); paint((x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); }); return c; }
function blob(put, w, h, fill, edge, shade) {
  const cx = (w - 1) / 2, cy = (h - 1) / 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = ((x - cx) / (w / 2)) ** 2 + ((y - cy) / (h / 2)) ** 2;
    if (d <= 1) put(x, y, d > 0.72 ? edge : (y > cy + h * 0.18 ? shade : fill));
  }
}
const CAT = {
  seg: [0, 1, 2].map((v) => pixSprite(14, 12, (put) => {
    blob(put, 14, 12, '#f2efe6', '#5a5650', '#d9d4c8');
    [[4, 3], [9, 5], [6, 8], [10, 2], [3, 7]].slice(v, v + 3).forEach(([x, y]) => { put(x, y, '#1c1828'); put(x + 1, y, '#1c1828'); put(x, y + 1, '#1c1828'); });
    put(4, 2, '#ffffff'); put(5, 2, '#ffffff');
  })),
  headSide: pixSprite(16, 14, (put) => {
    blob(put, 15, 13, '#f2efe6', '#5a5650', '#d9d4c8');
    for (let y = 6; y < 11; y++) for (let x = 10; x < 15; x++) put(x, y, y > 8 ? '#3a2e2a' : '#6b5a50');   // pug muzzle
    put(14, 7, '#1c1828'); put(13, 7, '#1c1828');                                                       // nose
    put(10, 4, '#1c1828'); put(10, 5, '#1c1828'); put(11, 4, '#ffffff');                                 // eye
    for (let y = 1; y < 7; y++) for (let x = 2; x < 6; x++) if (x + y > 4) put(x, y, '#2a2420');          // floppy ear
    put(12, 11, '#ff7a9a'); put(13, 11, '#ff7a9a'); put(13, 12, '#ff7a9a');                              // tongue
    put(5, 8, '#1c1828'); put(6, 9, '#1c1828');                                                         // spot
  }),
  headBack: pixSprite(15, 13, (put) => { blob(put, 15, 13, '#f2efe6', '#5a5650', '#d9d4c8'); for (let y = 1; y < 7; y++) { put(2, y, '#2a2420'); put(3, y, '#2a2420'); put(11, y, '#2a2420'); put(12, y, '#2a2420'); } put(7, 6, '#1c1828'); put(8, 6, '#1c1828'); }),
  headFront: pixSprite(15, 13, (put) => { blob(put, 15, 13, '#f2efe6', '#5a5650', '#d9d4c8'); for (let y = 6; y < 11; y++) for (let x = 4; x < 11; x++) put(x, y, y > 8 ? '#3a2e2a' : '#6b5a50'); put(4, 4, '#1c1828'); put(4, 5, '#1c1828'); put(10, 4, '#1c1828'); put(10, 5, '#1c1828'); put(7, 7, '#1c1828'); put(7, 11, '#ff7a9a'); put(8, 11, '#ff7a9a'); for (let y = 1; y < 6; y++) { put(1, y, '#2a2420'); put(13, y, '#2a2420'); } }),
};
function drawCaterpillar(t) {
  if (!S.cat) { catTrail.length = 0; catHead = null; return; }
  const [x, y, , boss, stun] = S.cat;
  const tx = x / 100, ty = y / 100;
  if (!catHead || Math.hypot(tx - catHead.x, ty - catHead.y) > 4) { catHead = { x: tx, y: ty }; catTrail.length = 0; }
  catHead.x += (tx - catHead.x) * 0.2; catHead.y += (ty - catHead.y) * 0.2;
  const last = catTrail[0];
  if (!last || Math.hypot(last.x - catHead.x, last.y - catHead.y) > 0.05) catTrail.unshift({ x: catHead.x, y: catHead.y });
  if (catTrail.length > 400) catTrail.length = 400;
  if (!visible(catHead.x, catHead.y) && !boss) return;
  const N = boss ? 13 : 9, gap = boss ? 0.55 : 0.36, sc = (boss ? 2.2 : 1.1) * Z;
  // positions along the trail
  const pts = [{ x: catHead.x, y: catHead.y }];
  let acc = 0, need = gap;
  for (let i = 1; i < catTrail.length && pts.length <= N; i++) {
    const a = catTrail[i - 1], b = catTrail[i], d = Math.hypot(b.x - a.x, b.y - a.y); acc += d;
    if (acc >= need) { pts.push({ x: b.x, y: b.y }); need += gap; }
  }
  while (pts.length <= N) { const p = pts[pts.length - 1]; pts.push({ x: p.x - 0.01, y: p.y }); }
  const moving = catTrail.length > 2 && Math.hypot(catTrail[0].x - catTrail[Math.min(6, catTrail.length - 1)].x, catTrail[0].y - catTrail[Math.min(6, catTrail.length - 1)].y) > 0.05;
  ctx.save(); ctx.imageSmoothingEnabled = false;
  for (let i = N; i >= 1; i--) {
    const p = pts[i]; const [px, py] = W2S(p.x, p.y);
    const bob = moving ? Math.round(Math.sin(t / 90 - i * 0.9) * 1.5) * Z : 0;
    const im = CAT.seg[i % 3], w = im.width * sc, h = im.height * sc;
    const lift = (Math.floor(t / 110) + i) % 2;                                           // little stepping legs
    ctx.fillStyle = '#5a5650'; ctx.fillRect(px - w * 0.25, py - 2 * sc - (moving && lift ? sc : 0), sc * 1.5, sc * 2.5); ctx.fillRect(px + w * 0.15, py - 2 * sc - (moving && !lift ? sc : 0), sc * 1.5, sc * 2.5);
    ctx.drawImage(im, px - w / 2, py - h - 2 * sc + bob, w, h);
  }
  const h0 = pts[0], h1 = pts[1], dx = h0.x - h1.x, dy = h0.y - h1.y; const [hx, hy] = W2S(h0.x, h0.y);
  let im = CAT.headSide, flip = dx < 0;
  if (Math.abs(dy) > Math.abs(dx) * 1.3) { im = dy < 0 ? CAT.headBack : CAT.headFront; flip = false; }
  const hw = im.width * sc * 1.15, hh = im.height * sc * 1.15;
  ctx.translate(hx, hy - hh * 0.55 - 3 * sc); if (flip) ctx.scale(-1, 1); if (stun) ctx.rotate(Math.sin(t / 60) * 0.25);
  ctx.drawImage(im, -hw / 2, -hh / 2, hw, hh);
  ctx.restore();
}

function drawProjectiles() {
  for (const [k, x, y] of S.proj) { const [px, py] = W2S(x / 100, y / 100 - 0.6); item(k === 'fish' ? 'fish' : 'cigarette', px, py, 1, performance.now() / 100); }
}

function drawFx(t) {
  S.fx = S.fx.filter((f) => t - f.t0 < (f.dur || 1600));
  for (const f of S.fx) {
    const k = (t - f.t0) / (f.dur || 1600); if (k < 0) continue;
    const [px, py] = f.x !== undefined ? W2S(f.x, f.y) : [0, 0];
    if (f.x !== undefined && !visible(f.x, f.y) && !['lightning', 'boom', 'strikewarn'].includes(f.fx)) continue;
    switch (f.fx) {
      case 'boom': case 'kick': {
        const r = (f.fx === 'boom' ? (f.big ? 70 : 40) : 26) * Z * Math.min(1, k * 4);
        ctx.fillStyle = `rgba(255,${160 - k * 120},40,${1 - k})`; ctx.beginPath(); ctx.arc(px, py - 12 * Z, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(255,240,160,${1 - k * 1.5})`; ctx.beginPath(); ctx.arc(px, py - 12 * Z, r * 0.5, 0, Math.PI * 2); ctx.fill();
        if (f.fx === 'kick') drawText('BLEAST!', px, py - 40 * Z - k * 20 * Z, '#ff8c14', 10);
        break;
      }
      case 'lightning': {
        if (k < 0.5) { ctx.strokeStyle = `rgba(255,240,120,${1 - k * 2})`; ctx.lineWidth = 4 * Z; ctx.beginPath(); let lx = px, ly = py - 300 * Z; ctx.moveTo(lx, ly); for (let i = 0; i < 8; i++) { lx = px + (Math.random() - 0.5) * 30 * Z; ly += 300 * Z / 8; ctx.lineTo(lx, ly); } ctx.stroke(); }
        if (k < 0.15) { ctx.fillStyle = 'rgba(255,255,220,.35)'; ctx.fillRect(0, 0, cv.width, cv.height); }
        break;
      }
      case 'strikewarn': { ctx.strokeStyle = `rgba(255,50,50,${0.5 + Math.sin(t / 50) * 0.5})`; ctx.lineWidth = 2 * Z; ctx.beginPath(); ctx.ellipse(px, py, TILE * Z, TILE * Z * 0.45, 0, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = `rgba(255,50,50,${0.15 + k * 0.3})`; ctx.fill(); break; }
      case 'applause': { ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 3 * Z; ctx.beginPath(); ctx.arc(px, py - 20 * Z, k * 90 * Z, 0, Math.PI * 2); ctx.stroke(); drawText('CLAP', px, py - 60 * Z, '#fff', 12); break; }
      case 'laser': { if (k < 0.3) { const [x2, y2] = W2S(f.x2, f.y2); ctx.strokeStyle = `rgba(255,40,40,${1 - k * 3})`; ctx.lineWidth = 2 * Z; ctx.beginPath(); ctx.moveTo(px, py - 24 * Z); ctx.lineTo(x2, y2 - 24 * Z); ctx.stroke(); } break; }
      case 'tacothrow': { if (k < 0.45) { const kk = k / 0.45; const [x2, y2] = W2S(f.x2, f.y2); item('taco', px + (x2 - px) * kk, py + (y2 - py) * kk - Math.sin(kk * Math.PI) * 60 * Z - 20 * Z, 1.4, kk * 8); } break; }
      case 'taco': { for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; item('taco', px + Math.cos(a) * k * 80 * Z, py - 20 * Z + Math.sin(a) * k * 50 * Z, 1, a + k * 6); } if (k < 0.5) drawText('TACO EXPLOSION!', px, py - 70 * Z, '#fac83c', 11); break; }
      case 'twinkle': for (let i = 0; i < 8; i++) { const a = i + k * 5; drawText('✦', px + Math.cos(a) * 18 * Z, py - 30 * Z + Math.sin(a) * 18 * Z, '#fff6a0', 8); } break;
      case 'banana': item('banana', px + k * 10 * Z, py - k * 30 * Z, 1.2, k * 10); break;
      case 'papers': for (let i = 0; i < 6; i++) item('paper', px + (i - 3) * 10 * Z * k, py - 20 * Z - Math.sin(k * 3 + i) * 20 * Z, 0.9, i + k * 4); break;
      case 'deck': { const e = S.ents.get(f.id); if (e && k < 0.95) { const [ex, ey] = W2S(e.x, e.y); item('deck', ex, ey - 62 * Z, 1.6); drawText(`slide ${1 + Math.floor(k * 40)}/40`, ex, ey - 76 * Z, '#9fe8e0', 6); } f.dur = 7000; break; }
      case 'done': drawText('+EVIL', px, py - 20 * Z - k * 30 * Z, '#7cf29b', 9); break;
      case 'seed': item('seed', px, py - 30 * Z - k * 10 * Z, 1); break;
      case 'bleastboom': {
        const e = S.ents.get(f.id); if (!e || e.x === undefined) break;
        const [ex, ey] = W2S(e.x, e.y - 0.6); const P = 2 * Z;
        for (let i = 0; i < 28; i++) {               // chunky pixel blast: rings of fire squares flying out
          const a = i * 2.39996, r = (8 + k * 46 + (i % 5) * 4) * Z;
          ctx.fillStyle = ['#fff6c0', '#ffd84a', '#ff8c14', '#ff4020', '#7a2a10'][Math.min(4, Math.floor(k * 4 + (i % 3) * 0.6))];
          const sz = Math.max(P, (5 - k * 4) * Z);
          ctx.fillRect(Math.round(ex + Math.cos(a) * r - sz / 2), Math.round(ey + Math.sin(a) * r * 0.8 - sz / 2), sz, sz);
        }
        if (k < 0.35) { ctx.fillStyle = `rgba(255,250,210,${0.9 - k * 2.5})`; ctx.beginPath(); ctx.arc(ex, ey, (18 + k * 60) * Z, 0, 7); ctx.fill(); }
        break;
      }
      case 'tinny': { const e = S.ents.get(f.id); if (e) { const [ex, ey] = W2S(e.x, e.y); item('note', ex + 10 * Z + Math.sin(k * 8) * 4 * Z, ey - 46 * Z - k * 16 * Z, 0.5); } break; }
      case 'sing': case 'laugh': { const e = S.ents.get(f.id); if (e) { const [ex, ey] = W2S(e.x, e.y); for (let i = 0; i < 3; i++) item('note', ex + Math.sin(k * 6 + i * 2) * 14 * Z, ey - 50 * Z - (k * 30 + i * 10) * Z, 0.8); } break; }
      case 'aura': { ctx.strokeStyle = `rgba(255,230,140,${1 - k})`; ctx.lineWidth = 3 * Z; ctx.beginPath(); ctx.arc(px, py - 10 * Z, k * 5 * TILE * Z, 0, Math.PI * 2); ctx.stroke(); break; }
      case 'hit': case 'bonk': drawText(f.fx === 'bonk' ? 'BONK' : 'POW', px, py - 40 * Z - k * 10 * Z, '#fff', 9); break;
      case 'sip': { const e = S.ents.get(f.id); if (e) { const [ex, ey] = W2S(e.x, e.y); item('coffee', ex + 12 * Z, ey - 30 * Z, 0.8); } break; }
      case 'puff': { const a = Math.max(0, 0.5 - k * 0.5); ctx.fillStyle = `rgba(210,210,215,${a})`; ctx.beginPath(); ctx.arc(px, py - 10 * Z - k * 20 * Z, (8 + k * 10) * Z, 0, Math.PI * 2); ctx.fill(); break; }
    }
  }
}

// ------------------------------------------------------------------ whole-screen alerts
function vignette(rgb, a, width = 0.55) {
  const g = ctx.createRadialGradient(cv.width / 2, cv.height / 2, cv.height * width * 0.6, cv.width / 2, cv.height / 2, cv.height * 0.85);
  g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(1, `rgba(${rgb},${a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height);
}
// voice activity: are YOU talking? (hiding spots: they can hear you; pitch scene: mouths move)
window.__micLevel = () => vad.level || 0;
const vad = { level: 0, an: null, buf: null, over: 0, until: 0, sent: 0, stream: null };
function updateVAD() {
  const now = performance.now();
  if (!voice.stream || !voice.enabled) { vad.level = 0; vad.until = 0; $('#micbtn').classList.remove('talking'); return; }
  const ac = audioCtx(); if (!ac) return;
  if (vad.stream !== voice.stream) { vad.stream = voice.stream; const src = ac.createMediaStreamSource(voice.stream); vad.an = ac.createAnalyser(); vad.an.fftSize = 1024; src.connect(vad.an); vad.buf = new Float32Array(1024); }
  vad.an.getFloatTimeDomainData(vad.buf); let sum = 0; for (const v of vad.buf) sum += v * v;
  const rms = Math.sqrt(sum / vad.buf.length); vad.level = rms;
  if (rms > 0.035) { vad.over = vad.over || now; if (now - vad.over > 220) vad.until = now + 350; } else vad.over = 0;
  const talking = now < vad.until;
  $('#micbtn').classList.toggle('talking', talking);
  if (talking && now - vad.sent > 300) { vad.sent = now; send({ t: 'talk' }); }
}
function drawHiding(t) {
  if (!S.hiding) return;
  ctx.save();
  const w = cv.width, h = cv.height, gap = h * 0.16, cy = h / 2;
  ctx.fillStyle = 'rgba(8,6,4,.9)'; ctx.fillRect(0, 0, w, cy - gap); ctx.fillRect(0, cy + gap, w, h - cy - gap);
  const g = ctx.createLinearGradient(0, cy - gap, 0, cy + gap); g.addColorStop(0, 'rgba(8,6,4,.9)'); g.addColorStop(0.3, 'rgba(8,6,4,.35)'); g.addColorStop(0.7, 'rgba(8,6,4,.35)'); g.addColorStop(1, 'rgba(8,6,4,.9)');
  ctx.fillStyle = g; ctx.fillRect(0, cy - gap, w, gap * 2);
  ctx.restore();
  const talking = performance.now() < vad.until;
  drawText(talking ? 'SHHH! THEY CAN HEAR YOU' : `in ${HIDE_NAMES[S.hiding.kind]}`, w / 2, cy - gap - 30, talking ? '#ff6b6b' : '#c9c3d8', 12);
}
function drawWrath(t) {
  if (!S.wr && !S.wrathBoom) return;
  const w = cv.width, h = cv.height, wr = S.wr || 99;
  ctx.save();
  if (wr < 6.6) {   // the whole office turns gold
    ctx.fillStyle = `rgba(255,196,40,${0.22 + 0.1 * Math.sin(t / 90) + Math.min(0.2, wr / 30)})`; ctx.fillRect(0, 0, w, h);
    const god = [...S.ents.values()].find((e) => e.cid === 'god');
    if (god) { const [gx, gy] = W2S(god.x, god.y - 1); const R = Math.max(w, h);
      for (let i = 0; i < 16; i++) { const a = t / 900 + i * Math.PI / 8; ctx.fillStyle = `rgba(255,250,210,${0.12 + 0.08 * (wr > 4 ? 2 : 1)})`; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + Math.cos(a) * R, gy + Math.sin(a) * R); ctx.lineTo(gx + Math.cos(a + 0.08) * R, gy + Math.sin(a + 0.08) * R); ctx.fill(); } }
    if (wr < 3) drawText("MAX STRESS. GOD HAS HAD ENOUGH.", w / 2, h * 0.18, '#fff6c8', 16);
  }
  if (S.wrathBoom) {   // the explosion
    const k = (performance.now() - S.wrathBoom.t0) / 1000; const [bx, by] = W2S(S.wrathBoom.x, S.wrathBoom.y - 1);
    if (k < 2) { for (let r = 0; r < 3; r++) { const rad = (k * (900 + r * 300)) * Z / 2; ctx.strokeStyle = `rgba(255,${230 - r * 60},${120 - r * 40},${Math.max(0, 1 - k / 1.6)})`; ctx.lineWidth = (30 - r * 8) * Z / 2; ctx.beginPath(); ctx.arc(bx, by, rad, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = `rgba(255,255,240,${Math.max(0, 0.9 - k)})`; ctx.fillRect(0, 0, w, h); }
    const white = Math.max(0, Math.min(1, (k - 0.8) / 2.4));       // fade to white as everyone flies
    ctx.fillStyle = `rgba(255,255,255,${white})`; ctx.fillRect(0, 0, w, h);
    if (k > 2.6 && S.wr) { drawText('GAME OVER', w / 2, h * 0.42, '#1c1828', 30); drawText("YOU'RE FIRED.", w / 2, h * 0.55, '#d0303a', 22); }
    if (!S.wr && S.phase !== 'work' && k > 6) S.wrathBoom = null;
  }
  ctx.restore();
}
function drawScreenFx(t) {
  const now = performance.now();
  if (S.screenFx && S.screenFx.kind === 'papa' && now < S.screenFx.until) {      // ALL-HANDS SALUTE: golden halo, everyone notices
    vignette('255,214,70', 0.7 + Math.sin(t / 200) * 0.1);
    ctx.font = `${Math.round(cv.height / 22)}px 'Press Start 2P', monospace`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff1a8'; ctx.strokeStyle = '#3a2a00'; ctx.lineWidth = 6;
    ctx.strokeText('*EVERYONE SALUTES*', cv.width / 2, cv.height * 0.14); ctx.fillText('*EVERYONE SALUTES*', cv.width / 2, cv.height * 0.14);
  }
  if (S.phase === 'finale') {                                                      // GOD MODE: red alert, flashing ~1/s
    const on = (Math.floor(now / 500) % 2) === 0;
    ctx.fillStyle = `rgba(255,0,30,${on ? 0.16 : 0.04})`; ctx.fillRect(0, 0, cv.width, cv.height);
    vignette('255,0,30', on ? 0.85 : 0.45);
    if (on) { ctx.font = `${Math.round(cv.height / 26)}px 'Press Start 2P', monospace`; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd0d0'; ctx.strokeStyle = '#300'; ctx.lineWidth = 6; ctx.strokeText('RED ALERT: GOD MODE', cv.width / 2, cv.height * 0.14); ctx.fillText('RED ALERT: GOD MODE', cv.width / 2, cv.height * 0.14); }
  } else {
    const L = stressLevel(S.stress || 0);                                          // CODE RED / MAX STRESS: red outline
    if (L >= 3 && (S.phase === 'work')) {
      const w = (L >= 4 ? 14 + Math.sin(t / 120) * 6 : 8) * devicePixelRatio;
      ctx.strokeStyle = `rgba(255,30,50,${L >= 4 ? 0.85 : 0.6})`; ctx.lineWidth = w; ctx.strokeRect(w / 2, w / 2, cv.width - w, cv.height - w);
      if (L >= 4) vignette('255,30,50', 0.3);
    }
  }
}

// ------------------------------------------------------------------ BOLO
function drawBolo(t) {
  if (!S.bolo || S.bolo <= 0) return;
  ctx.save();
  ctx.fillStyle = 'rgba(40,110,255,0.22)'; ctx.fillRect(0, 0, cv.width, cv.height);
  const g = ctx.createRadialGradient(cv.width / 2, cv.height / 2, cv.height * 0.25, cv.width / 2, cv.height / 2, cv.height * 0.8);
  g.addColorStop(0, 'rgba(60,140,255,0)'); g.addColorStop(1, `rgba(90,170,255,${0.75 + Math.sin(t / 80) * 0.15})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height);
  const sz = Math.min(cv.width / 11, cv.height / 6) * (1 + Math.sin(t / 140) * 0.04);
  ctx.font = `${Math.round(sz)}px 'Press Start 2P', monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(6, sz / 14); ctx.strokeStyle = '#0b1640'; ctx.strokeText('BOLO', cv.width / 2, cv.height / 2);
  ctx.fillStyle = '#dff1ff'; ctx.fillText('BOLO', cv.width / 2, cv.height / 2);
  ctx.restore();
}

// ------------------------------------------------------------------ HUD
let hudT = 0;
function drawHUD(t) {
  const me = S.ents.get(S.myEid);
  if (!me) return;
  if (t - hudT > 200) {
    hudT = t;
    $('#clock').textContent = S.phase === 'lobby' ? `${DAY_NAMES[(S.week ? S.week.day : 1) - 1]} · LOBBY` : `${DAY_NAMES[(S.wd || 1) - 1]} ${fmtClock(S.day)}`;
    $('#meterfill').style.width = Math.min(100, (S.meter / METER_GOAL) * 100) + '%';
    const SL = stressLevel(S.stress || 0); $('#stressfill').style.width = (S.stress || 0) + '%'; $('#stresslabel').textContent = STRESS_LEVELS[SL].name; $('#stresswrap').className = 'sl' + SL;
    $('#phase').textContent = { lobby: 'pre-work. wander around.', briefing: 'BRIEFING', work: S.ws ? 'WORKSHOP' : 'WORKDAY', finale: 'FREE ROCKY BRO', end: 'END OF DAY' }[S.phase] || S.phase;
    // tasks
    { const M = myMandator(); const h = $('#tasks .h'); const txt = M ? `EVIL TASKS · ${M.company}` : 'EVIL TASKS'; if (h.textContent !== txt) h.textContent = txt; }
    const tl = $('#tasklist');
    tl.innerHTML = S.tasks.map((k) => { const pc = Math.round(Math.max(k.p || 0, (mgCache[k.n] && mgCache[k.n].__p) || 0) * 100); return `<div class="task"><span class="c">${escapeHtml(k.client)}:</span> ${escapeHtml(k.text)}<div class="prog"><span>0%</span><div class="bar"><i style="width:${pc}%"></i></div><span>${pc ? pc + '%' : '100%'}</span></div></div>`; }).join('') + (S.phase === 'work' || S.phase === 'finale' ? `<div class="task dish"><span class="c">The Office:</span> Leave a dirty dish in the sink (∞) · pile: ${S.dishes}</div><div class="task dish"><span class="c">Sabotage (anyone):</span> coffee machine · copier · microwave · fridge · water cooler · God's stapler</div>` : '<div class="task dish">Tasks appear when the workday starts.</div>');
    // powers
    const cd = COOLDOWNS[me.cid] || {}; const pw = $('#powers'); const names = CHARS[me.cid].powers || {};
    pw.innerHTML = ['F', 'G'].filter((k) => cd[k]).map((k) => { const left = S.me && S.me.cd ? S.me.cd[k] || 0 : 0; return `<div class="pw"><b>[${k}] ${names[k] || ''}</b>${left > 0 ? `<div class="cd">${Math.ceil(left)}</div>` : ''}</div>`; }).join('') + (SPECIALS[me.cid] ? `<div class="pw special ${S.me && S.me.charge >= 100 ? 'ready' : ''}"><b>[G] ${SPECIALS[me.cid]}</b>${S.me && S.me.charge >= 100 ? 'READY' : `charging ${S.me ? S.me.charge : 0}%`}<div class="chg" style="width:${S.me ? S.me.charge : 0}%"></div></div>` : '') + `<div class="pw"><b>[Q] WHISPER</b>no sweatpants please</div>`;
    // prompt
    let pr = '';
    if (S.hiding) pr = `HIDING in ${HIDE_NAMES[S.hiding.kind]} · DON'T TALK · WASD to come out · ${Math.max(0, Math.ceil((S.hiding.until - performance.now()) / 1000))}s`;
    else if (S.me && S.me.jail) pr = S.me.jail.room === 'fishbowl' ? `IN THE FISHBOWL · ${S.me.jail.left > 0 ? S.me.jail.left + 's' : 'waiting for Suster-Chan'}` : `ONE-ON-ONE · ${S.me.jail.left}s`;
    else if (S.ws) pr = '';
    else {
      const tk = nearestTask();
      if (minigameOpen()) pr = '';
      else if (S.rit) pr = `FREE ROCKY BRO: get to the cage (${S.rit.pres.length}/${S.rit.req.length} players there)`;
      else if (tk) pr = isBrokenAt(tk.x, tk.y) ? 'BROKEN (sparks). Come back in a minute.' : `PRESS E: ${tk.text}${mgCache[tk.n] ? ' (resume)' : ''}`;
      else if ((S.phase === 'work' || S.phase === 'finale') && nearSink()) pr = 'PRESS E: leave a dirty dish';
      else if ((S.phase === 'work' || S.phase === 'finale') && nearSab()) { const sb = nearSab(); pr = isBrokenAt(sb.x, sb.y) ? 'already sabotaged' : `PRESS E: SABOTAGE (${SABOTAGE[sb.type].label})`; }
      else if ((S.phase === 'work' || S.phase === 'finale') && nearHide()) pr = `PRESS E: hide in ${HIDE_NAMES[nearHide().kind]}`;
    }
    if (!pr && (S.phase === 'work' || S.phase === 'finale') && !minigameOpen()) pr = (me.fl & 2) ? 'EVIL MODE: you are glowing. anyone looking can see it.' : '';
    $('#prompt').textContent = pr;
    if (!(S.me && S.me.jail) && !$('#hr').classList.contains('hidden') && !S.hr) $('#hr').classList.add('hidden');
    if (S.hr && S.me && !S.me.jail) { $('#hr').classList.add('hidden'); S.hr = null; }
    if (S.hr && S.me && S.me.jail) $('#hrtimer').textContent = S.me.jail.left > 0 ? `${S.me.jail.left}s left` : (S.me.jail.room === 'fishbowl' ? 'waiting for Suster-Chan...' : 'done');
    // one-line event note under the top bar
    let note = '';
    if (S.ws) note = `WORKSHOP · ${S.ws.left}s · ` + (S.ws.facing ? '<span class="danger">SHE IS LOOKING: MASH KEYS</span>' : S.ws.warn ? '<span class="warn">she is about to turn...</span>' : '<span class="safe">type evil</span>');
    else if (S.ci) {
      const now = performance.now();
      if (S.clapShow && now < S.clapShow.at + 1200) { const left = Math.ceil((S.clapShow.at - now) / 1000); note = left > 0 ? `<span class="warn">SYNC CLAP ${S.clapShow.round}/3 IN ${left}...</span>` : '<span class="danger">CLAP NOW! (SPACE)</span>'; }
      else note = S.ci.monday ? 'TEAM BUILDING · stay engaged' : 'MORNING CHECK-IN';
    } else if (S.ob) note = `ONBOARDING: ${escapeHtml(CHARS[S.ob.cid].name)} · ` + (S.ob.nod ? '<span class="danger">NOD! (SPACE)</span>' : 'nod when asked "right?"');
    const en = $('#evnote'); if (en.innerHTML !== note) en.innerHTML = note; en.classList.toggle('hidden', !note);
    drawMinimap();
  }
}

const mm = $('#minimap'), mctx = mm.getContext('2d');
function drawMinimap() {
  mctx.imageSmoothingEnabled = false;
  mctx.fillStyle = '#000'; mctx.fillRect(0, 0, mm.width, mm.height);
  if (img.map) mctx.drawImage(img.map, 0, 0, mm.width, mm.height);
  const sx = mm.width / MAP_W, sy = mm.height / MAP_H;
  mctx.fillStyle = 'rgba(0,0,0,.35)'; mctx.fillRect(0, 0, mm.width, mm.height);
  for (const k of S.tasks) { mctx.fillStyle = '#ffd84a'; mctx.fillRect(k.x * sx - 2, k.y * sy - 2, 5, 5); }
  if (performance.now() < S.intelUntil) for (const id of S.intelIds) { const e = S.ents.get(id); if (e) { mctx.fillStyle = '#b478ff'; mctx.fillRect(e.x * sx - 3, e.y * sy - 3, 6, 6); } }
  for (const p of S.roster) if (p.eid && p.eid !== S.myEid) { const e = S.ents.get(p.eid); if (e && e.x !== undefined) { mctx.fillStyle = '#9fe8e0'; mctx.fillRect(e.x * sx - 2, e.y * sy - 2, 4, 4); } }
  mctx.fillStyle = '#7cf29b'; mctx.fillRect(local.x * sx - 3, local.y * sy - 3, 6, 6);
  if (S.rit) { mctx.fillStyle = '#ff3cc8'; mctx.fillRect(26.5 * sx - 4, 9.8 * sy - 4, 9, 9); }
}

function resize() {
  const w = Math.floor(innerWidth * devicePixelRatio), h = Math.floor(innerHeight * devicePixelRatio);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  Z = Math.max(1, Math.round(h / (TILE * 17)));
}

// ------------------------------------------------------------------ boot
(async function boot() {
  voice = new Voice((to, data) => send({ t: 'rtc', to, data }));
  window.__voice = voice;
  await loadAll();
  $('#loading').classList.add('hidden');
  connect();
  renderLobby();
  requestAnimationFrame(frame);
  setInterval(() => { $('#quote').textContent = '"' + BIBLE[(Math.random() * BIBLE.length) | 0] + '"'; }, 8000);
})();
