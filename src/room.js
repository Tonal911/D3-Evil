// GameRoom Durable Object: authoritative simulation of one office.
import { DurableObject } from 'cloudflare:workers';
import {
  MAP_W, MAP_H, AREAS, TABLE_LAYOUTS, TICK_MS, SNAP_EVERY, DAY_SECONDS, SPEED, CONE_RANGE, CONE_HALF, WITNESS_RANGE,
  CATCH_DIST, METER_GOAL, CHARS, PLAYABLE, COOLDOWNS, EVIL_MULT, LINES, TASKS, DISH, HR_QUESTIONS, WORKSHOPS, STARTUPS,
  CHAT_RANGE, WHISPER_RANGE, MAP_ROWS, WEEK_DAYS, DAY_LONG, GAIN, DIFFICULTY, FLAP_AT, FLAP_LESSONS, ONBOARD_UNTIL, ONBOARD_SPEED, ESCALATE, RAMBLES, findHides, HIDE_NAMES, MANDATORS, SABOTAGE, MINIGAMES, CHARGE, SPECIALS, STRESS_LEVELS, stressLevel, makeGrid, moveWithCollision, blocked, los, astar, findStations, chairs, dirFrom, DIR_VEC, inArea, solidAt,
} from '../public/shared/game.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const ANIM = { idle: 0, walk: 1, work: 2, evil: 3, power: 4, sit: 5 };
const FISHBOWL_IN = { x: 30.5, y: 26.5 }, FISHBOWL_OUT = { x: 36.5, y: 25.5 };
const QUIET_IN = { x: 32.5, y: 38.5 }, QUIET_OUT = { x: 36.5, y: 34.5 };
const RITUAL = [{ x: 25.5, y: 8.5 }, { x: 28.5, y: 7.5 }, { x: 26.5, y: 9.5 }];
const CAGE = { x: 27, y: 8 };
const AI_QUOTA = [15, 15, 10, 6, 3, 1];   // AI evil per day (% of the meter) by number of human players
const CHASE_CAP = [0.9, 0.95, 1.0, 1.06, 1.12];   // chase speed ceiling vs the player, per stress level (calm: you outrun them; code red: you don't)
const GIVEUP = [2.2, 3, 4, 5.5, 7];                 // seconds out of sight before a chaser gives up and searches
const SEARCH_CHANCE = [0.15, 0.3, 0.45, 0.65, 0.8]; // after searching an area, chance they check a hiding spot with someone in it
const HEAR_RANGE = 10, HIDE_MAX = 35;
const STRESS_DECAY = 0.2, STRESS_CATCH = 10;   // stress drains ~12/min; every catch adds 10. Too many catches -> God's Wrath
const WRATH_C = { x: 12.5, y: 35.2 };
const CLIENT_DOOR = { x: 38.5, y: 25.5 }, CLIENT_IN = { x: 36.8, y: 25.5 };   // the visitors' entrance, right of the Fishbowl
const GOD_DESK = { x: 21.5, y: 7.6 }, GOD_SIGHT = 4.5;   // God barely looks up: only direct, close sight

