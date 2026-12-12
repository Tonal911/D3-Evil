// Synthesized SFX, a tiny chiptune loop, a stress heartbeat, and text-to-speech one-liners.
let ac = null, master = null, musicGain = null, musicOn = true, ttsOn = false, musicTimer = null;  // voices off by default (N toggles)
export function initAudio() {
  if (ac) return;
  ac = new (window.AudioContext || window.webkitAudioContext)();
  master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
  musicGain = ac.createGain(); musicGain.gain.value = 0.18; musicGain.connect(master);
  startMusic();
}
export function audioCtx() { return ac; }
export function toggleMusic() { musicOn = !musicOn; if (musicGain) musicGain.gain.value = musicOn ? 0.18 : 0; return musicOn; }
export function toggleTTS() { ttsOn = !ttsOn; if (!ttsOn) speechSynthesis.cancel(); return ttsOn; }

function tone(freq, dur, type = 'square', vol = 0.2, when = 0, slide = 0, dest = master) {
  if (!ac) return;
  const t = ac.currentTime + when;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.3, when = 0, hp = 400) {
  if (!ac) return;
  const t = ac.currentTime + when, n = Math.floor(ac.sampleRate * dur);
  const b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ac.createBufferSource(); s.buffer = b;
  const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  const g = ac.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master); s.start(t);
}

export const sfx = {
  alert() { tone(880, 0.12, 'square', 0.25); tone(1320, 0.25, 'square', 0.25, 0.1); },
  caught() { tone(440, 0.2, 'sawtooth', 0.25, 0, 0.5); tone(220, 0.4, 'sawtooth', 0.25, 0.18, 0.5); },
  done() { tone(660, 0.08, 'square', 0.15); tone(880, 0.08, 'square', 0.15, 0.08); tone(1320, 0.15, 'square', 0.15, 0.16); },
  dish() { tone(1800, 0.05, 'triangle', 0.15); tone(2400, 0.08, 'triangle', 0.1, 0.04); },
  boom() { noise(0.6, 0.5, 0, 60); tone(80, 0.5, 'sine', 0.5, 0, 0.3); },
  kick() { noise(0.12, 0.3, 0, 800); tone(200, 0.12, 'square', 0.2, 0, 0.5); },
  lightning() { noise(0.5, 0.5, 0, 1500); tone(60, 0.6, 'sawtooth', 0.3, 0.05, 0.5); },
  clap() { noise(0.08, 0.6, 0, 1200); noise(0.15, 0.3, 0.02, 2000); },
  shot() { noise(0.18, 0.6, 0, 300); tone(1200, 0.1, 'square', 0.15, 0, 0.2); },
  fish() { for (let i = 0; i < 5; i++) tone(500 + i * 120, 0.08, 'sine', 0.15, i * 0.05, 1.5); },
  pop() { tone(500, 0.06, 'square', 0.12, 0, 2); },
  whisper() { noise(0.4, 0.06, 0, 3000); },
  twinkle() { [1600, 2000, 2400, 3000].forEach((f, i) => tone(f, 0.12, 'triangle', 0.12, i * 0.06)); },
  bonk() { tone(300, 0.15, 'square', 0.2, 0, 0.4); },
  step() { tone(120, 0.03, 'triangle', 0.04); },
  sing() { const n = [523, 587, 659, 523, 784, 659]; n.forEach((f, i) => tone(f, 0.22, 'triangle', 0.14, i * 0.2)); },
  laugh() { for (let i = 0; i < 6; i++) tone(260 - i * 12, 0.11, 'sawtooth', 0.12, i * 0.13, 1.3); },
  heartbeat(v) { tone(60, 0.12, 'sine', 0.35 * v); tone(55, 0.12, 'sine', 0.3 * v, 0.18); },
  workshop() { [392, 392, 523, 659].forEach((f, i) => tone(f, 0.15, 'square', 0.15, i * 0.15)); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.2, 'square', 0.18, i * 0.15)); },
  open() { tone(520, 0.06, 'square', 0.1); tone(780, 0.09, 'square', 0.1, 0.05); },          // minigame opens
  close() { tone(600, 0.12, 'triangle', 0.12, 0, 0.5); noise(0.1, 0.05, 0, 2500); },         // bail / look busy
  ui() { tone(1100, 0.03, 'square', 0.07); },                                              // button click
  card() { noise(0.18, 0.06, 0, 1800); tone(330, 0.1, 'triangle', 0.12); tone(495, 0.14, 'triangle', 0.12, 0.08); },
  danger() { tone(180, 0.2, 'sawtooth', 0.12, 0, 1.4); tone(185, 0.2, 'sawtooth', 0.1, 0.02, 1.4); },  // facilitator close while you're mid-evil
  ready() { tone(660, 0.07, 'square', 0.1); tone(990, 0.12, 'square', 0.1, 0.07); },
  lose() { [392, 349, 311, 262].forEach((f, i) => tone(f, 0.35, 'triangle', 0.18, i * 0.3)); },
};

