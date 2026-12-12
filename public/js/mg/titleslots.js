// Back2Work: "Job Title Slot Machine".
// A laid-off worker (real staff sprite) wants a shiny new title instead of a salary. Above each reel is the picture they asked for.
// SPACE (or Enter / click) stops the next reel. Lands on the wanted picture: locked. Wrong picture: buzz, that reel keeps spinning.
// 3 titles ("CHIEF PIZZA WIZARD"...).
const REELS = [
  [['CHIEF', 'crown'], ['SENIOR', 'cane'], ['JUNIOR', 'bottle'], ['GLOBAL', 'globe'], ['INTERIM', 'hourglass']],
  [['PIZZA', 'pizza'], ['CRYPTO', 'coin'], ['VIBES', 'rainbow'], ['COFFEE', 'cup'], ['HUSTLE', 'bolt']],
  [['OFFICER', 'badge'], ['WIZARD', 'hat'], ['NINJA', 'shuriken'], ['EVANGELIST', 'megaphone'], ['DJ', 'phones']],
];
const PAL = { k: '#1c1828', w: '#fbf6ea', y: '#ffd84a', Y: '#c09a10', r: '#d23c3c', R: '#ff6b6b', b: '#8a5a2b', B: '#6e9ef0', C: '#2e5cc8', g: '#2e9e4a', G: '#9a9aa8', T: '#9fe8e0', p: '#f45f8c', P: '#7a4aa0' };
const ICON = {
  crown: ['............', '............', '.k...kk...k.', 'kyk.kyyk.kyk', 'kyykyyyykyyk', 'kyyyyyyyyyyk', 'kyyryyyyByyk', 'kyyyyyyyyyyk', 'kYYYYYYYYYYk', 'kkkkkkkkkkkk', '............', '............'],
  cane: ['...kkkkk....', '..kbbbbbk...', '.kbk...kbk..', '.kbk...kbk..', '.kk....kbk..', '.......kbk..', '.......kbk..', '.......kbk..', '.......kbk..', '.......kbk..', '.......kbk..', '.......kkk..'],
  bottle: ['.....kk.....', '....kppk....', '....kppk....', '...kkkkkk...', '..kTTTTTTk..', '..kwwwwwwk..', '..kwkwwwwk..', '..kwwwwwwk..', '..kwkwwwwk..', '..kwwwwwwk..', '..kwwwwwwk..', '...kkkkkk...'],
  globe: ['...kkkkkk...', '..kBBggBBk..', '.kBggggBBBk.', 'kBBgggBBBBBk', 'kBBBggBBBggk', 'kBBBBBBBgggk', 'kBggBBBBBggk', 'kBgggBBBBBBk', '.kBggBBBBBk.', '..kBBBBBBk..', '...kkkkkk...', '............'],
  hourglass: ['kkkkkkkkkkkk', '.kwwwwwwwwk.', '.kwyyyyyywk.', '..kwyyyywk..', '...kwyywk...', '....kwwk....', '....kwwk....', '...kwwywk...', '..kwwyywwk..', '.kwyyyyyywk.', '.kyyyyyyyyk.', 'kkkkkkkkkkkk'],
  pizza: ['kkkkkkkkkkkk', 'kbbbbbbbbbbk', 'kbbbbbbbbbbk', '.kyyRyyyyyk.', '.kyRRyyyRyk.', '..kyyyyRRk..', '..kyRyyyyk..', '...kyRRyk...', '...kyyyyk...', '....kyyk....', '....kyk.....', '.....k......'],
  coin: ['...kkkkkk...', '..kyyyyyyk..', '.kyYYYYYYyk.', 'kyYyyyyyyYyk', 'kyYyykYyyYyk', 'kyYykkkyyYyk', 'kyYyyykyyYyk', 'kyYykkkyyYyk', 'kyYyykyyyYyk', '.kyYYYYYYyk.', '..kyyyyyyk..', '...kkkkkk...'],
  rainbow: ['............', '...kkkkkk...', '..kRRRRRRk..', '.kRyyyyyyRk.', 'kRyggggggyRk', 'kRygBBBBgyRk', 'kRygBkkBgyRk', 'kRygk..kgyRk', 'kRygk..kgyRk', 'kkkk....kkkk', '............', '............'],
  cup: ['..k..k..k...', '...k..k..k..', '..k..k..k...', '............', 'kkkkkkkkk...', 'kwwwwwwwkkk.', 'kwbbbbbwk.k.', 'kwwwwwwwk.k.', 'kwwwwwwwkkk.', '.kwwwwwk....', '..kkkkk.....', '............'],
  bolt: ['......kkkk..', '.....kyyk...', '....kyyk....', '...kyyk.....', '..kyyykkkk..', '.kyyyyyyyk..', '..kkkkyyk...', '....kyyk....', '...kyyk.....', '..kyk.......', '.kk.........', '............'],
  badge: ['.....kk.....', '....kyyk....', '....kyyk....', 'kkkkyyyykkkk', 'kyyyyyyyyyyk', '.kyyyYYyyyk.', '..kyyYYyyk..', '..kyyyyyyk..', '.kyyykkyyyk.', '.kyyk..kyyk.', 'kyk......kyk', 'kk........kk'],
  hat: ['.....kk.....', '....kPPk....', '....kPyk....', '...kPPPPk...', '...kPyPPk...', '..kPPPPyPk..', '..kPPPPPPk..', '.kPyPPPPPPk.', '.kPPPPPyPPk.', 'kkkkkkkkkkkk', 'kPPPPPPPPPPk', 'kkkkkkkkkkkk'],
  shuriken: ['.....k......', '....kGk.....', '....kGGk....', 'kk..kGGk....', 'kGGkkGGkkkk.', '.kGGGkkGGGGk', 'kGGGGkkGGGk.', '.kkkkGGkkGGk', '....kGGk..kk', '....kGGk....', '.....kGk....', '......k.....'],
  megaphone: ['.........kk.', '.......kkRk.', '.....kkRRRk.', 'kkkkkRRRRRk.', 'kwwkRRRRRRk.', 'kwwkRRRRRRk.', 'kkkkkRRRRRk.', '...kk.kkRRk.', '...kk...kkk.', '...kk.......', '............', '............'],
  phones: ['...kkkkkk...', '..kGGGGGGk..', '.kGk....kGk.', 'kGk......kGk', 'kGk......kGk', 'kkkk....kkkk', 'kppk....kppk', 'kppk....kppk', 'kppk....kppk', 'kkkk....kkkk', '............', '............'],
};
const STAFF = ['staffA', 'staffB', 'staffC', 'staffD'];
const OLD = ['30 YRS: DENTIST', '25 YRS: ACTUARY', '40 YRS: WELDER', '33 YRS: JUDGE'];
const LINES = ['A title is just a raise we don\'t have to pay.', 'Titles are free. Salaries are not. Do the math.', 'Nobody says no to "Global". Not even the globe.'];
export default {
  id: 'titleslots',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 400; c.style.cssText = 'width:640px;height:400px;display:block;cursor:pointer';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random, sv = api.saved || {};
    const NEED = 3, N = 5, CH = 62;
    const plan = sv.plan || Array.from({ length: NEED }, (_, i) => ({ want: [0, 1, 2].map(() => (R() * N) | 0), w: (i + ((R() * 4) | 0)) % 4 }));
    let round = sv.r | 0, finished = false, raf = 0, last = performance.now(), stop = 0, pos = [0, 0, 0], spd = [0, 0, 0], lock = [false, false, false], bad = [-9, -9, -9], won = 0;
    const timers = []; const later = (f, ms) => timers.push(setTimeout(f, ms));
    const load = (s) => { const i = new Image(); i.src = `/assets/chars16/${s}.png`; return i; };
    const imgs = STAFF.map(load), talks = STAFF.map((s) => load(s + '_talk'));
    const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const T = (s, x, y, sz, col, al = 'center', f = 'Press Start 2P') => { g.font = `${sz}px '${f}', monospace`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, Math.round(x), Math.round(y)); };
    const grid = (rows, x, y, s) => rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') rect(x + i * s, y + j * s, s, s, PAL[r[i]]); });
    const spr = (im, x, y, s) => { if (im.complete && im.naturalWidth) g.drawImage(im, 0, 10, 16, 22, Math.round(x), Math.round(y), 16 * s, 22 * s); };
    const RX = (i) => 204 + i * 142, RW = 128, RY = 132;   // reel windows (3 rows of CH)
    const deal = () => {
      stop = 0; lock = [false, false, false]; won = 0;
      pos = [0, 1, 2].map(() => R() * N); spd = [0, 1, 2].map((i) => 3.6 + round * 0.45 + i * 0.35 + R() * 0.3);
      api.say(round === 0 ? 'Give them a title. Titles are free. Match the pictures.' : LINES[round % LINES.length]);
    };
    const center = (i) => ((Math.round(pos[i]) % N) + N) % N;
    const press = () => {
      if (finished || won || stop > 2) return;
      const i = stop, want = plan[round].want[i], got = center(i);
      if (got !== want) { bad[i] = performance.now(); api.mistake('WRONG PICTURE'); api.say(`"${REELS[i][got][0]}"? They asked for "${REELS[i][want][0]}". Read the room.`); return; }
      pos[i] = Math.round(pos[i]); lock[i] = true; stop++; api.sfx.pop();
      api.progress((round + stop / 3) / NEED, { r: round, plan });
      if (stop === 3) {
        won = performance.now(); api.sfx.twinkle(); round++;
        api.progress(round / NEED, { r: round, plan });
        api.say(`Congratulations, ${plan[round - 1].want.map((w, k) => REELS[k][w][0]).join(' ')}. Unpaid.`);
        later(() => { if (round >= NEED) { finished = true; later(() => api.done(), 200); } else deal(); }, 1300);
      }
    };
    c.addEventListener('mousedown', press);
    const offKey = api.onKey((e, down) => { if (down && !e.repeat && [' ', 'Enter', 'ArrowDown'].includes(e.key)) press(); });
    const drawReel = (i, now) => {
      const x = RX(i), want = plan[Math.min(round - (won ? 1 : 0), NEED - 1)].want[i];
      const isBad = now - bad[i] < 450, active = !won && i === stop;
      rect(x - 4, RY - 4, RW + 8, CH * 3 + 8, active ? (Math.sin(now / 120) > 0 ? '#ffd84a' : '#c09a10') : '#1c1828');
      rect(x, RY, RW, CH * 3, isBad ? '#ff6b6b' : lock[i] ? '#c8f5d4' : '#fbf6ea');
      g.save(); g.beginPath(); g.rect(x, RY, RW, CH * 3); g.clip();
      const base = Math.floor(pos[i]);
      for (let k = base - 2; k <= base + 2; k++) {
        const sym = REELS[i][((k % N) + N) % N], y = RY + CH + (pos[i] - k) * CH;
        grid(ICON[sym[1]], x + 10, y + 7, 4);
        T(sym[0], x + 90, y + CH / 2, sym[0].length > 7 ? 6 : 8, '#1c1828');
        rect(x, y + CH - 1, RW, 2, '#d8ccb4');
      }
      g.restore();
      // shading top/bottom rows so the payline pops
      rect(x, RY, RW, CH, 'rgba(28,24,40,.35)'); rect(x, RY + CH * 2, RW, CH, 'rgba(28,24,40,.35)');
      if (lock[i]) { g.strokeStyle = '#2e9e4a'; g.lineWidth = 4; g.strokeRect(x + 2, RY + CH + 2, RW - 4, CH - 4); }
      // wanted picture above the reel
      rect(x + 24, 60, 80, 62, '#1c1828'); rect(x + 27, 63, 74, 56, lock[i] ? '#7cf29b' : '#fbf6ea');
      grid(ICON[REELS[i][want][1]], x + 40, 67, 4);
      g.fillStyle = '#ffd84a'; g.beginPath(); g.moveTo(x + 56, 124); g.lineTo(x + 72, 124); g.lineTo(x + 64, 130); g.fill();
    };
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      for (let i = 0; i < 3; i++) if (!lock[i] && !finished) pos[i] = (pos[i] + spd[i] * dt) % N;
      rect(0, 0, 640, 400, '#2b2340');
      // worker
      const p = plan[Math.min(round - (won ? 1 : 0), NEED - 1)];
      rect(10, 60, 168, 260, '#1c1828'); rect(14, 64, 160, 252, '#3a3254');
      T('NEEDS A', 94, 84, 10, '#fbf6ea'); T('NEW TITLE', 94, 102, 10, '#ffd84a');
      const cheer = won && now - won < 1200;
      spr(cheer ? talks[p.w] : imgs[p.w], 46, 130 - (cheer ? Math.abs(Math.sin(now / 90)) * 10 : 0), 6);
      rect(22, 270, 144, 34, '#fbf6ea'); T(OLD[p.w], 94, 287, 20, '#6a6478', 'center', 'VT323');
      if (!cheer) rect(40, 288, 108, 2, '#d23c3c');
      // machine
      rect(186, 8, 446, 384, '#1c1828'); rect(190, 12, 438, 376, '#a8325d'); rect(190, 12, 438, 40, '#f45f8c');
      for (let k = 0; k < 18; k++) rect(200 + k * 24, 18 + (k % 2) * 26, 8, 8, Math.sin(now / 150 + k) > 0 ? '#ffd84a' : '#fbf6ea');
      T('TITLE-O-MATIC', 409, 33, 14, '#1c1828');
      for (let i = 0; i < 3; i++) drawReel(i, now);
      g.fillStyle = '#ffd84a';
      g.beginPath(); g.moveTo(192, RY + CH * 1.5 - 12); g.lineTo(202, RY + CH * 1.5); g.lineTo(192, RY + CH * 1.5 + 12); g.fill();
      g.beginPath(); g.moveTo(626, RY + CH * 1.5 - 12); g.lineTo(616, RY + CH * 1.5); g.lineTo(626, RY + CH * 1.5 + 12); g.fill();
      // title plate
      rect(200, 334, 418, 46, '#1c1828');
      const words = [0, 1, 2].map((k) => (lock[k] ? REELS[k][p.want[k]][0] : '___'));
      T(words.join(' '), 409, 352, words.join(' ').length > 22 ? 10 : 12, won ? '#7cf29b' : '#ffd84a');
      T(won ? 'OFFICIAL! (UNPAID)' : 'SPACE = STOP', 409, 370, 7, won ? '#9fe8e0' : '#9a9aa8');
      for (let i = 0; i < NEED; i++) { rect(30 + i * 44, 330, 32, 32, '#1c1828'); rect(33 + i * 44, 333, 26, 26, i < round ? '#7cf29b' : '#4a3f5c'); }
      raf = requestAnimationFrame(draw);
    };
    c.__st = () => ({ round, stop, won: !!won, center: [0, 1, 2].map(center), frac: pos.map((v) => v - Math.round(v)), want: plan[Math.min(round, NEED - 1)].want, NEED });
    if (round >= NEED) { finished = true; later(() => api.done(), 300); } else deal();
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); timers.forEach(clearTimeout); offKey(); c.removeEventListener('mousedown', press); } };
  },
};