export class GameRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.clients = new Map();   // cid -> {ws, name, eid, lastIn}
    this.timer = null;
    this.hostCid = null; this.autoRoll = true; this.rollAt = 0;
    this.week = this.newWeek();
    ctx.blockConcurrencyWhile(async () => {
      const w = await ctx.storage.get('week');
      if (w) this.week = Object.assign(this.newWeek(), w);
      if (!this.week.pods || !this.week.mand || this.week.pods.length !== this.week.mand.length) { this.week.pods = this.makePods(); this.week.mand = this.pickMandators(); }
      this.reset(true);
    });
  }

  // teams of 4: the 11 playable residents + Potato (an NPC, but a teammate). Each team gets its own mandator for the week.
  makePods() { const r = [...PLAYABLE, 'potato'].sort(() => Math.random() - 0.5); const pods = []; for (let i = 0; i < r.length; i += 4) pods.push(r.slice(i, i + 4)); if (pods.length > 1 && pods[pods.length - 1].length < 2) pods[pods.length - 2].push(...pods.pop()); return pods; }
  pickMandators() { return Object.keys(MANDATORS).sort(() => Math.random() - 0.5).slice(0, 3); }
  teamOf(cid) { return this.week.pods.findIndex((p) => p.includes(cid)); }
  newWeek(diff, extra = {}) { return { pods: this.makePods(), mand: this.pickMandators(), day: 1, meter: 0, dishes: 0, log: [], diff: diff || (this.week && this.week.diff) || 'medium', stats: {}, num: 1, level: 0, onboarding: false, ...extra }; }
  get E() { return ESCALATE(this.week.level || 0); }
  get D() { return DIFFICULTY[this.week.diff] || DIFFICULTY.medium; }
  stat(e, k, v = 1) { if (e.kind !== 'res') return; if (k === 'evil' && e.ctrl === 'ai') this.aiDay = (this.aiDay || 0) + v; const s = (this.week.stats[e.cid] ||= { tasks: 0, evil: 0, dishes: 0, fishbowl: 0, spotted: 0, powers: 0, whispers: 0, workSec: 0, evilSec: 0 }); s[k] = Math.round(((s[k] || 0) + v) * 100) / 100; }
  saveWeek() { this.ctx.storage.put('week', this.week).catch(() => {}); }

  // ---------------------------------------------------------------- lifecycle
  reset(first = false) {
    this._coffeeSpot = null; this.godFirstCoffee = false; this.aiDay = 0;
    this.layout = (Math.random() * TABLE_LAYOUTS.length) | 0;
    this.grid = makeGrid(this.layout);
    this.stations = findStations(); this.hides = findHides();
    this.chairs = chairs().filter((c) => !solidAt(this.grid, c.x, c.y));
    this.phase = 'lobby'; this.phaseUntil = 0;
    this.day = 0; this.meter = this.week ? this.week.meter : 0; this.dishes = this.week ? this.week.dishes : 0; this.dayStartMeter = this.meter; this.caughtToday = 0; this.tasks = []; this.taskSeq = 0;
    this.smokes = []; this.projectiles = []; this.pending = []; this.events = [];
    this.ritual = [0, 0, 0]; this.team = { stage: 0, need: 6, cur: null, next: 0 }; this.strikes = []; this.cageOpen = false; this.result = null;
    this.stress = 0; this.stressDebt = 0; this.boloUntil = 0; this.broken = new Map(); this.alarmUntil = 0; this.ballad = null; this.lastStressL = 0;
    this.flap = null; this.onboard = null; this.checkin = null; this.workshop = null; this.nextWorkshop = rnd(100, 180); this.workshopsLeft = 2;
    this.nextOneOnOne = rnd(90, 130); this.nextDishCheck = 20; this.seedSabotagedUntil = 0;
    this.now = 0; this.tick = 0; this.tasksDirty = true; this.caterpillar = null;
    if (first || !this.ents) this.spawnAll();
    else for (const e of this.ents.values()) this.resetEntity(e);
    for (const e of this.ents.values()) if (e.visitorClient) this.clientAway(e);   // clients only come in on Monday and pitch day
  }

  spawnAll() {
    this.ents = new Map(); let id = 1;
    const add = (cid, x, y, extra = {}) => {
      const c = CHARS[cid];
      const e = { id: id++, cid, kind: c.role === 'resident' ? 'res' : c.role === 'facilitator' ? 'fac' : 'npc', x, y, home: { x, y }, dir: 0, fa: Math.PI / 2,
        anim: 0, moving: false, ctrl: 'ai', owner: null, mode: 'work', cd: {}, stunUntil: 0, powerUntil: 0, evilUntil: 0, fp: 0, ai: { s: 'idle', t: 0 }, ...extra };
      this.ents.set(e.id, e); return e;
    };
    const ch = [...this.chairs].sort(() => Math.random() - 0.5);
    let ci = 0;
    for (const cid of [...PLAYABLE, 'batman']) { const c = ch[ci++]; add(cid, c.x, c.y); }
    add('god', 21.5, 7.6); add('wgj', 20.5, 14.5); add('labaddie', 12.5, 19.5);
    add('deadwife', 22.5, 37.5); add('potato', 18.5, 39.5);
    add('coffeegirl', 19.5, 20.5, { fixed: true }); add('sugarjeff', 18.5, 17.5, { fixed: true });
    add('seedguy', 35.5, 3.5);
    for (const cid of ['baldcap', 'dogmom', 'paperbros', 'chickenmag', 'plasticgirl', 'back2work']) add(cid, rnd(26, 34), rnd(12, 20), { visitor: true });
    { const ceo = [...this.ents.values()].find((x) => x.cid === 'baldcap'); add('assistant', ceo.x + 1, ceo.y, { follow: ceo.id, off: [1, 0.2] }); }
    const leader = add('womanold', 20.5, 40.5, { visitor: true });
    add('womanyoung', 21.5, 40.5, { follow: leader.id, off: [1, 0] }); add('womanold', 20.5, 41.3, { follow: leader.id, off: [0, 0.9] }); add('womanyoung', 21.5, 41.3, { follow: leader.id, off: [1, 0.9] });
    const t1 = add('theater1', 22.5, 50.5, { visitor: true }); add('theater2', 23.5, 50.5, { follow: t1.id, off: [1, 0] });
    for (let i = 0; i < 12; i++) { const c = ch[ci++]; if (!c) break; add(pick(['staffA', 'staffB', 'staffC', 'staffD']), c.x, c.y, { homeChair: c, startup: pick(STARTUPS) }); }
    for (const e of this.ents.values()) { this.resetEntity(e); e.visitorClient = !e.follow && (!!MANDATORS[e.cid] || e.cid === 'theater1'); }
    this.caterpillar = null;
  }

  resetEntity(e) {
    Object.assign(e, { hideSpot: null, talkUntil: 0, charge: 0, inMg: null, mgSaved: new Set(), awayUntil: 0, susUntil: 0, incarnateUntil: 0, exposedUntil: 0, stunUntil: 0, powerUntil: 0, evilUntil: 0, jail: null, shadowUntil: 0, hidden: false, tiny: 0, brazenUntil: 0, mode: 'work', ai: { s: 'idle', t: 0 }, prog: null, cd: {} });
    if (e.kind === 'npc' && !e.fixed && !['deadwife', 'potato', 'seedguy'].includes(e.cid)) {
      e.alleg = CHARS[e.cid].client ? 'snitch' : pick(['ally', 'ally', 'snitch', 'neutral', 'neutral']);
      if (e.cid.startsWith('woman') || e.cid.startsWith('theater')) e.alleg = pick(['neutral', 'snitch', 'ally']);
    }
    e.activeFor = null; e.revealed = new Set();
  }

  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    const pair = new WebSocketPair(); const [client, server] = Object.values(pair);
    server.accept();
    this.roomName = this.roomName || new URL(request.url).searchParams.get('room') || 'main';
    const cid = crypto.randomUUID().slice(0, 8);
    this.clients.set(cid, { ws: server, name: 'anon', eid: null, ready: false });
    if (!this.hostCid || !this.clients.has(this.hostCid)) this.hostCid = cid;
    server.addEventListener('message', (ev) => { try { this.onMsg(cid, JSON.parse(ev.data)); } catch (err) { console.log('msg err', err && err.stack); } });
    const drop = () => this.onLeave(cid);
    server.addEventListener('close', drop); server.addEventListener('error', drop);
    this.send(cid, { t: 'welcome', cid, layout: this.layout });
    this.sendRoster();
    if (!this.timer) { this.last = Date.now(); this.timer = setInterval(() => this.step(), TICK_MS); }
    return new Response(null, { status: 101, webSocket: client });
  }

  onLeave(cid) {
    const c = this.clients.get(cid); if (!c) return;
    if (c.eid) { const e = this.ents.get(c.eid); if (e) { e.ctrl = 'ai'; e.owner = null; e.ai = { s: 'idle', t: 0 }; } }
    this.clients.delete(cid);
    if (this.hostCid === cid) { this.hostCid = this.clients.keys().next().value || null; if (this.hostCid) this.toast(`${this.clients.get(this.hostCid).name} is the host now.`); }
    for (const [, o] of this.clients) this.sendTo(o, { t: 'peerleft', cid });
    this.checkReady(); this.sendRoster();
    if (this.clients.size === 0 && this.timer) { clearInterval(this.timer); this.timer = null; this.reset(); }
  }

  send(cid, m) { const c = this.clients.get(cid); if (c) this.sendTo(c, m); }
  sendTo(c, m) { try { c.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch { } }
  broadcast(m) { const s = JSON.stringify(m); for (const c of this.clients.values()) this.sendTo(c, s); }
  ev(m) { this.events.push(m); }
  say(e, text, kind = 'say', range = 0) { this.ev({ k: 'say', id: e.id, text, kind, range }); }
  toast(text, kind = 'info', to = null) { this.ev({ k: 'toast', text, kind, to }); }

  sendRoster() {
    const players = [];
    for (const [cid, c] of this.clients) players.push({ cid, name: c.name, eid: c.eid, char: c.eid ? this.ents.get(c.eid)?.cid : null, ready: !!c.ready });
    this.broadcast({ t: 'roster', players, host: this.hostCid, autoRoll: this.autoRoll, rollAt: this.rollAt ? Math.max(0, Math.ceil(this.rollAt - this.now)) : 0, phase: this.phase, week: { day: this.week.day, meter: Math.round(this.phase === 'lobby' ? this.week.meter : this.meter), log: this.week.log, diff: this.week.diff, num: this.week.num || 1, level: this.week.level || 0, onboarding: !!this.week.onboarding, teams: this.week.pods, mand: this.week.mand } });
  }

  // ---------------------------------------------------------------- messages
  onMsg(cid, m) {
    const c = this.clients.get(cid); if (!c) return;
    const me = c.eid ? this.ents.get(c.eid) : null;
    switch (m.t) {
      case 'hello': c.name = String(m.name || 'anon').slice(0, 20); this.sendRoster(); break;
      case 'pick': {
        const e = [...this.ents.values()].find((x) => x.cid === m.char && CHARS[x.cid].playable);
        if (!e || e.ctrl === 'human') { this.send(cid, { t: 'err', text: 'Taken.' }); break; }
        if (me) { me.ctrl = 'ai'; me.owner = null; }
        e.ctrl = 'human'; e.owner = cid; e.ai = { s: 'idle', t: 0 }; c.eid = e.id; e.fp++;
        this.checkReady(); this.sendRoster(); break;
      }
      case 'unpick': if (me) { me.ctrl = 'ai'; me.owner = null; c.eid = null; this.checkReady(); this.sendRoster(); } break;
      case 'start': if (this.phase === 'lobby' && cid === this.hostCid) this.startDay(); break;
      case 'resetweek': if (cid === this.hostCid) this.resetWeek(); break;
      case 'ready': c.ready = !!m.v; this.checkReady(); this.sendRoster(); break;
      case 'autoroll': if (cid === this.hostCid) { this.autoRoll = !!m.v; this.toast(`Auto-start ${this.autoRoll ? 'ON: the day starts when everyone is ready' : 'OFF: the host starts the day'}.`); this.checkReady(); this.sendRoster(); } break;
      case 'nod': if (me) this.nod(me); break;
      case 'hide': if (me) this.hide(me); break;
      case 'unhide': if (me && me.hideSpot) this.unhide(me); break;
      case 'talk': if (me) me.talkUntil = this.now + 0.7; break;
      case 'rune': if (me) this.rune(me, String(m.k)); break;
      case 'clap': if (me && this.checkin && this.checkin.clapAt && !this.checkin.claps.has(me.id)) { this.checkin.claps.set(me.id, Math.max(-2000, Math.min(2000, +m.off || 0))); this.say(me, '*CLAP*'); } break;
      case 'tb': if (me && this.checkin && this.checkin.tbUntil) this.checkin.tb.set(me.id, Math.max(0, Math.min(20, m.score | 0))); break;
      case 'difficulty': if (this.phase === 'lobby' && cid === this.hostCid && DIFFICULTY[m.v]) { this.week.diff = m.v; this.saveWeek(); this.toast(`Difficulty: ${DIFFICULTY[m.v].label} (${DIFFICULTY[m.v].blurb})`); this.sendRoster(); } break;
      case 'in': if (me && me.ctrl === 'human') this.onInput(me, m); break;
      case 'power': if (me) { if (m.k === 'G') this.useSpecial(me, m.ax); else this.usePower(me, m.k, m.ax, m.ay); } break;
      case 'mg': if (me) this.onMg(me, m); break;
      case 'whisper': if (me) this.whisper(me); break;
      case 'chat': if (me) this.chat(me, String(m.text || '').slice(0, 140)); break;
      case 'answer': if (me && me.jail && me.jail.q) this.answer(me, m.i); break;
      case 'debug': if (String(this.roomName).startsWith('dev')) this.debug(me, m); break;
      case 'rtc': { const o = this.clients.get(m.to); if (o) this.sendTo(o, { t: 'rtc', from: cid, data: m.data }); break; }
    }
  }

  onInput(e, m) {
    const locked = this.isLocked(e);
    if (typeof m.x === 'number' && typeof m.y === 'number' && !locked && m.fp === e.fp) {
      const d = Math.hypot(m.x - e.x, m.y - e.y);
      if (d < 3 && !blocked(this.grid, m.x, m.y, 0.2)) { e.x = m.x; e.y = m.y; }
      else if (d >= 3) e.fp++;
    }
    e.dir = (m.dir | 0) & 3; e.moving = !!m.moving && !locked;
    e.hold = !!m.hold; e.aim = typeof m.aim === 'number' ? m.aim : null;
  }

  isLocked(e) { return !!this.wrath || this.now < e.stunUntil || !!e.jail || e.hidden || ((this.workshop || this.flap || this.onboard || this.checkin || this.now < this.alarmUntil) && e.kind === 'res' && !e.jail); }

  debug(me, m) {
    if (m.cmd === 'meter') this.meter = +m.v;
    if (m.cmd === 'day') this.day = +m.v;
    if (m.cmd === 'jail' && me) this.jail(me, 20, 'fishbowl');
    if (m.cmd === 'oneonone' && me) this.jail(me, 10, 'quiet');
    if (m.cmd === 'workshop') this.startWorkshop();
    if (m.cmd === 'tp' && me) this.teleport(me, +m.x, +m.y);
    if (m.cmd === 'cat') this.releaseCaterpillar();
    if (m.cmd === 'fac') { const f = this.byCid(m.cid || 'labaddie'); this.teleport(f, +m.x, +m.y); f.ai = { s: 'idle', t: this.now + 1 }; }
    if (m.cmd === 'wrath') this.bumpStress(100);
    if (m.cmd === 'godcoffee') { const g = this.byCid('god'); if (g.ai.s === 'desk') g.ai.t = 0; }
    if (m.cmd === 'charge' && me) me.charge = 100;
    if (m.cmd === 'wd') { this.week.day = +m.v; this.sendRoster(); }
    if (m.cmd === 'stress') { this.stress = +m.v; this.lastStressL = stressLevel(this.stress); }
    if (m.cmd === 'loseweek') { this.week.day = WEEK_DAYS; this.endDay(false, true); }
    if (m.cmd === 'friday') { this.week.day = WEEK_DAYS; this.day = DAY_SECONDS * FLAP_AT - 3; }
    if (m.cmd === 'stats') for (const e of this.ents.values()) if (e.kind === 'res') { this.stat(e, 'tasks', (Math.random() * 9) | 0); this.stat(e, 'evil', Math.random() * 8); this.stat(e, 'fishbowl', (Math.random() * 4) | 0); this.stat(e, 'dishes', (Math.random() * 6) | 0); this.stat(e, 'workSec', (Math.random() * 300) | 0); this.stat(e, 'spotted', (Math.random() * 5) | 0); }
  }

  // The AI coworkers carry more of the week when fewer humans play: their evil tracks a daily quota
  // (solo ~15% of the meter per day, shrinking as more people join). Natural AI evil counts toward it; the rest trickles in.
  aiTopUp(dt) {
    const humans = [...this.clients.values()].filter((c) => c.eid).length;
    const quota = AI_QUOTA[Math.min(AI_QUOTA.length - 1, humans)] * this.D.gain;
    const freeAI = [...this.ents.values()].filter((e) => e.kind === 'res' && e.ctrl === 'ai' && !e.jail).length;
    if (!quota || !freeAI) return;
    const target = quota * (this.day / DAY_SECONDS), deficit = target - (this.aiDay || 0);
    if (deficit <= 0) return;
    const g = Math.min(deficit, dt * quota / DAY_SECONDS * 2.5);
    this.meter += g; this.aiDay = (this.aiDay || 0) + g;
  }

  // everyone who picked a character is ready + auto-start on -> 4s countdown
  checkReady() {
    const players = [...this.clients.values()].filter((c) => c.eid);
    const all = players.length > 0 && players.every((c) => c.ready);
    if (this.phase === 'lobby' && this.autoRoll && all) { if (!this.rollAt) { this.rollAt = this.now + 4; this.toast('Everyone is ready. The day starts in 4...', 'good'); } }
    else this.rollAt = 0;
  }

  // ---------------------------------------------------------------- phases
  startDay() {
    this.reset();
    this.rollAt = 0; for (const c of this.clients.values()) c.ready = false;
    this.phase = 'briefing'; this.day = 0;
    this.week.pods.forEach((_, ti) => { this.newTask(ti); this.newTask(ti); });
    this.seatPods();
    const monday = this.week.day === 1;
    const host = this.byCid(pick(['wgj', 'labaddie', 'god']));
    this.teleport(host, 12.5, 43.6); host.dir = 0; host.ai = { s: 'hold', t: this.now + 999 };
    this.week.mand.forEach((cid, i) => { const m = this.byCid(cid); if (m && (monday || this.week.day === WEEK_DAYS)) this.clientArrive(m, monday ? { x: 5.5 + i * 3, y: 45 } : { x: 19.5 + i * 3, y: 47.5 }, monday ? 'hold' : 'stay'); });
    this.checkin = { monday, host: host.id, step: 0, t0: this.now, next: this.now + 2.5, claps: new Map(), round: 0, tb: new Map(), bump: 0 };
    this.phaseUntil = this.now + (monday ? 62 : 13);
    this.toast(`${DAY_LONG[this.week.day - 1].toUpperCase()} (day ${this.week.day}/${WEEK_DAYS}). ${monday ? 'MONDAY KICKOFF: new teams, quick team building, then meet your mandator.' : this.week.day === 4 ? 'Morning check-in. THURSDAY = PITCH PREP: tomorrow every team pitches to its mandator.' : this.week.day === WEEK_DAYS ? 'Morning check-in. PITCH DAY.' : 'Morning check-in with your team.'} Evil meter at ${Math.floor(this.meter)}%.${this.week.day === WEEK_DAYS ? ' FRIDAY. LAST CHANCE TO FREE ROCKY BRO.' : ''}`, 'big');
    this.ev({ k: 'phase', phase: 'briefing', layout: this.layout });
    this.ev({ k: 'checkin', on: true, monday, pods: this.week.pods });
    this.sendRoster();
  }

  // everyone sits with their weekly pod around a table in the briefing room
  seatPods() {
    const tables = TABLE_LAYOUTS[this.layout].tables;
    const used = new Set(); const seatsFor = (tb) => {
      const [tx, ty, w, h] = tb, out = [];
      for (let y = ty - 1; y <= ty + h; y++) for (let x = tx - 1; x <= tx + w; x++) {
        const edge = y === ty - 1 || y === ty + h || x === tx - 1 || x === tx + w; const corner = (x === tx - 1 || x === tx + w) && (y === ty - 1 || y === ty + h);
        if (edge && !corner && !blocked(this.grid, x + 0.5, y + 0.5) && !used.has(x + ',' + y)) out.push({ x: x + 0.5, y: y + 0.5, k: x + ',' + y, face: y === ty - 1 ? 0 : y === ty + h ? 3 : x === tx - 1 ? 2 : 1 });
      }
      return out;
    };
    let ti = 0; const spare = this.briefingSpots();
    for (const pod of this.week.pods) {
      let seats = [];
      while (seats.length < pod.length && ti < tables.length * 3) { seats = seats.concat(seatsFor(tables[ti % tables.length])); if (seats.length < pod.length) ti++; }
      ti++;
      pod.forEach((cid, i) => { const e = this.byCid(cid); if (!e) return; const st = seats[i] || spare.shift(); if (seats[i]) used.add(st.k); this.teleport(e, st.x, st.y); e.dir = st.face ?? 3; e.hold = false; this.closeMg(e); });
    }
  }

  podOf(cid) { return this.week.pods.findIndex((p) => p.includes(cid)); }

  updateCheckin() {
    const c = this.checkin; const host = this.ents.get(c.host);
    for (const e of this.ents.values()) if (e.kind === 'res') { e.moving = false; }
    if (!c.monday) {
      if (c.step === 0 && this.now > c.next) { this.say(host, pick(["Good morning, leaders! Quick check-in: how is everyone SHOWING UP today?", 'Check-in time! One word for your energy. Go.', "Let's hold space for a quick check-in."]), 'shout'); c.step = 1; c.next = this.now + 5; }
      else if (c.step === 1 && this.now > c.next) { for (const e of this.ents.values()) if (e.kind === 'res' && e.ctrl === 'ai' && Math.random() < 0.5) this.say(e, e.cid === 'bolo' ? '.' : pick(['Grounded.', 'Aligned.', 'Caffeinated.', 'Evil. I mean, fine.', 'Present.'])); c.step = 2; c.next = this.now + 4; }
      else if (c.step === 2 && this.now > c.next) { this.say(host, 'Love that. Go be leaders.'); host.ai = { s: 'investigate', to: { x: 12.5, y: 40.5 }, path: null, t: this.now + 10 }; c.step = 3; }
      return;
    }
    // MONDAY: kickoff. 1) one quick team-building game (sync clap x3 with your new team)  2) the mandators reveal themselves
    if (c.step === 0 && this.now > c.next) { this.say(host, "Welcome to the week! New teams. Quick team building: the SYNC CLAP. Everyone on your team claps at EXACTLY the same time.", 'shout'); c.step = 1; c.next = this.now + 5; }
    else if (c.step === 1 && this.now > c.next) {
      if (c.round >= 3) { c.step = 2; c.next = this.now + 2; return; }
      c.round++; c.claps = new Map(); c.clapAt = this.now + 3;
      this.ev({ k: 'clapcue', in: 3000, round: c.round });
      for (const e of this.ents.values()) if (e.kind === 'res' && e.ctrl === 'ai') { const off = (Math.random() + Math.random() - 1) * (e.cid === 'jeffonica' ? 400 : 160); c.claps.set(e.id, off); this.pending.push({ at: c.clapAt + off / 1000, fn: () => this.say(e, '*CLAP*') }); }
      this.pending.push({ at: c.clapAt, fn: () => this.ev({ k: 'fx', fx: 'applause', x: 8.5, y: 52 }) });
      this.pending.push({ at: c.clapAt + 1.3, fn: () => { if (this.checkin) { this.scoreClap(); this.checkin.scored = this.checkin.round; } } });
      c.next = this.now + 5;
    }
    else if (c.step === 2 && this.now > c.next) {   // the mandators walk in and pitch themselves to their team
      this.say(host, "And now... meet your MANDATORS for the week!", 'shout');
      c.mand = this.week.mand.map((cid, i) => { const m = this.byCid(cid); if (m) { if (dist(m, { x: 5.5 + i * 3, y: 45 }) > 1) { m.hidden = false; this.teleport(m, 5.5 + i * 3, 45); } m.dir = 0; m.ai = { s: 'hold', t: this.now + 999 }; } return m ? m.id : null; });
      this.ev({ k: 'mandators', teams: this.week.pods, mand: this.week.mand });
      c.step = 3; c.mi = 0; c.next = this.now + 2.5;
    }
    else if (c.step === 3 && this.now > c.next) {
      if (c.mi < this.week.mand.length) {
        const cid = this.week.mand[c.mi], m = this.byCid(cid);
        if (m) this.say(m, MANDATORS[cid].line, 'shout');
        this.ev({ k: 'mandator', i: c.mi, cid, team: this.week.pods[c.mi] });
        c.mi++; c.next = this.now + 5.5;
      } else {
        this.say(host, 'Beautiful. Go forth and serve your mandator.');
        for (const id of c.mand) { const m = this.ents.get(id); if (m) { this.say(m, pick(['Ciao.', 'Make me proud. Or rich.', 'See you Friday.', 'Bye bye.']), 'say'); this.clientLeave(m); } }
        host.ai = { s: 'investigate', to: { x: 12.5, y: 40.5 }, path: null, t: this.now + 10 };
        c.step = 4; this.phaseUntil = Math.min(this.phaseUntil, this.now + 2);
      }
    }
  }

  scoreClap() {
    const c = this.checkin; let msgs = [];
    this.week.pods.forEach((pod, i) => {
      const offs = []; let lazy = 0;
      for (const cid of pod) { const e = this.byCid(cid); if (c.claps.has(e.id)) offs.push(c.claps.get(e.id)); else if (e.ctrl === 'human') lazy++; }
      const spread = offs.length ? Math.max(...offs) - Math.min(...offs) : 9999;
      const grade = lazy ? 'someone didn\'t clap' : spread < 120 ? 'PERFECT' : spread < 300 ? 'okay' : 'chaos';
      c.bump += lazy * 6 + (grade === 'chaos' ? 3 : 0);
      msgs.push(`Pod ${i + 1}: ${grade}`);
    });
    this.toast(`CLAP ${c.round}: ${msgs.join(' · ')}`, 'info');
  }
  briefingSpots() {
    const out = []; const a = AREAS.briefing;
    for (let y = a[1] + 2; y <= a[3]; y++) for (let x = a[0]; x <= a[2]; x++) if (!blocked(this.grid, x + 0.5, y + 0.5)) out.push({ x: x + 0.5, y: y + 0.5 });
    return out.sort(() => Math.random() - 0.5);
  }

  teleport(e, x, y) { e.x = x; e.y = y; e.fp++; e.ai.path = null; }

  newTask(team) {
    if (team == null || !this.week.mand || !this.week.mand[team]) return;
    const company = MANDATORS[this.week.mand[team]].company;
    const mine = TASKS.filter((t) => t.client === company || t.any); if (!mine.length) return;
    const active = new Set(this.tasks.filter((t) => t.team === team).map((t) => t.def.id));
    const def = pick(mine.filter((t) => !active.has(t.id))) || pick(mine);
    const sts = this.stations.filter((s) => s.type === def.st && !this.tasks.some((t) => t.st === s));
    const st = pick(sts); if (!st) return;
    this.tasks.push({ n: ++this.taskSeq, def, st, prog: 0, team, client: company }); this.tasksDirty = true;
  }

  // ---------------------------------------------------------------- main loop
  step() {
    const t = Date.now(); let dt = Math.min(0.1, (t - this.last) / 1000); this.last = t;
    this.now += dt; this.tick++;
    try { this.update(dt); } catch (err) { console.log('update err', err && err.stack); }
    if (this.tick % SNAP_EVERY === 0) this.snapshot();
  }

  update(dt) {
    if (this.phase === 'briefing' && this.checkin) this.updateCheckin();
    if (this.phase === 'briefing' && this.now > this.phaseUntil) {
      const mon = this.checkin && this.checkin.monday;
      this.checkin = null; this.ev({ k: 'checkin', on: false });
      for (const e of this.ents.values()) if (e.kind === 'fac' && e.ai.s === 'hold') e.ai = { s: 'idle', t: 0 };
      if (mon) this.day = DAY_SECONDS / 8;   // the team-building hour is gone
      this.phase = 'work'; this.ev({ k: 'phase', phase: 'work' });
      if (this.week.day === 1 && this.week.onboarding) this.startOnboarding();
      else this.toast(`${DAY_LONG[this.week.day - 1]}, 9:00am. Look busy.`, 'big');
      this.sendRoster();
    }
    if (this.phase === 'work' || this.phase === 'finale') {
      this.day += dt * (this.onboard ? ONBOARD_SPEED : 1);
      if (this.onboard) this.updateOnboarding();
      if (this.week.day >= WEEK_DAYS && this.day >= DAY_SECONDS * FLAP_AT && !this.flap && !this.result) this.startFlap();
      if (this.day >= DAY_SECONDS && !this.result) this.endDay(false);
      if (this.wrath) { this.updateWrath(dt); return; }
      if (this.phase === 'work') this.aiTopUp(dt);
      this.updateHiding();
    }
    if (this.phase === 'end' && this.now > this.phaseUntil) { this.reset(); this.ev({ k: 'phase', phase: 'lobby', layout: this.layout }); this.checkReady(); this.sendRoster(); }
    if (this.phase === 'lobby' && this.rollAt && this.now > this.rollAt) this.startDay();
    // scheduled things
    for (let i = this.pending.length - 1; i >= 0; i--) if (this.now >= this.pending[i].at) { const p = this.pending.splice(i, 1)[0]; try { p.fn(); } catch (err) { console.log(err && err.stack); } }
    this.smokes = this.smokes.filter((s) => s.until > this.now);
    if (this.phase === 'work' && !this.flap && !this.onboard) this.events_work(dt);
    if (this.workshop) this.updateWorkshop(dt);
    if (this.flap) this.updateFlap();
    if (this.phase === 'work' || this.phase === 'finale') this.updateStress(dt);
    for (const e of this.ents.values()) this.updateEntity(e, dt);
    this.updateProjectiles(dt);
    if (this.tick % 2 === 0 && (this.phase === 'work' || this.phase === 'finale')) this.detect();
    if (this.caterpillar) this.updateCaterpillar(dt);
    if (this.tick % 40 === 0 && (this.phase === 'work' || this.phase === 'finale')) this.susterTips();
    if (this.phase === 'finale') { this.updateFinale(dt); this.updateTeamRitual(dt); }
  }

  events_work(dt) {
    if (this.workshopsLeft > 0 && this.day > this.nextWorkshop && !this.workshop) this.startWorkshop();
    if (this.day > this.nextOneOnOne && !this.workshop) { this.nextOneOnOne = this.day + rnd(100, 150); this.randomOneOnOne(); }
    if (this.day > this.nextDishCheck) {
      this.nextDishCheck = this.day + 20;
      if (this.dishes > 0 && Math.random() < Math.min(0.8, this.dishes * 0.05)) {
        const f = this.nearestFac({ x: 20.5, y: 23.5 });
        if (f) { this.investigate(f, { x: 19.5, y: 23.5 }); this.say(f, pick(["Whose dishes are these?!", "Let's set some NORMS about the sink.", 'The sink is a SHARED space.'])); }
      }
    }
    if (this.meter >= 50 && !this.caterpillar) this.releaseCaterpillar();
    if (this.meter >= METER_GOAL && this.phase === 'work') this.startFinale();
  }

  // ---------------------------------------------------------------- entities
  updateEntity(e, dt) {
    if (e.hidden) return;
    const stunned = this.now < e.stunUntil;
    if (e.tiny && this.now > e.tiny) e.tiny = 0;
    if (e.jail) this.updateJail(e);
    // evil mode
    let evil = false;
    if (e.kind === 'res' && !stunned && !e.jail && !this.workshop) {
      if (e.hold && e.ctrl === 'ai') evil = this.doTask(e, dt) || evil;
      if (this.now < e.evilUntil) evil = true;
    }
    if (e.ctrl === 'human' && e.inMg) {
      const g = e.inMg, far = g.st && Math.hypot(e.x - (g.st.sx ?? g.st.x), e.y - (g.st.sy ?? g.st.y)) > 2.3;
      if (stunned || e.jail || e.hidden || far || (this.workshop && g.kind !== 'notes') || (!this.workshop && g.kind === 'notes')) { this.closeMg(e); }
      else if (g.kind !== 'notes') evil = true;
      else if (this.now - (e.lastTick || 0) < 0.4) evil = true;
    }
    if (this.workshop && e.kind === 'res' && e.ctrl === 'ai' && !e.jail && e.hold) { evil = true; { const g = dt * (e.ctrl === 'ai' ? GAIN.workshopAI : GAIN.workshop) * (EVIL_MULT[e.cid] || 1) * this.D.gain; this.meter += g; this.stat(e, 'evil', g); } }
    e.mode = evil ? 'evil' : 'work';
    if (this.phase === 'work' && e.kind === 'res' && this.tick % 20 === 0) { if (evil) this.stat(e, 'evilSec'); else if (e.seated) this.stat(e, 'workSec'); }
    if (!evil) e.prog = null;
    if (e.ctrl === 'ai' && !stunned && !e.jail) this.ai(e, dt);
    // anim
    const onChair = this.chairs.some((c) => Math.abs(c.x - e.x) < 0.45 && Math.abs(c.y - e.y) < 0.45);
    e.anim = this.now < e.powerUntil ? ANIM.power : evil ? ANIM.evil : e.moving ? ANIM.walk : onChair ? ANIM.work : (e.kind === 'npc' && e.ai.s === 'sit') ? ANIM.work : ANIM.idle;
    e.seated = onChair && !e.moving && !evil;
  }

  doTask(e, dt) {
    const mult = (EVIL_MULT[e.cid] || 1) * (e.ctrl === 'ai' ? GAIN.aiMult : 1) * (this.docBuff(e) ? 1.5 : 1);
    if (this.phase === 'finale') {
      for (let i = 0; i < 3; i++) if (this.ritual[i] < 8 && Math.hypot(e.x - RITUAL[i].x, e.y - RITUAL[i].y) < 1.0) {
        this.ritual[i] = Math.min(8, this.ritual[i] + dt * mult); e.prog = { n: -1 - i, p: this.ritual[i] / 8 };
        return true;   // AI just crowds the cage; only players can free Rocky Bro
      }
    }
    if (this.phase !== 'work' && this.phase !== 'finale') return false;
    // nearest active task station within reach
    let best = null, bd = 1.35;
    for (const t of this.tasks) { if (t.team !== this.teamOf(e.cid)) continue; const d = Math.hypot(e.x - t.st.x, e.y - t.st.y); if (d < bd) { bd = d; best = t; } }
    if (!best) {
      // dishes: any sink
      for (const s of this.stations) if (s.type === 'S' && Math.hypot(e.x - s.x, e.y - s.y) < 1.35) {
        e.dishProg = (e.dishProg || 0) + dt * mult; e.prog = { n: 0, p: e.dishProg / DISH.dur };
        if (e.dishProg >= DISH.dur) { e.dishProg = 0; this.addDish(e); }
        return true;
      }
      return false;
    }
    best.prog += dt * mult; e.prog = { n: best.n, p: best.prog / best.def.dur };
    if (best.prog >= best.def.dur) this.completeTask(e, best);
    return true;
  }

  completeTask(e, t) {
    this.tasks = this.tasks.filter((x) => x !== t); this.tasksDirty = true;
    const vaMult = this.now < (e.incarnateUntil || 0) ? 3 : (EVIL_MULT[e.cid] && EVIL_MULT[e.cid] < 1 ? EVIL_MULT[e.cid] : 1);
    const smoke = this.smokes.some((z) => z.bonus && dist(z, e) < z.r) ? 1.5 : 1;
    const gain = Math.round(t.def.gain * GAIN.task * vaMult * smoke * (e.ctrl === 'ai' ? 0.6 : 1) * this.D.gain * 100) / 100;
    this.meter += gain; this.stat(e, 'evil', gain); this.stat(e, 'tasks');
    if (e.ctrl === 'human') e.charge = Math.min(100, (e.charge || 0) + CHARGE.task);
    for (const o of this.ents.values()) if (o.mgSaved) o.mgSaved.delete(t.n);
    this.toast(`${CHARS[e.cid].name}: ${t.def.text} ✔ (+${gain.toFixed(1)}%)`, 'task');
    this.ev({ k: 'fx', fx: 'done', x: t.st.x, y: t.st.y });
    if (t.def.special === 'seed') { this.seedSabotagedUntil = this.now + 75; const sg = this.byCid('seedguy'); if (sg) { this.say(sg, 'MY SEEDS!!'); sg.stunUntil = this.now + 6; } }
    if (t.def.noisy) { const f = this.nearestFac(t.st); if (f) { this.investigate(f, t.st); this.say(f, 'Is someone microwaving FISH?'); } }
    if (t.def.id === 'stapler') { const g = this.byCid('god'); if (g) this.say(g, 'Who touched my stapler.'); }
    this.pending.push({ at: this.now + rnd(2, 6), fn: () => this.newTask(t.team) });
  }

  docBuff(e) {
    for (const o of this.ents.values()) if (o.cid === 'doc' && this.now < o.powerUntil && dist(o, e) < 3) return true;
    return false;
  }

  byCid(cid) { for (const e of this.ents.values()) if (e.cid === cid) return e; return null; }
  nearestFac(p, exclude = null) {
    let best = null, bd = 1e9;
    for (const e of this.ents.values()) if (e.kind === 'fac' && e.cid !== 'god' && e !== exclude && this.now > e.stunUntil && e.ai.s !== 'hr') { const d = dist(e, p); if (d < bd) { bd = d; best = e; } }
    return best;
  }


  // ---------------------------------------------------------------- minigames (all human evil happens here)
  onMg(e, m) {
    const deny = (why) => { if (e.owner) this.send(e.owner, { t: 'mgdeny', why }); };
    if (m.ev === 'open') {
      if (e.jail || e.hidden || this.now < e.stunUntil) return deny('busy');
      if (m.kind === 'notes') { if (!this.workshop) return deny('no workshop'); e.inMg = { kind: 'notes', mg: 'notes', t0: this.now }; return; }
      if (this.isLocked(e)) return deny('locked');
      if (m.kind === 'task') {
        const t = this.tasks.find((x) => x.n === m.n);
        if (!t || Math.hypot(e.x - t.st.sx, e.y - t.st.sy) > 1.9) return deny('too far');
        if (t.team !== this.teamOf(e.cid)) return deny('not your team');
        if (this.isBroken(t.st)) return deny('broken');
        e.inMg = { kind: 'task', n: t.n, mg: t.def.mg, st: t.st, t0: this.now }; return;
      }
      if (m.kind === 'dish') {
        const st = this.stations.find((q) => q.type === 'S' && Math.hypot(e.x - q.x, e.y - q.y) < 1.7);
        if (!st || (this.phase !== 'work' && this.phase !== 'finale')) return deny('no sink');
        e.inMg = { kind: 'dish', mg: 'dish', st, t0: this.now }; return;
      }
      if (m.kind === 'sab') {
        const S = SABOTAGE[m.type]; if (!S || (this.phase !== 'work' && this.phase !== 'finale')) return deny('no');
        const st = this.stations.find((q) => q.type === m.type && (S.tx == null || q.tx === S.tx) && Math.hypot(e.x - q.sx, e.y - q.sy) < 1.9);
        if (!st || this.isBroken(st)) return deny('broken');
        e.inMg = { kind: 'sab', mg: S.mg, st, t0: this.now }; return;
      }
      if (m.kind === 'ritual') {
        const i = m.i | 0; const r = RITUAL[i];
        if (this.phase !== 'finale' || !r || this.ritual[i] >= 8 || dist(e, r) > 1.5) return deny('no ritual');
        e.inMg = { kind: 'ritual', i, mg: 'ritual', st: { x: r.x, y: r.y }, t0: this.now }; return;
      }
      return;
    }
    const g = e.inMg;
    if (m.ev === 'close') { if (g && g.kind === 'task') e.mgSaved.add(g.n); e.inMg = null; return; }
    if (m.ev === 'progress') { if (g && g.kind === 'task') e.mgSaved.add(g.n); return; }
    if (m.ev === 'tick') {            // workshop notes: a keystroke under the table
      if (!this.workshop || !g || g.kind !== 'notes') return;
      e.lastTick = this.now;
      const w = this.workshop;
      if (w.facing && !w.caught.has(e.id) && e.cid !== 'suster' && this.now > this.boloUntil) { w.caught.add(e.id); const host = this.ents.get(w.host); this.say(host, `${CHARS[e.cid].name}? Under the table? Really?`, 'shout'); this.ev({ k: 'alert', id: host.id, target: e.id }); }
      return;
    }
    if (m.ev === 'note') {
      if (!this.workshop || !g || g.kind !== 'notes') return;
      const gain = GAIN.note * this.D.gain * (EVIL_MULT[e.cid] || 1); this.meter += gain; this.stat(e, 'evil', gain);
      e.charge = Math.min(100, (e.charge || 0) + 8);
      return;
    }
    if (m.ev === 'done') {
      if (!g) return;
      const def = MINIGAMES[g.mg] || { min: 0 };
      if (this.now - g.t0 < def.min * 0.35 && !(g.kind === 'task' && e.mgSaved.has(g.n))) { e.inMg = null; return; }  // too fast to be real
      e.inMg = null;
      if (g.kind === 'task') { const t = this.tasks.find((x) => x.n === g.n); if (t) this.completeTask(e, t); e.mgSaved.delete(g.n); }
      else if (g.kind === 'dish') this.addDish(e);
      else if (g.kind === 'sab') this.sabotage(e, g.st);
      else if (g.kind === 'ritual') { this.ritual[g.i] = 8; this.toast(`${CHARS[e.cid].name} completed a ritual circle (${this.ritual.filter((r) => r >= 8).length}/3).`, 'task'); if (this.ritual.every((r) => r >= 8)) this.endDay(true); }
    }
  }

  closeMg(e) { if (!e.inMg) return; if (e.inMg.kind === 'task') e.mgSaved.add(e.inMg.n); e.inMg = null; if (e.owner) this.send(e.owner, { t: 'mgclose' }); }

  addDish(e) {
    this.dishes++;
    const g = DISH.gain * (e.ctrl === 'ai' ? GAIN.dishAI : GAIN.dish) * this.D.gain; this.meter += g; this.stat(e, 'evil', g); this.stat(e, 'dishes');
    if (e.ctrl === 'human') e.charge = Math.min(100, (e.charge || 0) + CHARGE.dish);
    this.ev({ k: 'dish', n: this.dishes }); if (this.dishes % 5 === 0) this.toast(`The dish pile is ${this.dishes} dishes tall.`);
  }

  // a facilitator walking past a machine undoes any half-finished evil left there
  inspectSaved(f) {
    if (this.tick % 4) return;
    for (const r of this.ents.values()) {
      if (!r.mgSaved || !r.mgSaved.size || !r.owner) continue;
      for (const n of [...r.mgSaved]) {
        const t = this.tasks.find((x) => x.n === n); if (!t) { r.mgSaved.delete(n); continue; }
        if (r.inMg && r.inMg.n === n) continue;
        if (Math.hypot(f.x - t.st.sx, f.y - t.st.sy) < 1.4) {
          r.mgSaved.delete(n);
          this.send(r.owner, { t: 'mgreset', n, text: `${CHARS[f.cid].name} found your half-done evil (${t.def.text}) and undid it.` });
          if (Math.random() < 0.5) this.say(f, pick(["Who left this half-finished?", "Interesting. Very interesting.", "Let's tidy this up. For the team."]));
        }
      }
    }
  }

  isBroken(st) { const u = this.broken.get(`${st.tx},${st.ty}`); return !!u && u > this.now; }
  breakStation(st, secs = 60) { this.broken.set(`${st.tx},${st.ty}`, this.now + secs); this.ev({ k: 'fx', fx: 'boom', x: st.x, y: st.y }); }

  // ---------------------------------------------------------------- office sabotage (anyone, any team)
  sabotage(e, st) {
    if (this.isBroken(st)) return;
    const g = GAIN.sabotage * this.D.gain; this.meter += g; this.stat(e, 'evil', g); this.stat(e, 'sabotage');
    if (e.ctrl === 'human') e.charge = Math.min(100, (e.charge || 0) + 10);
    this.breakStation(st, 120);
    const lure = (n, line) => { const fs = [...this.ents.values()].filter((f) => f.kind === 'fac' && f.cid !== 'god' && f.ai.s !== 'hr' && f.ai.s !== 'chase' && !f.hidden).sort((a, b) => dist(a, st) - dist(b, st)).slice(0, n); fs.forEach((f, i) => { this.investigate(f, { x: st.sx, y: st.sy }); if (!i) this.say(f, line, 'shout'); }); };
    switch (st.type) {
      case 'C': this.noCoffeeUntil = this.now + 60; this.toast('Someone UNPLUGGED the coffee machine. The facilitators are... slower. (60s)', 'good'); break;
      case 'R': lure(2, 'WHO JAMMED THE COPIER.'); this.toast(`The copier is jammed. Facilitators are on their way to it. (+${g.toFixed(1)}%)`, 'good'); break;
      case 'M': lure(2, 'Is someone microwaving FISH?'); this.toast('Fish in the microwave. The whole floor smells. They are coming to sniff it out.', 'good'); break;
      case 'F': { const s2 = [...this.ents.values()].find((o) => o.homeChair && !o.hidden); if (s2) this.say(s2, 'WHO ATE MY LUNCH', 'shout'); this.toast(`Fridge labels swapped. Lunch chaos. (+${g.toFixed(1)}%)`, 'good'); break; }
      case 'w': this.toast(`The water cooler is salted. Hydration is a choice now. (+${g.toFixed(1)}%)`, 'good'); break;
      case 'G': { const god = this.byCid('god'); if (god) this.say(god, 'Who touched my stapler.', 'shout'); this.toast(`God's stapler is GONE. (+${g.toFixed(1)}%)`, 'good'); break; }
    }
    this.ev({ k: 'fx', fx: 'done', x: st.x, y: st.y });
  }

  // ---------------------------------------------------------------- office stress
  bumpStress(v) {
    if (this.now < this.boloUntil) { this.stressDebt += v * 1.5; return; }
    this.stress = Math.min(100, this.stress + v);
    const L = stressLevel(this.stress);
    if (L > this.lastStressL) {
      const msg = ['', 'Office stress: TENSE. They are looking around more.', 'Office stress: ON EDGE. Everyone is jumpy. God has left the desk.', 'CODE RED. They are sweeping the office and running fast. One more slip and God loses it.', 'MAX STRESS.'][L];
      if (L >= 4 && this.phase === 'work' && !this.wrath) { this.startWrath(); return; }
      this.toast(msg, 'warn'); this.ev({ k: 'stress', level: L });
    }
    this.lastStressL = L;
  }

  updateStress(dt) {
    if (this.now < this.boloUntil) return;
    if (this.stressDebt > 0) { const d = this.stressDebt; this.stressDebt = 0; this.bumpStress(d); }
    this.stress = Math.max(0, this.stress - dt * STRESS_DECAY);
    const L = stressLevel(this.stress); if (L < this.lastStressL) this.lastStressL = L;
    if (this.alarmEndsAt && this.now > this.alarmEndsAt) { this.alarmEndsAt = 0; this.fireAlarm(); }
  }

  fireAlarm() {
    this.toast('FIRE ALARM. Everyone evacuates to the briefing room. (15s)', 'big'); this.ev({ k: 'fx', fx: 'alarm' });
    const spots = this.briefingSpots();
    for (const e of this.ents.values()) if (e.kind === 'res' && !e.jail && !e.hidden) { const s = spots.shift(); this.teleport(e, s.x, s.y); this.closeMg(e); }
    this.alarmUntil = this.now + 15;
  }

  // ---------------------------------------------------------------- charged specials (players only)
  useSpecial(e, ax) {
    if (e.ctrl !== 'human' || !SPECIALS[e.cid] || (e.charge || 0) < 100) return;
    if (e.jail || e.hidden || this.now < e.stunUntil || (this.phase !== 'work' && this.phase !== 'finale') || this.flap || this.workshop) return;
    e.charge = 0; this.stat(e, 'powers'); this.closeMg(e);
    { const g = GAIN.special * this.D.gain; this.meter += g; this.stat(e, 'evil', g); if (e.owner) this.send(e.owner, { t: 'toast', text: `${SPECIALS[e.cid]}: +${Math.round(g * 10) / 10}% evil`, kind: 'good' }); }
    const bolo = this.now < this.boloUntil;
    const [vx, vy] = typeof ax === 'number' ? [Math.cos(ax), Math.sin(ax)] : DIR_VEC[e.dir];
    const name = SPECIALS[e.cid];
    this.ev({ k: 'special', id: e.id, cid: e.cid, name });
    const facs = () => [...this.ents.values()].filter((o) => o.kind === 'fac' && !o.hidden);
    const stationAhead = (range) => { let best = null, bd = 1e9; for (const st of this.stations) { const dx = st.x - e.x, dy = st.y - e.y, d = Math.hypot(dx, dy); if (d < range && (dx * vx + dy * vy) / (d || 1) > 0.3 && d < bd) { bd = d; best = st; } } return best; };
    switch (e.cid) {
      case 'bolo': {
        this.boloUntil = this.now + 6; e.powerUntil = this.boloUntil;
        for (const o of this.ents.values()) if (o.kind !== 'res') o.stunUntil = Math.max(o.stunUntil, this.boloUntil);
        if (this.caterpillar) this.caterpillar.stunUntil = Math.max(this.caterpillar.stunUntil, this.boloUntil);
        this.ev({ k: 'bolo', dur: 6 }); this.say(e, '.', 'shout'); this.stressDebt += 10;
        break;
      }
      case 'jackie': {
        e.powerUntil = this.now + 2.6; this.say(e, 'BLEAAAAAST', 'shout');
        this.pending.push({ at: this.now + 2.2, fn: () => {
          this.ev({ k: 'fx', fx: 'boom', x: e.x, y: e.y, big: 1 }); this.stunAround(e, 3.2, 5);
          let n = 0; for (const st of this.stations) if (dist(st, e) < 3 && 'dRCMVwH'.includes(st.type) && !this.isBroken(st)) { this.breakStation(st); n++; }
          const g = n * 1.2 * GAIN.task * 4 * this.D.gain; this.meter += g; this.stat(e, 'evil', g);
          this.toast(`BLEAST: ${n} machines destroyed (+${g.toFixed(1)}%)`, 'task');
          if (this.now < this.boloUntil) { e.hidden = true; this.pending.push({ at: this.now + 2, fn: () => { e.hidden = false; this.teleport(e, e.x, e.y); } }); }
          else this.jail(e, 25);
          this.bumpStress(25);
        } });
        break;
      }
      case 'rager': {
        const st = stationAhead(2.2);
        e.powerUntil = this.now + 4; this.say(e, 'LEMON HEADBUTT!!!', 'shout');
        if (st && !this.isBroken(st)) {
          this.breakStation(st); const g = 3 * GAIN.task * 4 * this.D.gain; this.meter += g; this.stat(e, 'evil', g);
          this.toast(`Rager headbutted the ${({ d: 'computer', R: 'printer', C: 'coffee machine', M: 'microwave', V: 'screen', w: 'water cooler', H: 'whiteboard', F: 'fridge', B: 'shelf', S: 'sink', G: "GOD'S DESK", e: 'seed tray' })[st.type] || 'thing'} (+${g.toFixed(1)}%)`, 'task');
          if (!bolo) for (const f of facs().sort((p, q) => dist(p, st) - dist(q, st)).slice(0, 2)) { this.investigate(f, { x: st.sx, y: st.sy }); this.say(f, 'WHO BROKE THE ' + (({ d: 'COMPUTER', R: 'PRINTER', C: 'COFFEE MACHINE' })[st.type] || 'THING') + '?!', 'shout'); }
        }
        this.bumpStress(15);
        break;
      }
      case 'doc': {
        const f = facs().filter((o) => dist(o, e) < 9).sort((p, q) => dist(p, e) - dist(q, e))[0];
        this.say(e, 'Doctor\'s note. You need rest.', 'shout');
        if (f) { this.say(f, '...I do feel faint, actually.'); f.awayUntil = this.now + 60; f.ai = { s: 'idle', t: 0 }; this.toast(`Doctor's note: ${CHARS[f.cid].name} went home sick for 60s.`, 'good'); }
        this.bumpStress(12);
        break;
      }
      case 'papa': {
        e.powerUntil = this.now + 2; this.ev({ k: 'fx', fx: 'aura', x: e.x, y: e.y });
        for (const o of this.ents.values()) if ((o.kind === 'npc' || o.kind === 'fac') && !o.fixed && !o.hidden) { o.stunUntil = Math.max(o.stunUntil, this.now + 8); this.say(o, '*salutes*'); }
        this.toast('ALL-HANDS SALUTE. The whole office stands at attention for 8s.', 'good');
        this.pending.push({ at: this.now + 8, fn: () => { const f = this.nearestFac(e); if (f) { e.shadowUntil = this.now + 30; f.ai = { s: 'shadow', target: e.id, until: this.now + 30 }; this.say(f, 'Papa. I will be... near you. For a while.'); } } });
        this.bumpStress(15);
        break;
      }
      case 'mama': {
        e.powerUntil = this.now + 2; this.say(e, 'MAMA NEEDS HER BELMONTS. ALL OF THEM.', 'shout');
        this.smokes.push({ x: e.x, y: e.y, r: 5, until: this.now + 20, bonus: true }); this.ev({ k: 'fx', fx: 'smoke', x: e.x, y: e.y, r: 5, dur: 20 });
        if (!bolo) this.alarmEndsAt = this.now + 20;
        this.bumpStress(20);
        break;
      }
      case 'jeffonica': {
        e.powerUntil = this.now + 10; this.ballad = { id: e.id, until: this.now + 10 };
        this.say(e, '♪♪ JEFFONICA JOUBEEEEEEERT ♪♪', 'sing'); this.ev({ k: 'fx', fx: 'sing', id: e.id });
        this.toast('POWER BALLAD: everyone nearby is watching Jeffonica for 10s. Do evil behind their backs.', 'good');
        this.pending.push({ at: this.now + 10.5, fn: () => { this.ballad = null; if (!bolo) { this.toast('La Baddie: "Jeffonica, quick one-on-one? That was... a lot."', 'warn'); this.jail(e, 15, 'quiet'); } } });
        this.bumpStress(8);
        break;
      }
      case 'va': { e.incarnateUntil = this.now + 15; e.brazenUntil = this.now + 15; e.powerUntil = this.now + 15; this.say(e, 'MWAHAHAHAHAHAHA', 'shout'); this.ev({ k: 'fx', fx: 'laugh', id: e.id }); this.toast('EVIL INCARNATE: VA\'s evil counts x3 for 15s. If she gets caught: double Fishbowl.', 'good'); this.bumpStress(12); break; }
      case 'wiggler': {
        this.say(e, 'bro.', 'shout'); e.stunUntil = this.now + 5;
        for (const f of facs()) if (dist(f, e) < 10 && ['chase', 'investigate', 'look'].includes(f.ai.s)) { f.ai = { s: 'idle', t: this.now + 2 }; this.say(f, 'bro.'); }
        for (const r of this.ents.values()) if (r.kind === 'res' && dist(r, e) < 10) r.lastSpotted = 0;
        this.toast('"bro." Everyone within 10 tiles forgot what they saw.', 'good');
        this.bumpStress(5);
        break;
      }
      case 'sniper': {
        e.powerUntil = this.now + 1; let end = { x: e.x, y: e.y }, done = null, hit = null;
        for (let s2 = 0.5; s2 < 15; s2 += 0.25) {
          const x = e.x + vx * s2, y = e.y + vy * s2; end = { x, y };
          if (!los(e.x, e.y, x, y)) break;
          const t = this.tasks.find((q) => Math.hypot(q.st.x - x, q.st.y - y) < 0.7); if (t) { done = t; break; }
          for (const o of this.ents.values()) if (o.kind !== 'res' && !o.hidden && Math.hypot(o.x - x, o.y - y) < 0.55) { hit = o; break; }
          if (hit) break;
        }
        this.ev({ k: 'fx', fx: 'laser', x: e.x, y: e.y, x2: end.x, y2: end.y });
        if (done) { this.completeTask(e, done); this.toast('EXECUTIVE SNIPE: task completed from across the room.', 'task'); }
        else if (hit) { hit.stunUntil = this.now + 8; if (hit.ai) hit.ai = { s: 'idle', t: 0 }; this.say(hit, '*sniped*'); }
        if (!bolo) for (const f of facs()) this.investigate(f, { x: e.x, y: e.y });
        this.bumpStress(18);
        break;
      }
      case 'suster': {
        let n = 0; for (const o of this.ents.values()) if (o.jail && o.jail.room === 'fishbowl') { this.release(o, 'Suster-Chan used the MASTER KEY.'); n++; }
        this.nextWorkshop += 90; e.exposedUntil = this.now + 60; this.say(e, '*jingles keys*');
        this.toast(`MASTER KEY: ${n} freed from the Fishbowl, next workshop pushed back. Suster-Chan is exposed for 60s.`, 'good');
        this.bumpStress(10);
        break;
      }
    }
  }

  susterTips() {
    const s = this.byCid('suster'); if (!s || s.ctrl !== 'ai' || s.jail) return;
    for (const r of this.ents.values()) {
      if (r.kind !== 'res' || r.ctrl !== 'human' || r.mode !== 'evil' || r.jail || this.now < (r.tipCd || 0)) continue;
      let best = null, bd = 8;
      for (const f of this.ents.values()) if (f.kind === 'fac' && dist(f, r) < bd) { bd = dist(f, r); best = f; }
      if (!best) continue;
      r.tipCd = this.now + 12;
      const dx = best.x - r.x, dy = best.y - r.y;
      const dir = (Math.abs(dy) > Math.abs(dx) * 0.5 ? (dy < 0 ? 'north' : 'south') : '') + (Math.abs(dx) > Math.abs(dy) * 0.5 ? (dx < 0 ? 'west' : 'east') : '');
      this.send(r.owner, { t: 'toast', text: `Suster-Chan (psst): ${CHARS[best.cid].name} is ${bd.toFixed(0)} tiles ${dir} of you.`, kind: 'good' });
    }
  }

  // ---------------------------------------------------------------- detection
  detect() {
    if (this.now < this.boloUntil) return;
    const L = stressLevel(this.stress);
    const residents = [...this.ents.values()].filter((e) => e.kind === 'res' && e.mode === 'evil' && !e.jail && !e.hidden && this.now > (e.shadowUntil || 0) && (e.cid !== 'suster' || this.now < e.exposedUntil) && this.now > e.brazenUntil);
    if (!residents.length) return;
    for (const f of this.ents.values()) {
      if (f.kind !== 'fac' || this.now < f.stunUntil || f.ai.s === 'hr' || f.ai.s === 'pitch') continue;
      for (const r of residents) {
        if (f.hidden) continue;
        if (this.ballad && this.now < this.ballad.until && dist(f, this.ents.get(this.ballad.id)) < 8) continue;
        const d = dist(f, r); if (d > (f.cid === 'god' ? GOD_SIGHT : this.D.cone + this.E.cone + STRESS_LEVELS[L].cone + (this.now < f.susUntil ? 1.5 : 0))) continue;
        let ang = Math.atan2(r.y - f.y, r.x - f.x) - f.fa; ang = Math.atan2(Math.sin(ang), Math.cos(ang));
        if (Math.abs(ang) > CONE_HALF + this.E.half && d > 1.4 + 0.3 * this.E.react) continue;
        if (!los(f.x, f.y, r.x, r.y, this.smokes)) continue;
        this.spot(f, r); break;
      }
    }
    // witnesses
    for (const n of this.ents.values()) {
      if (n.kind !== 'npc' || n.hidden || !n.alleg || n.alleg === 'ally' || this.now < (n.shoutCd || 0) || this.now < n.stunUntil) continue;
      for (const r of residents) {
        if (dist(n, r) > WITNESS_RANGE || !los(n.x, n.y, r.x, r.y, this.smokes)) continue;
        n.shoutCd = this.now + 18;
        if (n.alleg === 'snitch') { this.say(n, pick(LINES.snitch), 'shout'); const f = this.nearestFac(r); if (f && f.ai.s !== 'chase') this.investigate(f, { x: r.x, y: r.y }); }
        else this.say(n, pick(LINES.neutral));
        break;
      }
    }
  }

  spot(f, r) {
    if (f.cid === 'wgj') return;   // she runs the Fishbowl now
    if (f.cid === 'god') {         // God never runs. He sees you, booms, and sends La Baddie.
      if (this.now < (r.godSeenUntil || 0)) return;
      r.godSeenUntil = this.now + 8; r.lastSpotted = this.now; this.stat(r, 'spotted');
      this.say(f, pick(LINES.godcatch), 'shout'); this.ev({ k: 'alert', id: f.id, target: r.id });
      const lb = this.nearestFac(r);
      if (lb && lb.ai.s !== 'chase') { lb.ai = { s: 'chase', target: r.id, seenAt: this.now, last: { x: r.x, y: r.y }, repath: 0 }; this.say(lb, `On it, God.`, 'shout'); }
      return;
    }
    const fresh = f.ai.s !== 'chase' || f.ai.target !== r.id;
    f.ai = { s: 'chase', target: r.id, seenAt: this.now, last: { x: r.x, y: r.y }, repath: 0 };
    r.lastSpotted = this.now;
    if (fresh) this.stat(r, 'spotted');
    if (fresh) { const ln = f.cid === 'god' ? pick(LINES.godcatch) : pick(LINES.spotted); this.say(f, (this.week.level || 0) > 0 ? ln.toUpperCase() + '!'.repeat(this.week.level) : ln, 'shout'); this.ev({ k: 'alert', id: f.id, target: r.id }); }
  }

  investigate(f, p) { if (f.cid === 'god' || f.ai.s === 'chase' || f.ai.s === 'hr') return; f.ai = { s: 'investigate', to: { x: p.x, y: p.y }, path: null, t: this.now + 14 }; }

  catch_(f, r) {
    if (this.now < this.boloUntil) return;
    if (r.cid === 'suster') { this.say(f, "Oh. Suster. You're staff. Carry on."); f.ai = { s: 'idle', t: this.now + 2 }; return; }
    if (r.cid === 'papa' && this.now < (r.shadowUntil || 0)) { f.ai = { s: 'idle', t: this.now + 3 }; return; }
    if (r.cid === 'mama' && Math.random() < 0.05) {
      this.ev({ k: 'fx', fx: 'twinkle', x: r.x, y: r.y }); this.say(r, '✨ granddaughter twinkle ✨'); this.say(f, 'Aww. Okay, go.');
      f.stunUntil = this.now + 2.5; f.ai = { s: 'idle', t: 0 }; return;
    }
    if (r.cid === 'papa') {
      this.say(f, 'Oh, Papa! Of course. ...I will just walk with you for a bit.');
      r.shadowUntil = this.now + 20; f.ai = { s: 'shadow', target: r.id, until: this.now + 20 };
      for (const o of this.ents.values()) if (o !== f && o.kind === 'fac' && o.ai.target === r.id) o.ai = { s: 'idle', t: this.now + 2 };
      this.toast('Papa is being SHADOWED for 20s. Stay away from Papa.', 'warn'); return;
    }
    this.bumpStress(STRESS_CATCH);
    let base = this.phase === 'finale' ? 14 : 30;
    const papa = this.byCid('papa'); if (papa && dist(papa, r) < 4) { base += 15; this.toast(`${CHARS[r.cid].name} caught near Papa: guilt by association (+15s)`, 'warn'); }
    if (f.cid === 'god') { base *= 2; this.ev({ k: 'fx', fx: 'lightning', x: r.x, y: r.y }); this.say(f, pick(LINES.godcatch), 'shout'); }
    if (f.cid === 'wgj') {
      this.ev({ k: 'fx', fx: 'applause', x: f.x, y: f.y }); this.say(f, '*APPLAUSE*', 'shout');
      for (const o of this.ents.values()) if (o.kind === 'res' && o !== r && !o.jail && dist(o, f) < 3) o.stunUntil = this.now + 2;
    }
    this.jail(r, base, 'fishbowl');
    f.ai = { s: 'idle', t: this.now + 2 };
  }

  jail(r, secs, room = 'fishbowl') {
    if (this.now < this.boloUntil) return;
    if (r.cid === 'suster' && room === 'fishbowl') return;
    if (this.now < (r.incarnateUntil || 0)) secs *= 2;
    this.closeMg(r); if (r.hideSpot != null) this.unhide(r);
    const spot = room === 'fishbowl' ? FISHBOWL_IN : QUIET_IN;
    this.teleport(r, spot.x + rnd(-1, 1), spot.y + rnd(-0.3, 0.3));
    r.hold = false; r.prog = null; r.dishProg = 0;
    const qs = [...HR_QUESTIONS].sort(() => Math.random() - 0.5).slice(0, room === 'fishbowl' ? 5 : 2);
    r.jail = { room, until: this.now + secs, start: this.now, q: qs, qi: 0, freedBySuster: room !== 'fishbowl' };
    if (room === 'fishbowl') {
      this.meter = Math.max(0, this.meter - GAIN.caughtPenalty); this.caughtToday++; this.stat(r, 'fishbowl');
      this.toast(`${CHARS[r.cid].name} got pulled into THE FISHBOWL for a one-on-one with White Girl Jesus.`, 'warn');
      const w = this.byCid('wgj'); if (w) { w.ai = { s: 'hr', path: null }; }
      const s = this.byCid('suster'); if (s && s.owner) this.send(s.owner, { t: 'toast', text: `${CHARS[r.cid].name} is in the Fishbowl. Go free them (Q).`, kind: 'warn' });
    }
    if (r.owner) this.send(r.owner, { t: 'hr', room, q: qs[0], qi: 0, n: qs.length, until: secs });
    if (r.cid === 'jeffonica') this.say(r, '♪ in the fishbowl, la la la ♪');
  }

  answer(r, i) {
    const j = r.jail; const q = j.q[j.qi]; if (!q) return;
    const w = this.byCid('wgj');
    if (i === q[2]) { j.until = Math.max(this.now + 1, j.until - (j.room === 'fishbowl' ? 5 : 3)); if (w && j.room === 'fishbowl') this.say(w, pick(['Love that.', 'So aligned.', 'I feel that.'])); }
    else { j.until += 3; if (j.room === 'fishbowl') this.ev({ k: 'fx', fx: 'applause', x: r.x, y: r.y }); if (w && j.room === 'fishbowl') this.say(w, '*APPLAUSE* ...hm.'); }
    j.qi++;
    if (r.owner) this.send(r.owner, { t: 'hr', room: j.room, q: j.q[j.qi] || null, qi: j.qi, n: j.q.length, until: Math.max(0, j.until - this.now), correct: i === q[2] });
  }

  updateJail(e) {
    const j = e.jail;
    if (j.room !== 'fishbowl') { if (this.now >= j.until) this.release(e); return; }
    if (this.now >= j.until) { this.release(e, 'One-on-one complete. Go be a leader.'); return; }
  }

  release(e, why = null) {
    const out = e.jail && e.jail.room === 'fishbowl' ? FISHBOWL_OUT : QUIET_OUT;
    e.jail = null; this.teleport(e, out.x, out.y);
    if (e.owner) this.send(e.owner, { t: 'hr', done: true, why });
    
  }

  // ---------------------------------------------------------------- powers
  usePower(e, k, ax, ay) {
    if (this.phase === 'lobby' && !['wiggler', 'jeffonica'].includes(e.cid)) { /* allow practice in lobby */ }
    if (e.jail || e.hidden || this.now < e.stunUntil) return;
    const cdDef = COOLDOWNS[e.cid]; if (!cdDef || !cdDef[k]) return;
    if (this.now < (e.cd[k] || 0)) return;
    e.cd[k] = this.now + cdDef[k] * this.E.cd; this.stat(e, 'powers');
    if (this.phase === 'work' || this.phase === 'finale') { const g = GAIN.power * this.D.gain; this.meter += g; this.stat(e, 'evil', g); }
    const [vx, vy] = (typeof ax === 'number') ? [Math.cos(ax), Math.sin(ax)] : DIR_VEC[e.dir];
    const aim = Math.atan2(vy, vx);
    const noisy = (p, r = 10) => { const f = this.nearestFac(p); if (f && dist(f, p) < r) this.investigate(f, p); };
    const evilFor = (s) => { e.evilUntil = this.now + s; };
    switch (e.cid + k) {
      case 'jackieF': {
        e.powerUntil = this.now + 1.4; evilFor(1.2); this.say(e, 'BLEAST MODE!', 'shout');
        this.ev({ k: 'fx', fx: 'flip', id: e.id });
        this.pending.push({ at: this.now + 0.35, fn: () => { this.dash(e, vx, vy, 2.6); this.stunAround(e, 1.7, 4); this.ev({ k: 'fx', fx: 'kick', x: e.x, y: e.y }); } });
        break;
      }
      case 'boloF': {
        e.powerUntil = this.now + 5; evilFor(2); this.say(e, 'And I fish too.', 'shout');
        for (let i = -2; i <= 2; i++) { const a = aim + i * 0.3; this.projectiles.push({ kind: 'fish', x: e.x, y: e.y, vx: Math.cos(a) * 8, vy: Math.sin(a) * 8, life: 1.1, stun: 4, owner: e.id }); }
        break;
      }
      case 'docF': { e.powerUntil = this.now + 12; this.say(e, 'Diagnosis: ...'); this.reveal(e, 12); break; }
      case 'papaF': {
        e.powerUntil = this.now + 1.5; this.ev({ k: 'fx', fx: 'aura', x: e.x, y: e.y });
        for (const o of this.ents.values()) if ((o.kind === 'npc' || o.kind === 'fac') && dist(o, e) < 5 && !o.fixed) { o.stunUntil = this.now + 4; this.say(o, '*salutes*'); }
        this.pending.push({ at: this.now + 4.5, fn: () => { const f = this.nearestFac(e); if (f) { this.investigate(f, { x: e.x, y: e.y }); this.say(f, 'Why was everyone saluting?'); } } });
        break;
      }
      case 'mamaF': {
        e.powerUntil = this.now + 2; evilFor(1.5); this.say(e, 'MAMA NEEDS HER BELMONTS!', 'shout');
        this.smokes.push({ x: e.x, y: e.y, r: 2.6, until: this.now + 8 }); this.ev({ k: 'fx', fx: 'smoke', x: e.x, y: e.y, r: 2.6, dur: 8 });
        for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; this.projectiles.push({ kind: 'cigarette', x: e.x, y: e.y, vx: Math.cos(a) * 7, vy: Math.sin(a) * 7, life: 0.8, stun: 3, owner: e.id }); }
        break;
      }
      case 'jeffonicaF': this.say(e, pick(LINES.jeffonica), 'sing'); this.ev({ k: 'fx', fx: 'sing', id: e.id }); break;
      case 'vaF': e.brazenUntil = this.now + 10; e.powerUntil = this.now + 10; this.say(e, 'MWAHAHAHAHA', 'shout'); this.ev({ k: 'fx', fx: 'laugh', id: e.id }); break;
      case 'wigglerF': this.say(e, 'bro', 'shout'); break;
      case 'ragerF': {
        e.powerUntil = this.now + 6; evilFor(1); this.say(e, 'LEMON RAGER!!!', 'shout');
        this.pending.push({ at: this.now + 0.3, fn: () => { this.dash(e, vx, vy, 2); this.stunAround(e, 1.6, 4); this.ev({ k: 'fx', fx: 'boom', x: e.x + vx * 0.6, y: e.y + vy * 0.6 }); noisy(e); } });
        break;
      }
      case 'sniperF': {
        e.powerUntil = this.now + 1; evilFor(1); this.say(e, 'TACO EXPLOSION!!!', 'shout');
        const tx = e.x + vx * 4.5, ty = e.y + vy * 4.5;
        this.ev({ k: 'fx', fx: 'tacothrow', x: e.x, y: e.y, x2: tx, y2: ty });
        this.pending.push({ at: this.now + 0.7, fn: () => { this.ev({ k: 'fx', fx: 'taco', x: tx, y: ty }); this.stunAround({ x: tx, y: ty }, 2.3, 4); noisy({ x: tx, y: ty }); } });
        break;
      }
      case 'susterF': {
        e.powerUntil = this.now + 1; this.say(e, pick(LINES.suster));
        const facs = [...this.ents.values()].filter((o) => o.kind === 'fac').map((o) => o.id);
        for (const o of this.ents.values()) if (o.kind === 'res' && o.owner) this.send(o.owner, { t: 'intel', ids: facs, dur: 8 });
        break;
      }
    }
  }

  dash(e, vx, vy, len) {
    for (let s = 0; s < len; s += 0.1) { const nx = e.x + vx * 0.1, ny = e.y + vy * 0.1; if (blocked(this.grid, nx, ny)) break; e.x = nx; e.y = ny; }
    e.fp++;
  }

  stunAround(p, r, secs) {
    for (const o of this.ents.values()) if (o.kind !== 'res' && !o.hidden && dist(o, p) < r) { o.stunUntil = this.now + secs; if (o.kind === 'fac') o.ai = { s: 'idle', t: 0 }; }
    if (this.caterpillar && dist(this.caterpillar, p) < r + 0.8) this.caterpillar.stunUntil = this.now + secs;
  }

  reveal(e, secs) {
    const list = [];
    for (const o of this.ents.values()) if (o.alleg && dist(o, e) < 14) list.push([o.id, o.alleg]);
    for (const o of this.ents.values()) if (o.kind === 'res' && o.owner) this.send(o.owner, { t: 'reveal', list, dur: secs });
  }

  updateProjectiles(dt) {
    for (const p of this.projectiles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (solidAt(this.grid, p.x, p.y) && 'W#'.includes(this.tileCh(p.x, p.y))) p.life = 0;
      for (const o of this.ents.values()) if (o.kind !== 'res' && !o.hidden && dist(o, p) < 0.55) { o.stunUntil = this.now + p.stun; if (o.kind === 'fac') o.ai = { s: 'idle', t: 0 }; p.life = 0; this.ev({ k: 'fx', fx: 'hit', x: o.x, y: o.y }); break; }
      if (this.caterpillar && dist(this.caterpillar, p) < 1) { this.caterpillar.stunUntil = this.now + p.stun; p.life = 0; }
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0);
  }
  tileCh(x, y) { return (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) ? ' ' : findRow(x | 0, y | 0); }

  // ---------------------------------------------------------------- social
  whisper(e) {
    this.stat(e, 'whispers');
    this.say(e, e.cid === 'bolo' ? '.' : 'no sweatpants please', 'whisper', WHISPER_RANGE + 2);
    if (e.cid === 'suster') for (const o of this.ents.values()) if (o.jail && o.jail.room === 'fishbowl' && dist(o, e) < 3.6) { this.release(o, 'Suster-Chan got you out.'); this.say(e, 'Go. Go go go.'); }
    let near = null, nd = 1.9;
    for (const o of this.ents.values()) if (o.alleg && dist(o, e) < nd) { nd = dist(o, e); near = o; }
    if (!near) return;
    this.pending.push({ at: this.now + 0.8, fn: () => {
      if (near.alleg === 'ally') { this.say(near, 'no sweatpants please', 'whisper', WHISPER_RANGE + 2); near.activeFor = e.id; near.activeUntil = this.now + 120; if (e.ctrl === 'human') e.charge = Math.min(100, (e.charge || 0) + CHARGE.ally); }
      else if (near.alleg === 'snitch') { this.say(near, pick(LINES.snitch), 'shout'); const f = this.nearestFac(e); if (f) this.investigate(f, { x: e.x, y: e.y }); }
      else this.say(near, pick(LINES.neutral));
      if (e.owner) this.send(e.owner, { t: 'reveal', list: [[near.id, near.alleg]], dur: 9999 });
    } });
  }

  chat(e, text) {
    if (!text.trim()) return;
    e.talkUntil = this.now + 1.2;
    if (e.cid === 'bolo') text = text.trim().length > 15 ? '...' : '.';  // man of few words
    this.say(e, text, 'chat', CHAT_RANGE);
    const w = this.byCid('wiggler');
    if (w && w !== e && w.ctrl === 'ai' && dist(w, e) < 5 && Math.random() < 0.6) this.pending.push({ at: this.now + 1.5, fn: () => this.say(w, "she's an older") });
  }

  // ---------------------------------------------------------------- workshops / one-on-ones
  startWorkshop() {
    this.workshopsLeft--; this.nextWorkshop = this.day + rnd(130, 190);
    const topic = pick(WORKSHOPS);
    this.toast(`MANDATORY WORKSHOP in 5s: "${topic}". Drop everything.`, 'big');
    this.pending.push({ at: this.now + 5, fn: () => {
      if (this.flap || this.phase !== 'work') return;
      const spots = this.briefingSpots();
      for (const e of this.ents.values()) if (e.kind === 'res' && !e.jail && !e.hidden) { const s = spots.shift(); this.teleport(e, s.x, s.y); e.dir = 3; e.hold = false; }
      const host = this.byCid('labaddie'); this.teleport(host, 8.5, 44.6); host.dir = 3; host.fa = -Math.PI / 2;
      this.workshop = { topic, until: this.now + 32, host: host.id, facing: false, next: this.now + rnd(2.5, 5), warn: false, caught: new Set() };
      this.ev({ k: 'workshop', topic, on: true });
      this.say(host, `Welcome to "${topic}". Phones down. Hearts open.`);
    } });
  }

  updateWorkshop() {
    const w = this.workshop; const host = this.ents.get(w.host);
    host.ai = { s: 'hold', t: this.now + 1 }; host.stunUntil = 0;
    if (this.now > w.next) {
      if (!w.facing && !w.warn) { w.warn = true; w.next = this.now + 0.9; this.say(host, '...and', 'say'); this.ev({ k: 'wswarn' }); }
      else if (w.warn) { w.warn = false; w.facing = true; w.next = this.now + rnd(2, 3.5); host.dir = 0; host.fa = Math.PI / 2; this.say(host, pick(LINES.facilitator)); }
      else { w.facing = false; w.next = this.now + rnd(2.5, 5.5); host.dir = 3; host.fa = -Math.PI / 2; }
    }
    if (w.facing) for (const e of this.ents.values()) if (e.kind === 'res' && !e.jail && e.hold && e.cid !== 'suster' && !w.caught.has(e.id)) { w.caught.add(e.id); this.say(host, `${CHARS[e.cid].name}? Under the table? Really?`, 'shout'); this.ev({ k: 'alert', id: host.id, target: e.id }); }
    // bots play red light / green light
    for (const e of this.ents.values()) if (e.kind === 'res' && e.ctrl === 'ai' && !e.jail) e.hold = !w.facing && !w.warn && Math.random() < 0.97 ? Math.random() < 0.8 : false;
    if (this.now > w.until) {
      this.workshop = null; this.ev({ k: 'workshop', on: false });
      for (const e of this.ents.values()) if (e.kind === 'res') e.hold = false;
      for (const id of w.caught) { const e = this.ents.get(id); if (e && !e.jail) { if (e.cid === 'papa') continue; this.jail(e, 25, 'fishbowl'); } }
      host.ai = { s: 'idle', t: 0 };
    }
  }

  startOnboarding() {
    const cid = pick(Object.keys(RAMBLES)); const c = this.byCid(cid);
    this.onboard = { cid, next: this.now + 3, nod: null, nodded: new Set(), lines: 0 };
    this.toast(`WEEK ${this.week.num}. Monday, 9:00am: ${CHARS[cid].name} wants to "quickly walk everyone through the business". The whole morning is gone. Nod along (SPACE) when they ask "right?".`, 'big');
    const spots = this.briefingSpots();
    for (const e of this.ents.values()) if (e.kind === 'res') { const s = spots.shift(); this.teleport(e, s.x, s.y); e.dir = 3; e.hold = false; }
    this.teleport(c, 8.5, 44.6); c.dir = 0; c.ai = { s: 'hold', t: this.now + 9999 };
    this.ev({ k: 'onboard', on: true, cid });
  }

  updateOnboarding() {
    const o = this.onboard; const c = this.byCid(o.cid); c.ai = { s: 'hold', t: this.now + 10 }; c.moving = false;
    if (o.nod && this.now > o.nod.until) {
      // who didn't nod?
      const missed = [...this.ents.values()].filter((e) => e.kind === 'res' && !o.nodded.has(e.id) && (e.ctrl === 'human' || Math.random() < 0.15));
      for (const e of missed) { this.meter = Math.max(0, this.meter - 0.4); if (e.owner) this.send(e.owner, { t: 'toast', text: `${CHARS[o.cid].name} felt unheard. (-0.4%)`, kind: 'warn' }); }
      if (missed.length) this.say(c, `...${CHARS[missed[0].cid].name}, are you with us?`);
      o.nod = null; o.nodded = new Set();
    }
    if (this.now > o.next) {
      o.next = this.now + rnd(4.5, 6.5); o.lines++;
      if (o.lines % 3 === 0) { this.say(c, pick(['...right?', 'You know what I mean, right?', 'That makes sense, right?', 'Right??']), 'shout'); o.nod = { until: this.now + 2.8 }; this.ev({ k: 'nod' }); }
      else this.say(c, pick(RAMBLES[o.cid]));
    }
    if (this.day >= DAY_SECONDS * ONBOARD_UNTIL) {
      this.onboard = null; c.ai = { s: 'idle', t: 0 }; this.week.onboarding = false; this.saveWeek();
      this.ev({ k: 'onboard', on: false }); this.toast('1:00pm. They finally left. Half the day is gone. GO.', 'big');
    }
  }

  nod(e) { const o = this.onboard; if (o && o.nod) { o.nodded.add(e.id); this.say(e, '*nods*'); } }

  startFlap() {
    if (this.workshop) { this.workshop = null; this.ev({ k: 'workshop', on: false }); }
    this.toast("FRIDAY, 4:00PM. Everyone to the briefing room. We're FLAPPING.", 'big');
    const spots = this.briefingSpots();
    for (const e of this.ents.values()) if (e.kind === 'res') { if (e.jail) e.jail = null; if (e.hidden) e.hidden = false; const s = spots.shift(); this.teleport(e, s.x, s.y); e.dir = 3; e.hold = false; }
    const front = [{ x: 6.5, y: 44.6 }, { x: 8.5, y: 44.6 }, { x: 10.5, y: 44.6 }];
    ['labaddie', 'wgj', 'god'].forEach((cid, i) => { const f = this.byCid(cid); this.teleport(f, front[i].x, front[i].y); f.dir = 0; f.fa = Math.PI / 2; f.ai = { s: 'hold', t: this.now + 9999 }; f.powerUntil = 0; });
    if (this.caterpillar) this.caterpillar.stunUntil = this.now + 9999;
    const st = this.week.stats; const names = {};
    for (const c of this.clients.values()) if (c.eid) { const e = this.ents.get(c.eid); if (e) names[e.cid] = c.name; }
    const rows = Object.entries(st).map(([cid, v]) => ({ cid, name: CHARS[cid].name, player: names[cid] || null, ...v }));
    const top = (k) => rows.slice().sort((a, b) => (b[k] || 0) - (a[k] || 0))[0];
    this.flap = { until: this.now + 48, step: 0, next: this.now + 3 };
    this.ev({ k: 'flap', on: true, data: {
      meter: Math.round(this.meter * 10) / 10, log: this.week.log, diff: this.week.diff, rows,
      openTasks: this.tasks.map((t) => t.def.text), dishes: this.dishes,
      mvp: top('evil'), fishiest: top('fishbowl'), dishChamp: top('dishes'), worker: top('workSec'), spotted: top('spotted'),
      lessons: [...FLAP_LESSONS].sort(() => Math.random() - 0.5).slice(0, 3),
    } });
    this.sendRoster();
  }

  updateFlap() {
    const f = this.flap; const host = this.byCid('labaddie'); const wgj = this.byCid('wgj'); const god = this.byCid('god');
    if (this.now > f.next) {
      f.next = this.now + 8; f.step++;
      const lines = [[host, "Okay team. We're flapping."], [wgj, 'F is for Failures. Let\'s hold space for them.'], [host, 'L is for Lessons. So many lessons.'], [wgj, 'A is for Acknowledgements. *applause*'], [god, 'P is for Progress. ...Such as it is.'], [host, 'Thank you for flapping with us. Have a restful weekend.']];
      const l = lines[f.step - 1]; if (l && l[0]) this.say(l[0], l[1], 'shout');
    }
    if (this.now > f.until) { this.flap = null; this.ev({ k: 'flap', on: false }); this.endDay(false, true); }
  }

  randomOneOnOne() {
    const cands = [...this.ents.values()].filter((e) => e.kind === 'res' && !e.jail && !e.hidden && e.cid !== 'suster');
    const humans = cands.filter((e) => e.ctrl === 'human');
    const e = pick(humans.length && Math.random() < 0.7 ? humans : cands); if (!e) return;
    const host = pick(['labaddie', 'god']);
    this.toast(`${CHARS[host].name}: "Hey ${CHARS[e.cid].name}, got a sec? Quick one-on-one."`, 'warn');
    this.jail(e, 15, 'quiet');
  }

  // ---------------------------------------------------------------- caterpillar + finale
  releaseCaterpillar() {
    this.caterpillar = { x: 33.5, y: 7.5, stunUntil: 0, path: null, boss: false, t: 0 };
    const sg = this.byCid('seedguy'); if (sg) this.say(sg, 'Go, my beautiful boy.', 'shout');
    this.toast('Seed Guy released the CATERPILLAR-DOG. It is not smart. It will bump you.', 'big');
  }

  updateCaterpillar(dt) {
    const c = this.caterpillar;
    if (this.now < c.stunUntil) return;
    if (this.now > c.t || !c.path || !c.path.length) {
      c.t = this.now + rnd(6, 12);
      let to;
      if (c.boss) to = { x: CAGE.x + rnd(-4, 3), y: CAGE.y + rnd(1, 4) };
      else { const r = [...this.ents.values()].filter((e) => e.kind === 'res' && !e.jail && !e.hidden); to = Math.random() < 0.4 && r.length ? pick(r) : pick(this.chairs); }
      c.path = astar(this.grid, c.x, c.y, to.x, to.y) || [];
    }
    const sp = c.boss ? 2.6 : 2.2;
    if (c.path.length) {
      const n = c.path[0]; const dx = n.x - c.x, dy = n.y - c.y, d = Math.hypot(dx, dy);
      if (d < 0.2) c.path.shift(); else { c.x += dx / d * sp * dt; c.y += dy / d * sp * dt; c.dir = dirFrom(dx, dy, c.dir); }
    }
    for (const e of this.ents.values()) {
      if (e.kind !== 'res' || e.jail || e.hidden || this.now < e.stunUntil) continue;
      if (dist(e, c) < (c.boss ? 1.4 : 0.9)) {
        if (c.boss) { this.jail(e, 25); }
        else { e.stunUntil = this.now + 2; this.ev({ k: 'fx', fx: 'bonk', x: e.x, y: e.y }); this.ev({ k: 'say', id: -1, text: 'WOOF?', kind: 'shout', x: c.x, y: c.y }); const f = this.nearestFac(e); if (f) this.investigate(f, { x: e.x, y: e.y }); }
      }
    }
  }

  startFinale() {
    this.phase = 'finale'; this.meter = METER_GOAL;
    this.toast('EVIL METER FULL. FREE ROCKY BRO! EVERY player not in the Fishbowl must come to the cage and hit the runes TOGETHER. God is in GOD MODE.', 'big');
    this.ev({ k: 'phase', phase: 'finale' });
    if (!this.caterpillar) this.releaseCaterpillar();
    Object.assign(this.caterpillar, { boss: true, x: 24.5, y: 10.5, path: null, t: 0 });
    const g = this.byCid('god'); g.powerUntil = this.now + 9999; g.ai = { s: 'godmode', t: this.now + 2 }; this.teleport(g, 21.5, 10.5);
    this.say(g, 'SO. You want the rock.', 'shout');
    this.sendRoster();
  }

  // FREE ROCKY BRO is a team effort: every player not in the Fishbowl must be at the cage and hit the same rune together.
  updateTeamRitual(dt) {
    const T = this.team, C = { x: 26.5, y: 9.8 };
    const required = [...this.ents.values()].filter((e) => e.kind === 'res' && e.ctrl === 'human' && !e.jail && !e.hidden);
    const present = required.filter((e) => dist(e, C) < 2.6);
    T.required = required.map((e) => e.id); T.present = present.map((e) => e.id);
    this.stress = Math.min(95, this.stress + dt * 0.8);            // the closer to freedom, the more frantic they get
    if (!required.length || present.length < required.length) { T.cur = null; return; }
    if (T.cur && this.now > T.cur.until) {
      const ok = required.every((e) => T.cur.hits.has(e.id)) && !T.cur.miss;
      if (ok) { T.stage++; this.ev({ k: 'fx', fx: 'done', x: C.x, y: C.y - 1 }); if (T.stage >= T.need) { this.endDay(true); return; } }
      else { T.stage = Math.max(0, T.stage - 1); this.bumpStress(6); this.ev({ k: 'fx', fx: 'bonk', x: C.x, y: C.y - 1 }); }
      T.cur = null; T.next = this.now + 0.6;
    }
    if (!T.cur && this.now > T.next) {
      const win = Math.max(0.9, 1.7 - T.stage * 0.12);
      T.cur = { rune: pick(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']), until: this.now + win, win, hits: new Set(), miss: false };
    }
  }

  rune(e, k) {
    const T = this.team; if (this.phase !== 'finale' || !T.cur || !T.present || !T.present.includes(e.id)) return;
    if (k === T.cur.rune) T.cur.hits.add(e.id); else { T.cur.miss = true; this.say(e, 'oops'); }
  }

  updateFinale() {
    const g = this.byCid('god');
    if (g.ai.s !== 'godmode') g.ai = { s: 'godmode', t: this.now + 1 };
    if (this.now > g.ai.t && this.now > g.stunUntil) {
      g.ai.t = this.now + rnd(2.4, 3.4);
      const r = [...this.ents.values()].filter((e) => e.kind === 'res' && !e.jail && !e.hidden && dist(e, g) < 12);
      if (r.length) {
        const humans = r.filter((e) => e.ctrl === 'human');
        const tgt = pick(humans.length && Math.random() < 0.5 ? humans : r); const p = { x: tgt.x, y: tgt.y };
        this.strikes.push({ x: p.x, y: p.y, at: this.now + 1.4 });
        this.ev({ k: 'fx', fx: 'strikewarn', x: p.x, y: p.y });
        if (Math.random() < 0.3) this.say(g, pick(['WRATH.', 'BEHOLD.', 'THOU SHALT NOT FREE THE ROCK.', 'with empathy: NO.']), 'shout');
        this.pending.push({ at: this.now + 1.4, fn: () => {
          this.strikes = this.strikes.filter((s) => s.x !== p.x || s.y !== p.y);
          this.ev({ k: 'fx', fx: 'lightning', x: p.x, y: p.y });
          for (const e of this.ents.values()) if (e.kind === 'res' && !e.jail && !e.hidden && dist(e, p) < 1.0) {
            e.stunUntil = this.now + 3; e.hold = false;
            RITUAL.forEach((q, i) => { if (dist(q, e) < 1.2) this.ritual[i] = Math.max(0, this.ritual[i] - 2); });
            if (e.owner) this.send(e.owner, { t: 'toast', text: 'SMITTEN. (stunned 3s, ritual progress lost)', kind: 'warn' });
          }
        } });
      }
    }
  }

  endDay(win, afterFlap = false, fired = false) {
    if (this.result) return;
    this.result = win ? 'win' : 'lose'; this.phase = 'end'; this.phaseUntil = this.now + 18;
    const gained = Math.round((this.meter - this.dayStartMeter) * 10) / 10;
    const dayName = DAY_LONG[this.week.day - 1];
    let kind;
    if (win) {
      kind = 'win'; this.cageOpen = true;
      this.toast(`ROCKY BRO IS FREE (on ${dayName}). Perfect calm. Perfect peace. Perfect evil.`, 'big');
      this.week = this.newWeek(this.week.diff, { num: (this.week.num || 1) + 1, level: 0 });
    } else if (fired || this.week.day >= WEEK_DAYS || afterFlap) {
      kind = fired ? 'fired' : 'weeklost';
      const lv = Math.min(3, (this.week.level || 0) + 1), half = Math.floor(this.meter / 2);
      this.toast(fired ? `YOU'RE ALL FIRED. The week is over. The meter gets CUT IN HALF (${half}%). Week ${(this.week.num || 1) + 1}: they're watching harder now.` : `Friday, 5:00pm. The week is over. Rocky Bro stays in the cage. The meter gets CUT IN HALF (${half}%). Week ${(this.week.num || 1) + 1}: they're watching harder now.`, 'big');
      this.week = this.newWeek(this.week.diff, { num: (this.week.num || 1) + 1, level: lv, meter: half, onboarding: true });
    } else {
      kind = 'dayover';
      this.toast(`${dayName}, 5:00pm. Everyone goes home. +${gained}% evil today. See you ${DAY_LONG[this.week.day]}.`, 'big');
      this.week.log.push({ day: this.week.day, gained, caught: this.caughtToday });
      this.week.day++; this.week.meter = this.meter; this.week.dishes = Math.floor(this.dishes * 0.6); // the night cleaner does a little
    }
    this.saveWeek();
    this.ev({ k: 'phase', phase: 'end', win, kind, gained, ai: Math.round((this.aiDay || 0) * 10) / 10, caught: this.caughtToday, day: dayName, meter: Math.round(this.meter), next: kind === 'dayover' ? DAY_LONG[this.week.day - 1] : null });
    this.sendRoster();
  }

  resetWeek() {
    if (this.phase !== 'lobby') return;
    this.week = this.newWeek(this.week.diff, { num: (this.week.num || 1) + 1 }); this.saveWeek(); this.reset();
    this.toast('New week. Monday. The meter is empty. Rocky Bro waits.', 'big'); this.sendRoster();
  }

  // ---------------------------------------------------------------- AI
  ai(e, dt) {
    const a = e.ai;
    if (e.kind === 'fac') return this.aiFac(e, dt);
    if (e.kind === 'res') return this.aiRes(e, dt);
    return this.aiNpc(e, dt);
  }

  walkPath(e, speed, dt) {
    const a = e.ai;
    if (!a.path || !a.path.length) { e.moving = false; return true; }
    const n = a.path[0]; const dx = n.x - e.x, dy = n.y - e.y, d = Math.hypot(dx, dy);
    if (d < 0.15) { a.path.shift(); if (!a.path.length) { e.moving = false; return true; } return false; }
    const st = Math.min(d, speed * dt);
    const ox = e.x, oy = e.y;
    moveWithCollision(this.grid, e, dx / d * st, dy / d * st);
    if (Math.abs(e.x - ox) + Math.abs(e.y - oy) < 1e-4) { e.x = n.x; e.y = n.y; a.path.shift(); }
    e.moving = true; e.dir = dirFrom(dx, dy, e.dir); e.fa = Math.atan2(dy, dx);
    return false;
  }

  goto(e, to) { e.ai.path = astar(this.grid, e.x, e.y, to.x, to.y) || []; e.ai.to = to; }

  randomWalkable(area = null) {
    for (let i = 0; i < 40; i++) {
      const r = area ? AREAS[area] : [6, 7, 37, 55];
      const x = rnd(r[0], r[2] + 1), y = rnd(r[1], r[3] + 1);
      if (!blocked(this.grid, x, y)) return { x, y };
    }
    return pick(this.chairs);
  }

  aiFac(e, dt) {
    if (e.awayUntil) { if (this.now < e.awayUntil) { e.hidden = true; e.moving = false; return; } e.awayUntil = 0; e.hidden = false; e.susUntil = this.now + 60; this.teleport(e, 12.5, 41.5); this.say(e, "I'm back. I'm feeling MUCH better. And suspicious.", 'shout'); }
    if (e.cid === 'wgj' && (this.phase === 'work' || this.phase === 'finale')) { if (e.ai.s !== 'hr') e.ai = { s: 'hr', path: null }; }
    if (this.ballad && this.now < this.ballad.until) { const j = this.ents.get(this.ballad.id); if (j && dist(j, e) < 8) { e.moving = false; e.fa = Math.atan2(j.y - e.y, j.x - e.x); e.dir = dirFrom(j.x - e.x, j.y - e.y, e.dir); return; } }
    if (e.cid === 'god' && e.ai.s !== 'godmode' && e.ai.s !== 'shadow' && !(e.ai.s === 'hold' && this.now < e.ai.t)) return this.aiGod(e, dt);
    this.inspectSaved(e);
    if (stressLevel(this.stress) >= 4 && Math.random() < dt / 6) this.say(e, pick(['*chugs coffee*', '*CHUGS COFFEE*', 'MORE COFFEE.', 'I HAVE NEVER BEEN MORE AWAKE.']), 'shout');
    const a = e.ai; const sp = (this.now < (this.noCoffeeUntil || 0) ? 0.85 : 1) * (e.cid === 'labaddie' ? SPEED * 1.12 : SPEED * 0.95) * (this.phase === 'work' || this.phase === 'finale' ? this.E.speed * STRESS_LEVELS[stressLevel(this.stress)].speed : 1);
    if (this.phase === 'lobby' || this.phase === 'end' || this.phase === 'briefing') {
      if (a.s === 'hold' && this.now < a.t) { e.moving = false; return; }
      if (!a.path || !a.path.length) { if (this.now > (a.t || 0)) { this.goto(e, this.randomWalkable()); a.t = this.now + rnd(4, 9); } }
      this.walkPath(e, sp * 0.6, dt); return;
    }
    if (a.s === 'hold' && this.now < a.t) { e.moving = false; return; }
    if (a.s === 'godmode') { e.moving = false; return; }
    if (a.s === 'hr') {
      if (!a.path) this.goto(e, { x: 29.5, y: 24.5 });
      if (this.walkPath(e, sp, dt)) { e.dir = 0; e.fa = Math.PI / 2; if (Math.random() < 0.004) this.say(e, pick(LINES.wgj)); }
      return;
    }
    if (a.s === 'pitch') { e.moving = false; if (this.now > a.t) e.ai = { s: 'idle', t: 0 }; return; }
    if (a.s === 'shadow') {
      const p = this.ents.get(a.target);
      if (!p || this.now > a.until) { e.ai = { s: 'idle', t: 0 }; return; }
      if (dist(e, p) > 1.5) { if (!a.path || !a.path.length || this.now > (a.repath || 0)) { this.goto(e, p); a.repath = this.now + 0.6; } this.walkPath(e, sp, dt); }
      else { e.moving = false; e.fa = Math.atan2(p.y - e.y, p.x - e.x); e.dir = dirFrom(p.x - e.x, p.y - e.y, e.dir); }
      return;
    }
    if (a.s === 'chase') {
      const r = this.ents.get(a.target);
      if (!r || r.jail) { e.ai = { s: 'idle', t: 0 }; return; }
      if (r.hidden) { if (e.ai.s === 'chase') { this.say(e, 'Where... did they go.'); e.ai = { s: 'investigate', to: a.last, path: null, t: this.now + 8 }; } return; }
      const see = los(e.x, e.y, r.x, r.y, this.smokes) && dist(e, r) < CONE_RANGE + 2;
      if (see) { a.last = { x: r.x, y: r.y }; a.seenAt = this.now; }
      if (see && r.seated && r.mode === 'work' && this.now - (r.lastSpotted || 0) > 2.5) { this.say(e, pick(LINES.giveup)); e.ai = { s: 'idle', t: this.now + 2 }; return; }
      if (this.now - a.seenAt > GIVEUP[stressLevel(this.stress)]) { this.say(e, 'Hm. Where did they go?'); if (r.ctrl === 'human') { r.charge = Math.min(100, (r.charge || 0) + CHARGE.escape); this.send(r.owner, { t: 'toast', text: `Escaped! (+${CHARGE.escape} special charge)`, kind: 'good' }); } e.ai = { s: 'investigate', to: a.last, path: null, t: this.now + 6 }; return; }
      if (this.now > (a.repath || 0)) { this.goto(e, see ? r : a.last); a.repath = this.now + 0.45; }
      { const L = stressLevel(this.stress); const base = SPEED * (e.cid === 'labaddie' ? 0.9 : 0.82) * this.D.chase * this.E.speed * STRESS_LEVELS[L].speed;
        this.walkPath(e, Math.min(base, SPEED * CHASE_CAP[L]) * (this.now < (this.noCoffeeUntil || 0) ? 0.85 : 1), dt); }   // you can outrun them (barely), unless the office is at max stress
      if (dist(e, r) < CATCH_DIST) this.catch_(e, r);
      this.allyTricks(e, r);
      return;
    }
    if (a.s === 'investigate') {
      if (!a.path) this.goto(e, a.to);
      if (this.walkPath(e, sp, dt) || this.now > a.t) { e.ai = { s: 'look', t: this.now + 2.5, spin: this.now }; }
      return;
    }
    if (a.s === 'look') {
      e.moving = false; e.fa += dt * 2.2; e.dir = dirFrom(Math.cos(e.fa), Math.sin(e.fa), e.dir);
      if (this.now > a.t) {
        const h = this.hides.find((q) => q.occ && Math.hypot(q.x - e.x, q.y - e.y) < 3.5);
        if (h && Math.random() < SEARCH_CHANCE[stressLevel(this.stress)]) { this.say(e, `...what's in ${HIDE_NAMES[h.kind]}?`); e.ai = { s: 'fetch', h: h.i, path: null }; }
        else e.ai = { s: 'idle', t: 0 };
      }
      return;
    }
    if (a.s === 'fetch') {   // walk to a hiding spot and yank whoever is in it
      const h = this.hides[a.h]; if (!h) { e.ai = { s: 'idle', t: 0 }; return; }
      if (!a.path) this.goto(e, { x: h.ax, y: h.ay });
      if (this.walkPath(e, sp * 1.15, dt) || Math.hypot(h.ax - e.x, h.ay - e.y) < 0.8) {
        const r = h.occ && this.ents.get(h.occ);
        if (r) { this.unhide(r); this.say(e, pick(['FOUND YOU.', 'Hiding? From your OWN growth?', 'Knock knock.', 'Is this a CALL? With who?'])); this.ev({ k: 'alert', id: e.id, target: r.id }); this.catch_(e, r); }
        else this.say(e, 'Hm. Empty.');
        e.ai = { s: 'idle', t: this.now + 1.5 };
      }
      return;
    }
    // patrol
    if (!a.path || !a.path.length) {
      if (a.s !== 'wait') { e.ai = { s: 'wait', t: this.now + rnd(1.5, 4), path: null }; if (Math.random() < 0.5) { const ln = e.cid === 'god' ? pick(LINES.god) : e.cid === 'labaddie' && Math.random() < 0.4 ? pick(LINES.labaddie) : pick(LINES.facilitator); const L = this.week.level || 0; this.say(e, L >= 2 ? ln.toUpperCase() : L === 1 && Math.random() < 0.5 ? ln.replace(/\.$/, '!!') : ln, L >= 2 ? 'shout' : 'say'); } e.ai.t = this.now + rnd(1.5, 4) / (1 + 0.4 * (this.week.level || 0)); return; }
      if (this.now < a.t) { e.moving = false; e.fa += Math.sin(this.now * 1.3 + e.id) * dt * 1.5; e.dir = dirFrom(Math.cos(e.fa), Math.sin(e.fa), e.dir); return; }
      let to;
      if (e.cid === 'god') { if (Math.random() < 0.5) to = { x: 21.5, y: 7.6 }; else { const s = pick(this.stations.filter((q) => 'GRV'.includes(q.type))); to = { x: s.sx, y: s.sy }; } }
      else if (this.tasks.length && Math.random() < 0.35) { const t = pick(this.tasks); to = { x: t.st.sx, y: t.st.sy }; }
      else to = this.randomWalkable();
      e.ai = { s: 'patrol', path: null }; this.goto(e, to);
    }
    this.walkPath(e, sp, dt);
  }

  // God stays at his desk ~90% of the time, busy, barely looking up. Every so often: a coffee run to the coffee-pot girl.
  aiGod(e, dt) {
    const a = e.ai; const sp = SPEED * 0.8;
    const work = this.phase === 'work';
    if (!['desk', 'coffee', 'sip', 'back'].includes(a.s)) { e.ai = { s: 'back', path: null }; return; }
    if (a.s === 'back') {
      if (!a.path) this.goto(e, GOD_DESK);
      if (this.walkPath(e, sp, dt)) e.ai = { s: 'desk', t: this.now + (this.godFirstCoffee ? rnd(120, 170) : rnd(50, 90)) };
      return;
    }
    if (a.s === 'desk') {
      e.moving = false; e.dir = 0;
      e.fa = Math.PI / 2 + Math.sin(this.now * 0.4 + e.id) * 0.35;        // eyes on the screen, the odd glance
      if (Math.random() < dt / 40) this.say(e, pick(['*types with one finger*', 'Let there be deliverables.', '...', 'Who touched my stapler.', '*sighs in omniscience*']));
      if (work && this.now > a.t) { this.godFirstCoffee = true; e.ai = { s: 'coffee', path: null }; this.say(e, pick(['Coffee.', 'I require coffee.', 'Let there be coffee.'])); }
      return;
    }
    if (a.s === 'coffee') {
      if (!a.path) this.goto(e, this.coffeeSpot());
      if (this.walkPath(e, sp, dt)) { e.ai = { s: 'sip', t: this.now + rnd(6, 9) }; const cg = this.byCid('coffeegirl'); if (cg) { e.fa = Math.atan2(cg.y - e.y, cg.x - e.x); e.dir = dirFrom(cg.x - e.x, cg.y - e.y, e.dir); this.say(e, pick(['...is that music?', 'What are you listening to.', 'Good coffee. Good coffee.', '*stares at the pot*'])); } }
      return;
    }
    if (a.s === 'sip') { e.moving = false; if (this.now > a.t) e.ai = { s: 'back', path: null }; }
  }
  coffeeSpot() {
    if (this._coffeeSpot) return this._coffeeSpot;
    const cg = this.byCid('coffeegirl'); const c = cg ? { x: cg.home.x, y: cg.home.y } : { x: 19.5, y: 20.5 };
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1]]) if (!blocked(this.grid, c.x + dx, c.y + dy, 0.3)) return (this._coffeeSpot = { x: c.x + dx, y: c.y + dy });
    return (this._coffeeSpot = c);
  }

  // ---------------------------------------------------------------- GOD'S WRATH (max stress = you're all fired)
  startWrath() {
    const god = this.byCid('god');
    this.wrath = { t0: this.now, boom: false, from: { x: god.x, y: god.y }, people: [] };
    this.toast('MAX STRESS. GOD HAS HAD ENOUGH.', 'big'); this.ev({ k: 'wrath', stage: 'start' });
    this.workshop = null; this.checkin = null;
    const res = [...this.ents.values()].filter((e) => e.kind === 'res');
    res.forEach((e, i) => {
      if (e.hideSpot != null) this.unhide(e); if (e.jail) e.jail = null; this.closeMg(e);
      const a = (i / res.length) * Math.PI * 2; e.hidden = false;
      this.wrath.people.push({ id: e.id, from: { x: e.x, y: e.y }, to: { x: WRATH_C.x + Math.cos(a) * 2.4, y: WRATH_C.y + Math.sin(a) * 1.8 }, a, v: 0 });
    });
    for (const e of this.ents.values()) if (e.kind === 'fac') e.ai = { s: 'hold', t: this.now + 999 };
    god.ai = { s: 'godmode', t: this.now + 999 }; god.powerUntil = this.now + 999;
  }
  updateWrath(dt) {
    const W = this.wrath, t = this.now - W.t0, god = this.byCid('god');
    const ease = (k) => k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k);
    // God strides to the middle of the office (0-3s), everyone gets dragged into a ring around him (1-4s)
    const kg = ease(t / 3); god.x = W.from.x + (WRATH_C.x - W.from.x) * kg; god.y = W.from.y + (WRATH_C.y - W.from.y) * kg; god.moving = t < 3; god.dir = 0;
    for (const p of W.people) {
      const e = this.ents.get(p.id); if (!e) continue;
      if (!W.boom) { const k = ease((t - 1) / 3); e.x = p.from.x + (p.to.x - p.from.x) * k; e.y = p.from.y + (p.to.y - p.from.y) * k; e.moving = k > 0 && k < 1; e.dir = dirFrom(WRATH_C.x - e.x, WRATH_C.y - e.y, e.dir); e.stunUntil = this.now + 1; }
      else { p.v *= Math.pow(0.35, dt); e.x = Math.max(1, Math.min(MAP_W - 2, e.x + Math.cos(p.a) * p.v * dt)); e.y = Math.max(1, Math.min(MAP_H - 2, e.y + Math.sin(p.a) * p.v * dt)); e.stunUntil = this.now + 1; }
    }
    if (t > 4 && !W.charged) { W.charged = true; this.say(god, 'ENOUGH.', 'shout'); this.ev({ k: 'wrath', stage: 'charge' }); }
    if (t > 6.5 && !W.boom) { W.boom = true; for (const p of W.people) p.v = 30 + Math.random() * 10; god.hidden = true; this.ev({ k: 'wrath', stage: 'boom', x: WRATH_C.x, y: WRATH_C.y }); }
    if (t > 11 && !this.result) { god.hidden = false; this.wrath = null; this.endDay(false, false, true); }
  }

  // ---------------------------------------------------------------- hiding
  hide(e) {
    if ((this.phase !== 'work' && this.phase !== 'finale') || e.jail || e.hidden || this.now < e.stunUntil || this.isLocked(e)) return;
    const h = this.hides.filter((q) => !q.occ && Math.hypot(q.ax - e.x, q.ay - e.y) < 1.4).sort((a, b) => Math.hypot(a.ax - e.x, a.ay - e.y) - Math.hypot(b.ax - e.x, b.ay - e.y))[0];
    if (!h) return;
    this.closeMg(e); e.hidden = true; e.hideSpot = h.i; e.hideUntil = this.now + HIDE_MAX; e.moving = false; h.occ = e.id;
    const from = { x: e.x, y: e.y }; this.teleport(e, h.x, h.y);
    if (e.owner) this.send(e.owner, { t: 'hid', on: true, kind: h.kind, max: HIDE_MAX });
    // anyone who watched you climb in knows exactly where you are
    for (const f of this.ents.values()) {
      if (f.kind !== 'fac' || f.cid === 'god' || f.hidden || f.ai.s === 'hr' || f.ai.s === 'godmode' || this.now < f.stunUntil) continue;
      const chasing = f.ai.s === 'chase' && f.ai.target === e.id;
      const d = dist(f, from); let ang = Math.atan2(from.y - f.y, from.x - f.x) - f.fa; ang = Math.atan2(Math.sin(ang), Math.cos(ang));
      if ((chasing && d < CONE_RANGE + 2 || (d < CONE_RANGE && Math.abs(ang) < CONE_HALF)) && los(f.x, f.y, from.x, from.y, this.smokes)) { this.say(f, `I SAW that.`, 'shout'); f.ai = { s: 'fetch', h: h.i, path: null }; }
    }
  }
  unhide(e) {
    const h = this.hides[e.hideSpot]; e.hidden = false; e.hideSpot = null;
    if (h) { h.occ = null; this.teleport(e, h.ax, h.ay); }
    if (e.owner) this.send(e.owner, { t: 'hid', on: false });
  }
  updateHiding() {
    for (const e of this.ents.values()) {
      if (e.hideSpot == null) continue;
      const h = this.hides[e.hideSpot];
      if (this.now > e.hideUntil) { this.unhide(e); if (e.owner) this.send(e.owner, { t: 'toast', text: "It's stuffy in here. You had to come out.", kind: 'warn' }); continue; }
      if (this.now < (e.talkUntil || 0)) {   // they can HEAR you
        let best = null, bd = HEAR_RANGE;
        for (const f of this.ents.values()) if (f.kind === 'fac' && f.cid !== 'god' && !f.hidden && f.ai.s !== 'hr' && f.ai.s !== 'fetch' && f.ai.s !== 'godmode' && this.now > f.stunUntil) { const d = dist(f, h); if (d < bd) { bd = d; best = f; } }
        if (best) { best.ai = { s: 'fetch', h: h.i, path: null }; this.say(best, pick(['...is someone TALKING in there?', 'I hear you.', 'Who is in ' + HIDE_NAMES[h.kind] + '?']), 'shout'); if (e.owner) this.send(e.owner, { t: 'toast', text: `${CHARS[best.cid].name} HEARD you. Get out or get caught.`, kind: 'warn' }); e.talkUntil = 0; }
      }
    }
  }

  allyTricks(f, r) {
    for (const n of this.ents.values()) {
      if (n.alleg !== 'ally' || n.activeFor !== r.id || this.now > (n.activeUntil || 0) || dist(n, f) > 5) continue;
      n.activeFor = null;
      const trick = pick(['banana', 'paper', 'pitch']);
      if (trick === 'banana') { this.ev({ k: 'fx', fx: 'banana', x: f.x, y: f.y }); this.say(n, '*yeets banana peel*'); f.stunUntil = this.now + 3; this.say(f, 'WHOA-'); }
      else if (trick === 'paper') { this.ev({ k: 'fx', fx: 'papers', x: f.x, y: f.y }); this.say(n, 'Oops! Bumped you!'); f.stunUntil = this.now + 3; this.say(f, 'My papers!!'); }
      else { this.say(n, pick(LINES.pitch), 'shout'); f.ai = { s: 'pitch', t: this.now + 7 }; this.ev({ k: 'fx', fx: 'deck', id: f.id }); this.say(f, '...okay, quickly.'); }
      f.ai.s === 'chase' && (f.ai = { s: 'idle', t: this.now + 1 });
      if (r.owner) this.send(r.owner, { t: 'toast', text: 'An ally covered for you!', kind: 'good' });
      return;
    }
  }

  aiRes(e, dt) {
    const a = e.ai;
    if (this.phase === 'briefing') { e.hold = false; e.moving = false; return; }
    if (this.phase === 'lobby' || this.phase === 'end') { e.hold = false; return this.aiWander(e, dt, 0.5); }
    if (this.onboard && this.onboard.nod && !this.onboard.nodded.has(e.id) && Math.random() < dt * 1.5) this.nod(e);
    if (this.workshop || this.flap || this.onboard) { e.hold = false; e.moving = false; return; }
    // AI Suster-Chan: the one who frees people from the Fishbowl
    if (e.cid === 'suster') {
      const jailed = [...this.ents.values()].find((o) => o.jail && o.jail.room === 'fishbowl' && this.now >= o.jail.until);
      if (jailed) {
        if (a.s !== 'rescue') { e.ai = { s: 'rescue', path: null }; this.goto(e, { x: 32.5, y: 26.5 }); }
        if (this.walkPath(e, SPEED, dt)) { this.whisper(e); e.ai = { s: 'idle', t: this.now + 3 }; }
        return;
      }
    }
    if (this.phase === 'finale') {
      const warn = this.strikes.find((q) => dist(q, e) < 1.3);
      if (warn) { e.hold = false; const ang = Math.atan2(e.y - warn.y, e.x - warn.x); moveWithCollision(this.grid, e, Math.cos(ang) * SPEED * dt, Math.sin(ang) * SPEED * dt); e.moving = true; e.ai.path = null; return; }
      const open = RITUAL.map((q, i) => ({ q, i })).filter((o) => this.ritual[o.i] < 8);
      if (open.length) {
        if (a.s !== 'ritual' || this.ritual[a.i] >= 8) { const o = open.sort((u, v) => dist(u.q, e) - dist(v.q, e))[(e.id % open.length)]; e.ai = { s: 'ritual', i: o.i, path: null }; this.goto(e, o.q); }
        if (e.ai.path && e.ai.path.length) { e.hold = false; this.walkPath(e, SPEED * 0.9, dt); }
        else { e.moving = false; e.hold = true; }
        return;
      }
    }
    // quirks
    if (e.cid === 'va' && Math.random() < dt / 9) { this.say(e, pick(LINES.va)); if (Math.random() < 0.3) this.ev({ k: 'fx', fx: 'laugh', id: e.id }); }
    if (Math.random() < dt / 14) {
      const q = { bolo: LINES.bolo, mama: LINES.mama, wiggler: LINES.wiggler, jeffonica: LINES.jeffonica, doc: LINES.doc, rager: LINES.rager, sniper: LINES.sniper, jackie: LINES.jackie, batman: LINES.batman }[e.cid];
      if (q) this.say(e, pick(q), e.cid === 'jeffonica' ? 'sing' : 'say');
      if (e.cid === 'batman' && Math.random() < 0.5) { e.tiny = this.now + 5; this.say(e, 'Bat.'); }
    }
    const facs = [...this.ents.values()].filter((f) => f.kind === 'fac' && this.now > f.stunUntil);
    const danger = facs.find((f) => dist(f, e) < 6.5 && los(f.x, f.y, e.x, e.y, this.smokes));
    const chaser = facs.find((f) => f.ai.s === 'chase' && f.ai.target === e.id);
    if (chaser) {
      e.hold = false;
      // use a power if we have one
      const cd = COOLDOWNS[e.cid];
      if (cd && dist(chaser, e) < 4) {
        const k = cd.G && this.now > (e.cd.G || 0) && Math.random() < 0.5 ? 'G' : 'F';
        if (this.now > (e.cd[k] || 0) && !['jeffonica', 'wiggler', 'doc', 'suster', 'papa'].includes(e.cid)) this.usePower(e, k, Math.atan2(chaser.y - e.y, chaser.x - e.x));
      }
      if (a.s !== 'flee' || !a.path || !a.path.length) {
        // run to the chair furthest from the chaser
        const cs = this.chairs.filter((c) => dist(c, chaser) > 6 && dist(c, e) < 14).sort((p, q) => dist(q, chaser) - dist(p, chaser));
        e.ai = { s: 'flee', path: null }; this.goto(e, cs[0] || this.randomWalkable());
      }
      this.walkPath(e, SPEED * 0.85, dt); return;
    }
    if (a.s === 'flee') { if (this.walkPath(e, SPEED * 0.9, dt)) e.ai = { s: 'sit', t: this.now + rnd(4, 8) }; return; }
    if (a.s === 'sit') { e.moving = false; e.hold = false; if (this.now > a.t) e.ai = { s: 'idle', t: 0 }; return; }
    if (a.s === 'task') {
      const t = this.tasks.find((x) => x.n === a.n);
      const sink = a.n === 0;
      if (!t && !sink) { e.ai = { s: 'idle', t: 0 }; e.hold = false; return; }
      if (a.path && a.path.length) { e.hold = false; this.walkPath(e, SPEED * 0.85, dt); return; }
      e.moving = false;
      const st = sink ? a.st : t.st;
      e.dir = dirFrom(st.x - e.x, st.y - e.y, e.dir);
      e.hold = !danger;
      if (danger && Math.random() < dt) { e.ai = { s: 'sit', t: this.now + rnd(3, 6) }; e.hold = false; const c = this.chairs.sort((p, q) => dist(p, e) - dist(q, e))[0]; if (c) this.goto(e, c); e.ai.s = 'flee'; }
      if (this.now > a.t) { e.ai = { s: 'idle', t: 0 }; e.hold = false; }
      return;
    }
    // choose a task
    e.hold = false;
    if (this.now < (a.t || 0)) { this.walkPath(e, SPEED * 0.7, dt); return; }
    if (Math.random() < 0.08) {
      const s = pick(this.stations.filter((q) => q.type === 'S'));
      e.ai = { s: 'task', n: 0, st: s, t: this.now + 12 }; this.goto(e, { x: s.sx, y: s.sy }); return;
    }
    const myTeam = this.teamOf(e.cid);
    const free = this.tasks.filter((t) => t.team === myTeam && ![...this.ents.values()].some((o) => o !== e && o.kind === 'res' && o.ai.s === 'task' && o.ai.n === t.n));
    if (free.length && Math.random() < 0.7) {
      const t = free.sort((p, q) => dist(p.st, e) - dist(q.st, e))[Math.random() < 0.7 ? 0 : (free.length - 1)];
      e.ai = { s: 'task', n: t.n, t: this.now + 40 }; this.goto(e, { x: t.st.sx, y: t.st.sy });
      if (!e.ai.path || !e.ai.path.length) { if (Math.hypot(e.x - t.st.sx, e.y - t.st.sy) > 1) e.ai = { s: 'idle', t: this.now + 2 }; }
      return;
    }
    // whisper to someone nearby sometimes
    const near = [...this.ents.values()].find((o) => o !== e && (o.kind === 'res' || o.alleg) && dist(o, e) < 1.8);
    if (near && Math.random() < 0.3) this.whisper(e);
    const c = pick(this.chairs); e.ai = { s: 'sit', t: this.now + rnd(5, 12) }; this.goto(e, c); e.ai.s = 'flee';
  }

  aiWander(e, dt, spMul = 0.6) {
    const a = e.ai;
    if (!a.path || !a.path.length) {
      if (this.now < (a.t || 0)) { e.moving = false; return; }
      a.t = this.now + rnd(3, 10);
      this.goto(e, Math.random() < 0.6 ? pick(this.chairs) : this.randomWalkable());
    }
    this.walkPath(e, SPEED * spMul, dt);
  }

  aiNpc(e, dt) {
    const a = e.ai;
    if (e.cid === 'coffeegirl') {
      e.moving = false; e.dir = a.flip ? 2 : 1;
      if (this.now > (a.t || 0)) { a.t = this.now + rnd(3, 6); a.flip = !a.flip; if (Math.random() < 0.6) this.say(e, pick(LINES.coffeegirl)); this.ev({ k: 'fx', fx: 'tinny', id: e.id }); }
      return;
    }
    if (e.cid === 'sugarjeff') {
      e.moving = false; e.dir = 0;
      if (this.now > (a.t || 0)) { a.t = this.now + rnd(10, 18); a.n = (a.n || 0) + 1; this.say(e, LINES.sugarjeff[a.n % 2]); this.ev({ k: 'fx', fx: 'sip', id: e.id }); }
      return;
    }
    if (e.visitorClient) { const r = this.aiVisitor(e, dt); if (r !== 'normal') return; }
    if (e.follow) {
      const l = this.ents.get(e.follow);
      if (l.hidden) { e.hidden = true; e.x = l.x; e.y = l.y; e.moving = false; return; } else if (e.hidden) { e.hidden = false; e.x = l.x; e.y = l.y; }
      if (e.cid === 'assistant' && Math.random() < dt / 20) { this.say(e, pick(LINES.assistant)); this.pending.push({ at: this.now + 1.2, fn: () => this.say(l, pick(['WHAT IF the university was ME?', 'Buy the competition. Then buy their parents.', 'Charity is when I give children HOCKEY TICKETS.', 'I want my name on the MOON.', 'Opulence. Write that down.']), 'shout') }); }
      const to = { x: l.x + e.off[0] * 0.9, y: l.y + e.off[1] * 0.9 };
      if (dist(e, to) > 0.25) { const dx = to.x - e.x, dy = to.y - e.y, d = Math.hypot(dx, dy); moveWithCollision(this.grid, e, dx / d * Math.min(d, SPEED * dt), dy / d * Math.min(d, SPEED * dt)); e.moving = true; e.dir = dirFrom(dx, dy, e.dir); }
      else { e.moving = false; e.dir = l.dir; }
      if (dist(e, l) > 4) { e.x = l.x; e.y = l.y; }
      return;
    }
    if (e.cid === 'deadwife' && Math.random() < dt / 80) this.say(e, pick(LINES.deadwife));
    if (e.cid === 'seedguy') {
      if (this.now < this.seedSabotagedUntil) { if (Math.random() < dt / 8) this.say(e, pick(['my seeds...', 'who DID this', '*sulks*'])); return this.aiWander(e, dt, 0.4); }
      if (a.s === 'seed') {
        e.moving = false;
        // (Seed Guy no longer drains the meter)
        if (this.now > a.t) e.ai = { s: 'idle', t: 0 };
        return;
      }
      if (!a.path || !a.path.length) {
        if (a.s === 'go') { e.ai = { s: 'seed', t: this.now + rnd(8, 14) }; this.say(e, pick(LINES.seedguy)); this.ev({ k: 'fx', fx: 'seed', x: e.x, y: e.y }); return; }
        const s = pick(this.stations.filter((q) => 'dRCw'.includes(q.type)));
        e.ai = { s: 'go' }; this.goto(e, { x: s.sx, y: s.sy });
      }
      this.walkPath(e, SPEED * 0.6, dt); return;
    }
    if (e.homeChair) {
      if (a.s === 'sit' || a.s === 'idle') {
        if (a.s === 'idle') { a.s = 'go'; this.goto(e, e.homeChair); }
      }
      if (a.s === 'go') { if (this.walkPath(e, SPEED * 0.55, dt)) e.ai = { s: 'sit', t: this.now + rnd(20, 70) }; return; }
      if (a.s === 'sit') {
        e.moving = false; e.dir = 3;
        if (Math.random() < dt / 40) this.say(e, Math.random() < 0.4 ? pick([`${e.startup} is pivoting again.`, `${e.startup} all-hands in 5.`, `we're ${e.startup}, we're hiring`, `${e.startup} just raised a pre-seed`]) : pick(LINES.staff));
        if (this.now > a.t) { const s = pick(this.stations.filter((q) => 'CRwFS'.includes(q.type))); e.ai = { s: 'errand', t: this.now + 25 }; this.goto(e, { x: s.sx, y: s.sy }); }
        return;
      }
      if (a.s === 'errand') { if (this.walkPath(e, SPEED * 0.55, dt) || this.now > a.t) { e.ai = { s: 'idle', t: 0 }; } return; }
      return;
    }
    // visitors / wanderers
    if (Math.random() < dt / 25) {
      const l = e.cid.startsWith('woman') ? LINES.womanhood : e.cid.startsWith('theater') ? LINES.theater : e.cid === 'plasticgirl' ? LINES.plastic : e.cid === 'back2work' ? LINES.back2work : CHARS[e.cid].client ? LINES.client : null;
      if (l) this.say(e, pick(l));
    }
    if (e.cid === 'potato' && Math.random() < dt / 60) this.say(e, '...');
    this.aiWander(e, dt, e.cid === 'deadwife' ? 0.35 : 0.45);
    // Papa salute aura
    if (e.alleg) {
      const papa = this.byCid('papa');
      if (papa && !papa.jail && dist(papa, e) < 3 && this.now > (e.saluteCd || 0)) {
        e.saluteCd = this.now + 25; this.say(e, '*salutes*');
        if (Math.random() < 0.25) { const f = this.nearestFac(papa); if (f) this.investigate(f, { x: papa.x, y: papa.y }); }
      }
    }
  }

  // clients (mandators) live outside the office: they walk in through the door right of the Fishbowl and walk back out
  clientAway(e) { e.hidden = true; e.x = CLIENT_DOOR.x; e.y = CLIENT_DOOR.y; e.moving = false; e.ai = { s: 'away' }; }
  clientArrive(e, to, then = 'stay') { e.hidden = false; this.teleport(e, CLIENT_DOOR.x, CLIENT_DOOR.y); e.ai = { s: 'arrive', to, then, path: null }; }
  clientLeave(e) { if (e.ai.s === 'away') return; e.ai = { s: 'leave', path: null }; }
  aiVisitor(e, dt) {
    const a = e.ai;
    if (a.s === 'away') { e.hidden = true; e.moving = false; return 'done'; }
    if (a.s === 'arrive') {
      if (!a.path) this.goto(e, a.to);
      if (this.walkPath(e, SPEED * 0.7, dt) || dist(e, a.to) < 0.5) { e.dir = 0; e.ai = a.then === 'hold' ? { s: 'hold', t: this.now + 999 } : { s: 'idle', t: 0 }; }
      return 'done';
    }
    if (a.s === 'leave') {
      if (!a.path) this.goto(e, CLIENT_IN);
      if (this.walkPath(e, SPEED * 0.75, dt) || dist(e, CLIENT_IN) < 0.6) this.clientAway(e);
      return 'done';
    }
    if (a.s === 'hold') { e.moving = false; return 'done'; }
    return 'normal';
  }

  // ---------------------------------------------------------------- snapshot
  snapshot() {
    if (!this.clients.size) return;
    const ents = [];
    for (const e of this.ents.values()) {
      let fl = 0;
      if (this.now < e.powerUntil) fl |= 1;
      if (e.mode === 'evil') fl |= 2;
      if (this.now < e.stunUntil) fl |= 4;
      if (e.jail) fl |= 8;
      if (e.hidden) fl |= 32;
      if (e.tiny) fl |= 64;
      if (e.kind === 'fac' && (e.ai.s === 'chase' || e.ai.s === 'fetch')) fl |= 256;
      if (this.now < (e.talkUntil || 0)) fl |= 512;
      if (e.ctrl === 'human') fl |= 512;
      if (this.now < e.shadowUntil) fl |= 1024;
      if (this.now < e.brazenUntil) fl |= 2048;
      if (e.kind === 'fac' && stressLevel(this.stress) >= 4 && (this.phase === 'work' || this.phase === 'finale')) fl |= 4096;
      ents.push([e.id, e.cid, Math.round(e.x * 100), Math.round(e.y * 100), e.dir, e.anim, fl, Math.round((e.fa || 0) * 100), e.fp]);
    }
    const snap = {
      t: 's', ph: this.phase, day: Math.round(this.day), wd: this.week.day, cr: this.D.cone + this.E.cone, chf: CONE_HALF + this.E.half, fl: this.flap ? 1 : 0, wr: this.wrath ? Math.round((this.now - this.wrath.t0) * 10) / 10 : 0, st: Math.round(this.stress), bolo: Math.max(0, Math.round((this.boloUntil - this.now) * 10) / 10), br: [...this.broken].filter(([, u]) => u > this.now).map(([k]) => k), ci: this.checkin ? { monday: this.checkin.monday, step: this.checkin.step, round: this.checkin.round } : null, ob: this.onboard ? { cid: this.onboard.cid, nod: !!this.onboard.nod } : null, m: Math.round(this.meter * 10) / 10, dishes: this.dishes, ents,
      sm: this.smokes.map((s) => [Math.round(s.x * 10), Math.round(s.y * 10), s.r]), pr: this.projectiles.map((p) => [p.kind, Math.round(p.x * 100), Math.round(p.y * 100)]),
      cat: this.caterpillar ? [Math.round(this.caterpillar.x * 100), Math.round(this.caterpillar.y * 100), this.caterpillar.dir || 0, this.caterpillar.boss ? 1 : 0, this.now < this.caterpillar.stunUntil ? 1 : 0] : null,
      rit: this.phase === 'finale' ? { stage: this.team.stage, need: this.team.need, rune: this.team.cur ? this.team.cur.rune : null, left: this.team.cur ? Math.max(0, Math.round((this.team.cur.until - this.now) * 1000)) : 0, win: this.team.cur ? this.team.cur.win : 1, req: this.team.required || [], pres: this.team.present || [], hits: this.team.cur ? [...this.team.cur.hits] : [] } : null, cage: this.cageOpen ? 1 : 0,
      ws: this.workshop ? { topic: this.workshop.topic, facing: this.workshop.facing, warn: this.workshop.warn, left: Math.round(this.workshop.until - this.now) } : null,
      ev: this.events, lay: this.layout,
    };
    if (this.tasksDirty || this.tick % 40 === 0) { snap.tasks = this.tasks.map((t) => ({ n: t.n, team: t.team, mg: t.def.mg, text: t.def.text, client: t.client || t.def.client, st: t.def.st, x: t.st.x, y: t.st.y, sx: t.st.sx, sy: t.st.sy, p: Math.round((t.prog / t.def.dur) * 100) / 100 })); this.tasksDirty = false; }
    const base = JSON.stringify(snap);
    this.events = [];
    for (const [cid, c] of this.clients) {
      const me = c.eid ? this.ents.get(c.eid) : null;
      if (!me) { this.sendTo(c, base); continue; }
      const mine = { charge: Math.round(me.charge || 0), mg: me.inMg ? (me.inMg.n ?? me.inMg.kind) : null, prog: me.prog, cd: Object.fromEntries(Object.entries(me.cd).map(([k, v]) => [k, Math.max(0, Math.round((v - this.now) * 10) / 10)])), jail: me.jail ? { room: me.jail.room, left: Math.max(0, Math.round(me.jail.until - this.now)) } : null };
      this.sendTo(c, base.slice(0, -1) + ',"me":' + JSON.stringify(mine) + '}');
    }
  }
}

function findRow(x, y) { return MAP_ROWS[y][x]; }
