// Womanhood Inc.: "The Empowerment Drum Circle".
// Five women sit in an arc behind drums: four small ones (arrow keys) and the founder's big GONG DRUM in the middle (SPACE).
// Each bar: the circle plays 4 beats (THEM), then you echo them on the next 4 beats (YOU), same tempo. A grey "shh" slot is a rest:
// don't hit anything. Wrong drum / off beat / missed note = the bar is replayed (costs ~4 s). 3 bars.
import { audioCtx } from '../audio.js';
const DR = [   // key, label, colour, dark, who sits there, x, y (top of drum)
  { k: 'ArrowLeft', c: '#f45f8c', d: '#a8325d', who: 'womanyoung', x: 36, y: 88 },
  { k: 'ArrowUp', c: '#40b8b4', d: '#1f6e6b', who: 'assistant', x: 98, y: 74 },
  { k: ' ', c: '#ffd84a', d: '#a87a10', who: 'womanold', x: 160, y: 66, big: true },
  { k: 'ArrowDown', c: '#6e9ef0', d: '#2e5cc8', who: 'coffeegirl', x: 222, y: 74 },
  { k: 'ArrowRight', c: '#7cf29b', d: '#2e9e4a', who: 'womanyoung', x: 284, y: 88 },
];
const REST = -1, BEAT = 500, WIN = 0.34;   // ms per beat; hit window in beats (+-170 ms)
const LINES = {
  start: 'We are women. We are incorporated. We are... percussive.',
  b1: 'Feel the drum. Feel the quarterly earnings.',
  b2: 'The grey one is a SILENCE. A boundary. Respect it.',
  b3: 'And now the GONG of LEADERSHIP. Space bar. Mean it.',
  fail: ['No. Drum like you are asking for a raise. Again.', 'That was a man\'s rhythm. Again.', 'We felt that. Not in a good way. Again.'],
  done: 'Beautiful. That was billable.',
};
export default {
  id: 'drumcircle',
  mount(root, api) {
    const W = 320, H = 200;
    const c = document.createElement('canvas'); c.width = W; c.height = H; c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = Math.random, sv = api.saved || {};
    const pick = (a) => a[(R() * a.length) | 0];
    const ARR = [0, 1, 3, 4];
    const mkPlan = () => [
      [0, 1, 2, 3].map(() => pick(ARR)),
      (() => { const p = [0, 1, 2, 3].map(() => pick(ARR)); p[1 + ((R() * 3) | 0)] = REST; return p; })(),
      (() => { const p = [pick(ARR), pick(ARR), REST, 2]; if (R() < 0.5) [p[1], p[2]] = [p[2], p[1]]; return p; })(),
    ];
    const plan = sv.plan || mkPlan();
    let bar = Math.min(2, sv.bar | 0), barStart = performance.now() + 2 * BEAT, hits = [0, 0, 0, 0], failed = false, lastLb = -3, raf = 0, finished = false;
    const bounce = [0, 0, 0, 0, 0], marks = [];   // marks: {j, ok}
    const imgs = {}; const load = (id) => imgs[id] || (imgs[id] = Object.assign(new Image(), { src: `/assets/chars16/${id}.png` }));
    const talk = {}; const loadT = (id) => talk[id] || (talk[id] = Object.assign(new Image(), { src: `/assets/chars16/${id}_talk.png` }));
    DR.forEach((d) => { load(d.who); loadT(d.who); });
    // --- tiny drum synth on the game's audio context (silent if audio isn't up yet)
    const tone = (f, dur, vol, type = 'sine', slide = 0.5) => {
      const a = audioCtx(); if (!a) return; const t = a.currentTime, o = a.createOscillator(), gn = a.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + dur);
      gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(gn); gn.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
    };
    const PITCH = [220, 260, 90, 180, 300];
    const thump = (i) => { tone(PITCH[i], i === 2 ? 0.5 : 0.22, i === 2 ? 0.45 : 0.3); if (i === 2) tone(440, 0.6, 0.06, 'triangle', 0.98); };
    const tick = (strong) => tone(strong ? 1500 : 1100, 0.04, 0.05, 'square', 1);
    const hitDrum = (i) => { bounce[i] = performance.now(); thump(i); };
    api.say(bar === 0 ? LINES.start : LINES['b' + (bar + 1)]);
    const save = () => api.progress(bar / 3, { bar, plan });
    const endBar = () => {
      if (!failed) {
        bar++; save();
        if (bar >= 3) { finished = true; api.say(LINES.done); api.sfx.clap(); setTimeout(() => api.done(), 700); return; }
        api.say(LINES['b' + (bar + 1)]); api.sfx.twinkle();
      } else api.say(pick(LINES.fail));
      barStart += 8 * BEAT; hits = [0, 0, 0, 0]; failed = false; marks.length = 0; lastLb = -3;
    };
    const fail = (j, msg) => { if (j >= 0) marks.push({ j, ok: false }); if (!failed) { failed = true; api.mistake(msg); } };
    const off = api.onKey((e, down) => {
      if (!down || e.repeat || finished) return;
      const i = DR.findIndex((d) => d.k === e.key); if (i < 0) return;
      hitDrum(i);
      const now = performance.now(), lb = (now - barStart) / BEAT;
      if (lb < 4 - WIN || failed) return;   // jamming along during THEM is fine
      const j = Math.round(lb) - 4;
      if (j < 0 || j > 3 || Math.abs(lb - (4 + j)) > WIN) return fail(-1, 'OFF BEAT');
      const want = plan[bar][j];
      if (hits[j]) return fail(j, 'TOO MANY');
      if (want === REST) return fail(j, 'THAT WAS A SILENCE');
      if (want !== i) return fail(j, 'WRONG DRUM');
      hits[j] = 1; marks.push({ j, ok: true });
    });
    // ---------- drawing
    const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const text = (s, x, y, col, sz = 8, al = 'center', f = 'Press Start 2P') => { g.font = `${sz}px '${f}', monospace`; g.textAlign = al; g.textBaseline = 'top'; g.fillStyle = col; g.fillText(s, Math.round(x), Math.round(y)); };
    const arrow = (cx, cy, i, col = '#1c1828', s = 1) => {   // 9x9 pixel arrow / gong glyph centred
      const k = DR[i].k;
      if (k === ' ') { px(cx - 7 * s, cy - 2 * s, 14 * s, 5 * s, col); return; }
      const rot = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 }[k];
      const P = [[0, -4], [-1, -3], [0, -3], [1, -3], [-2, -2], [-1, -2], [0, -2], [1, -2], [2, -2], [-3, -1], [-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1], [3, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1], [-1, 2], [0, 2], [1, 2], [-1, 3], [0, 3], [1, 3]];
      for (const [a, b] of P) { let x = a, y = b; for (let r = 0; r < rot; r++) [x, y] = [-y, x]; px(cx + x * s, cy + y * s, s, s, col); }
    };
    const djembe = (d, i, now) => {   // conga seen from the front: skin ellipse on top, striped barrel, keycap under it
      const hot = now - bounce[i] < 140, w = d.big ? 44 : 30, h = d.big ? 34 : 28, x = d.x - w / 2, y = d.y + (hot ? 1 : 0);
      for (let r = 0; r < h; r++) {   // barrel, tapering a bit towards the floor
        const ww = Math.round(w - 2 - (r / h) * w * 0.28), xx = Math.round(d.x - ww / 2);
        px(xx - 1, y + 4 + r, ww + 2, 1, '#1c1828');
        px(xx + 1, y + 4 + r, ww - 2, 1, r % 9 < 2 ? '#1c1828' : (r > 4 && r < h - 4 ? d.c : d.d));
        px(xx + 2, y + 4 + r, 2, 1, 'rgba(255,255,255,.25)');
      }
      for (let k = 0; k < 5; k++) { const xx = d.x - w / 2 + 5 + k * (w - 10) / 4; px(xx, y + 8, 1, h - 10, 'rgba(28,24,40,.45)'); }   // rope
      g.fillStyle = '#1c1828'; g.beginPath(); g.ellipse(d.x, y + 4, w / 2 + 1, 5, 0, 0, 7); g.fill();
      g.fillStyle = hot ? '#ffffff' : '#f4ecd8'; g.beginPath(); g.ellipse(d.x, y + 4, w / 2 - 1, 3.5, 0, 0, 7); g.fill();
      if (hot) { px(x - 7, y - 4, 3, 3, d.c); px(x + w + 4, y - 4, 3, 3, d.c); px(x - 3, y - 10, 2, 2, '#fbf6ea'); px(x + w + 1, y - 10, 2, 2, '#fbf6ea'); }
      const ky = d.y + h + 8;
      if (d.big) { px(d.x - 22, ky, 44, 13, '#1c1828'); px(d.x - 21, ky + 1, 42, 10, '#fbf6ea'); text('SPACE', d.x, ky + 3, '#1c1828', 6); }
      else { px(d.x - 7, ky, 14, 13, '#1c1828'); px(d.x - 6, ky + 1, 12, 10, '#fbf6ea'); arrow(d.x, ky + 6, i); }
    };
    const woman = (d, i, now) => {
      const hot = now - bounce[i] < 160, im = hot ? loadT(d.who) : load(d.who);
      if (!im.complete || !im.naturalWidth) return;
      const s = 2, x = d.x - 8 * s, y = d.y - 30 * s + (hot ? -4 : 0);
      g.drawImage(im, 0, 0, 16, 30, x, y, 16 * s, 30 * s);
      if (hot) { px(x - 4, y + 18 * s, 3, 8, '#1c1828'); px(x + 16 * s + 1, y + 18 * s, 3, 8, '#1c1828'); }   // motion ticks
    };
    const slotX = (k) => 22 + k * 35 + (k >= 4 ? 8 : 0);
    const draw = (now) => {
      // advance the music
      const lb = (now - barStart) / BEAT, ib = Math.floor(lb);
      if (!finished) {
        if (ib !== lastLb && lb >= -2) {
          lastLb = ib;
          if (ib < 0) tick(true);
          else if (ib < 4) { const n = plan[bar][ib]; if (n !== REST) hitDrum(n); else tick(false); }
          else if (ib < 8) tick(ib === 4);
        }
        if (!failed) for (let j = 0; j < 4; j++) if (!hits[j] && plan[bar][j] !== REST && lb > 4 + j + WIN && !marks.some((m) => m.j === j)) fail(j, 'MISSED ONE');
        if (lb >= 8) endBar();
      }
      // room: warm carpet + circle rug
      px(0, 0, W, H, '#3a2c3e'); for (let i = 0; i < W; i += 20) px(i, 0, 10, 126, '#40314a');
      px(0, 100, W, 46, '#5a3f4a'); g.fillStyle = '#8a5a5e'; g.beginPath(); g.ellipse(160, 120, 150, 22, 0, 0, 7); g.fill();
      g.fillStyle = '#a8706a'; g.beginPath(); g.ellipse(160, 120, 130, 16, 0, 0, 7); g.fill();
      // banner
      px(78, 4, 164, 14, '#1c1828'); px(80, 5, 160, 11, '#f45f8c'); text('EMPOWERMENT CIRCLE', 160, 7, '#fbf6ea', 6);
      [0, 1, 3, 4, 2].forEach((i) => { woman(DR[i], i, now); djembe(DR[i], i, now); });
      // lane: 4 beats THEM | 4 beats YOU
      px(0, 146, W, 54, '#1c1828');
      text('THEM', slotX(0), 149, '#9a94b0', 6, 'left'); text('YOU', slotX(4), 149, '#ffd84a', 6, 'left');
      text(`BAR ${Math.min(3, bar + 1)}/3`, 298, 149, '#9fe8e0', 6, 'right');
      for (let k = 0; k < 8; k++) {
        const x = slotX(k), y = 160, j = k % 4, n = plan[Math.min(2, bar)][j], you = k >= 4;
        const cur = !finished && lb >= k - 0.5 && lb < k + 0.5;
        px(x, y, 31, 30, cur ? '#fbf6ea' : '#4a3f5c');
        px(x + 2, y + 2, 27, 26, n === REST ? '#2b2340' : (you ? DR[n].d : DR[n].c));
        if (n === REST) { text('shh', x + 15, y + 11, '#6a6480', 6); }
        else if (DR[n].big) { px(x + 4, y + 9, 23, 12, '#1c1828'); px(x + 5, y + 10, 21, 10, you ? '#c9a020' : '#ffd84a'); text('SPC', x + 15, y + 12, '#1c1828', 6); }
        else arrow(x + 15, y + 15, n, '#1c1828', 2);
        if (you) {
          const m = marks.find((q) => q.j === j);
          if (m && m.ok) { px(x + 2, y + 2, 27, 26, 'rgba(124,242,155,.55)'); text('OK', x + 15, y + 11, '#1c1828', 7); }
          if (m && !m.ok) { px(x + 2, y + 2, 27, 26, 'rgba(255,107,107,.7)'); text('X', x + 15, y + 10, '#1c1828', 10); }
        }
      }
      if (!finished && lb > -2.5) {   // playhead
        const ph = Math.max(-0.5, Math.min(7.5, lb));
        const k = Math.max(0, Math.min(7, Math.round(ph))), frac = ph - k;
        const x = slotX(k) + 15 + frac * 35;
        px(x - 1, 156, 3, 38, '#ffd84a'); g.fillStyle = '#ffd84a'; g.beginPath(); g.moveTo(x - 4, 155); g.lineTo(x + 5, 155); g.lineTo(x + 0.5, 160); g.fill();
      }
      if (lb < 0 && !finished) text(lb < -1 ? '2' : '1', 160, 30, '#fbf6ea', 12);
      if (failed) text('AGAIN NEXT BAR', 160, 132, '#ff6b6b', 6);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    root.__s = { plan, get bar() { return bar; }, get barStart() { return barStart; }, BEAT, DR };
    return { destroy() { cancelAnimationFrame(raf); off(); } };
  },
};
