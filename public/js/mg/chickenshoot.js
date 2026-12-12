// Chicken Magazine: "Cover Shoot". The cover model (a chicken) struts around the studio, then stops and... maybe poses.
// Aim the viewfinder with the mouse (or LEFT/RIGHT) and snap (click / SPACE) the instant she STRIKES A POSE (wings up, shades on).
// Snapping while she struts = blurry, while she pecks or looks around = not a pose, pose outside the frame = missed. 3 good shots.
const NEED = 3;
// 16x16 chicken, facing right. k ink, w white, g shade, r comb, y beak/legs
const BODY = [
  '..........rr....', '.........rrrr...', '........kwwwwk..', '........kwwkwk..', '........kwwwwkyy', '........kwwwwkr.',
  'k.......kwwwwk..', 'kk.....kwwwwwk..', 'kwk...kwwwwwwk..', 'kwwkkkwwwwwwwk..', 'kwwwwwwggwwwwk..', '.kwwwwgggwwwk...',
  '..kwwwwggwwk....', '...kkkkkkkk.....'];
const LEGS = [['.....y...y......', '....yy..yy......'], ['.....y....y.....', '....yy....yy....'], ['......y..y......', '.....yy.yy......']];
const WING = ['....kk', '...kwk', '..kwwk', '.kwwk.', 'kwwk..', 'kkk...'];   // a wing thrown up-forward: ta-da
const PAL = { k: '#1c1828', w: '#fbf6ea', g: '#d8d0c0', r: '#e03a3a', y: '#f0a030' };
const BLUR = ['Blurry. Like our readers\' eyesight.', 'She was WALKING. We are not a sports magazine.'];
const NOTPOSE = { peck: 'That is a peck. We do not print pecks.', look: 'She is just standing there. Where is the ATTITUDE?' };
const GOOD = ['YES. Give me CORN. Give me ATTITUDE.', 'Cover. Of. The. Year. They cannot read it but they will FEEL it.', 'Gorgeous. Somebody get her a worm.'];
export default {
  id: 'chickenshoot',
  mount(root, api) {
    const W = 320, H = 200, FLOOR = 158, FW = 76;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    c.style.cssText = 'width:640px;height:400px;image-rendering:pixelated;display:block;cursor:none';
    root.appendChild(c); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = api.rng || Math.random;
    let n = Math.min(NEED, (api.saved && api.saved.n) | 0), raf = 0, last = performance.now(), fin = false;
    let fx = 160, keyL = false, keyR = false, flash = 0, cool = 0, shots = [], talkUntil = 0, li = 0;
    const timers = []; const later = (f, ms) => timers.push(setTimeout(f, ms));
    const ph = new Image(); ph.src = '/assets/chars16/chickenmag.png';
    const phT = new Image(); phT.src = '/assets/chars16/chickenmag_talk.png';
    for (let i = 0; i < n; i++) shots.push({ pose: i % 3, dir: i % 2 ? -1 : 1 });
    const say = (t) => { api.say(t); talkUntil = performance.now() + 1000; };
    say(n ? 'She is back from her corn break. Positions!' : 'Our readers cannot read. The cover is EVERYTHING. Shoot her.');
    // the model's state machine: strut -> stop (pose / peck / look) -> strut ...
    const hen = { x: 200, dir: -1, st: 'strut', tx: 120, t0: performance.now(), until: 0, pose: 0, sincePose: 0 };
    const nextStop = (now) => {
      const r = R(), mustPose = hen.sincePose >= 1;
      if (mustPose || r < 0.45) { hen.st = 'puff'; hen.until = now + 300; hen.pose = (R() * 3) | 0; hen.sincePose = 0; }
      else { hen.st = r < 0.75 ? 'peck' : 'look'; hen.until = now + 650 + R() * 300; hen.sincePose++; }
      hen.t0 = now;
    };
    const strut = (now) => { let tx; do tx = 64 + R() * 196; while (Math.abs(tx - hen.x) < 40); hen.tx = tx; hen.dir = tx > hen.x ? 1 : -1; hen.st = 'strut'; hen.t0 = now; };
    const snap = () => {
      const now = performance.now();
      if (fin || now < cool) return;
      cool = now + 380; flash = now; api.sfx.step();
      const inFrame = Math.abs(hen.x - fx) < FW / 2 - 12;
      if (hen.st === 'pose' && inFrame) {
        shots.push({ pose: hen.pose, dir: hen.dir }); n++; api.sfx.clap(); api.progress(n / NEED, { n });
        if (n >= NEED) { fin = true; hen.until = now + 99999; say('That is the cover. Print it. Do NOT add words.'); later(() => api.done(), 800); return; }
        say(GOOD[li++ % GOOD.length]);
        hen.until = Math.min(hen.until, now + 150);
      } else if (hen.st === 'pose') { api.mistake('MISSED HER! AIM'); say('You shot the BACKDROP. The backdrop is not the cover.'); }
      else if (hen.st === 'strut') { api.mistake('BLURRY'); say(BLUR[li++ % 2]); }
      else if (hen.st === 'puff') { api.mistake('TOO EARLY'); say('Wait for it. She is still getting into character.'); }
      else { api.mistake('NOT A POSE'); say(NOTPOSE[hen.st]); }
    };
    const mm = (e) => { const r = c.getBoundingClientRect(); fx = Math.max(FW / 2, Math.min(W - FW / 2, (e.clientX - r.left) * W / r.width)); };
    c.addEventListener('mousemove', mm); c.addEventListener('mousedown', snap);
    const offKey = api.onKey((e, down) => {
      if (e.key === 'ArrowLeft') keyL = down; else if (e.key === 'ArrowRight') keyR = down;
      else if (down && !e.repeat && (e.key === ' ' || e.key === 'Enter')) snap();
    });
    const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const T = (s, x, y, sz, col, al = 'center') => { g.font = `${sz}px 'Press Start 2P'`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'top'; g.fillText(s, Math.round(x), Math.round(y)); };
    const map = (rows, x, y, s, dir, ox = 0, oy = 0) => {
      rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const ch = row[i]; if (ch === '.') continue; const cx = dir > 0 ? ox + i : 15 - (ox + i); px(x + cx * s, y + (oy + j) * s, s, s, PAL[ch]); } });
    };
    // draw the chicken with its feet at (x, y)
    const chicken = (x, y, s, dir, st, now, pose = 0) => {
      const L = s * 16, x0 = Math.round(x - L / 2), y0 = Math.round(y - L);
      const walk = st === 'strut' ? Math.floor(now / 110) % 2 : 0, bob = st === 'strut' ? walk * -s : 0, puff = st === 'puff' ? -s : 0;
      if (st === 'peck') {   // head goes down to the floor, rhythmically
        const dn = Math.floor(now / 140) % 2 ? 7 : 4;
        map(BODY.slice(6), x0, y0 + bob, s, dir, 0, 6); map(LEGS[0], x0, y0, s, dir, 0, 14);
        map(BODY.slice(0, 6).map((r) => r.slice(8)), x0, y0, s, dir, 10, dn);
        return;
      }
      map(BODY, x0, y0 + bob + puff, s, dir, 0, 0);
      if ((st === 'pose' && pose !== 1) || st === 'puff') map(WING, x0, y0 + puff, s, dir, 11, 4);
      map(st === 'pose' && pose === 2 ? [LEGS[2][0], '................'] : LEGS[st === 'strut' ? 1 + walk : 0].map((r, j) => r), x0, y0, s, dir, 0, 14);
      if (st === 'look' && Math.floor(now / 250) % 2) { px(x0 + (dir > 0 ? 11 : 4) * s, y0 + 3 * s, s, s, PAL.w); px(x0 + (dir > 0 ? 9 : 6) * s, y0 + 3 * s, s, s, PAL.k); }
      if (st === 'pose') {   // shades ON
        const ex = dir > 0 ? 10 : 2; px(x0 + ex * s, y0 + 3 * s - 1, 4 * s, s + 2, '#1c1828'); px(x0 + (ex + (dir > 0 ? 2 : 1)) * s, y0 + 3 * s, s, 1, '#9fe8e0');
        if (pose === 1) map(['....kk', '...kwk', '..kwk.', 'kkwk..'], x0, y0 - 1 * s, s, dir, 10, 7);   // a wing on the hip
      }
    };
    const sparkle = (x, y, sz, col) => { px(x - sz, y, sz * 2 + 1, 1, col); px(x, y - sz, 1, sz * 2 + 1, col); px(x - 1, y - 1, 3, 3, col); };
    const polaroid = (sh, x, y, now) => {
      px(x, y, 30, 34, '#1c1828'); px(x + 1, y + 1, 28, 32, '#fbf6ea'); px(x + 3, y + 3, 24, 22, ['#f45f8c', '#9fe8e0', '#ffd84a'][sh.pose]);
      g.save(); g.beginPath(); g.rect(x + 3, y + 3, 24, 22); g.clip(); chicken(x + 15, y + 25, 1, sh.dir, 'pose', now, sh.pose); g.restore();
    };
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (keyL) fx -= 150 * dt; if (keyR) fx += 150 * dt; fx = Math.max(FW / 2, Math.min(W - FW / 2, fx));
      // hen brain
      if (!fin) {
        if (hen.st === 'strut') { hen.x += hen.dir * 62 * dt; if ((hen.dir > 0 && hen.x >= hen.tx) || (hen.dir < 0 && hen.x <= hen.tx)) { hen.x = hen.tx; nextStop(now); } }
        else if (now > hen.until) {
          if (hen.st === 'puff') { hen.st = 'pose'; hen.until = now + 700; hen.t0 = now; api.sfx.twinkle(); }
          else strut(now);
        }
      }
      // studio: dark room, pink paper sweep, two softboxes
      px(0, 0, W, H, '#241e34');
      px(44, 10, 232, FLOOR - 4, '#f45f8c'); px(44, FLOOR - 20, 232, 26, '#f77aa0'); px(44, 10, 232, 3, '#ff9bbb');
      px(0, FLOOR + 6, W, H - FLOOR, '#3a3150'); px(44, FLOOR + 6, 232, 2, '#c2456c');
      [[6, -1], [282, 1]].forEach(([x, d]) => { px(x + 14, 46, 4, 120, '#4a3f5c'); px(x + 6, 166, 20, 4, '#4a3f5c'); px(x, 18, 32, 30, '#1c1828'); px(x + 2, 20, 28, 26, '#fbf6ea'); px(x + 4, 22, 24, 22, '#fff8e0'); });
      T('CHICKEN', 160, 16, 8, 'rgba(255,255,255,.35)'); T('MAGAZINE', 160, 26, 6, 'rgba(255,255,255,.35)');
      // corn on the floor for set dressing
      [[70, 2], [236, 1]].forEach(([x]) => { px(x, FLOOR + 2, 3, 3, '#ffd84a'); px(x + 6, FLOOR + 4, 3, 3, '#ffd84a'); });
      // the model
      const st = fin ? 'pose' : hen.st;
      px(hen.x - 18, FLOOR, 36, 4, 'rgba(0,0,0,.25)');
      chicken(hen.x, FLOOR + 2, 3, hen.dir, st, now, hen.pose);
      if (st === 'pose') { const k = (now / 90) | 0; sparkle(hen.x - 28, FLOOR - 50, 4 + (k % 2), '#ffd84a'); sparkle(hen.x + 26, FLOOR - 34, 3 + ((k + 1) % 2), '#fbf6ea'); T('POSE!', hen.x, FLOOR - 88, 8, '#ffd84a'); }
      if (st === 'puff') sparkle(hen.x, FLOOR - 58, 2, '#ffd84a');
      // viewfinder
      const vx = Math.round(fx - FW / 2), vy = FLOOR - 74, vh = 82, col = st === 'pose' && Math.abs(hen.x - fx) < FW / 2 - 12 ? '#7cf29b' : '#fbf6ea';
      [[0, 0, 1, 1], [FW, 0, -1, 1], [0, vh, 1, -1], [FW, vh, -1, -1]].forEach(([ox, oy, sx, sy]) => { px(vx + ox - (sx < 0 ? 2 : 0), vy + oy - (sy < 0 ? 2 : 0), 12 * sx, 2 * sy, col); px(vx + ox - (sx < 0 ? 2 : 0), vy + oy - (sy < 0 ? 2 : 0), 2 * sx, 12 * sy, col); });
      px(fx - 4, vy + vh / 2, 9, 1, col); px(fx, vy + vh / 2 - 4, 1, 9, col);
      px(vx + 2, vy + 4, 4, 4, Math.floor(now / 400) % 2 ? '#ff4040' : '#7a2020'); T('REC', vx + 9, vy + 4, 4, '#fbf6ea', 'left');
      // the photographer (front left) with the camera
      const tk = talkUntil > now && Math.floor(now / 140) % 2;
      if (ph.complete && ph.naturalWidth) g.drawImage(tk ? phT : ph, 0, 0, 16, 32, 2, 112, 48, 96);
      px(30, 166, 26, 18, '#1c1828'); px(32, 168, 22, 14, '#4a3f5c'); px(48, 170, 12, 10, '#1c1828'); px(50, 172, 8, 6, '#6e9ef0'); px(34, 163, 8, 4, '#1c1828');
      if (now - flash < 160) { px(36, 158, 6, 6, '#ffffff'); g.fillStyle = `rgba(255,255,255,${0.7 * (1 - (now - flash) / 160)})`; g.fillRect(0, 0, W, H); }
      // the wall of approved shots
      g.strokeStyle = '#c8c0ac'; g.lineWidth = 1; g.beginPath(); g.moveTo(200, 37); g.quadraticCurveTo(258, 46, 318, 37); g.stroke();
      for (let i = 0; i < NEED; i++) { const x = 212 + i * 34, y = 40; if (shots[i]) polaroid(shots[i], x, y, now); else { px(x, y, 30, 34, 'rgba(255,255,255,.12)'); T('?', x + 15, y + 13, 8, 'rgba(255,255,255,.3)'); } }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    c.__st = () => ({ n, st: hen.st, x: hen.x, fx, FW, cool: performance.now() < cool });
    return { destroy() { cancelAnimationFrame(raf); timers.forEach(clearTimeout); c.removeEventListener('mousemove', mm); c.removeEventListener('mousedown', snap); offKey(); } };
  },
};