// Drums only. No notes, no bass. A driving rhythm whose intensity follows the danger:
//   calm: soft kick + closed hats + rim ticks.  tense (>0.3): snare backbeat, 16th hats.
//   danger (>0.65, being chased / a facilitator right there): faster, four-on-the-floor + syncopated kicks, toms, crash.
let tense = 0, inten = 0;
export function setTension(v) { tense = v; }
let nbuf = null;
function nz(at, dur, vol, hp, lp = 0, dest = musicGain) {
  if (!nbuf) { const n = ac.sampleRate; nbuf = ac.createBuffer(1, n, n); const d = nbuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }
  const s = ac.createBufferSource(); s.buffer = nbuf; const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  const g = ac.createGain(); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  let n = f; if (lp) { const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = lp; f.connect(l); n = l; }
  s.connect(f); n.connect(g); g.connect(dest); s.start(at, Math.random() * 0.5); s.stop(at + dur + 0.02);
}
function drum(at, f0, f1, dur, vol, type = 'sine') { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + dur * 0.6); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); o.connect(g); g.connect(musicGain); o.start(at); o.stop(at + dur + 0.02); }
const kick = (at, v) => drum(at, 150, 44, 0.32, v);
const snare = (at, v) => { nz(at, 0.16, v, 1200); drum(at, 220, 160, 0.08, v * 0.5, 'triangle'); };
const hat = (at, v, open) => nz(at, open ? 0.14 : 0.035, v, 7500);
const rim = (at, v) => { nz(at, 0.03, v, 2500, 6000); drum(at, 1700, 1500, 0.025, v * 0.4, 'square'); };
const tom = (at, f, v) => drum(at, f, f * 0.55, 0.22, v);
const crash = (at, v) => nz(at, 1.1, v, 4500);
function startMusic() {
  let step = 0, next = ac.currentTime + 0.1;
  const sched = () => {
    if (!ac) return;
    while (next < ac.currentTime + 0.2) {
      inten += (tense - inten) * (tense > inten ? 0.35 : 0.04);          // rise fast, settle slowly
      const bpm = 96 + inten * 44, s16 = 60 / bpm / 4, i = step % 16, bar = Math.floor(step / 16) % 4;
      if (musicOn) {
        const hi = inten > 0.65, mid = inten > 0.3, sw = (Math.random() - 0.5) * 0.004;
        // kick
        if (i === 0 || i === 8 || (mid && (i === 10 || (bar === 3 && i === 14))) || (hi && (i % 4 === 0 || i === 7 || i === 11))) kick(next, 0.55 + inten * 0.35);
        // backbeat: rim when calm, snare when tense
        if (i === 4 || i === 12) mid ? snare(next, 0.22 + inten * 0.2) : rim(next, 0.12);
        if (hi && bar === 3 && i >= 12) snare(next, 0.12 + (i - 12) * 0.05);            // roll into the next phrase
        // hats
        if (i % 2 === 0) hat(next + sw, (i % 4 === 2 ? 0.07 : 0.045) * (0.8 + Math.random() * 0.4), i === 14 && mid);
        else if (mid) hat(next + sw, 0.025 + inten * 0.03, false);
        // toms / crash in danger
        if (hi && bar === 1 && (i === 13 || i === 15)) tom(next, i === 13 ? 160 : 110, 0.32);
        if (hi && i === 0 && bar % 2 === 0) crash(next, 0.09);
        if (!mid && i === 6 && bar === 2) rim(next, 0.08);
      }
      step++; next += s16;
    }
    musicTimer = setTimeout(sched, 50);
  };
  sched();
}

// a facilitator's footstep: louder when close, panned to where they are, muffled through walls
export function footstep(vol, pan, kind = 'heel', muffled = false) {
  if (!ac || vol < 0.01) return;
  const t = ac.currentTime, p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(master);
  const dest = muffled ? (() => { const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 700; l.connect(p); return l; })() : p;
  const o = ac.createOscillator(), g = ac.createGain();
  if (kind === 'heel') { o.type = 'square'; o.frequency.setValueAtTime(1900, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.03); g.gain.setValueAtTime(vol * 0.18, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); }
  else { o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.08); g.gain.setValueAtTime(vol * 0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); }
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.15);
}

const lastSpoken = new Map();
export function speak(text, voiceHint = 0, rate = 1, pitch = 1) {
  if (!ttsOn || !('speechSynthesis' in window)) return;
  const k = text; if (lastSpoken.get(k) > performance.now() - 2500) return; lastSpoken.set(k, performance.now());
  const u = new SpeechSynthesisUtterance(text);
  const vs = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en'));
  if (vs.length) u.voice = vs[voiceHint % vs.length];
  u.rate = rate; u.pitch = pitch; u.volume = 0.8;
  speechSynthesis.speak(u);
}
