// Gameplay: tapes (spline paths) with a ball at each end. Tap a ball -> it rolls along its own path
// to the other end, eating the line. Another tape's ball sitting on the route blocks it (lose a heart).
'use strict';
const PALETTE = { // from line_* / ball_* materials (_BaseColor, _SColor)
  blue1: { line: [83, 172, 196], ball: [0, 136, 255], dark: [0, 70, 160] },
  blue2: { line: [16, 46, 175], ball: [1, 0, 178], dark: [0, 0, 100] },
  brown1: { line: [120, 42, 20], ball: [109, 40, 40], dark: [60, 16, 16] },
  gray1: { line: [147, 147, 147], ball: [126, 126, 126], dark: [70, 70, 70] },
  green1: { line: [102, 163, 3], ball: [27, 172, 0], dark: [10, 100, 0] },
  green2: { line: [13, 101, 0], ball: [18, 113, 0], dark: [6, 60, 0] },
  orange1: { line: [222, 170, 0], ball: [232, 140, 8], dark: [150, 70, 0] },
  pink1: { line: [193, 124, 168], ball: [241, 93, 110], dark: [150, 40, 70] },
  purple1: { line: [128, 0, 168], ball: [104, 0, 199], dark: [60, 0, 120] },
  red1: { line: [200, 56, 56], ball: [219, 41, 28], dark: [130, 10, 10] },
  yellow1: { line: [230, 217, 5], ball: [213, 175, 8], dark: [140, 110, 0] },
};
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const Board = (() => {
  const BALL_R = 0.2, SWEEP = 0.2, SKIN = 0.1; // grazing contacts (<0.1 overlap) do not block: all 587 levels solvable (tools/solve.mjs)
  let cv, g, W = 0, H = 0, dpr = 1;
  let tapes = [], level = null, cam = { x: 0, y: 0, s: 50, fit: 50, minS: 10, maxS: 200 };
  let view = { x: 0, y: 0, w: 0, h: 0, pad: 0 }; // board viewport in screen px (set by the UI)
  let cutTarget = null; // line under the finger while choosing what to cut
  let fx = [], time = 0, opening = 0, hearts = 3, maxHearts = 3, busyEnd = false;
  let hint = null, tutorial = null, frozen = false, cutMode = false;
  const ev = {}; // callbacks: onTap, onHit, onRemoved, onWin, onHeartsOut, onProgress
  const ballCache = {};
  let shadowImg = null, splashImgs = [];
  const stats = { taps: 0, hits: 0, hintsUsed: 0, t0: 0 };

  function init(canvas) {
    cv = canvas; g = cv.getContext('2d');
    shadowImg = new Image(); shadowImg.src = UI.sprite('mianpian');
    for (let i = 1; i <= 5; i++) { const im = new Image(); im.src = UI.sprite('pm' + i); splashImgs.push(im); }
    resize(); addEventListener('resize', resize);
    bindInput();
    requestAnimationFrame(loop);
  }
  function resize() {
    const r = cv.parentElement.getBoundingClientRect();
    dpr = Math.min(2.5, devicePixelRatio || 1);
    W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    if (!view.w) Object.assign(view, { x: 0, y: 0, w: W, h: H });
    if (level) fitCamera(false);
  }
  function setViewport(x, y, w, h, pad) { Object.assign(view, { x, y, w, h, pad: pad || 0 }); if (level) fitCamera(false); }
  function setViewInsets(topPx, bottomPx) { setViewport(0, topPx, W, H - topPx - bottomPx, 0); }

  // ---------- geometry ----------
  function sample(segs) {
    const P = [];
    for (let k = 0; k < segs.length; k++) {
      const [x0, y0, x1, y1, x2, y2, x3, y3] = segs[k];
      const len = Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2);
      const n = Math.max(4, Math.ceil(len / 0.03));
      for (let i = (k ? 1 : 0); i <= n; i++) {
        const t = i / n, u = 1 - t;
        P.push(u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3);
      }
    }
    const n = P.length / 2, cum = new Float32Array(n);
    for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(P[2 * i] - P[2 * i - 2], P[2 * i + 1] - P[2 * i - 1]);
    return { P: new Float32Array(P), cum, L: cum[n - 1] };
  }
  function at(t, s) { // point at arc length s
    const { P, cum, L } = t;
    s = Math.max(0, Math.min(L, s));
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] < s) lo = m; else hi = m; }
    const seg = cum[hi] - cum[lo] || 1, f = (s - cum[lo]) / seg;
    return [P[2 * lo] + (P[2 * hi] - P[2 * lo]) * f, P[2 * lo + 1] + (P[2 * hi + 1] - P[2 * lo + 1]) * f, lo];
  }
  function startPos(t) { return [t.P[0], t.P[1]]; }
  function endPos(t) { const n = t.P.length; return [t.P[n - 2], t.P[n - 1]]; }

  // ---------- level ----------
  function load(L, opts = {}) {
    level = L; tapes = []; fx = []; hint = null; frozen = false; busyEnd = false; cutMode = false;
    hearts = maxHearts = opts.hearts || 3;
    Object.assign(stats, { taps: 0, hits: 0, hintsUsed: 0, t0: performance.now() });
    for (const d of L.tapes) {
      const s = sample(d.segs);
      const pal = PALETTE[d.color] || PALETTE.gray1;
      tapes.push(Object.assign(s, {
        id: d.id, color: d.color, pal, w: Math.max(d.w, 0.05), z: d.z || 0,
        rS: BALL_R * (d.ev || 1), rE: BALL_R * (d.eev || 1), speed: d.speed || 5, click: d.click || 0.35,
        enc: d.enc, state: 'idle', dir: 1, d: 0, v: 0, hitT: 0, flash: 0, shake: 0, shakeDir: [0, 0], appear: 0,
      }));
    }
    // draw order: farther (larger z) first, then authoring order
    tapes.forEach((t, i) => t.order = i);
    tapes.sort((a, b) => (b.z - a.z) || (a.order - b.order));
    opening = 0;
    tutorial = L.tut || null;
    fitCamera(true);
    emit('onProgress', 0, tapes.length);
  }
  function bounds() {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const t of tapes) for (let i = 0; i < t.P.length; i += 2) {
      const x = t.P[i], y = t.P[i + 1];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return [x0, y0, x1, y1]; // endpoint radii are covered by view.pad
  }
  function fitCamera(reset) {
    const [x0, y0, x1, y1] = bounds();
    const aw = Math.max(50, view.w - 2 * view.pad), ah = Math.max(50, view.h - 2 * view.pad);
    const s = Math.min(aw / (x1 - x0), ah / (y1 - y0));
    cam.fit = s; cam.minS = s * 0.9; cam.maxS = Math.max(s * 4, 140);
    if (reset || cam.s < cam.minS) { cam.s = s; cam.x = (x0 + x1) / 2; cam.y = (y0 + y1) / 2; cam.cx = cam.x; cam.cy = cam.y; }
    clampCam();
  }
  function clampCam() {
    const [x0, y0, x1, y1] = bounds();
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const hw = Math.max(0, (x1 - x0) / 2 - view.w / 2 / cam.s * 0.6), hh = Math.max(0, (y1 - y0) / 2 - view.h / 2 / cam.s * 0.6);
    cam.x = Math.max(cx - hw, Math.min(cx + hw, cam.x)); cam.y = Math.max(cy - hh, Math.min(cy + hh, cam.y));
  }
  const vcx = () => view.x + view.w / 2, vcy = () => view.y + view.h / 2;
  const sx = x => (x - cam.x) * cam.s + vcx();
  const sy = y => -(y - cam.y) * cam.s + vcy();
  const wx = px => (px - vcx()) / cam.s + cam.x;
  const wy = py => -(py - vcy()) / cam.s + cam.y;

  // ---------- rules ----------
  function originR(t) { return t.dir > 0 ? t.rS : t.rE; }
  function farR(t) { return t.dir > 0 ? t.rE : t.rS; }
  function movingPos(t) { const s = t.dir > 0 ? t.d : t.L - t.d; return at(t, s); }
  // balls of tape u that can block others
  function ballsOf(u, includeMoving = true) {
    if (u.state === 'gone' || u.state === 'done') return [];
    if (u.state === 'idle') return [[...startPos(u), u.rS], [...endPos(u), u.rE]];
    const far = u.dir > 0 ? [...endPos(u), u.rE] : [...startPos(u), u.rS];
    if (!includeMoving) return [far];
    const m = movingPos(u); return [far, [m[0], m[1], originR(u)]];
  }
  function obstacles(t, includeMoving = true) {
    const out = [];
    for (const u of tapes) if (u !== t) for (const b of ballsOf(u, includeMoving)) out.push([b[0], b[1], b[2], u]);
    return out;
  }
  // first blocking hit when moving t (dir) from d0 to d1 ; returns {d, u} or null
  function sweep(t, dir, d0, d1, obs) {
    const rm = SWEEP * ((dir > 0 ? t.rS : t.rE) / BALL_R);
    const step = 0.03;
    for (let d = d0; d <= d1 + 1e-6; d += step) {
      const dd = Math.min(d, d1);
      const p = at(t, dir > 0 ? dd : t.L - dd);
      for (const o of obs) {
        const lim = rm + o[2] - SKIN;
        const dx = p[0] - o[0], dy = p[1] - o[1];
        if (dx * dx + dy * dy < lim * lim) return { d: dd, u: o[3], o };
      }
      if (dd >= d1) break;
    }
    return null;
  }
  function routeClear(t, dir) { return !sweep(t, dir, 0, t.L, obstacles(t, false)); }

  function pick(px, py) {
    const x = wx(px), y = wy(py);
    const minR = 26 / cam.s;
    let best = null, bd = 1e9;
    for (const t of tapes) {
      if (t.state !== 'idle') continue;
      for (const [dir, p, r] of [[1, startPos(t), t.rS], [-1, endPos(t), t.rE]]) {
        const d = Math.hypot(p[0] - x, p[1] - y), lim = Math.max(t.click * r / BALL_R, minR);
        if (d < lim && d < bd) { bd = d; best = { t, dir }; }
      }
    }
    return best;
  }
  function tap(t, dir) {
    if (frozen || hearts <= 0) return;
    t.state = 'move'; t.dir = dir; t.d = 0; t.v = t.speed; t.t = 0;
    stats.taps++;
    if (hint && hint.t === t) hint = null;
    if (tutorial && tutorial.tape === t.id) tutorial.done = true;
    t.clear = routeClear(t, dir);
    Sfx.play('Sound_ClickTrue'); Sfx.roll(+1); Sfx.vibrate(10);
    emit('onTap', t);
  }
  function update(dt) {
    time += dt;
    if (opening < 1) opening = Math.min(1, opening + dt / 0.9);
    const allCommitted = tapes.every(t => t.state === 'gone' || t.state === 'done' || (t.state === 'move' && t.clear));
    for (const t of tapes) {
      if (t.flash > 0) t.flash -= dt; if (t.shake > 0) t.shake -= dt;
      if (t.state === 'move') {
        t.t += dt;
        const vmax = allCommitted ? 16 : 11;
        if (t.t > 0.12) t.v = Math.min(vmax, t.v + dt * (allCommitted ? 30 : 9));
        const d1 = Math.min(t.L, t.d + t.v * dt);
        const hit = sweep(t, t.dir, t.d, d1, obstacles(t, true));
        if (hit) {
          t.d = hit.d; t.state = 'hit'; t.hitT = 0;
          onHit(t, hit);
        } else {
          t.d = d1;
          if (t.d >= t.L - 1e-4) complete(t);
        }
      } else if (t.state === 'hit') {
        t.hitT += dt;
        if (t.hitT > 0.345) { t.state = 'return'; t.v = Math.max(8, t.speed * 1.6); }
      } else if (t.state === 'return') {
        t.d -= t.v * dt; t.v = Math.min(18, t.v + dt * 12);
        if (t.d <= 0) {
          t.d = 0; t.state = 'idle'; Sfx.roll(-1);
          if (hearts <= 0 && !tapes.some(u => u.state === 'move' || u.state === 'hit' || u.state === 'return')) { frozen = true; emit('onHeartsOut'); }
        }
      } else if (t.state === 'done') {
        t.doneT += dt;
        if (t.doneT > 0.25) t.state = 'gone';
      }
    }
    for (let i = fx.length - 1; i >= 0; i--) { fx[i].t += dt; if (fx[i].t > fx[i].dur) fx.splice(i, 1); }
    if (!busyEnd && tapes.length && tapes.every(t => t.state === 'gone')) {
      busyEnd = true; frozen = true;
      setTimeout(() => emit('onWin', summary()), 450);
    }
  }
  function onHit(t, hit) {
    const p = movingPos(t);
    stats.hits++;
    hearts = Math.max(0, hearts - 1);
    t.flash = 0.35; t.shakeDir = [p[0] - hit.o[0], p[1] - hit.o[1]];
    const u = hit.u; u.flash = 0.35; u.shake = 0.3;
    const n = Math.hypot(...t.shakeDir) || 1; u.shakeDir = [-t.shakeDir[0] / n, -t.shakeDir[1] / n];
    fx.push({ k: 'ring', x: (p[0] + hit.o[0]) / 2, y: (p[1] + hit.o[1]) / 2, t: 0, dur: 0.53 });
    Sfx.play('Sound_Hit'); Sfx.play('Sound_ClickFalse', { vol: 0.6 }); Sfx.vibrate(60);
    emit('onHit', t, hearts);
  }
  function complete(t) {
    t.state = 'done'; t.doneT = 0; Sfx.roll(-1);
    const p = t.dir > 0 ? endPos(t) : startPos(t);
    fx.push({ k: 'splash', x: p[0], y: p[1], c: t.pal.ball, img: splashImgs[(Math.random() * 5) | 0], rot: Math.random() * 6.28, t: 0, dur: 0.85, r: farR(t) });
    Sfx.play('Sound_Splash0' + (1 + ((Math.random() * 4) | 0)));
    const removed = tapes.filter(u => u.state === 'gone' || u.state === 'done').length;
    emit('onProgress', removed, tapes.length);
    emit('onRemoved', t);
  }
  function summary() {
    return { time: (performance.now() - stats.t0) / 1000, taps: stats.taps, hits: stats.hits, hints: stats.hintsUsed, tapes: tapes.length, heartsLeft: hearts };
  }
  function progress() { return tapes.length ? tapes.filter(u => u.state === 'gone' || u.state === 'done').length / tapes.length : 0; }

  // hint: a tape+direction whose whole route is clear right now
  function findHint() {
    const cands = [];
    for (const t of tapes) if (t.state === 'idle') for (const dir of [1, -1]) if (routeClear(t, dir)) cands.push({ t, dir });
    if (!cands.length) return null;
    cands.sort((a, b) => a.t.L - b.t.L);
    return cands[0];
  }
  function showHint() {
    const h = findHint(); if (!h) return false;
    hint = Object.assign(h, { t0: time }); stats.hintsUsed++;
    // make sure the ball is on screen
    const p = h.dir > 0 ? startPos(h.t) : endPos(h.t);
    if (sx(p[0]) < 20 || sx(p[0]) > W - 20 || sy(p[1]) < view.top || sy(p[1]) > H - view.bottom) { cam.x = p[0]; cam.y = p[1]; clampCam(); }
    return true;
  }
  function tutorialTarget() {
    if (!tutorial || tutorial.done || opening < 1) return null;
    if (tutorial.type === 3) return null;
    const t = tapes.find(u => u.id === tutorial.tape && u.state === 'idle');
    if (!t) return null;
    let dir = routeClear(t, 1) ? 1 : routeClear(t, -1) ? -1 : 1;
    return { t, dir };
  }
  function refill(n) { hearts = n || maxHearts; frozen = false; }

  // ---------- Cut booster: remove one tape outright ----------
  function pickTape(px, py) { // nearest idle tape (line or ball) under the finger
    const x = wx(px), y = wy(py);
    let best = null, bd = Math.max(0.3, 30 / cam.s);
    for (const t of tapes) {
      if (t.state !== 'idle') continue;
      const P = t.P;
      for (let i = 0; i < P.length; i += 2) { const d = Math.hypot(P[i] - x, P[i + 1] - y); if (d < bd) { bd = d; best = t; } }
    }
    return best;
  }
  function cut(t) {
    if (!t || t.state !== 'idle' || frozen || hearts <= 0) return false;
    t.state = 'done'; t.doneT = 0; t.dir = 1;
    for (const [p, r] of [[startPos(t), t.rS], [endPos(t), t.rE]])
      fx.push({ k: 'splash', x: p[0], y: p[1], c: t.pal.ball, img: splashImgs[(Math.random() * 5) | 0], rot: Math.random() * 6.28, t: 0, dur: 0.85, r });
    if (hint && hint.t === t) hint = null;
    if (tutorial && tutorial.tape === t.id) tutorial.done = true;
    Sfx.play('Sound_Splash0' + (1 + ((Math.random() * 4) | 0))); Sfx.vibrate(20);
    const removed = tapes.filter(u => u.state === 'gone' || u.state === 'done').length;
    emit('onProgress', removed, tapes.length);
    emit('onCut', t);
    return true;
  }

  // ---------- strand materials (switchable at runtime: Board.material = 'yarn') ----------
  // strand(g, o): the current path is already built; o = { LW, OL, base, edge, dark, off } (off = dash phase in px so
  // patterns stay fixed to the strand while a ball eats it). ball(g, X, Y, R, o): endpoint art; hit areas are unchanged.
  const tint = (c, k) => mix(c, [255, 255, 255], k), shade = (c, k) => mix(c, [0, 0, 0], k);
  const sk = (g, w, style, dash = null, off = 0, cap = 'round', dx = 0, dy = 0) => {
    g.save(); if (dx || dy) g.translate(dx, dy);
    g.lineWidth = Math.max(0.5, w); g.strokeStyle = style; g.lineCap = cap;
    if (dash) { g.setLineDash(dash); g.lineDashOffset = off; }
    g.stroke(); g.restore();
  };
  const disc = (g, X, Y, R, style) => { g.fillStyle = style; g.beginPath(); g.arc(X, Y, Math.max(0, R), 0, 7); g.fill(); };
  const flatBall = (g, X, Y, R, o) => {
    disc(g, X, Y, R, css(o.edge)); if (R > o.ol) disc(g, X, Y, R - o.ol, css(o.base));
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(X - R * 0.36, Y - R * 0.38, R * 0.24, R * 0.15, -0.7, 0, 7); g.fill();
  };
  const glossBall = (g, X, Y, R, o) => {
    disc(g, X + R * 0.08, Y + R * 0.22, R, 'rgba(0,0,0,0.16)');
    disc(g, X, Y, R, css(o.edge));
    const gr = g.createRadialGradient(X - R * 0.35, Y - R * 0.4, R * 0.1, X, Y, R);
    gr.addColorStop(0, css(tint(o.base, 0.45))); gr.addColorStop(0.55, css(o.base)); gr.addColorStop(1, css(shade(o.base, 0.3)));
    disc(g, X, Y, R - o.ol, gr);
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.ellipse(X - R * 0.32, Y - R * 0.42, R * 0.3, R * 0.16, -0.6, 0, 7); g.fill();
  };
  // ---------- yarn sprite pack (assets/art/Materials/Yarn, see Yarn_Assets_Claude.txt) ----------
  // Strand tile 512 x 128: body 96 px thick on y=64, 4 twists (128 px each), neutral -> multiplied by the rope tint.
  // Ball: Wraps (rotates, tinted) + Shading (screen-aligned, untinted), both 512 x 512 around a 440 px circle.
  // Missing files fall back to the procedural yarn below.
  const YARN = { ready: false, img: {}, tinted: new Map() };
  const YARN_TINT = new Map([['red1', '#CE525B'], ['pink1', '#E990B4'], ['orange1', '#DF874E'], ['yellow1', '#E6BE52'], ['green1', '#9BC56E'],
    ['green2', '#478358'], ['blue1', '#71B7D8'], ['blue2', '#435B92'], ['purple1', '#9569AD'], ['brown1', '#916349'], ['gray1', '#90969D']]
    .map(([k, h]) => [PALETTE[k], [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]]));
  (function loadYarn() {
    const names = ['Yarn_Strand_Tile', 'Yarn_Ball_Wraps', 'Yarn_Ball_Shading', 'Yarn_Cord_Gold_Tile'];
    let left = names.length;
    for (const n of names) {
      const im = new Image();
      im.onload = () => { YARN.img[n] = im; if (--left === 0) { YARN.ready = true; dispatchEvent(new Event('lt-material')); } };
      im.onerror = () => { left = -99; };
      im.src = 'assets/art/Materials/Yarn/' + n + '.png';
    }
  })();
  function yarnTinted(name, rgb) { // multiply tint, alpha preserved; cached per sprite + colour
    const key = name + (rgb ? rgb.join(',') : 'raw');
    if (YARN.tinted.has(key)) return YARN.tinted.get(key);
    const im = YARN.img[name], c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    if (rgb) {
      x.globalCompositeOperation = 'multiply'; x.fillStyle = css(rgb); x.fillRect(0, 0, c.width, c.height);
      x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0);
    }
    YARN.tinted.set(key, c); return c;
  }
  // mip chain: a 512-px texture drawn ~8 px tall in one step turns to mush (no mipmaps on canvas), so pick a copy
  // pre-shrunk in halving steps (high-quality filtering) to just above the on-screen size
  function yarnMip(name, rgb, devPx) {
    const base = yarnTinted(name, rgb);
    if (!base._mips) {
      base._mips = [base];
      let c = base;
      while (c.height > 16) {
        const n = document.createElement('canvas'); n.width = Math.max(1, Math.round(c.width / 2)); n.height = Math.max(1, Math.round(c.height / 2));
        const x = n.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
        if (n.height <= 64) x.filter = 'contrast(1.1)';   // small copies: keep plies distinct after shrinking
        x.drawImage(c, 0, 0, n.width, n.height);
        base._mips.push(n); c = n;
      }
    }
    let m = base._mips[0];
    for (const c of base._mips) { if (c.height >= devPx * 1.15) m = c; else break; }
    return m;
  }
  const devScale = g => { const t = g.getTransform ? g.getTransform() : null; return t ? Math.hypot(t.a, t.b) : 1; };
  // slice renderer: U follows accumulated arc length (px), each slice turned to the local tangent; slices never cross a
  // tile seam because the tile is divided into a whole number of slices
  function yarnStrandSprite(g, o) {
    if (!o.sample) return;
    const W = o.LW * 1.3, sc = W / 96, tileLen = 512 * sc, N = Math.max(8, Math.ceil(tileLen / 3)), sl = tileLen / N, srcW = 512 / N;
    const ds = devScale(g), Hdev = 128 * sc * ds;
    const tex = o.gold ? yarnMip('Yarn_Cord_Gold_Tile', null, Hdev) : yarnMip('Yarn_Strand_Tile', o.tint || o.base, Hdev), tk = tex.height / 128;
    g.save(); g.lineCap = 'butt';                                      // soft contact shadow under the strand (path already built)
    g.translate(0, W * 0.22); g.lineWidth = W * 0.85; g.strokeStyle = 'rgba(70,40,15,0.13)'; g.stroke(); g.restore();
    const ink = o.gold ? [170, 110, 0] : mix(o.tint || o.base, [0, 0, 0], 0.38);   // crisp silhouette under the soft fibres
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = W * 0.84; g.strokeStyle = css(ink); g.stroke(); g.restore();   // stays inside the 96-px body
    const k0 = Math.floor(o.p0 / sl), k1 = Math.ceil(o.p1 / sl) - 1, H = 128 * sc;
    for (let k = k0; k <= k1; k++) {
      const pa = Math.max(o.p0, k * sl), pb = Math.min(o.p1, (k + 1) * sl); if (pb - pa <= 0.01) continue;
      const pm = (pa + pb) / 2, q = o.sample(pm); if (!q) continue;
      // tangent from a centred chord (+-0.35 W) instead of the raw polyline segment: slices turn smoothly through
      // tight bends, so the inside edge stays closed and the outside edge has no steps
      const qa = o.sample(Math.max(o.p0, pm - W * 0.35)), qb = o.sample(Math.min(o.p1, pm + W * 0.35));
      let ang = Math.atan2(q[3], q[2]);
      if (qa && qb && Math.hypot(qb[0] - qa[0], qb[1] - qa[1]) > 1e-3) ang = Math.atan2(qb[1] - qa[1], qb[0] - qa[0]);
      // source X = (distance along rope / scale) mod 512, distance counted from the rope's start
      const u0 = ((k % N) + N) % N * srcW + (pa - k * sl) / sc, uw = (pb - pa) / sc;
      g.save(); g.translate(q[0], q[1]); g.rotate(ang);
      g.drawImage(tex, u0 * tk, 0, Math.max(0.5, uw * tk), tex.height, -(pb - pa) / 2 - 0.6, -H / 2, pb - pa + 1.2, H);
      g.restore();
    }
  }
  function yarnBallSprite(g, X, Y, R, o) {
    const D = 2 * R, S = D * 512 / 440;
    disc(g, X + R * 0.06, Y + R * 0.2, R * 0.98, 'rgba(70,40,15,0.18)');   // contact shadow
    g.save(); g.translate(X, Y); g.rotate(o.spin || 0);
    const ds = devScale(g);
    g.drawImage(yarnMip('Yarn_Ball_Wraps', o.tint || o.base, S * ds), -S / 2, -S / 2, S, S);
    g.restore();
    g.drawImage(yarnMip('Yarn_Ball_Shading', null, S * ds), X - S / 2, Y - S / 2, S, S);  // stays screen-aligned: highlight at 10 o'clock
  }
  const MATS = {
    flat: { name: 'Phẳng (mặc định)', wf: 1,
      strand(g, o) { sk(g, o.LW, css(o.edge)); sk(g, o.LW - 2 * o.OL, css(o.base)); },
      ball: flatBall },
    yarn: { name: 'Cuộn len', wf: 1.3,
      // a real 2-ply yarn: fuzzy halo, darker core, slanted plies laid along the strand (fixed to arc length so they
      // don't crawl while the ball winds it up), a light glint on every ply and a few stray fibres
      strand(g, o) {
        if (YARN.ready) return yarnStrandSprite(g, o);
        const W = o.LW * 1.3, base = o.base;
        sk(g, W * 1.22, css(base, 0.22));
        sk(g, W, css(shade(base, 0.32)));
        if (!o.sample) return;
        const step = W * 0.62, n0 = Math.ceil(o.p0 / step), n1 = Math.floor(o.p1 / step);
        const ply = new Path2D(), glint = new Path2D(), hair = new Path2D();
        for (let k = n0; k <= n1; k++) {
          const q = o.sample(k * step); if (!q) continue;
          const [x, y, tx, ty] = q, nx = -ty, ny = tx;
          ply.moveTo(x + nx * W * 0.4 - tx * W * 0.3, y + ny * W * 0.4 - ty * W * 0.3);
          ply.lineTo(x - nx * W * 0.4 + tx * W * 0.3, y - ny * W * 0.4 + ty * W * 0.3);
          glint.moveTo(x + nx * W * 0.28 - tx * W * 0.26, y + ny * W * 0.28 - ty * W * 0.26);
          glint.lineTo(x + nx * W * 0.02 - tx * W * 0.06, y + ny * W * 0.02 - ty * W * 0.06);
          const h = (k * 2654435761) >>> 0;
          if (h % 5 === 0) { const sd = h & 8 ? 1 : -1, bx = x + sd * nx * W * 0.48, by = y + sd * ny * W * 0.48;
            hair.moveTo(bx, by); hair.lineTo(bx + sd * nx * W * 0.3 + tx * W * 0.2, by + sd * ny * W * 0.3 + ty * W * 0.2); }
        }
        g.save(); g.lineCap = 'round';
        g.lineWidth = W * 0.36; g.strokeStyle = css(tint(base, 0.12)); g.stroke(ply);
        g.lineWidth = Math.max(1, W * 0.1); g.strokeStyle = css(tint(base, 0.5), 0.75); g.stroke(glint);
        g.lineWidth = Math.max(0.8, W * 0.06); g.strokeStyle = css(tint(base, 0.2), 0.7); g.stroke(hair);
        g.restore();
      },
      // yarn ball: wound thread bands that turn as the ball rolls (o.spin) and a ball that grows as it winds (o.grow)
      ball(g, X, Y, R, o) {
        if (YARN.ready) return yarnBallSprite(g, X, Y, R * (o.grow || 1), o);   // sprite: existing ball size (D = 2R), grows as it winds
        R *= 1.2 * (o.grow || 1);
        const base = o.base;
        disc(g, X + R * 0.06, Y + R * 0.2, R, 'rgba(0,0,0,0.16)');                            // contact shadow
        disc(g, X, Y, R * 1.07, css(base, 0.3));                                             // fuzz
        disc(g, X, Y, R, css(shade(base, 0.2)));
        g.save(); g.beginPath(); g.arc(X, Y, R, 0, 7); g.clip(); g.translate(X, Y);
        g.lineCap = 'round';
        const a0 = (o.seed % 7) * 0.7 + (o.spin || 0);
        // under-layer: dense parallel wraps; over-layers: two crossing bands of wraps, each laid on a dark gap so they read on top
        const wraps = (ang, n, gap, w, bow, under) => {
          g.save(); g.rotate(ang);
          for (let i = -n; i <= n; i++) {
            const y = i * gap;
            if (under) { g.lineWidth = w * 1.5; g.strokeStyle = css(shade(base, 0.45), 0.85); g.beginPath(); g.moveTo(-R * 1.1, y); g.quadraticCurveTo(0, y + bow, R * 1.1, y); g.stroke(); }
            g.lineWidth = w; g.strokeStyle = css(i % 2 ? tint(base, 0.2) : tint(base, 0.05));
            g.beginPath(); g.moveTo(-R * 1.1, y); g.quadraticCurveTo(0, y + bow, R * 1.1, y); g.stroke();
            g.lineWidth = Math.max(0.8, w * 0.28); g.strokeStyle = css(tint(base, 0.55), 0.6);
            g.beginPath(); g.moveTo(-R * 0.85, y - w * 0.25); g.quadraticCurveTo(0, y + bow - w * 0.25, R * 0.85, y - w * 0.25); g.stroke();
          }
          g.restore();
        };
        wraps(a0, 5, R * 0.2, R * 0.15, R * 0.18, false);
        wraps(a0 + 1.15, 1, R * 0.2, R * 0.15, -R * 0.3, true);
        wraps(a0 - 1.0, 1, R * 0.2, R * 0.14, R * 0.34, true);
        g.restore();
        const sh = g.createRadialGradient(X - R * 0.3, Y - R * 0.35, R * 0.2, X, Y, R);        // spherical shading
        sh.addColorStop(0, 'rgba(255,255,255,0.22)'); sh.addColorStop(0.6, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.35)');
        disc(g, X, Y, R, sh);
      } },
  };
  let material = 'flat';
  try { const m = localStorage.getItem('lt_material'); if (m && MATS[m]) material = m; } catch (e) { }
  // paint any screen-space polyline with a material (used by the Home map cord): pts = [[x, y], ...]
  function paintPath(x, pts, { LW = 12, color = [255, 194, 26], dark = null, key = material, gold = false } = {}) {
    const M = MATS[key] || MATS.flat, cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    x.lineJoin = 'round'; x.lineCap = 'round';
    x.beginPath(); pts.forEach(([X, Y], i) => i ? x.lineTo(X, Y) : x.moveTo(X, Y));
    let j = 0;
    const sample = p => { if (p < cum[j]) j = 0; while (j < cum.length - 2 && cum[j + 1] < p) j++;
      const a = pts[j], b = pts[j + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, f = (p - cum[j]) / l;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const dk = dark || mix(color, [0, 0, 0], 0.45);
    M.strand(x, { LW, OL: LW / 6, base: color, edge: mix(color, dk, 0.75), dark: dk, off: 0, p0: 0, p1: cum[cum.length - 1], sample, gold });
  }
  // preview: draws a sample strand + endpoint of a material into any canvas (used by the side panel)
  function previewMaterial(cvs, key, palKey = 'red1') {
    const M = MATS[key], pal = PALETTE[palKey], x = cvs.getContext('2d'), w = cvs.width, h = cvs.height, k = h / 64;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); x.lineJoin = 'round'; x.lineCap = 'round';
    const pts = [], cum = [0];
    for (let i = 0; i <= 80; i++) { const u = i / 80; pts.push([14 * k + u * (w - 40 * k), h / 2 + Math.sin(u * Math.PI * 2) * 12 * k]); if (i) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
    x.beginPath(); pts.forEach(([X, Y], i) => i ? x.lineTo(X, Y) : x.moveTo(X, Y));
    const sample = p => { let i = 0; while (i < cum.length - 2 && cum[i + 1] < p) i++; const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, f = (p - cum[i]) / l;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const ed = mix(pal.ball, pal.dark, 0.75);
    M.strand(x, { LW: 10 * k, OL: 1.6 * k, base: pal.ball, edge: ed, dark: pal.dark, off: 0, p0: 0, p1: cum[cum.length - 1], sample, tint: YARN_TINT.get(pal) });
    M.ball(x, w - 22 * k, h / 2, 11 * k, { ol: 1.6 * k, base: pal.ball, edge: ed, dark: pal.dark, seed: 3, tint: YARN_TINT.get(pal) });
  }

  // ---------- render: Cartoon 2D ----------
  // Sizes are design px of the 1080-wide UI (UI.scale converts to screen px) and grow with zoom (z):
  // stroke 12 total with a 2-unit darker outline each side, endpoint diameter 28 (small) / ~54 (large, from level data).
  const D = () => (window.UI && UI.scale ? UI.scale : 0.4) * (cam.s / (cam.fit || cam.s));
  const hue = t => t.pal.ball, edge = t => mix(t.pal.ball, t.pal.dark, 0.75);
  function drawBall(t, x, y, r, extra = {}) {
    let X = sx(x), Y = sy(y), R = 14 * (r / BALL_R) * D();
    if (t.shake > 0) { const k = Math.sin(t.shake * 60) * 3 * (t.shake / 0.3); X += t.shakeDir[0] * k; Y -= t.shakeDir[1] * k; }
    R *= extra.scale ?? 1;
    if (R < 0.5) return;
    const ol = Math.max(1, 2 * D());
    g.globalAlpha = extra.alpha ?? 1;
    const spin = extra.roll ? extra.roll * cam.s / Math.max(1, R) : 0;   // rolled distance / radius = turn angle
    MATS[material].ball(g, X, Y, R, { ol, base: hue(t), edge: edge(t), dark: t.pal.dark, seed: t.id || 0, spin, grow: extra.grow || 1, tint: YARN_TINT.get(t.pal) });
    if (t.flash > 0) { g.fillStyle = `rgba(255,40,40,${Math.min(0.75, t.flash * 2.2)})`; g.beginPath(); g.arc(X, Y, R, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }
  function strokeRange(t, s0, s1, width, style) {
    if (s1 - s0 < 1e-4) return;
    const a = at(t, s0), b = at(t, s1);
    g.beginPath(); g.moveTo(sx(a[0]), sy(a[1]));
    for (let i = a[2] + 1; i <= b[2]; i++) g.lineTo(sx(t.P[2 * i]), sy(t.P[2 * i + 1]));
    g.lineTo(sx(b[0]), sy(b[1]));
    g.lineWidth = width; g.strokeStyle = style; g.stroke();
  }
  function pathRange(t, s0, s1) { // builds (does not stroke) the path of t between arc lengths s0..s1
    const a = at(t, s0), b = at(t, s1);
    g.beginPath(); g.moveTo(sx(a[0]), sy(a[1]));
    for (let i = a[2] + 1; i <= b[2]; i++) g.lineTo(sx(t.P[2 * i]), sy(t.P[2 * i + 1]));
    g.lineTo(sx(b[0]), sy(b[1]));
  }
  function lineRange(t) {
    if (t.state === 'idle') return [0, t.L];
    if (t.state === 'gone' || t.state === 'done') return null;
    return t.dir > 0 ? [t.d, t.L] : [0, t.L - t.d];
  }
  function render() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (!level) return;
    g.lineCap = 'round'; g.lineJoin = 'round';
    const op = opening, ease = 1 - Math.pow(1 - op, 3), d = D();
    const LW = 12 * d, OL = 2 * d;
    const ht = cutMode ? null : (hint || tutorialTarget());
    // lines in level order; each strand = outline pass + fill pass so crossings stay traceable
    for (const t of tapes) {
      let rg = lineRange(t); if (!rg) continue;
      if (op < 1) rg = [rg[0], rg[0] + (rg[1] - rg[0]) * ease];
      if (cutMode && cutTarget === t) strokeRange(t, rg[0], rg[1], LW * MATS[material].wf + 10 * d, 'rgba(233,86,80,0.95)'); // the line the selector resolves
      if (ht && ht.t === t && t.state === 'idle') strokeRange(t, 0, t.L, LW * MATS[material].wf + 10 * d, `rgba(255,255,255,${0.55 + 0.3 * Math.sin(time * 6)})`);
      pathRange(t, rg[0], rg[1]);
      const base = t.flash > 0 ? mix(hue(t), [255, 30, 30], 0.6) : hue(t);
      const sample = p => {                                       // screen point + unit tangent at p screen-px of arc length
        const a = at(t, p / cam.s), i = Math.min(a[2], t.P.length / 2 - 2);
        let tx = t.P[2 * i + 2] - t.P[2 * i], ty = -(t.P[2 * i + 3] - t.P[2 * i + 1]); const l = Math.hypot(tx, ty) || 1;
        return [sx(a[0]), sy(a[1]), tx / l, ty / l];
      };
      const yt = YARN_TINT.get(t.pal), tint = yt && (t.flash > 0 ? mix(yt, [255, 60, 60], 0.6) : yt);
      MATS[material].strand(g, { LW, OL, base, edge: edge(t), dark: t.pal.dark, off: rg[0] * cam.s, p0: rg[0] * cam.s, p1: rg[1] * cam.s, sample, tint });
    }
    // endpoints
    for (const t of tapes) {
      if (t.state === 'gone') continue;
      if (t.state === 'done') {
        const k = 1 - t.doneT / 0.25, p = t.dir > 0 ? endPos(t) : startPos(t);
        drawBall(t, p[0], p[1], farR(t), { scale: 1 + (1 - k) * 0.3, alpha: k, roll: t.L * (t.dir || 1), grow: 1.4 });
        continue;
      }
      if (t.state === 'idle') {
        const p = startPos(t), q = endPos(t);
        drawBall(t, p[0], p[1], t.rS, { scale: ease }); drawBall(t, q[0], q[1], t.rE, { scale: ease });
      } else { const far = t.dir > 0 ? endPos(t) : startPos(t); drawBall(t, far[0], far[1], farR(t)); }
    }
    // moving balls on top
    for (const t of tapes) {
      if (t.state === 'move' || t.state === 'hit' || t.state === 'return') {
        const m = movingPos(t);
        let sc = 1;
        if (t.state === 'hit') sc = 1 - 0.25 * Math.sin(Math.min(1, t.hitT / 0.2) * Math.PI);
        drawBall(t, m[0], m[1], originR(t), { scale: sc, roll: t.d * (t.dir || 1), grow: 1 + 0.4 * Math.min(1, t.d / (t.L || 1)) });   // winds the strand up
      }
    }
    // effects
    for (const f of fx) {
      if (f.k === 'ring') {
        const k = f.t / f.dur, r = (20 + 60 * (1 - Math.pow(1 - k, 2))) * d;
        g.strokeStyle = `rgba(233,86,80,${(1 - k) * 0.85})`; g.lineWidth = 6 * d * (1 - k * 0.5);
        g.beginPath(); g.arc(sx(f.x), sy(f.y), r, 0, 7); g.stroke();
      } else if (f.k === 'splash') {
        const t = f.t, rev = Math.min(1, t / 0.22), dis = Math.max(0, (t - 0.3) / 0.55);
        const S = 14 * (f.r / BALL_R) * d * 6 * (0.6 + 0.4 * rev);
        if (f.img.complete) {
          g.save(); g.translate(sx(f.x), sy(f.y)); g.rotate(f.rot);
          g.globalAlpha = (1 - dis) * 0.95;
          g.drawImage(tintSplash(f.img, f.c), -S / 2, -S / 2, S, S); g.restore(); g.globalAlpha = 1;
        }
      }
    }
    if (ht && ht.t.state === 'idle') { const p = ht.dir > 0 ? startPos(ht.t) : endPos(ht.t); UIHand(sx(p[0]), sy(p[1])); }
    else UIHand(null);
  }
  const splashCache = new Map();
  function tintSplash(img, c) {
    const k = img.src + c.join(',');
    if (splashCache.has(k)) return splashCache.get(k);
    const cv2 = document.createElement('canvas'); cv2.width = img.naturalWidth; cv2.height = img.naturalHeight;
    const x = cv2.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in';
    x.fillStyle = css(c); x.fillRect(0, 0, cv2.width, cv2.height);
    splashCache.set(k, cv2); return cv2;
  }
  let handEl = null;
  function UIHand(x, y) {
    if (!handEl) { handEl = document.getElementById('hand'); }
    if (x === null) { handEl.style.display = 'none'; return; }
    handEl.style.display = 'block';
    const b = 1 + 0.12 * Math.sin(time * 7);
    handEl.style.transform = `translate(${x}px,${y}px) scale(${b})`;
  }

  // ---------- input: tap, drag-pan, pinch / wheel zoom ----------
  function bindInput() {
    const pts = new Map(); let downAt = null, moved = false, pinch = null;
    const rel = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId); const p = rel(e); pts.set(e.pointerId, p);
      if (pts.size === 1) { downAt = { p, cam: { x: cam.x, y: cam.y } }; moved = false; cutTarget = cutMode ? pickTape(p[0], p[1]) : null; }
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: cam.s, c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; moved = true; }
    });
    cv.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; const p = rel(e); pts.set(e.pointerId, p);
      if (pts.size >= 2 && pinch) {
        const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        zoomAt(pinch.c[0], pinch.c[1], pinch.s * d / pinch.d);
      } else if (downAt && pts.size === 1) {
        const dx = p[0] - downAt.p[0], dy = p[1] - downAt.p[1];
        if (Math.hypot(dx, dy) > 8) moved = true;
        if (moved && cam.s > cam.fit * 1.02) { cam.x = downAt.cam.x - dx / cam.s; cam.y = downAt.cam.y + dy / cam.s; clampCam(); }
      }
    });
    const up = e => {
      if (!pts.has(e.pointerId)) return;
      const p = rel(e); pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (pts.size === 0) {
        if (!moved && downAt) {
          if (cutMode) { const t = pickTape(p[0], p[1]); if (t && cut(t)) cutMode = false; }
          else { const h = pick(p[0], p[1]); if (h) tap(h.t, h.dir); }
        }
        downAt = null; cutTarget = null;
        if (cam.s < cam.fit) { cam.s = cam.fit; clampCam(); }
      }
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); const p = rel(e); zoomAt(p[0], p[1], cam.s * Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  }
  function zoomAt(px, py, s) {
    const x = wx(px), y = wy(py);
    cam.s = Math.max(cam.minS, Math.min(cam.maxS, s));
    cam.x = x - (px - vcx()) / cam.s; cam.y = y + (py - vcy()) / cam.s;
    clampCam();
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    requestAnimationFrame(loop); // schedule first: one bad frame must never stop the board
    if (level) { update(dt); render(); }
  }
  function emit(k, ...a) { if (ev[k]) ev[k](...a); }
  return {
    init, load, resize, setViewInsets, setViewport, showHint, refill, findHint, progress, summary, ev,
    get materials() { return Object.fromEntries(Object.entries(MATS).map(([k, v]) => [k, v.name])); },
    get material() { return material; },
    set material(k) { if (MATS[k]) { material = k; try { localStorage.setItem('lt_material', k); } catch (e) { } dispatchEvent(new Event('lt-material')); } },
    previewMaterial, paintPath,
    get hearts() { return hearts; }, get tapes() { return tapes; }, get level() { return level; },
    set frozen(v) { frozen = v; }, get frozen() { return frozen; },
    set cutMode(v) { cutMode = !!v; cutTarget = null; }, get cutMode() { return cutMode; },
    clear() { level = null; tapes = []; g && g.clearRect(0, 0, cv.width, cv.height); UIHand(null); },
    // test helpers
    _tap: (id, dir) => { const t = tapes.find(u => u.id === id); if (t && t.state === 'idle') tap(t, dir); },
    _routeClear: routeClear,
  };
})();
