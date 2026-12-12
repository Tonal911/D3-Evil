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
  lose() { [392, 349, 311, 262].forEach((f, i) => tone(f, 0.35, 'triangle', 0.18, i * 0.3)); },
};

// lo-fi office loop (bass + chords), swaps to tense when told
let tense = 0;
export function setTension(v) { tense = v; }
function startMusic() {
  const prog = [[220, 277, 330], [196, 247, 294], [175, 220, 262], [196, 247, 311]];
  let i = 0;
  const beat = () => {
    if (!ac) return;
    const ch = prog[Math.floor(i / 4) % 4];
    if (musicOn) {
      if (i % 2 === 0) tone(ch[0] / 2, 0.3, 'triangle', 0.5, 0, 1, musicGain);
      if (i % 4 === 1) ch.forEach((f) => tone(f, 0.5, 'sine', 0.12, 0, 1, musicGain));
      if (tense > 0.3 && i % 2 === 1) tone(ch[2] * 2, 0.08, 'square', 0.08 * tense, 0, 1, musicGain);
    }
    i++;
    musicTimer = setTimeout(beat, tense > 0.5 ? 240 : 320);
  };
  beat();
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
