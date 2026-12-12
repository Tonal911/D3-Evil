// Back2Work: "Rewrite Their LinkedIn".
// A laid-off worker's profile (#OPENTOWORK ring, real staff sprite) scrolls up the recruiter's feed.
// Their old job shows a skill icon (calculator, book, hammer...). Pick the gig-economy rebrand card with THE SAME icon
// (click or 1/2/3) before the post scrolls out of the feed. Wrong card = the post jumps up (less time). 4 workers.
const JOBS = [
  { t: 'SENIOR ACCOUNTANT', y: 30, ic: 'calc', gig: ['SPREADSHEET', 'INFLUENCER'] },
  { t: 'HEAD LIBRARIAN', y: 25, ic: 'book', gig: ['SHUSH', 'STREAMER'] },
  { t: 'MASTER CARPENTER', y: 35, ic: 'hammer', gig: ['SHELFIE', 'GURU'] },
  { t: 'AIR TRAFFIC CTRL', y: 22, ic: 'plane', gig: ['FREELANCE', 'POINTER'] },
  { t: 'HEAD CHEF', y: 28, ic: 'pan', gig: ['GHOST KITCHEN', 'GHOST'] },
  { t: 'MASTER PLUMBER', y: 40, ic: 'plunger', gig: ['PIPE ASMR', 'CREATOR'] },
];
const NAME = { calc: 'calculator', book: 'book', hammer: 'hammer', plane: 'plane', pan: 'frying pan', plunger: 'plunger' };
const WORKERS = ['staffA', 'staffB', 'staffC', 'staffD'];
const ICONS = {
  calc: ['.kkkkkkkkkk.', '.kTTTTTTTTk.', '.kTkTkTkTTk.', '.kTTTTTTTTk.', '.kkkkkkkkkk.', '.kwwkwwkyyk.', '.kwwkwwkyyk.', '.kkkkkkkkkk.', '.kwwkwwkrrk.', '.kwwkwwkrrk.', '.kkkkkkkkkk.'],
  book: ['............', '.kkkk..kkkk.', 'kwwwwkkwwwwk', 'kwkkwkkwkkwk', 'kwwwwkkwwwwk', 'kwkkwkkwkkwk', 'kwwwwkkwwwwk', 'kwkkwkkwkkwk', 'kwwwwkkwwwwk', 'kBBBBkkBBBBk', '.kkkkkkkkkk.'],
  hammer: ['.kkkkkkkkk..', 'kGGGGGGGGGk.', 'kGwGGGGGGGkk', 'kGGGGGGGGGGk', '.kkkkbbkkkk.', '.....kbk....', '.....kbk....', '.....kbk....', '.....kbk....', '.....kbk....', '.....kkk....'],
  plane: ['.....kk.....', '....kBBk....', '....kwBk....', '..kkkBBkkk..', '.kBBBBBBBBk.', 'kBBBBBBBBBBk', '.kkkkBBkkkk.', '....kBBk....', '...kBBBBk...', '..kBkkkkBk..', '...k....k...'],
  pan: ['............', '..kkkkkk....', '.kGGGGGGk...', 'kGwwwwwwGk..', 'kGwwyywwGk..', 'kGwwyywwGkkk', 'kGwwwwwwGbbk', '.kGGGGGGkkkk', '..kkkkkk....', '............', '............'],
  plunger: ['.....kkk....', '.....kbk....', '.....kbk....', '.....kbk....', '.....kbk....', '.....kbk....', '...kkkkkk...', '..kRRRRRRk..', '.kRRRRRRRRk.', '.kRRRRRRRRk.', 'kkkkkkkkkkkk'],
};
const PAL = { k: '#1c1828', w: '#fbf6ea', T: '#9fe8e0', y: '#ffd84a', r: '#ff6b6b', R: '#d23c3c', B: '#6e9ef0', G: '#9a9aa8', b: '#8a5a2b' };
const QUIPS = ['Thirty years of accounting. Now: vibes.', 'Experience is just content you haven\'t posted yet.', 'We don\'t say "fired". We say "freed".', 'Every ending is a personal brand beginning.'];
export default {
  id: 'linkedin',
  mount(root, api) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 400; c.style.cssText = 'width:640px;height:400px;display:block;cursor:pointer';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random, sv = api.saved || {};
    const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const plan = sv.plan || (() => { const jobs = shuffle([0, 1, 2, 3, 4, 5]).slice(0, 4), wk = shuffle([0, 1, 2, 3]); return jobs.map((j, i) => ({ j, w: wk[i] })); })();
    const NEED = plan.length;
    let round = sv.r | 0, finished = false, raf = 0, last = performance.now(), cards = [], postY = 0, picked = null, flash = null, scroll = 0, wrong = -1, wrongT = 0;
    const timers = []; const later = (f, ms) => timers.push(setTimeout(f, ms));
    const load = (s) => { const i = new Image(); i.src = `/assets/chars16/${s}.png`; return i; };
    const imgs = WORKERS.map(load), boss = load('back2work'), bossTalk = load('back2work_talk');
    const FT = 46, FB = 286, PH = 118;   // feed top/bottom, post height
    const speed = () => 38 + round * 4;
    const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const T = (s, x, y, sz, col, al = 'center', f = 'Press Start 2P') => { g.font = `${sz}px '${f}', monospace`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, Math.round(x), Math.round(y)); };
    const grid = (rows, x, y, s) => rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') rect(x + i * s, y + j * s, s, s, PAL[r[i]]); });
    const spr = (im, x, y, s, frame = 0) => { if (im.complete && im.naturalWidth) g.drawImage(im, frame * 16, 10, 16, 22, Math.round(x), Math.round(y), 16 * s, 22 * s); };
    const deal = () => {
      const p = plan[round], others = shuffle([0, 1, 2, 3, 4, 5].filter((k) => k !== p.j)).slice(0, 2);
      cards = shuffle([p.j, ...others]); postY = FB - PH - 6; picked = null; wrong = -1;
      api.say(round === 0 ? 'Recruiters look for 0.4 seconds. Match their old skill to a NEW brand.' : QUIPS[(round - 1) % QUIPS.length]);
    };
    const pick = (i) => {
      if (finished || picked || i < 0 || i > 2) return;
      const p = plan[round];
      if (cards[i] !== p.j) { wrong = i; wrongT = performance.now(); postY -= 34; api.mistake('WRONG SKILL'); api.say(`A ${NAME[JOBS[cards[i]].ic]} is not a ${NAME[JOBS[p.j].ic]}. Unless you pivot hard enough.`); return; }
      picked = { i, t: performance.now() }; api.sfx.twinkle();
      round++; api.progress(round / NEED, { r: round, plan });
      later(() => { if (round >= NEED) { finished = true; api.say('Four careers, fully content-ified. Proud of us.'); later(() => api.done(), 400); } else deal(); }, 1100);
    };
    const cardX = (i) => 16 + i * 208;
    const click = (e) => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) * 640 / r.width, y = (e.clientY - r.top) * 400 / r.height;
      if (y < 296) return;
      for (let i = 0; i < 3; i++) if (x >= cardX(i) && x < cardX(i) + 200) pick(i);
    };
    c.addEventListener('mousedown', click);
    const offKey = api.onKey((e, down) => { if (down && ['1', '2', '3'].includes(e.key)) pick(+e.key - 1); });
    const ringIcon = (ic, cx, cy, s, glow) => {   // the icon inside an influencer ring light
      const r = 9 * s;
      rect(cx - r, cy - r, r * 2, r * 2, '#1c1828');
      rect(cx - r + s, cy - r + s, r * 2 - 2 * s, r * 2 - 2 * s, glow ? '#fff3a0' : '#ffd84a');
      rect(cx - r + 3 * s, cy - r + 3 * s, r * 2 - 6 * s, r * 2 - 6 * s, '#fbf6ea');
      grid(ICONS[ic], cx - 6 * s, cy - 5.5 * s, s);
    };
    const drawPost = (y, now) => {
      const p = plan[Math.min(round - (picked ? 1 : 0), NEED - 1)], job = JOBS[p.j];
      rect(28, y, 376, PH, '#1c1828'); rect(30, y + 2, 372, PH - 4, '#fbf6ea');
      // #OPENTOWORK portrait
      rect(38, y + 10, 96, 98, '#2e9e4a'); rect(44, y + 16, 84, 76, '#9fe8e0');
      spr(imgs[p.w], 54, y + 16, 3, picked ? 0 : (((now / 400) | 0) % 2 ? 0 : 0));
      rect(38, y + 92, 96, 16, '#2e9e4a'); T('#OPENTOWORK', 86, y + 101, 7, '#fbf6ea');
      // title
      T(job.t, 146, y + 24, 10, '#1c1828', 'left');
      T(`${job.y} YEARS EXPERIENCE`, 146, y + 44, 20, '#6a6478', 'left', 'VT323');
      grid(ICONS[job.ic], 146, y + 60, 4);
      if (picked) {
        rect(144, y + 23, 8 + job.t.length * 10, 3, '#d23c3c');
        const k = Math.min(1, (now - picked.t) / 200), sc = 1 + (1 - k) * 0.6;
        g.save(); g.translate(306, y + 80); g.rotate(-0.06); g.scale(sc, sc);
        rect(-104, -24, 208, 48, '#f45f8c'); rect(-100, -20, 200, 40, '#fbf6ea');
        T(job.gig[0], 0, -8, 10, '#c2185b'); T(job.gig[1], 0, 9, 10, '#c2185b'); g.restore();
      }
    };
    const skeleton = (y) => {
      rect(28, y, 376, PH, '#c9c2b0'); rect(30, y + 2, 372, PH - 4, '#e8e0cc');
      rect(40, y + 12, 60, 60, '#d4ccb8'); rect(112, y + 16, 200, 10, '#d4ccb8'); rect(112, y + 34, 140, 8, '#d4ccb8'); rect(112, y + 50, 240, 8, '#d4ccb8'); rect(40, y + 84, 330, 8, '#d4ccb8');
    };
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!finished && !picked) {
        postY -= speed() * dt; scroll += speed() * dt;
        if (postY < FT - PH * 0.55) { postY = FB - PH - 6; api.mistake('SCROLLED PAST'); api.say('He scrolled past. Bump the post. Pay for the bump.'); }
      }
      rect(0, 0, 640, 400, '#2b2340');
      // feed
      rect(14, 8, 404, 282, '#1c1828'); rect(18, 12, 396, 274, '#d8d0bc');
      g.save(); g.beginPath(); g.rect(18, FT, 396, FB - FT); g.clip();
      for (let k = -3; k <= 3; k++) if (k) skeleton(postY + k * (PH + 12));
      drawPost(postY, now);
      g.restore();
      rect(18, 12, 396, 32, '#2e5cc8'); rect(26, 18, 22, 20, '#fbf6ea'); T('in', 37, 29, 10, '#2e5cc8'); T('LINKEDOUT', 60, 29, 12, '#fbf6ea', 'left');
      for (let i = 0; i < NEED; i++) { rect(320 + i * 22, 20, 16, 16, '#1c1828'); rect(322 + i * 22, 22, 12, 12, i < round ? '#7cf29b' : '#4a6ab0'); }
      // the recruiter (Back2Work), thumb hovering
      rect(428, 8, 200, 282, '#1c1828'); rect(432, 12, 192, 274, '#3a3254');
      T('RECRUITER', 528, 30, 10, '#ffd84a');
      const talk = picked && now - picked.t < 700;
      spr(talk ? bossTalk : boss, 480, 56, 6, 0);
      // phone in hand + scroll thumb arrow
      rect(548, 150, 30, 50, '#1c1828'); rect(551, 154, 24, 40, '#6e9ef0');
      const bob = ((scroll / 6) | 0) % 2 ? 4 : 0;
      if (!picked) { g.fillStyle = '#fbf6ea'; g.beginPath(); g.moveTo(563, 158 - bob); g.lineTo(556, 168 - bob); g.lineTo(570, 168 - bob); g.fill(); rect(561, 168 - bob, 4, 14, '#fbf6ea'); }
      else T('<3', 563, 174, 10, '#f45f8c');
      // scroll-past timer
      const left = Math.max(0, Math.min(1, (postY - (FT - PH * 0.55)) / (FB - PH - 6 - (FT - PH * 0.55))));
      T('BEFORE HE SCROLLS', 528, 236, 7, '#fbf6ea');
      rect(446, 248, 164, 20, '#1c1828'); rect(448, 250, Math.round(160 * left), 16, left < 0.3 ? '#ff6b6b' : '#7cf29b');
      // cards
      const job = JOBS[plan[Math.min(round, NEED - 1)].j];
      for (let i = 0; i < 3; i++) {
        const x = cardX(i), cj = JOBS[cards[i]], hit = picked && picked.i === i, bad = wrong === i && now - wrongT < 500;
        rect(x, 296, 200, 98, '#1c1828'); rect(x + 3, 299, 194, 92, hit ? '#7cf29b' : bad ? '#ff6b6b' : '#fbf6ea');
        ringIcon(cj.ic, x + 42, 343, 3, false);
        T(cj.gig[0], x + 134, 330, cj.gig[0].length > 10 ? 7 : 8, '#1c1828'); T(cj.gig[1], x + 134, 346, 8, '#c2185b');
        rect(x + 120, 364, 28, 22, '#1c1828'); T(String(i + 1), x + 134, 376, 10, '#ffd84a');
        void job;
      }
      if (flash && now < flash.until) T(flash.t, 216, 160, 14, flash.col);
      raf = requestAnimationFrame(draw);
    };
    c.__st = () => ({ round, plan, cards, picked: !!picked, postY, NEED });
    if (round >= NEED) { finished = true; later(() => api.done(), 300); } else deal();
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); timers.forEach(clearTimeout); offKey(); c.removeEventListener('mousedown', click); } };
  },
};
