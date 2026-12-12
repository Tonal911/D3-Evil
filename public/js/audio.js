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

// office heist groove: kick/clap/hats, syncopated filtered bass, minor-9 stabs, a delayed pluck arp.
// Sample-accurate (scheduled on the audio clock with a lookahead). Tension = faster, busier hats, an extra pulse.
let tense = 0;
export function setTension(v) { tense = v; }
let mbus = null;
function bus() {
  if (mbus) return mbus;
  const dl = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain(), lp = ac.createBiquadFilter();
  dl.delayTime.value = 0.4; fb.gain.value = 0.32; wet.gain.value = 0.3; lp.type = 'lowpass'; lp.frequency.value = 2600;
  dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(musicGain);
  mbus = { dry: musicGain, delay: dl }; return mbus;
}
function mv(freq, at, dur, type, vol, cutoff = 0, dest = musicGain, q = 1) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(freq, at);
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  let n = o; if (cutoff) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(cutoff, at); f.frequency.exponentialRampToValueAtTime(Math.max(80, cutoff * 0.25), at + dur); f.Q.value = q; o.connect(f); n = f; }
  n.connect(g); g.connect(dest); o.start(at); o.stop(at + dur + 0.05);
}
let hatBuf = null;
function mnoise(at, dur, vol, hp, dest = musicGain) {
  if (!hatBuf) { const n = ac.sampleRate; hatBuf = ac.createBuffer(1, n, n); const d = hatBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }
  const s = ac.createBufferSource(); s.buffer = hatBuf; const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  const g = ac.createGain(); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  s.connect(f); f.connect(g); g.connect(dest); s.start(at, Math.random() * 0.5); s.stop(at + dur + 0.02);
}
function kick(at, vol) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(140, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.14); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.28); o.connect(g); g.connect(musicGain); o.start(at); o.stop(at + 0.3); }
const MIDI = (m) => 440 * Math.pow(2, (m - 69) / 12);
// Am9 | Fmaj7#11 | Dm9 | E7sus4 -> E7
const CHORDS = [[57, 60, 64, 67, 71], [53, 57, 60, 64, 71], [50, 57, 60, 64, 65], [52, 57, 59, 62, 64]];
const BASS = [[45, 0, 0, 45, 0, 0, 57, 0, 45, 0, 55, 0, 0, 57, 0, 52], [41, 0, 0, 41, 0, 0, 53, 0, 41, 0, 48, 0, 0, 53, 0, 52],
              [38, 0, 0, 38, 0, 0, 50, 0, 38, 0, 45, 0, 0, 50, 0, 48], [40, 0, 0, 40, 0, 0, 52, 0, 40, 0, 47, 0, 50, 0, 52, 44]];
const ARP = [0, 2, 1, 3, 4, 3, 1, 2];
function startMusic() {
  const B = bus(); let step = 0, next = ac.currentTime + 0.1;
  const sched = () => {
    if (!ac) return;
    while (next < ac.currentTime + 0.2) {
      const bpm = tense > 0.5 ? 126 : 108, s16 = 60 / bpm / 4;
      if (musicOn) {
        const bar = Math.floor(step / 16) % 4, i = step % 16, ch = CHORDS[bar];
        if (i % 8 === 0 || (i === 14 && bar === 3)) kick(next, 0.95);
        if (i === 4 || i === 12) { mnoise(next, 0.12, 0.4, 1400); mnoise(next + 0.012, 0.08, 0.25, 2500); }
        if (i % 2 === 0 || tense > 0.4) mnoise(next, i % 4 === 2 ? 0.09 : 0.035, (i % 4 === 2 ? 0.12 : 0.08) * (0.8 + Math.random() * 0.3), 7000);
        const bn = BASS[bar][i]; if (bn) mv(MIDI(bn), next, s16 * 1.8, 'sawtooth', 0.4, 900, musicGain, 6);
        if (i === 2 || i === 10 || (i === 7 && bar % 2)) ch.slice(1).forEach((m) => mv(MIDI(m), next, s16 * 1.4, 'triangle', 0.085, 3000));
        if (i % 2 === 1) { const m = ch[ARP[(i >> 1) % 8]] + 12 + (bar === 3 && i > 8 ? 12 : 0); mv(MIDI(m), next, s16 * 1.2, 'square', 0.05, 4200, B.delay); mv(MIDI(m), next, s16 * 1.2, 'square', 0.055, 4200); }
        if (tense > 0.3 && i % 2 === 0) mv(MIDI(ch[0] + 24), next, s16 * 0.6, 'square', 0.05 * tense, 2500);
      }
      step++; next += 60 / (tense > 0.5 ? 126 : 108) / 4;
    }
    musicTimer = setTimeout(sched, 50);
  };
  sched();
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
