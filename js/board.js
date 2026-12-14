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
  const DEV = /[?&](dev|preview)=1\b/.test(location.search);   // developer preview (material comparison tool)
  const BALL_R = 0.2, SWEEP = 0.2, SKIN = 0.1;
  // on-screen sizes in 1080-wide design px at the play scale (Henry feedback: thicker strands, bigger ends; was 12 / 14)
  const STRAND_PX = 15, BALL_PX = 18;
  // touch: a tap counts for an end ball within its drawn radius + TAP_SLACK px (never less than TAP_MIN px); finger jitter
  // under TAP_MOVE px (touch) / 6 px (mouse) is still a tap, not a pan
  const TAP_SLACK = 16, TAP_MIN = 30, TAP_MOVE = 14; // grazing contacts (<0.1 overlap) do not block: all 587 levels solvable (tools/solve.mjs)
  let cv, g, W = 0, H = 0, dpr = 1;
  let tapes = [], level = null, cam = { x: 0, y: 0, s: 50, fit: 50, minS: 10, maxS: 200 };
  let view = { x: 0, y: 0, w: 0, h: 0, pad: 0 }; // board viewport in screen px (set by the UI)
  let cutTarget = null; // line under the finger while choosing what to cut
  let loadedAt = -1, fx = [], time = 0, opening = 0, hearts = 3, maxHearts = 3, busyEnd = false;
  let hint = null, tutorial = null, frozen = false, cutMode = false, lastCut = -1;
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
    dpr = lowPower ? 1 : Math.min(2.5, devicePixelRatio || 1);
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
    level = L; tapes = []; fx = []; hint = null; frozen = false; busyEnd = false; cutMode = false; loadedAt = time;
    hearts = maxHearts = opts.hearts || 3;
    Object.assign(stats, { taps: 0, hits: 0, hintsUsed: 0, t0: performance.now() });
    for (const d of L.tapes) {
      const s = sample(d.segs);
      const pal = PALETTE[d.color] || PALETTE.gray1;
      tapes.push(Object.assign(s, {
        id: d.id, color: d.color, pal, w: Math.max(d.w, 0.05), z: d.z || 0,
        rS: BALL_R * (d.ev || 1), rE: BALL_R * (d.eev || 1), speed: d.speed || 5, click: d.click || 0.35,
        enc: d.enc, state: 'idle', dir: 1, d: 0, v: 0, hitT: 0, flash: 0, shake: 0, shakeDir: [0, 0], appear: 0,
        ice: d.ice || 0, iceMax: d.ice || 0, keyId: d.key || null,   // blockers (see BLOCKERS)
        arrow: d.arrow === -1 ? -1 : d.arrow ? 1 : 0, bomb: d.bomb || 0, bombMax: d.bomb || 0, chainId: d.chain || null,
      }));
    }
    // draw order: farther (larger z) first, then authoring order
    tapes.forEach((t, i) => t.order = i);
    tapes.sort((a, b) => (b.z - a.z) || (a.order - b.order));
    linkBlockers();
    opening = 0;
    tutorial = opts.tutorial === false ? null : (L.tut || null);
    keyCueOn = opts.keyCue !== false;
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
  let camMode = 'auto', camScale = 1.25;
  const INTRO_HOLD = 0.6, INTRO_DUR = 0.9;   // auto mode: overview stays this long after the opening, then zooms in
  function fitCamera(reset) {
    const [x0, y0, x1, y1] = bounds();
    const aw = Math.max(50, view.w - 2 * view.pad), ah = Math.max(50, view.h - 2 * view.pad);
    const s = Math.min(aw / (x1 - x0), ah / (y1 - y0));
    // camera mode (dev panel): 'fit' = whole picture fills the board; 'orig' = one fixed board scale for every level
    // (108 design units per board unit x camScale), so big pictures overflow and are panned / pinched like the original;
    // 'auto' (default) = the same fixed play scale P for every level: a picture bigger than the board opens zoomed out on the
    // whole picture, then zooms in to P; a picture that already fits at P simply opens at P (no zoom)
    const P = 108 * (window.UI && UI.scale ? UI.scale : 0.4) * camScale;
    const mode = level && (level.blkIntro === 'lock' || level.blkIntro === 'chain') ? 'fit' : camMode;   // lock / chain intro: whole board, so both strands of the pair are in view
    const tgt = mode === 'orig' ? P : mode === 'auto' ? Math.min(s, P) : s;
    cam.fit = s; cam.ref = mode === 'auto' ? P : s;   // ref: the scale at which strands / balls have their standard size
    cam.base = Math.min(s, tgt);                          // never rest below this (released pinch snaps back)
    cam.minS = cam.base * 0.9; cam.maxS = Math.max(s * 4, P * 3, 140);
    if (reset) {
      cam.s = tgt; cam.x = (x0 + x1) / 2; cam.y = (y0 + y1) / 2; cam.cx = cam.x; cam.cy = cam.y;
      cam.intro = mode === 'auto' && s < P * 0.98 ? { from: s, to: P, t: -INTRO_HOLD } : null;
    } else {
      if (cam.intro) { cam.intro.from = s; cam.intro.to = P; if (cam.intro.t <= 0) cam.s = s; }
      else if (mode === 'auto' && !cam.user) cam.s = P;   // resize: the resting scale in auto mode is always P
      if (cam.s < cam.minS) cam.s = tgt;
    }
    if (reset) cam.user = false;
    clampCam();
  }
  function stepIntro(dt) {   // auto mode: ease the overview into the play scale once the board has opened
    const I = cam.intro; if (!I || opening < 1) return;
    I.t += dt; if (I.t <= 0) return;
    const k = Math.min(1, I.t / INTRO_DUR), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    cam.s = I.from + (I.to - I.from) * e; clampCam();
    if (k >= 1) cam.intro = null;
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
    for (const u of tapes) if (u !== t && !(t.chainGo === u && u.state !== 'idle')) for (const b of ballsOf(u, includeMoving)) out.push([b[0], b[1], b[2], u]);   // a chained pair that left together never hits itself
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

  // end ball under the finger (all distances in CSS px: a finger is the same size on every screen). Every end within reach
  // (drawn radius + TAP_SLACK, at least TAP_MIN, or the authored click radius) is a candidate; the one whose drawn rim is
  // nearest the finger wins, so a press inside a ball always takes that ball and the wider ring only catches presses that
  // used to land on nothing. Two balls drawn over each other: the nearer centre wins.
  function pick(px, py) {
    let best = null, bd = 1e9;
    for (const t of tapes) {
      if (t.state !== 'idle') continue;
      for (const [dir, p, r] of [[1, startPos(t), t.rS], [-1, endPos(t), t.rE]]) {
        const d = Math.hypot(sx(p[0]) - px, sy(p[1]) - py), R = ballPx(t, r);
        if (d > Math.max(R + TAP_SLACK, TAP_MIN, t.click * r / BALL_R * cam.s)) continue;
        const score = Math.max(0, d - R);
        if (score < bd - 1e-6 || (Math.abs(score - bd) <= 1e-6 && d < best.d)) { bd = score; best = { t, dir, d }; }
      }
    }
    return best;
  }
  function tap(t, dir) {
    if (frozen || hearts <= 0) return;
    if (blocked(t)) return rejectBlocked(t);   // frozen / locked strand: shakes, costs no heart
    // one-way arrow: only the arrow's direction, and only when that route is free; otherwise a shake, no heart
    if (t.arrow && (dir !== t.arrow || !routeClear(t, dir))) return rejectBlocked(t, 'arrow', dir !== t.arrow ? 'wrong' : 'blocked');
    let u = t.chain, du = 0;
    if (u) {   // chained pair: both go at once, only when both routes are free; otherwise both shake, no heart
      if (blocked(u)) return rejectBlocked(u);
      du = chainDir(u);
      if (!du || !routeClear(t, dir)) return rejectBlocked(t, 'chain');
    }
    stats.taps++;
    launch(t, dir);
    if (u) {
      launch(u, du); t.chainGo = u; u.chainGo = t; t.chain = u.chain = null;
      chainBreak(t, u); t.clear = u.clear = true;
    }
    tickBombs();
    emit('onTap', t);
  }
  function launch(t, dir) {
    t.state = 'move'; t.dir = dir; t.d = 0; t.v = t.speed; t.t = 0;
    if (hint && hint.t === t) hint = null;
    t.tapGlow = 0.3;                                   // brief feedback on the tapped rope (no extra tap needed)
    t.clear = routeClear(t, dir);
    Sfx.play('Sound_ClickTrue'); Sfx.roll(+1); Sfx.vibrate(10);
  }
  function update(dt) {
    time += dt;
    if (opening < 1) opening = Math.min(1, opening + dt / 0.9);
    stepIntro(dt); stepGlide(dt); stepFling(dt);
    const allCommitted = tapes.every(t => t.state === 'gone' || t.state === 'done' || (t.state === 'move' && t.clear));
    for (const t of tapes) {
      if (t.flash > 0) t.flash -= dt; if (t.shake > 0) t.shake -= dt; if (t.tapGlow > 0) t.tapGlow -= dt; if (t.iceHit > 0) t.iceHit -= dt; if (t.blkBump > 0) t.blkBump -= dt; if (t.bombTick > 0) t.bombTick -= dt;
      if (t.state === 'move') {
        t.t += dt;
        if (MATS[material].demo && (t.trail = (t.trail || 0) + dt) > 0.05) {   // fluff shed by the winding end
          t.trail = 0; const m = movingPos(t), col = thCol(t.pal, material === 'cozy'), R = Math.random;
          demoFx(m[0] + (R() - 0.5) * 0.15, m[1] + (R() - 0.5) * 0.15, [{ kind: 'fluff', vx: (R() - 0.5) * 0.4, vy: (R() - 0.5) * 0.4, life: 0.45, r: 0.05, c: mix(col, [255, 255, 255], 0.4), drag: 0.9 }], 0.5);
        }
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
          t.d = 0; t.state = 'idle'; Sfx.roll(-1); t.chainGo = null;
          if (t.bombMax && t.bomb <= 0) boom(t);   // a bomb strand that bounced back after its count ran out goes off now
          if (hearts <= 0 && !tapes.some(u => u.state === 'move' || u.state === 'hit' || u.state === 'return')) { frozen = true; emit('onHeartsOut'); }
        }
      } else if (t.state === 'done') {
        t.doneT += dt;
        if (t.doneT > 0.25) t.state = 'gone';
      }
    }
    for (let i = fx.length - 1; i >= 0; i--) { fx[i].t += dt; if (fx[i].t > fx[i].dur) { const f = fx[i]; fx.splice(i, 1); if (f.onEnd) f.onEnd(); } }
    if (!busyEnd && tapes.length && tapes.every(t => t.state === 'gone')) {
      busyEnd = true; frozen = true;
      setTimeout(() => emit('onWin', summary()), 450);
    }
    // hearts can also run out without a bounce (a bomb going off while the tapped strand leaves cleanly)
    if (!busyEnd && !frozen && hearts <= 0 && !tapes.some(u => u.state === 'move' || u.state === 'hit' || u.state === 'return')) { frozen = true; emit('onHeartsOut'); }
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
  // ---------- clear burst: one look per strand material + one star rising for both ----------
  // flat: candy confetti (dots + ribbons in the rope colour, white flash ring); yarn: wool fluff tufts + curly fibre bits
  // sizes/speeds are design px (x D()), positions are relative to the ball's screen point, so zoom does not matter
  // demo-theme particles live in BOARD units (x, y, velocities, sizes), like the demo: fluff, small gold stars, a colour ring
  function demoFx(x, y, parts, dur) { fx.push({ k: 'dfx', x, y, parts, t: 0, dur }); }
  // clear effect (dev option): one look on every theme, none of the particle looks has a star any more.
  // confetti (default) / wool tufts / fluff + small gold stars / one glossy star / one knitted star /
  // pastel smoke in blue or pink (soft clouds that puff up, drift upward and fade)
  const FX_STYLES = ['confetti', 'wool', 'fluff', 'star', 'staryarn', 'smokeblue', 'smokepink'];
  let fxStyle = 'confetti';
  if (DEV) try { let v = localStorage.getItem('lt_fx'); if (v === 'smoke') v = 'smokeblue'; if (FX_STYLES.includes(v)) fxStyle = v; } catch (e) { }
  const SMOKE = { smokeblue: [168, 214, 245], smokepink: [247, 182, 207] };
  function burst(t, p, r) {
    const R = Math.random, c = hue(t), k = r / BALL_R, parts = [], stars = [];
    const look = fxStyle, sz = Math.max(0.7, Math.min(1.3, k));
    if (SMOKE[look]) {
      const base = SMOKE[look];
      for (let i = 0; i < 14; i++) {
        const a = R() * 6.28, v = 2.4 + R() * 2.4;
        parts.push({ kind: 'smoke', soft: true, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 0.6, rise: 0.6 + R() * 0.5, life: 0.85 + R() * 0.45, r: 0.2 + R() * 0.14, grow: 1.5 + R() * 0.8, c: mix(base, [255, 255, 255], R() * 0.3), drag: 0.9, delay: R() * 0.1 });
      }
      demoFx(p[0], p[1], parts, 1.3);
      return;
    }
    if (look === 'star' || look === 'staryarn') {   // just the one star rising from the ball (glossy candy or knitted)
      fx.push({ k: 'pop', mat: look === 'staryarn' ? 'yarn' : 'flat', noRing: true, x: p[0], y: p[1], c, sz, parts: [],
        stars: [{ x: 0, vx: (R() - 0.5) * 60, vy: -(340 + R() * 80), s: 38, delay: 0, rot: (R() - 0.5) * 0.6, spin: (R() - 0.5) * 2 }], t: 0, dur: 1.25 });
      return;
    }
    const mat = look === 'wool' ? 'yarn' : 'flat';
    if (look === 'fluff') {
      const col = thCol(t.pal, material === 'cozy');
      for (let i = 0; i < 14; i++) { const a = R() * 6.28, v = 1.6 + R() * 2.4; parts.push({ kind: 'fluff', vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.55 + R() * 0.3, r: 0.07 + R() * 0.07, c: mix(col, [255, 255, 255], R() * 0.35), drag: 0.86 }); }
      for (let i = 0; i < 5; i++) { const a = R() * 6.28; parts.push({ kind: 'star', vx: Math.cos(a) * 2.4, vy: Math.sin(a) * 2.4 + 1, life: 0.7, r: 0.1, c: [255, 216, 77], drag: 0.9, rot: R() * 6.28, vr: 6 }); }
      parts.push({ kind: 'ring', life: 0.45, r: 0.15, r2: 0.75, c: col });
      demoFx(p[0], p[1], parts, 0.9); return;
    }
    if (mat === 'yarn') {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * 6.283 + R() * 0.5, v = 150 + R() * 120;
        parts.push({ kind: 'tuft', a, v, s: 20 + R() * 12, c: mix(c, [255, 255, 255], R() * 0.35), rot: R() * 6.28 });
      }
      for (let i = 0; i < 7; i++) {
        const a = R() * 6.283, v = 190 + R() * 150;
        parts.push({ kind: 'fibre', a, v, s: 22 + R() * 12, c: mix(c, t.pal.dark, 0.25 + R() * 0.2), rot: R() * 6.28, spin: (R() - 0.5) * 10 });
      }
    } else {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * 6.283 + R() * 0.4, v = 300 + R() * 220, w = R();
        parts.push({ kind: i % 3 === 0 ? 'ribbon' : 'dot', a, v, s: 14 + R() * 10, c: w < 0.55 ? c : w < 0.85 ? mix(c, [255, 255, 255], 0.55) : [255, 255, 255],
          rot: R() * 6.28, spin: (R() - 0.5) * 16 });
      }
    }
    fx.push({ k: 'pop', mat, x: p[0], y: p[1], c, sz, parts, stars, t: 0, dur: 1.25 });
  }
  // star sprites: flat = glossy candy star PNG; yarn = knitted Star_Yarn.png tinted to the rope colour, else (PNG missing) a star wound
  // from the gold yarn cord (three nested outlines over a warm wool fill), built once the yarn textures are loaded
  const STAR = { gloss: null, yarnPng: null, yarn: null };
  for (const [k, f] of [['gloss', 'Star_Gloss'], ['yarnPng', 'Star_Yarn']]) {
    const im = new Image(); im.onload = () => { STAR[k] = im; }; im.src = 'assets/art/Effects/' + f + '.png';
  }
  const starTint = new Map();   // knitted white star, multiplied by the rope colour (same idea as the yarn tiles)
  function yarnStar(c) {
    if (STAR.yarnPng) {
      const key = c.join(',');
      if (!starTint.has(key)) {
        const im = STAR.yarnPng, c2 = document.createElement('canvas'); c2.width = im.naturalWidth; c2.height = im.naturalHeight;
        const x = c2.getContext('2d'); x.drawImage(im, 0, 0);
        x.globalCompositeOperation = 'multiply'; x.fillStyle = css(mix(c, [255, 255, 255], 0.12)); x.fillRect(0, 0, c2.width, c2.height);
        x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0);
        starTint.set(key, c2);
      }
      return starTint.get(key);
    }
    if (STAR.yarn || !YARN.ready) return STAR.yarn;
    const N = 256, c2 = document.createElement('canvas'); c2.width = c2.height = N;
    const x = c2.getContext('2d'), C = N / 2, pts = k => {   // soft-tipped star outline, k = size factor
      const o = [];
      for (let i = 0; i <= 120; i++) {
        const a = -Math.PI / 2 + (i / 120) * 6.2832, w = 0.5 + 0.5 * Math.cos(5 * (a + Math.PI / 2));
        const r = (0.5 + 0.5 * Math.pow(w, 1.6)) * k;
        o.push([C + Math.cos(a) * r, C + 6 + Math.sin(a) * r]);
      }
      return o;
    };
    const R0 = 104;
    x.beginPath(); pts(R0).forEach(([X, Y], i) => i ? x.lineTo(X, Y) : x.moveTo(X, Y)); x.closePath();
    const gr = x.createRadialGradient(C - 20, C - 20, 10, C, C, R0);
    gr.addColorStop(0, '#FFE58A'); gr.addColorStop(1, '#E9A93A'); x.fillStyle = gr; x.fill();
    for (const [k, lw] of [[R0, 26], [R0 * 0.66, 22], [R0 * 0.34, 20]]) paintPath(x, pts(k), { LW: lw, key: 'yarn', gold: true });
    STAR.yarn = c2; return c2;
  }
  function starPath(x, X, Y, R) {
    x.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.46 : R; x.lineTo(X + Math.cos(a) * rr, Y + Math.sin(a) * rr); }
    x.closePath();
  }
  function drawPop(f, d) {
    const X = sx(f.x), Y = sy(f.y), T = f.t, u = d * f.sz;
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    if (f.mat !== 'yarn') {   // white flash ring
      const q = Math.min(1, T / 0.32);
      if (q < 1 && !f.smoke && !f.noRing) { g.strokeStyle = `rgba(255,255,255,${(0.9 * (1 - q)).toFixed(3)})`; g.lineWidth = 10 * u * (1 - q) + 1; g.beginPath(); g.arc(X, Y, (18 + 70 * (1 - Math.pow(1 - q, 3))) * u, 0, 7); g.stroke(); }
      for (const p of f.parts) {
        const tt = Math.min(T, 0.9), dist = p.v * (1 - Math.exp(-3.2 * tt)) / 3.2, fall = 260 * tt * tt;
        const px = X + Math.cos(p.a) * dist * u, py = Y + (Math.sin(p.a) * dist + fall) * u, al = Math.max(0, 1 - Math.max(0, T - 0.45) / 0.45);
        if (al <= 0) continue;
        g.globalAlpha = al; g.fillStyle = css(p.c);
        g.save(); g.translate(px, py); g.rotate(p.rot + p.spin * T);
        if (p.kind === 'dot') { g.beginPath(); g.arc(0, 0, p.s * 0.5 * u, 0, 7); g.fill(); }
        else { const w = p.s * 1.3 * u, h = p.s * 0.5 * u; g.beginPath(); g.roundRect ? g.roundRect(-w / 2, -h / 2, w, h, h / 2) : g.rect(-w / 2, -h / 2, w, h); g.fill(); }
        g.restore();
      }
    } else {
      for (const p of f.parts) {
        const tt = Math.min(T, 1.1), dist = p.v * (1 - Math.exp(-4.5 * tt)) / 4.5, fall = 60 * tt * tt;
        const px = X + Math.cos(p.a) * dist * u, py = Y + (Math.sin(p.a) * dist + fall) * u, al = Math.max(0, 1 - Math.max(0, T - 0.5) / 0.55);
        if (al <= 0) continue;
        g.globalAlpha = al;
        if (p.kind === 'tuft') {   // soft wool puff: three overlapping fuzzy circles
          const s = p.s * u * (0.7 + 0.3 * Math.min(1, T / 0.2));
          const gr = g.createRadialGradient(px - s * 0.2, py - s * 0.25, s * 0.1, px, py, s);
          gr.addColorStop(0, css(mix(p.c, [255, 255, 255], 0.35))); gr.addColorStop(0.65, css(p.c, 0.9)); gr.addColorStop(1, css(p.c, 0));
          g.fillStyle = gr;
          for (let j = 0; j < 3; j++) { const a = p.rot + j * 2.1; g.beginPath(); g.arc(px + Math.cos(a) * s * 0.35, py + Math.sin(a) * s * 0.35, s * 0.75, 0, 7); g.fill(); }
        } else {                   // curly fibre: a short S-curve of yarn
          const s = p.s * u; g.save(); g.translate(px, py); g.rotate(p.rot + p.spin * T);
          g.strokeStyle = css(p.c); g.lineWidth = 4.5 * u;
          g.beginPath(); g.moveTo(-s, 0); g.bezierCurveTo(-s * 0.4, -s * 0.8, s * 0.1, s * 0.8, s, -s * 0.1); g.stroke();
          g.restore();
        }
      }
    }
    for (const st of f.stars) {   // gold stars float up, spin, pop in and fade out
      const tt = T - st.delay; if (tt <= 0) continue;
      const pop = Math.min(1, tt / 0.16), sc = pop < 1 ? pop * 1.25 : 1 + 0.25 * Math.max(0, 1 - (tt - 0.16) / 0.12);
      const al = Math.max(0, 1 - Math.max(0, tt - 0.6) / 0.45); if (al <= 0) continue;
      const vy = st.vy * (1 - Math.exp(-2.4 * tt)) / 2.4;
      const px = X + (st.x + st.vx * tt) * u, py = Y + vy * u, R0 = st.s * u * sc;
      g.save(); g.globalAlpha = al; g.translate(px, py); g.rotate(st.rot + st.spin * tt);
      g.shadowColor = f.mat === 'yarn' ? 'rgba(200,120,30,0.45)' : 'rgba(255,200,40,0.8)'; g.shadowBlur = 10 * u;
      const img = f.mat === 'yarn' ? yarnStar(f.c) : STAR.gloss;
      if (img) { g.drawImage(img, -R0 * 1.12, -R0 * 1.12, R0 * 2.24, R0 * 2.24); }
      else {
        starPath(g, 0, 0, R0); g.fillStyle = '#FFD43B'; g.fill(); g.shadowBlur = 0;
        g.lineWidth = 2.6 * u; g.strokeStyle = '#E8930C'; g.stroke();
      }
      g.restore();
    }
    g.restore(); g.globalAlpha = 1;
  }
  function drawDemoFx(f) {
    const S = cam.s, T = f.t;
    for (const q of f.parts) {
      if (T > q.life) continue;
      const pr = T / q.life, a = 1 - pr, n = T * 60, dr = q.drag || 0.9, k = (1 - Math.pow(dr, n)) / (1 - dr) / 60;
      const X = sx(f.x + (q.ox || 0) + (q.vx || 0) * k), Y = sy(f.y + (q.oy || 0) + (q.vy || 0) * k - 0.5 * (q.g || 0) * T * T);
      g.save();
      if (q.kind === 'smoke') {   // soft cloud: grows, drifts up, fades
        const tt = T - (q.delay || 0);
        if (tt > 0) {
          const pq = Math.min(1, tt / q.life), Yr = Y - q.rise * tt * tt * S * 0.6, rr = q.r * (0.5 + q.grow * (1 - Math.pow(1 - pq, 2))) * S;
          g.globalAlpha = (q.soft ? 0.5 : 0.85) * Math.min(1, tt / 0.08) * Math.pow(1 - pq, 1.3);   // pastel smoke stays faint
          const gr = g.createRadialGradient(X - rr * 0.25, Yr - rr * 0.3, rr * 0.05, X, Yr, rr);
          gr.addColorStop(0, css(mix(q.c, [255, 255, 255], 0.35))); gr.addColorStop(0.5, css(q.c, 0.9)); gr.addColorStop(1, css(q.c, 0));
          g.fillStyle = gr; g.beginPath(); g.arc(X, Yr, rr, 0, 7); g.fill();
        }
      } else if (q.kind === 'ring') {
        g.globalAlpha = a * 0.8; g.strokeStyle = css(q.c); g.lineWidth = (0.06 * a + 0.01) * S;
        g.beginPath(); g.arc(X, Y, (q.r + (q.r2 - q.r) * (1 - Math.pow(1 - pr, 3))) * S, 0, 7); g.stroke();
      } else if (q.kind === 'shard') {   // ice chip: spins and falls under gravity, fades at the end
        g.globalAlpha = Math.min(1, a * 1.6); g.translate(X, Y); g.rotate((q.rot || 0) + (q.vr || 0) * T);
        const rr = q.r * S, si = BLK.img['Ice_Shard_0' + (1 + ((q.pick || 0) % 6))];
        if (si) { g.drawImage(si, -rr * 1.5, -rr * 1.5, rr * 3, rr * 3); g.restore(); continue; }   // 208 px sprite, shard fills ~2/3 of it
        g.beginPath(); for (let i = 0; i < q.sides; i++) { const an = i / q.sides * 6.283, k2 = i % 2 ? 0.55 : 1; g.lineTo(Math.cos(an) * rr * k2, Math.sin(an) * rr); }
        g.closePath(); g.fillStyle = 'rgba(205,238,255,0.85)'; g.fill(); g.lineWidth = Math.max(1, 0.012 * S); g.strokeStyle = 'rgba(255,255,255,0.95)'; g.stroke();
      } else if (q.kind === 'link') {   // a snapped chain link: spins and falls
        g.globalAlpha = Math.min(1, a * 1.6); paintLink(g, X, Y, q.r * 2 * S, (q.rot || 0) + (q.vr || 0) * T, true);
      } else if (q.kind === 'star') {
        g.globalAlpha = a; g.translate(X, Y); g.rotate((q.rot || 0) + (q.vr || 0) * T);
        g.beginPath(); for (let i = 0; i < 10; i++) { const rr = (i % 2 ? q.r * 0.45 : q.r) * S, an = (i * Math.PI) / 5; g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
        g.closePath(); g.fillStyle = css(q.c); g.fill(); g.lineWidth = Math.max(1, 0.015 * S); g.strokeStyle = 'rgba(200,140,20,.8)'; g.stroke();
      } else {
        g.globalAlpha = a * 0.9; g.fillStyle = css(q.c); g.beginPath(); g.arc(X, Y, q.r * (0.6 + 0.4 * a) * S, 0, 7); g.fill();
      }
      g.restore();
    }
  }
  // =====================================================================================================================
  // BLOCKERS
  //  Ice  (tape.ice = 1..3): the strand is frozen and cannot move. Every OTHER strand cleared (normal win or Cut) cracks
  //       it one stage; shards fall off. At 0 the strand is free. Art: assets/art/Blockers/Ice_Strip_N / Ice_Cap_N (N = 3..1,
  //       stamped along the strand like the yarn tile, so any length melts evenly) and Ice_Shards; drawn in code until then.
  //  Lock (tape.key = '<id of the locked tape>' on the KEY strand): a key sits on the middle of the key strand and a padlock
  //       of the same colour (the key strand's colour) on the middle of the locked strand. Clearing the key strand flies the
  //       key into the lock, the lock opens and the strand is free. Art: Blockers/Lock_Body (tinted), Lock_Shackle, Key (tinted).
  //  Arrow (tape.arrow = 1 | -1): one-way strand, leaves only in that direction (1 = the start ball rolls to the end, as a
  //       tap on the start ball does). Tapping the other end, or the arrow's end while its route is blocked, shakes it.
  //  Bomb (tape.bomb = N): every launched move (any strand; shakes and Cut do not count) counts it down by 1. At 0 while the
  //       strand is still on the board it goes off and the level is lost (all hearts gone -> Revive / Level Failed;
  //       after a revive the count starts over). Clearing
  //       the strand (or Cutting it) defuses it. A bomb strand that is moving when it hits 0 goes off if it bounces back.
  //  Chain (tape.chain = '<id of the partner>' on either strand): the pair leaves together - tapping either one launches
  //       both, but only when both routes are free (the partner takes its arrow way or whichever end is free); otherwise
  //       both shake. Cutting one snaps the chain and the other strand goes on alone.
  //  A blocked strand that is tapped shakes (no heart lost) and the board emits onBlocked(t, 'ice' | 'lock' | 'arrow' | 'chain').
  // =====================================================================================================================
  const BLK = { img: {} };
  (function loadBlockerArt() {
    for (const n of ['Ice_Strip_1', 'Ice_Strip_2', 'Ice_Strip_3', 'Ice_Cap_1', 'Ice_Cap_2', 'Ice_Cap_3', 'Lock_Body', 'Lock_Shackle', 'Key',
      'Ice_Shard_01', 'Ice_Shard_02', 'Ice_Shard_03', 'Ice_Shard_04', 'Ice_Shard_05', 'Ice_Shard_06']) {
      const im = new Image(); im.onload = () => { BLK.img[n] = im; }; im.src = 'assets/art/Blockers/' + n + '.png';
    }
  })();
  const blocked = t => (t.ice > 0) || !!t.locked;
  const lockedBy = t => t.lockKey || null;   // the key strand that owns this lock (kept after the key leaves, for the colour)
  function linkBlockers() {
    for (const t of tapes) { t.locked = false; t.keyFor = null; t.lockKey = null; }
    for (const k of tapes) if (k.keyId) { const u = tapes.find(x => x.id === k.keyId && x !== k); if (u) { k.keyFor = u; u.locked = true; u.lockKey = k; } }
    for (const t of tapes) { t.chain = null; t.chainGo = null; t.chainLink = null; }
    for (const a of tapes) if (a.chainId && !a.chain) { const b = tapes.find(x => x.id === a.chainId && x !== a && !x.chain); if (b) linkChain(a, b); }
  }
  function linkChain(a, b) { a.chain = b; b.chain = a; const c = chainAnchors(a, b); a.chainLink = { sa: c.sa, sb: c.sb, other: b }; b.chainLink = null; }
  function rejectBlocked(t, why = t.locked ? 'lock' : 'ice', detail) {
    for (const u of why === 'chain' ? [t, t.chain] : [t]) if (u) { u.shake = 0.3; u.shakeDir = [1, 0]; u.blkBump = 0.4; }
    Sfx.play('Sound_ClickFalse', { vol: 0.7 }); Sfx.vibrate(30);
    emit('onBlocked', t, why, detail);
  }
  // ---- one-way arrow / count-down bomb / chained pair ----
  // a partner of a chained pair leaves by its arrow, or by whichever end is free (start end first); 0 = it cannot leave now
  function chainDir(u) { if (u.state !== 'idle' || blocked(u)) return 0; for (const d of u.arrow ? [u.arrow] : [1, -1]) if (routeClear(u, d)) return d; return 0; }
  // the move rules a hint / tutorial cue must respect: a cued move never shakes, never hits
  function canGo(t, dir) {
    if (t.state !== 'idle' || blocked(t) || (t.arrow && t.arrow !== dir) || !routeClear(t, dir)) return false;
    return !t.chain || !!chainDir(t.chain);
  }
  // bomb tuning (designer, 2026-12-14: a bomb that goes off loses the level). damage = hearts lost (Infinity = all of them);
  // reset = the count starts over (needed after a revive; false = the bomb is spent)
  const BOMB = { damage: Infinity, reset: true };
  function tickBombs() {   // every launched move (not a shake, not a Cut) counts one down on every bomb still on the board
    for (const u of tapes) if (u.bombMax && u.state !== 'gone' && u.state !== 'done') {
      u.bomb--; u.bombTick = 0.35;
      if (u.bomb <= 0 && u.state === 'idle') boom(u);   // a bomb strand that is on its way out is checked when it bounces back
    }
  }
  function boom(u) {
    hearts = Math.max(0, hearts - BOMB.damage); stats.hits++;
    if (BOMB.reset) u.bomb = u.bombMax; else u.bombMax = u.bomb = 0;
    const a = at(u, bombS(u)), R = Math.random, parts = [];
    for (let i = 0; i < 12; i++) { const an = R() * 6.283, v = 2 + R() * 2.5; parts.push({ kind: 'smoke', vx: Math.cos(an) * v, vy: Math.sin(an) * v * 0.7, rise: 0.5, life: 0.7 + R() * 0.4, r: 0.12 + R() * 0.1, grow: 1.6, c: mix([90, 84, 96], [255, 170, 60], R() * 0.5), drag: 0.88, delay: R() * 0.08 }); }
    for (let i = 0; i < 8; i++) { const an = i / 8 * 6.283; parts.push({ kind: 'star', vx: Math.cos(an) * 3.2, vy: Math.sin(an) * 3.2, life: 0.5, r: 0.07, c: [255, 196, 60], drag: 0.86, rot: an, vr: 8 }); }
    demoFx(a[0], a[1], parts, 1.2);
    fx.push({ k: 'boom', x: a[0], y: a[1], t: 0, dur: 0.5 });
    u.flash = 0.35; u.shake = 0.35; u.shakeDir = [1, 0.4];
    Sfx.play('Sound_Hit'); Sfx.play('Sound_ClickFalse', { vol: 0.6 }); Sfx.vibrate(90);
    emit('onBomb', u, hearts);
  }
  const bombS = t => t.L / 2;   // bomb, arrow badge: middle of the strand
  // chain anchors: the closest points of the two strands inside their middle half, so the chain is short and clearly
  // joins those two; strands that touch get the nearest points at least ~0.5 apart (room for a few links)
  function chainAnchors(a, b) {
    let best = null;
    for (let i = 0; i <= 28; i++) for (let j = 0; j <= 28; j++) {
      const sa = a.L * (0.25 + 0.5 * i / 28), sb = b.L * (0.25 + 0.5 * j / 28), p = at(a, sa), q = at(b, sb), dd = Math.hypot(p[0] - q[0], p[1] - q[1]);
      const score = dd < 0.5 ? 10 + (0.5 - dd) : dd;
      if (!best || score < best.score) best = { score, sa, sb };
    }
    return best;
  }
  function chainBreak(a, b) {   // the pair leaves together: the links snap and fall away
    const o = a.chainLink ? a : b, L = o.chainLink; if (!L) return;
    const p = at(o, L.sa), q = at(L.other, L.sb), n = Math.max(3, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.16)), R = Math.random, parts = [];
    for (let i = 0; i <= n; i++) { const k = i / n; parts.push({ kind: 'link', ox: (q[0] - p[0]) * k, oy: (q[1] - p[1]) * k, vx: (R() - 0.5) * 2.4, vy: 0.8 + R() * 1.6, g: 9, drag: 0.97, life: 0.8 + R() * 0.3, r: 0.09, rot: Math.atan2(-(q[1] - p[1]), q[0] - p[0]) + (i % 2 ? 1.571 : 0), vr: (R() - 0.5) * 10 }); }
    demoFx(p[0], p[1], parts, 1.2);
    a.chainLink = b.chainLink = null;
    Sfx.play('Sound_Unlock', { vol: 0.7 });
  }
  // a strand left the board: every other frozen strand cracks one stage; a key strand sends its key to its lock
  function onCleared(t) {
    for (const k of tapes) if (k.keyFor === t) k.keyFor = null;   // a locked strand that was Cut: its key has nothing left to open
    if (t.chain) { const u = t.chain; chainBreak(t, u); t.chain = u.chain = null; }   // one of a chained pair was Cut: the chain snaps, the other strand is free on its own
    if (t.bombMax) { const a = at(t, bombS(t)), parts = []; for (let i = 0; i < 7; i++) { const an = i / 7 * 6.283; parts.push({ kind: 'star', vx: Math.cos(an) * 2, vy: Math.sin(an) * 2 + 0.5, life: 0.55, r: 0.07, c: [255, 226, 110], drag: 0.88, rot: an, vr: 6 }); } demoFx(a[0], a[1], parts, 0.6); emit('onBlkLearn', 'bomb'); }   // defused
    if (t.arrow) emit('onBlkLearn', 'arrow');
    if (t.chainGo) emit('onBlkLearn', 'chain');
    for (const u of tapes) if (u !== t && u.state === 'idle' && u.ice > 0) {
      u.ice--; u.iceHit = 0.35;
      iceShards(u, u.ice ? 5 : 9);
      Sfx.play(u.ice ? 'Sound_ClickButton' : 'Sound_star', { vol: u.ice ? 0.6 : 0.8 });
      if (!u.ice) emit('onIceGone', u);
    }
    if (t.keyFor && t.keyFor.locked) {
      const u = t.keyFor, a = at(t, t.L / 2), b = at(u, u.L / 2);
      t.keyFor = null;
      fx.push({ k: 'keyfly', x0: a[0], y0: a[1], x1: b[0], y1: b[1], col: hue(t), t: 0, dur: 0.7, onEnd: () => {
        u.locked = false;
        fx.push({ k: 'unlock', x: b[0], y: b[1], col: hue(t), t: 0, dur: 0.6 });
        const parts = []; for (let i = 0; i < 6; i++) { const an = i / 6 * 6.283; parts.push({ kind: 'star', vx: Math.cos(an) * 2.2, vy: Math.sin(an) * 2.2 + 0.6, life: 0.6, r: 0.08, c: [255, 216, 77], drag: 0.88, rot: an, vr: 6 }); }
        demoFx(b[0], b[1], parts, 0.7);
        Sfx.play('Sound_Unlock'); emit('onUnlock', u);
      } });
    }
  }
  function iceShards(t, n) {
    const parts = [], R = Math.random, a0 = at(t, t.L / 2);
    for (let i = 0; i < n; i++) {
      const p = at(t, t.L * (0.08 + 0.84 * R()));
      parts.push({ kind: 'shard', ox: p[0] - a0[0], oy: p[1] - a0[1], vx: (R() - 0.5) * 1.6, vy: 0.6 + R() * 1.4, g: 7, drag: 0.97,
        life: 0.7 + R() * 0.35, r: 0.05 + R() * 0.06, rot: R() * 6.28, vr: (R() - 0.5) * 12, sides: 3 + ((R() * 3) | 0), pick: (R() * 6) | 0 });
    }
    demoFx(a0[0], a0[1], parts, 1.1);
  }
  const ballPx = (t, r) => {   // visible end-ball radius on screen (matches drawBall)
    const M = MATS[material], big = material === 'flat' ? r / BALL_R : Math.min(1.15, r / BALL_R);
    return M.wd ? M.wd * M.rv * cam.s * big : BALL_PX * big * D() * (M.bs || 1);
  };
  function stripSample(t) {
    return p => { const a = at(t, p / cam.s), i = Math.min(a[2], t.P.length / 2 - 2);
      let tx = t.P[2 * i + 2] - t.P[2 * i], ty = -(t.P[2 * i + 3] - t.P[2 * i + 1]); const l = Math.hypot(tx, ty) || 1;
      return [sx(a[0]), sy(a[1]), tx / l, ty / l]; };
  }
  function stampStrip(img, W, sample, p0, p1) {   // a seamless 512 x 128 tile laid along the strand in short turned slices
    const H = img.naturalHeight, Wt = img.naturalWidth, k = H / W, step = Math.max(1.5, W * 0.29);
    let s = p0, p = sample(s);
    while (p && s < p1 - 1e-3) {
      const s2 = Math.min(p1, s + step), q = sample(s2); if (!q) break;
      const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1e-3, ext = len * 1.35 + 0.5, u = ((s * k) % Wt + Wt) % Wt;
      g.save(); g.translate(p[0], p[1]); g.rotate(Math.atan2(dy, dx));
      g.drawImage(img, u, 0, Math.min(ext * k, Wt - u), H, 0, -W / 2, Math.min(ext, (Wt - u) / k), W);
      if (ext * k > Wt - u) g.drawImage(img, 0, 0, ext * k - (Wt - u), H, (Wt - u) / k, -W / 2, ext - (Wt - u) / k, W);
      g.restore(); s = s2; p = q;
    }
  }
  // ice crust: thick at 3, thinner / clearer / more cracked at each stage; both end balls are encased too
  function drawIce(t, SW, d) {
    const max = t.iceMax || 3, m = t.ice / max, hit = t.iceHit > 0 ? t.iceHit / 0.35 : 0, W = SW + (8 + 16 * m) * d;
    const strip = BLK.img['Ice_Strip_' + Math.min(3, t.ice)], cap = BLK.img['Ice_Cap_' + Math.min(3, t.ice)];
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    // the strip stops at the rim of the ice chunk round each end ball, so it never shows across the ball through the chunk
    const capR = r => { const b = ballPx(t, r), c = b * 1.3 * [308, 374, 440][Math.min(3, t.ice) - 1] / 440; return Math.max(b * 0.95, c * 0.82); };   // visible chunk radius of this stage, tucked in
    const cS = cap ? capR(t.rS) : 0, cE = cap ? capR(t.rE) : 0;
    if (strip && t.L * cam.s > cS + cE + 2) stampStrip(strip, SW * 1.55 + 4 * d, stripSample(t), cS, t.L * cam.s - cE);   // fixed width for 3/2/1: the art gets thinner itself
    else {
      pathRange(t, 0, t.L);
      g.lineWidth = W + 2.5 * d; g.strokeStyle = `rgba(120,185,230,${(0.3 + 0.25 * m).toFixed(3)})`; g.stroke();
      g.lineWidth = W; g.strokeStyle = `rgba(190,232,255,${(0.32 + 0.28 * m).toFixed(3)})`; g.stroke();
      g.lineWidth = W * 0.45; g.strokeStyle = `rgba(240,250,255,${(0.18 + 0.22 * m).toFixed(3)})`; g.stroke();
      g.save(); g.translate(-W * 0.1, -W * 0.24); g.lineWidth = Math.max(1, W * 0.13); g.strokeStyle = `rgba(255,255,255,${(0.5 + 0.35 * m).toFixed(3)})`; g.stroke(); g.restore();
      // cracks: more at every stage, fixed places per strand (seeded) so they do not jump around
      const n = (max - t.ice) * 4 + 1;
      g.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const f = ((Math.sin((t.order + 1) * 12.9898 + i * 78.233) * 43758.5453) % 1 + 1) % 1, s = t.L * (0.06 + 0.88 * f);
        const a = at(t, s), b = at(t, Math.min(t.L, s + 0.02)), X = sx(a[0]), Y = sy(a[1]);
        let tx = sx(b[0]) - X, ty = sy(b[1]) - Y; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        const nx = -ty, ny = tx, h = W * 0.5, j = W * 0.18 * (i % 2 ? 1 : -1);
        g.beginPath(); g.moveTo(X + nx * h, Y + ny * h); g.lineTo(X + nx * h * 0.2 + tx * j, Y + ny * h * 0.2 + ty * j);
        g.lineTo(X - nx * h * 0.3 - tx * j * 0.6, Y - ny * h * 0.3 - ty * j * 0.6); g.lineTo(X - nx * h, Y - ny * h);
        g.lineWidth = Math.max(1, 1.6 * d); g.strokeStyle = 'rgba(255,255,255,0.95)'; g.stroke();
        g.lineWidth = Math.max(0.8, 0.8 * d); g.strokeStyle = 'rgba(90,150,200,0.6)'; g.stroke();
      }
    }
    for (const [e, r] of [[startPos(t), t.rS], [endPos(t), t.rE]]) {   // ice chunk round each end ball
      const R = ballPx(t, r) * (1.25 + 0.3 * m), X = sx(e[0]), Y = sy(e[1]);
      if (cap) { const C = ballPx(t, r) * 1.3 * 2.327; g.drawImage(cap, X - C / 2, Y - C / 2, C, C); continue; }   // same scale for 3/2/1: stage 3 circle (440 of 512) = 1.3 x ball
      const gr = g.createRadialGradient(X - R * 0.35, Y - R * 0.4, R * 0.1, X, Y, R);
      gr.addColorStop(0, `rgba(255,255,255,${(0.55 + 0.3 * m).toFixed(3)})`); gr.addColorStop(0.55, `rgba(200,236,255,${(0.35 + 0.25 * m).toFixed(3)})`);
      gr.addColorStop(1, `rgba(140,200,240,${(0.45 + 0.3 * m).toFixed(3)})`);
      g.fillStyle = gr; g.beginPath(); g.arc(X, Y, R, 0, 7); g.fill();
      g.lineWidth = Math.max(1, 1.5 * d); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.stroke();
      if (t.ice < max) { g.beginPath(); g.moveTo(X - R * 0.6, Y - R * 0.1); g.lineTo(X - R * 0.1, Y + R * 0.15); g.lineTo(X + R * 0.25, Y - R * 0.3); g.lineTo(X + R * 0.6, Y + R * 0.2); g.lineWidth = Math.max(1, 1.4 * d); g.strokeStyle = 'rgba(255,255,255,0.95)'; g.stroke(); }
    }
    if (hit) { pathRange(t, 0, t.L); g.lineWidth = W + 6 * d; g.strokeStyle = `rgba(255,255,255,${(0.6 * hit).toFixed(3)})`; g.stroke(); }   // crack flash
    g.restore();
  }
  // padlock (body tinted to the pair colour, metal shackle that lifts when it opens) and key, drawn in code until art arrives
  const tinted = new Map();
  function tintImg(img, rgb) {
    const k = img.src + rgb.join(','); if (tinted.has(k)) return tinted.get(k);
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext('2d');
    x.drawImage(img, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = css(rgb); x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(img, 0, 0); tinted.set(k, c); return c;
  }
  function drawLock(X, Y, S, col, lift = 0, rot = 0, alpha = 1, scale = 1) {   // S = body width in px
    g.save(); g.globalAlpha *= alpha; g.translate(X, Y); g.rotate(rot); g.scale(scale, scale);
    const body = BLK.img.Lock_Body, sh = BLK.img.Lock_Shackle;
    if (body && sh) {
      const D2 = S * 1.65, oy = -D2 * 22.5 / 512;   // body is 310 of 512 wide -> S; art spans y 61..496, so shift up to centre it
      g.drawImage(sh, -D2 / 2, oy - D2 / 2 - lift * D2 * 0.16, D2, D2);   // silver, behind the body, only it lifts to open
      g.drawImage(tintImg(body, col), -D2 / 2, oy - D2 / 2, D2, D2);
    } else {
      g.save(); g.translate(S * 0.15 * lift, -S * 0.3 * lift); g.rotate(-0.6 * lift);
      g.beginPath(); g.arc(0, -S * 0.22, S * 0.3, Math.PI, 0); g.lineTo(S * 0.3, -S * 0.02); g.moveTo(-S * 0.3, -S * 0.02); g.lineTo(-S * 0.3, -S * 0.22);
      g.lineCap = 'round'; g.lineWidth = S * 0.16; g.strokeStyle = '#6E7783'; g.stroke(); g.lineWidth = S * 0.1; g.strokeStyle = '#D6DCE4'; g.stroke(); g.restore();
      const w = S, h = S * 0.78, r = S * 0.18;
      g.beginPath(); g.roundRect ? g.roundRect(-w / 2, -h * 0.28, w, h, r) : g.rect(-w / 2, -h * 0.28, w, h);
      const gr = g.createLinearGradient(0, -h * 0.28, 0, h * 0.72); gr.addColorStop(0, css(tint(col, 0.35))); gr.addColorStop(1, css(shade(col, 0.18)));
      g.fillStyle = gr; g.fill(); g.lineWidth = S * 0.07; g.strokeStyle = css(shade(col, 0.45)); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(-w * 0.22, -h * 0.1, w * 0.16, h * 0.08, -0.3, 0, 7); g.fill();
      g.fillStyle = 'rgba(40,28,30,0.85)'; g.beginPath(); g.arc(0, h * 0.14, S * 0.09, 0, 7); g.fill();
      g.beginPath(); g.moveTo(-S * 0.05, h * 0.18); g.lineTo(S * 0.05, h * 0.18); g.lineTo(S * 0.035, h * 0.42); g.lineTo(-S * 0.035, h * 0.42); g.closePath(); g.fill();
    }
    g.restore();
  }
  function drawKey(X, Y, S, col, rot = 0, scale = 1) {   // S = key length in px
    g.save(); g.translate(X, Y); g.rotate(rot); g.scale(scale, scale);
    const img = BLK.img.Key;
    if (img) { g.drawImage(tintImg(img, col), -S * 0.59, -S * 0.3, S * 1.18, S * 0.59); g.restore(); return; }
    const ol = css(shade(col, 0.5)), fill = css(tint(col, 0.15)), lw = Math.max(1, S * 0.06);
    g.lineJoin = 'round';
    g.beginPath(); g.rect(-S * 0.1, -S * 0.065, S * 0.56, S * 0.13);
    g.rect(S * 0.3, S * 0.06, S * 0.08, S * 0.13); g.rect(S * 0.16, S * 0.06, S * 0.07, S * 0.1);
    g.fillStyle = fill; g.strokeStyle = ol; g.lineWidth = lw; g.stroke(); g.fill();
    g.beginPath(); g.arc(-S * 0.27, 0, S * 0.21, 0, 7); g.arc(-S * 0.27, 0, S * 0.09, 0, 7, true); g.fill('evenodd'); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.ellipse(-S * 0.33, -S * 0.1, S * 0.07, S * 0.035, -0.6, 0, 7); g.fill();
    g.restore();
  }
  // ---- arrow / bomb / chain painters: plain canvas code until the art lands (any context c, so the intro popup reuses them).
  // Art names reserved for later (docs/Blocker-Art-Prompts.md): Arrow_Badge, Arrow_Chevron, Bomb, Chain_Link - when a PNG is
  // added to assets/art/Blockers, add its name to the loader list above and it replaces the code drawing.
  function paintArrowBadge(c, X, Y, R, ang, col, bump = 0) {   // round cream badge on the strand, arrow in the strand colour
    c.save(); c.translate(X, Y); c.rotate(ang + bump);
    const img = BLK.img.Arrow_Badge;
    if (img) { c.drawImage(img, -R * 1.25, -R * 1.25, R * 2.5, R * 2.5); c.restore(); return; }   // art points right
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.beginPath(); c.arc(R * 0.06, R * 0.14, R, 0, 7); c.fill();
    c.fillStyle = css(shade(col, 0.45)); c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
    c.fillStyle = '#FFF8EC'; c.beginPath(); c.arc(0, 0, R * 0.84, 0, 7); c.fill();
    c.beginPath(); c.moveTo(R * 0.58, 0); c.lineTo(R * 0.02, -R * 0.5); c.lineTo(R * 0.02, -R * 0.2); c.lineTo(-R * 0.52, -R * 0.2);
    c.lineTo(-R * 0.52, R * 0.2); c.lineTo(R * 0.02, R * 0.2); c.lineTo(R * 0.02, R * 0.5); c.closePath();
    c.lineJoin = 'round'; c.lineWidth = R * 0.14; c.strokeStyle = css(shade(col, 0.35)); c.stroke(); c.fillStyle = css(col); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.ellipse(-R * 0.35, -R * 0.5, R * 0.3, R * 0.13, -0.5, 0, 7); c.fill();
    c.restore();
  }
  function paintChevron(c, X, Y, s, ang, a = 0.95) {   // small white chevron on the strand body, pointing the way out
    c.save(); c.translate(X, Y); c.rotate(ang); c.globalAlpha *= a;
    const img = BLK.img.Arrow_Chevron;
    if (img) { c.drawImage(img, -s, -s, 2 * s, 2 * s); c.restore(); return; }
    c.beginPath(); c.moveTo(-s * 0.45, -s * 0.6); c.lineTo(s * 0.35, 0); c.lineTo(-s * 0.45, s * 0.6);
    c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = s * 0.5; c.strokeStyle = 'rgba(60,40,30,0.45)'; c.stroke();
    c.lineWidth = s * 0.3; c.strokeStyle = '#FFFFFF'; c.stroke();
    c.restore();
  }
  function paintBomb(c, X, Y, S, n, tm, urgent = false, tick = 0) {   // S = bomb diameter in px; n = moves left
    const pulse = urgent ? 1 + 0.08 * Math.sin(tm * 12) : 1, pop = 1 + 0.25 * Math.sin(Math.min(1, tick / 0.35) * Math.PI);
    c.save(); c.translate(X, Y); c.scale(pulse * pop, pulse * pop);
    const R = S / 2, img = BLK.img.Bomb;
    if (urgent) { const gr = c.createRadialGradient(0, 0, R * 0.6, 0, 0, R * 1.6); gr.addColorStop(0, `rgba(255,70,50,${(0.45 + 0.25 * Math.sin(tm * 12)).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,70,50,0)'); c.fillStyle = gr; c.beginPath(); c.arc(0, 0, R * 1.6, 0, 7); c.fill(); }
    if (img) c.drawImage(img, -R * 1.3, -R * 1.45, R * 2.6, R * 2.6);   // art: bomb body 400 of 512 px, centred 30 px below the middle (room for the fuse)
    else {
      c.beginPath(); c.moveTo(R * 0.45, -R * 0.75); c.quadraticCurveTo(R * 0.75, -R * 1.25, R * 1.05, -R * 1.05);   // fuse
      c.lineCap = 'round'; c.lineWidth = R * 0.16; c.strokeStyle = '#8A6A44'; c.stroke();
      const sp = 0.7 + 0.3 * Math.sin(tm * 25);   // spark
      c.fillStyle = 'rgba(255,200,60,0.9)'; c.beginPath(); c.arc(R * 1.07, -R * 1.07, R * 0.24 * sp, 0, 7); c.fill();
      c.fillStyle = '#FFF6C8'; c.beginPath(); c.arc(R * 1.07, -R * 1.07, R * 0.11 * sp, 0, 7); c.fill();
      c.save(); c.translate(R * 0.42, -R * 0.66); c.rotate(0.6); c.fillStyle = '#5A5F6E'; c.fillRect(-R * 0.22, -R * 0.14, R * 0.44, R * 0.28); c.restore();   // cap
      c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.arc(R * 0.06, R * 0.12, R, 0, 7); c.fill();
      const gr = c.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R);
      gr.addColorStop(0, '#6F7486'); gr.addColorStop(0.6, '#33364A'); gr.addColorStop(1, '#1D1F2C');
      c.fillStyle = gr; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.ellipse(-R * 0.4, -R * 0.45, R * 0.3, R * 0.16, -0.7, 0, 7); c.fill();
    }
    c.font = `900 ${Math.round(R * 1.05)}px "Baloo 2", "Fredoka", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineJoin = 'round'; c.lineWidth = R * 0.22; c.strokeStyle = urgent ? '#7A0E0E' : '#1D1F2C'; c.strokeText(String(Math.max(0, n)), 0, R * 0.08);
    c.fillStyle = urgent ? '#FF6A55' : '#FFFFFF'; c.fillText(String(Math.max(0, n)), 0, R * 0.08);
    c.restore();
  }
  function paintLink(c, X, Y, w, ang, face) {   // one chain link, w = link length in px; face = seen flat (ring) or edge-on (bar)
    c.save(); c.translate(X, Y); c.rotate(ang);
    const img = BLK.img.Chain_Link;
    if (img) { c.scale(1, face ? 1 : 0.45); c.drawImage(img, -w * 0.6, -w * 0.3, w * 1.2, w * 0.6); c.restore(); return; }   // art: 512 x 256 link lying flat
    const h = face ? w * 0.46 : w * 0.18;
    c.beginPath(); c.ellipse(0, 0, w * 0.55, h, 0, 0, 7);
    if (face) c.ellipse(0, 0, w * 0.3, h * 0.38, 0, 0, 7, true);
    c.fillStyle = '#434A58'; c.fill('evenodd');
    c.beginPath(); c.ellipse(0, -h * 0.12, w * 0.47, h * 0.72, 0, 0, 7); if (face) c.ellipse(0, -h * 0.12, w * 0.34, h * 0.5, 0, 0, 7, true);
    c.fillStyle = '#B4BCC8'; c.fill('evenodd');
    c.fillStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.ellipse(-w * 0.18, -h * 0.5, w * 0.16, Math.max(1, h * 0.14), 0, 0, 7); c.fill();
    c.restore();
  }
  function paintChain(c, p, q, w, tm, bump = 0) {   // links from p to q (screen px), alternating ring / bar, rings at both anchors
    const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx), n = Math.max(2, Math.round(L / (w * 0.78)));
    const sag = Math.min(L * 0.08, w * 0.8) * (1 + bump * Math.sin(tm * 40) * 0.6), nx = -dy / L, ny = dx / L;
    for (let i = 0; i <= n; i++) {
      const k = i / n, s = Math.sin(Math.PI * k) * sag;
      paintLink(c, p[0] + dx * k + nx * s * (ny < 0 ? -1 : 1), p[1] + dy * k + ny * s * (ny < 0 ? -1 : 1), w, ang, i % 2 === 0);
    }
  }
  // intro popup picture drawn from the same painters (used until Intro_Arrow / Intro_Bomb / Intro_Chain.png exist)
  function introPic(kind, cvs) {
    const c = cvs.getContext('2d'), W2 = cvs.width, H2 = cvs.height; c.clearRect(0, 0, W2, H2);
    const rope = (y, amp, col, x0 = W2 * 0.1, x1 = W2 * 0.9) => {
      const pts = []; for (let i = 0; i <= 40; i++) { const k = i / 40; pts.push([x0 + (x1 - x0) * k, y + Math.sin(k * Math.PI * 2) * amp]); }
      paintPath(c, pts, { LW: H2 * 0.07, color: col, key: 'flat' });
      for (const p of [pts[0], pts[40]]) glossBall(c, p[0], p[1], H2 * 0.085, { ol: H2 * 0.012, base: col, edge: mix(col, [0, 0, 0], 0.45) });
      return pts;
    };
    if (kind === 'arrow') {
      const col = PALETTE.blue1.ball, pts = rope(H2 * 0.5, H2 * 0.12, col);
      for (let i = 4; i < 40; i += 5) if (Math.abs(i - 20) > 3) { const a = pts[i], b = pts[i + 1]; paintChevron(c, a[0], a[1], H2 * 0.04, Math.atan2(b[1] - a[1], b[0] - a[0])); }
      paintArrowBadge(c, pts[20][0], pts[20][1], H2 * 0.13, Math.atan2(pts[21][1] - pts[19][1], pts[21][0] - pts[19][0]), col);
    } else if (kind === 'bomb') {
      const pts = rope(H2 * 0.55, H2 * 0.1, PALETTE.orange1.ball);
      paintBomb(c, pts[20][0], pts[20][1], H2 * 0.3, 3, 0.3, false);
    } else if (kind === 'chain') {
      const a = rope(H2 * 0.28, H2 * 0.07, PALETTE.green1.ball, W2 * 0.12, W2 * 0.88), b = rope(H2 * 0.74, H2 * 0.07, PALETTE.purple1.ball, W2 * 0.12, W2 * 0.88);
      paintChain(c, a[20], b[20], H2 * 0.085, 0);
    }
  }
  const lockPx = t => Math.max(ballPx(t, BALL_R) * 3.2, 0.55 * cam.s, 64 * D());   // never tiny, even on a zoomed-out board   // lock width / key length base: ~0.55 board units, never smaller than 3 balls
  function drawBlockers(d) {
    const M = MATS[material], SW = M.ww ? M.ww * cam.s : STRAND_PX * d * M.wf;
    for (const t of tapes) if (t.state === 'idle' && t.ice > 0) drawIce(t, SW, d);
    const bob = Math.sin(time * 3) * 2 * d;
    for (const t of tapes) {
      if (t.state === 'gone' || t.state === 'done') continue;
      const S = lockPx(t);
      if (t.locked) { const a = at(t, t.L / 2), w = t.blkBump > 0 ? Math.sin(t.blkBump * 40) * 0.25 * (t.blkBump / 0.4) : 0; drawLock(sx(a[0]), sy(a[1]), S, (lockedBy(t) ? hue(lockedBy(t)) : [150, 150, 150]), 0, w); }
      if (t.keyFor) { const a = at(t, t.L / 2); drawKey(sx(a[0]), sy(a[1]) + bob, S * 1.25, hue(t), -0.35); }
    }
    for (const t of tapes) if (t.state === 'idle') {
      const S = lockPx(t), wob = t.blkBump > 0 ? Math.sin(t.blkBump * 40) * 0.3 * (t.blkBump / 0.4) : 0;
      if (t.arrow) {   // chevrons all along the strand + a badge in the middle, all pointing the one way out
        const step = Math.max(0.5, 70 * d / cam.s), m = bombS(t), cs = Math.max(5, SW * 0.55);
        const dirAt = s => { const a = at(t, Math.max(0, s - 0.03)), b = at(t, Math.min(t.L, s + 0.03)); return Math.atan2(sy(b[1]) - sy(a[1]), sx(b[0]) - sx(a[0])) + (t.arrow < 0 ? Math.PI : 0); };
        for (let s = 0.3; s < t.L - 0.3; s += step) if (Math.abs(s - m) > S * 0.45 / cam.s + 0.05) { const a = at(t, s); paintChevron(g, sx(a[0]), sy(a[1]), cs, dirAt(s)); }
        const a = at(t, m); paintArrowBadge(g, sx(a[0]), sy(a[1]), S * 0.38, dirAt(m), hue(t), wob);
      }
      if (t.bombMax) { const a = at(t, bombS(t)); paintBomb(g, sx(a[0]), sy(a[1]) + (wob ? wob * 10 * d : 0), S * 0.9, t.bomb, time, t.bomb <= 2, t.bombTick || 0); }
      const L = t.chainLink;
      if (L && L.other.state === 'idle') {
        const p = at(t, L.sa), q = at(L.other, L.sb), bump = Math.max(t.blkBump || 0, L.other.blkBump || 0);
        paintChain(g, [sx(p[0]), sy(p[1])], [sx(q[0]), sy(q[1])], Math.max(24 * d, S * 0.5), time, bump > 0 ? bump / 0.4 : 0);
      }
    }
  }
  function drawBlockerFx(f, d) {
    const S = lockPx({});
    if (f.k === 'keyfly') {
      const p = Math.min(1, f.t / f.dur), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const x = f.x0 + (f.x1 - f.x0) * e, y = f.y0 + (f.y1 - f.y0) * e + Math.sin(Math.PI * p) * 0.9;
      drawKey(sx(x), sy(y), S * 1.25, f.col, -0.35 + e * 6.283, 1 + 0.35 * Math.sin(Math.PI * p));
    } else if (f.k === 'boom') {   // bomb flash: white-hot core, orange ring
      const p = f.t / f.dur, X = sx(f.x), Y = sy(f.y), R = S * (0.3 + 0.9 * (1 - Math.pow(1 - p, 2)));
      g.save(); g.globalAlpha = Math.max(0, 1 - p);
      const gr = g.createRadialGradient(X, Y, 0, X, Y, R); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.4, 'rgba(255,170,50,0.9)'); gr.addColorStop(1, 'rgba(230,60,30,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(X, Y, R, 0, 7); g.fill();
      g.lineWidth = 6 * d * (1 - p); g.strokeStyle = 'rgba(255,120,40,0.9)'; g.beginPath(); g.arc(X, Y, R * 1.15, 0, 7); g.stroke(); g.restore();
    } else if (f.k === 'unlock') {
      const p = Math.min(1, f.t / f.dur);
      drawLock(sx(f.x), sy(f.y), S, f.col, Math.min(1, p * 2.5), 0, 1 - Math.max(0, (p - 0.45) / 0.55), 1 + 0.25 * Math.sin(Math.min(1, p * 2) * Math.PI));
    }
  }
  // dev / designer helpers: put blockers on the current board (picks keep the board solvable: the key strand is one that
  // can leave right now; frozen strands need at least 3 other strands to be cleared first)
  function addIce(n = 2, stages = 3) {
    const idle = tapes.filter(t => t.state === 'idle' && !blocked(t));
    const free = new Set((() => { const s = []; for (const t of idle) if (routeClear(t, 1) || routeClear(t, -1)) s.push(t); return s; })());
    const pick = idle.filter(t => !free.has(t)).concat(idle.filter(t => free.has(t))).slice(0, Math.min(n, Math.max(0, idle.length - stages)));
    for (const t of pick) { t.ice = t.iceMax = stages; t.iceHit = 0.35; }
    return pick.map(t => t.id);
  }
  function addLock() {
    const idle = tapes.filter(t => t.state === 'idle' && !blocked(t) && !t.keyFor);
    const key = idle.find(t => routeClear(t, 1) || routeClear(t, -1)), lock = key && idle.filter(t => t !== key).sort((a, b) => b.L - a.L)[0];
    if (!key || !lock) return null;
    key.keyId = lock.id; key.keyFor = lock; lock.locked = true; lock.lockKey = key;
    return [key.id, lock.id];
  }
  function addArrow(n = 2) {   // one-way arrows on strands that can leave now, pointing the free way (stays solvable)
    const pick = [];
    for (const t of tapes) if (pick.length < n && t.state === 'idle' && !blocked(t) && !t.arrow && !t.chain) { const d = routeClear(t, 1) ? 1 : routeClear(t, -1) ? -1 : 0; if (d) { t.arrow = d; t.blkBump = 0.4; pick.push(t.id + (d > 0 ? '+' : '-')); } }
    return pick;
  }
  function addBomb(n = 5) {   // a bomb on a strand that can leave now
    const t = tapes.find(u => u.state === 'idle' && !blocked(u) && !u.bombMax && !u.chain && !u.arrow && [1, -1].some(d => canGo(u, d)));
    if (!t) return null; t.bomb = t.bombMax = n; t.bombTick = 0.35; return t.id;
  }
  function addChain() {   // chain two strands that can both leave now
    const free = tapes.filter(u => u.state === 'idle' && !blocked(u) && !u.chain && chainDir(u));
    if (free.length < 2) return null;
    const [a, b] = free.sort((x, y) => y.L - x.L); a.chainId = b.id; linkChain(a, b); return [a.id, b.id];
  }
  function clearBlockers() { for (const t of tapes) { t.ice = 0; t.locked = false; t.keyFor = null; t.keyId = null; t.arrow = 0; t.bomb = t.bombMax = 0; t.chain = null; t.chainId = null; t.chainLink = null; } }
  function complete(t) {
    t.state = 'done'; t.doneT = 0; Sfx.roll(-1);
    if (tutorial && !tutorial.done && tutorial.type !== 3) { tutorial.done = true; emit('onTutorialDone'); }   // first successful move
    const p = t.dir > 0 ? endPos(t) : startPos(t);
    burst(t, p, farR(t)); onCleared(t);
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
    for (const t of tapes) for (const dir of [1, -1]) if (canGo(t, dir)) cands.push({ t, dir });
    if (!cands.length) return null;
    // a bomb strand that can leave now comes first (lowest count first), then a strand in a bomb strand's way (or its key),
    // then the shortest strand - the same order the level builder's solver checks the bomb counts with
    const help = new Set();
    for (const b of tapes) if (b.bombMax && b.state === 'idle') {
      if (b.locked && b.lockKey) help.add(b.lockKey);
      for (const d of b.arrow ? [b.arrow] : [1, -1]) { const h = sweep(b, d, 0, b.L, obstacles(b, false)); if (h) help.add(h.u); }
    }
    const bk = t => t.bombMax ? t.bomb : help.has(t) ? 5e8 : 1e9;
    cands.sort((a, b) => (bk(a.t) - bk(b.t)) || (a.t.L - b.t.L));
    return cands[0];
  }
  function showHint() {
    const h = findHint(); if (!h) return false;
    hint = Object.assign(h, { t0: time }); stats.hintsUsed++;
    focusHint();
    return true;
  }
  // camera follows the hint: when the hinted strand (or its ball) is off the board view - e.g. the player zoomed / panned
  // away - glide so the strand is centred, zooming out just enough to show it whole (never below the resting scale)
  function focusHint(force = false) {
    if (!hint || !tapes.includes(hint.t)) return false;
    const t = hint.t, p = hint.dir > 0 ? startPos(t) : endPos(t), pts = [p];
    for (let i = 0; i <= 24; i++) pts.push(at(t, t.L * i / 24));
    const m = 24 + (t.rS || BALL_R) * cam.s;
    const off = q => sx(q[0]) < view.x + m || sx(q[0]) > view.x + view.w - m || sy(q[1]) < view.y + m || sy(q[1]) > view.y + view.h - m;
    if (!force && !pts.some(off)) return true;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const pad = 2 * BALL_R + 0.6, aw = Math.max(50, view.w - 2 * view.pad), ah = Math.max(50, view.h - 2 * view.pad);
    const fitS = Math.min(aw / (x1 - x0 + pad), ah / (y1 - y0 + pad));
    const s1 = Math.max(cam.base || cam.minS, Math.min(cam.s, fitS));
    const whole = fitS >= s1, cx = whole ? (x0 + x1) / 2 : p[0], cy = whole ? (y0 + y1) / 2 : p[1];
    cam.intro = null;
    cam.glide = { x0: cam.x, y0: cam.y, s0: cam.s, x1: cx, y1: cy, s1, t: 0 };
    return true;
  }
  // pan inertia: a flick keeps the board sliding and eases out (friction ~ 0.12 s time constant)
  function stepFling(dt) {
    const F = cam.fling; if (!F) return;
    cam.x -= F.vx * dt / cam.s; cam.y += F.vy * dt / cam.s; clampCam();
    const k = Math.exp(-dt / 0.12); F.vx *= k; F.vy *= k;
    if (Math.hypot(F.vx, F.vy) < 20) cam.fling = null;
  }
  // double tap on the board (not on a ball): zoom in around the finger, or back out to the resting whole-board view
  function toggleZoom(px, py) {
    const base = cam.base || cam.minS;
    cam.intro = null; cam.fling = null;
    if (cam.s > base * 1.2) {
      const [x0, y0, x1, y1] = bounds();
      cam.glide = { x0: cam.x, y0: cam.y, s0: cam.s, x1: (x0 + x1) / 2, y1: (y0 + y1) / 2, s1: base, t: 0 };
      cam.user = false;
    } else {
      const s1 = Math.min(cam.maxS, Math.max(cam.s * 2.2, (cam.ref || cam.s) * 1.8)), x = wx(px), y = wy(py);
      cam.glide = { x0: cam.x, y0: cam.y, s0: cam.s, x1: x - (px - vcx()) / s1, y1: y + (py - vcy()) / s1, s1, t: 0 };
      cam.user = true;
    }
    Sfx.play('Sound_ClickButton', { vol: 0.35 });
  }
  function stepGlide(dt) {
    const G = cam.glide; if (!G) return;
    G.t = Math.min(1, G.t + dt / 0.45);
    const e = 1 - Math.pow(1 - G.t, 3);
    cam.s = G.s0 + (G.s1 - G.s0) * e; cam.x = G.x0 + (G.x1 - G.x0) * e; cam.y = G.y0 + (G.y1 - G.y0) * e;
    clampCam();
    if (G.t >= 1) cam.glide = null;
  }
  function tutorialTarget() { // the cued ball always has a clear path under the move rules (authored tape if it qualifies)
    if (!tutorial || tutorial.done || opening < 1) return null;
    if (tutorial.type === 3) return null;
    const t = tapes.find(u => u.id === tutorial.tape && u.state === 'idle' && !blocked(u));
    if (t) { if (canGo(t, 1)) return { t, dir: 1, tut: true }; if (canGo(t, -1)) return { t, dir: -1, tut: true }; }
    const h = findHint(); return h ? { t: h.t, dir: h.dir, tut: true } : null;
  }
  function refill(n) { hearts = n || maxHearts; frozen = false; }

  // ---------- Cut booster: remove one tape outright ----------
  function pickTape(px, py) { // idle tape (line or ball) under the finger; where ropes overlap, the one drawn on top wins
    const x = wx(px), y = wy(py), lim = Math.max(0.3, 30 / cam.s);
    const tight = Math.max(0.12, 1.4 * STRAND_PX / 2 * (window.UI && UI.scale ? UI.scale : 0.4) / (cam.ref || cam.s) * MATS[material].wf); // ~ visible half width
    let best = null, bd = lim, top = null, topI = -1;
    tapes.forEach((t, i) => {
      if (t.state !== 'idle') return;
      let md = 1e9; const P = t.P;
      for (let k = 0; k < P.length; k += 2) { const dd = Math.hypot(P[k] - x, P[k + 1] - y); if (dd < md) md = dd; }
      if (md < bd) { bd = md; best = t; }
      if (md <= tight && i > topI) { topI = i; top = t; }   // later in the array = drawn later = visibly on top
    });
    return top || best;
  }
  function cut(t) {
    if (!t || t.state !== 'idle' || frozen || hearts <= 0) return false;
    t.state = 'done'; t.doneT = 0; t.dir = 1;
    for (const [p, r] of [[startPos(t), t.rS], [endPos(t), t.rE]])
      burst(t, p, r);
    if (hint && hint.t === t) hint = null; onCleared(t);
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
  // sprite packs: each pack is ready only when all of its files loaded (a missing file keeps that pack's fallback)
  // Button pack (assets/art/Materials/Button): Strand 512 x 128 (same layout as the yarn tile), Base = 4-hole button
  // (tinted), Thread_X = white cross stitch (untinted), both 512 x 512 around a 440 px circle.
  const BTN = { ready: false };
  function loadPack(dir, names, flag) {
    let left = names.length;
    for (const n of names) {
      const im = new Image();
      im.onload = () => { YARN.img[n] = im; if (--left === 0) { flag.ready = true; dispatchEvent(new Event('lt-material')); } };
      im.onerror = () => { left = -99; };
      im.src = 'assets/art/Materials/' + dir + '/' + n + '.png';
    }
  }
  loadPack('Yarn', ['Yarn_Strand_Tile', 'Yarn_Ball_Wraps', 'Yarn_Ball_Shading', 'Yarn_Cord_Gold_Tile'], YARN);
  loadPack('Button', ['Button_Strand', 'Button_Base', 'Button_Thread_X'], BTN);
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
    const W = o.LW, sc = W / 96,   // same visible thickness as the flat rope (W = rope width)
    tileLen = 512 * sc, N = Math.max(8, Math.ceil(tileLen / 3)), sl = tileLen / N, srcW = 512 / N;
    const ds = devScale(g), Hdev = 128 * sc * ds;
    const GOLD = [255, 196, 40], tile = o.tile || 'Yarn_Strand_Tile';
    const tex = o.gold ? (o.tile ? yarnMip(tile, GOLD, Hdev) : yarnMip('Yarn_Cord_Gold_Tile', null, Hdev)) : yarnMip(tile, o.tint || o.base, Hdev), tk = tex.height / 128;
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
  // sewing button endpoint: tinted button body + untinted white thread cross; turns with the roll, never grows
  function buttonSprite(g, X, Y, R, o) {
    const D = 2 * R, S = D * 512 / 440;
    disc(g, X + R * 0.06, Y + R * 0.2, R * 0.98, 'rgba(70,40,15,0.2)');   // contact shadow
    g.save(); g.translate(X, Y); g.rotate(o.spin || 0);
    const ds = devScale(g);
    g.drawImage(yarnMip('Button_Base', o.tint || o.base, S * ds), -S / 2, -S / 2, S, S);
    g.drawImage(yarnMip('Button_Thread_X', null, S * ds), -S / 2, -S / 2, S, S);
    g.restore();
  }
  // ---------- demo themes (from the Yarn Untangle demo): sizes in BOARD units, so ropes and ends scale with the level
  // like the demo; every end is the same size (no oversized ends). Art: assets/art/Themes (pre-coloured per palette).
  const BPAL = ['#DE6670', '#F2A23A', '#F2C744', '#5AAE4A', '#2B8C84', '#5C9FE0', '#7E78C9', '#B07BD6', '#EC86B6', '#B88558'];
  const COZY_PAL = ['#E8536E', '#F58A3A', '#EDB82A', '#62B957', '#27AE9C', '#45A9E6', '#5574DF', '#9767D6', '#EE78BA', '#A9744F'];
  const PAL_IDX = { red1: 0, orange1: 1, yellow1: 2, green1: 3, green2: 4, blue1: 5, blue2: 6, purple1: 7, pink1: 8, brown1: 9, gray1: 10 };
  const PAL_KEY = new Map(Object.entries(PALETTE).map(([k, v]) => [v, k]));
  const pidx = pal => (pal ? PAL_IDX[PAL_KEY.get(pal)] : 2) ?? 0;   // no palette (Home cord) -> yellow
  const hexA = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const thCol = (pal, cozy) => { const i = pidx(pal); return hexA(i === 10 ? (cozy ? '#9AA0A8' : '#A3A7AE') : (cozy ? COZY_PAL : BPAL)[i]); };
  const TH = { rope: [], sheet: {}, yarn: [], btn: new Map(), ready: false };
  const TH_SHADE = 'rgba(120,78,52,.3)';
  (function loadThemes() {
    const L = n => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = 'assets/art/Themes/' + n + '.webp'; });
    const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    Promise.all(['rope-strip', 'btn-rope', 'ball-rope', 'btn-starknit', 'yarnball'].map(L)).then(([rope, bRope, bBall, bStar, yb]) => {
      if (rope) {   // 10 seamless rows (one per palette colour), each copied twice side by side; row 10 = grey
        const h = rope.height / 10;
        for (let i = 0; i <= 10; i++) {
          const c = cv(rope.width * 2, h), x = c.getContext('2d'); if (i === 10) x.filter = 'grayscale(1) brightness(0.78) contrast(1.1)';
          const r = i === 10 ? 2 : i; x.drawImage(rope, 0, r * h, rope.width, h, 0, 0, rope.width, h); x.drawImage(rope, 0, r * h, rope.width, h, rope.width, 0, rope.width, h);
          TH.rope.push(c);
        }
      }
      // sprite sheets: one 256 px cell per palette colour; each end = a fixed drop shadow + the whole cell (rolls)
      for (const [k, im] of [['ropebtn', bRope], ['ropeyarn', bBall], ['starknit', bStar]]) {
        if (!im) continue;
        TH.sheet[k] = [];
        for (let i = 0; i <= 10; i++) {
          const C = 256, cell = cv(C, C), x = cell.getContext('2d'); if (i === 10) x.filter = 'grayscale(1) brightness(1.08)';
          x.drawImage(im, (i === 10 ? 6 : i) * C, 0, C, C, 0, 0, C, C);
          const sh = cv(C, C), s = sh.getContext('2d'); s.drawImage(cell, C * 0.035, C * 0.047); s.globalCompositeOperation = 'source-in'; s.fillStyle = TH_SHADE; s.fillRect(0, 0, C, C);
          TH.sheet[k].push({ cell, sh });
        }
      }
      if (yb) for (let i = 0; i <= 10; i++) {   // cozy yarn ball tinted per colour
        const c = cv(yb.width, yb.height), x = c.getContext('2d'); x.drawImage(yb, 0, 0);
        x.globalCompositeOperation = 'multiply'; x.fillStyle = css(thCol(PALETTE[Object.keys(PAL_IDX).find(k => PAL_IDX[k] === i)], true)); x.fillRect(0, 0, c.width, c.height);
        x.globalCompositeOperation = 'destination-in'; x.drawImage(yb, 0, 0); TH.yarn.push(c);
      }
      TH.ready = true; dispatchEvent(new Event('lt-material'));
    });
  })();
  // felt button drawn in code (Buttons theme): body + shadow fixed, face (dish, holes, white cross stitch) rolls, glints fixed
  function feltButton(rgb) {
    const key = rgb.join(','); if (TH.btn.has(key)) return TH.btn.get(key);
    const N = 200, R = 78, cx = 96, cy = 96, mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return [c, c.getContext('2d')]; };
    const col = css(rgb), dish = css(shade(rgb, 0.12)), ring = css(shade(rgb, 0.24)), hole = css(shade(rgb, 0.52));
    let seed = rgb[0] * 9301 + rgb[1] * 49297 + 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const [body, g] = mk();
    g.beginPath(); g.arc(cx + R * 0.09, cy + R * 0.12, R, 0, 7); g.fillStyle = 'rgba(70,95,88,.3)'; g.fill();
    g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fillStyle = col; g.fill();
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip();
    const soft = g.createRadialGradient(cx - R * 0.4, cy - R * 0.45, R * 0.1, cx, cy, R * 1.1);
    soft.addColorStop(0, 'rgba(255,255,255,.18)'); soft.addColorStop(0.6, 'rgba(255,255,255,0)'); soft.addColorStop(1, 'rgba(0,0,0,.1)');
    g.fillStyle = soft; g.fillRect(0, 0, N, N);
    for (let k = 0; k < 900; k++) { const x = cx + (rnd() * 2 - 1) * R * 1.05, y = cy + (rnd() * 2 - 1) * R * 1.05; g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.1)'; g.beginPath(); g.ellipse(x, y, 0.8 + rnd() * 1.6, 0.6 + rnd(), rnd() * 3, 0, 7); g.fill(); }
    g.restore();
    const [face, f] = mk(), holes = [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]];
    f.beginPath(); f.arc(cx, cy, R * 0.62, 0, 7); f.fillStyle = dish; f.fill(); f.lineWidth = R * 0.05; f.strokeStyle = ring; f.stroke();
    for (const [x, y] of holes) { f.beginPath(); f.arc(cx + x * R, cy + y * R, R * 0.09, 0, 7); f.fillStyle = hole; f.fill(); }
    f.lineCap = 'round';
    for (const [w, c, dx, dy, al] of [[R * 0.23, 'rgba(60,40,40,.25)', R * 0.035, R * 0.06, 1], [R * 0.23, '#FFFDF8', 0, 0, 1], [R * 0.08, '#FFFFFF', -R * 0.015, -R * 0.05, 0.55]]) {
      f.lineWidth = w; f.strokeStyle = c; f.globalAlpha = al; f.beginPath();
      for (const [p, q] of [[holes[0], holes[3]], [holes[1], holes[2]]]) { f.moveTo(cx + p[0] * R + dx, cy + p[1] * R + dy); f.lineTo(cx + q[0] * R + dx, cy + q[1] * R + dy); }
      f.stroke();
    }
    f.globalAlpha = 1;
    const [gloss, h] = mk(), gx = cx - R * 0.5, gy = cy - R * 0.55;
    h.fillStyle = 'rgba(255,255,255,.7)'; h.beginPath(); h.ellipse(gx, gy, R * 0.15, R * 0.065, -0.7, 0, 7); h.fill();
    h.beginPath(); h.arc(gx + R * 0.19, gy - R * 0.1, R * 0.035, 0, 7); h.fill();
    const B = { body, face, gloss, o: 0.02 }; TH.btn.set(key, B); return B;
  }
  // strands: o.LW = strand width in px (board width x zoom); offsets are fractions of it, as in the demo
  function themeShadow(g, o, dx, dy, w, c) { g.save(); g.translate(o.LW * dx, o.LW * dy); g.lineWidth = o.LW * w; g.strokeStyle = c; g.stroke(); g.restore(); }
  function ropeStrand(g, o) {
    const tile = TH.rope[o.gold ? 2 : pidx(o.pal)];
    if (!tile || !o.sample) { sk(g, o.LW * 0.85, css(thCol(o.pal))); return; }
    const LW = o.LW, H = tile.height, Wt = tile.width / 2, k = H / LW, step = Math.max(1.5, LW * 0.29);
    themeShadow(g, o, 0.18, 0.29, 0.9, 'rgba(110,70,45,.22)');
    let s = o.p0, p = o.sample(s);
    while (p && s < o.p1 - 1e-3) {
      const s2 = Math.min(o.p1, s + step), q = o.sample(s2); if (!q) break;
      const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1e-3, ext = len * 1.35 + 0.5;
      g.save(); g.translate(p[0], p[1]); g.rotate(Math.atan2(dy, dx));
      g.drawImage(tile, (((s - o.p0 + (o.off || 0)) * k) % Wt + Wt) % Wt, 0, ext * k, H, 0, -LW / 2, ext, LW); g.restore();
      s = s2; p = q;
    }
  }
  function cordStrand(g, o) {
    const col = o.gold ? [242, 199, 68] : thCol(o.pal), LW = o.LW;
    themeShadow(g, o, 0.19, 0.31, 1, 'rgba(120,80,60,.22)');
    sk(g, LW, css(shade(col, 0.2))); sk(g, LW * 0.8, css(tint(col, 0.15)));
    if (!o.sample) return;
    const hw = LW * 0.38, skw = LW * 0.32, step = LW * 0.385;
    for (const [dt, c, w, al] of [[LW * 0.092, css(tint(col, 0.5)), LW * 0.092, 0.7], [0, css(shade(col, 0.28)), LW * 0.1, 0.75]]) {
      g.beginPath();
      for (let s = o.p0 + LW * 0.23; s < o.p1 - LW * 0.23; s += step) {
        const q = o.sample(s); if (!q) continue;
        const [x0, y0, tx, ty] = q, nx = -ty, ny = tx, x = x0 + tx * dt, y = y0 + ty * dt;
        g.moveTo(x + nx * hw + tx * skw, y + ny * hw + ty * skw); g.lineTo(x - nx * hw - tx * skw, y - ny * hw - ty * skw);
      }
      g.save(); g.lineWidth = w; g.strokeStyle = c; g.globalAlpha *= al; g.stroke(); g.restore();
    }
  }
  function threadStrand(g, o) {
    const col = o.gold ? [242, 199, 68] : thCol(o.pal), LW = o.LW;
    themeShadow(g, o, 0.19, 0.32, 1, 'rgba(55,90,80,.26)');
    sk(g, LW, css(shade(col, 0.1)));
    sk(g, LW * 0.5, css(tint(col, 0.4)), [LW * 0.42, LW * 0.37], -(o.off || 0), 'butt');
  }
  function cozyStrand(g, o) {
    const col = o.gold ? [237, 184, 42] : thCol(o.pal, true), LW = o.LW;
    themeShadow(g, o, 0.22, 0.34, 1.31, 'rgba(95,58,26,.17)');
    sk(g, LW, css(col));
    if (!o.sample) return;
    const per = LW * 1.625, ph = (o.seed || 0) * 1.7, step = Math.max(1, LW * 0.2);
    for (const [sgn, c, w] of [[1, css(tint(col, 0.42)), 0.3], [-1, css(shade(col, 0.26)), 0.24]]) {
      g.beginPath(); let first = true;
      for (let s = o.p0; s <= o.p1; s += step) {
        const q = o.sample(Math.min(s, o.p1)); if (!q) continue;
        const off = sgn * LW * 0.24 * Math.sin(((s + (o.off || 0)) / per) * 6.2832 + ph), x = q[0] - q[3] * off, y = q[1] + q[2] * off;
        if (first) { g.moveTo(x, y); first = false; } else g.lineTo(x, y);
      }
      g.save(); g.lineWidth = LW * w; g.strokeStyle = c; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); g.restore();
    }
  }
  // ends: R = half the sprite size in px; at rest a sheet end sits upright, a rolling one turns with o.spin
  function sheetEnd(key) {
    return (g, X, Y, R, o) => {
      const set = TH.sheet[key]; if (!set) return glossBall(g, X, Y, R * 0.78, o);
      const B = set[pidx(o.pal)], d = 2 * R;
      g.drawImage(B.sh, X - R, Y - R, d, d);
      g.save(); g.translate(X, Y); g.rotate(o.spin || 0); g.drawImage(B.cell, -R, -R, d, d); g.restore();
    };
  }
  function feltEnd(g, X, Y, R, o) {
    const B = feltButton(thCol(o.pal)), d = 2 * R, of = d * B.o, rot = ((o.seed || 0) * 2.39) % 6.28 + (o.spin || 0);
    g.drawImage(B.body, X - R + of, Y - R + of, d, d);
    g.save(); g.translate(X, Y); g.rotate(rot); g.drawImage(B.face, -R + of, -R + of, d, d); g.restore();
    g.drawImage(B.gloss, X - R + of, Y - R + of, d, d);
  }
  function cozyEnd(g, X, Y, R, o) {
    const img = TH.yarn[pidx(o.pal)], d = 2 * R;
    g.fillStyle = 'rgba(70,50,30,.2)'; g.beginPath(); g.ellipse(X + d * 0.077, Y + d * 0.154, d * 0.42, d * 0.42 * 0.7, 0, 0, 7); g.fill();
    if (!img) return glossBall(g, X, Y, R * 0.9, o);
    g.save(); g.translate(X, Y); g.rotate(((o.seed || 0) * 2.39) % 6.28 + (o.spin || 0)); g.drawImage(img, -R, -R, d, d); g.restore();
  }
  const MATS = {
    flat: { name: 'Phẳng (mặc định)', wf: 1, bs: 1,
      strand(g, o) { sk(g, o.LW, css(o.edge)); sk(g, o.LW - 2 * o.OL, css(o.base)); },
      ball: flatBall },
    // textured materials read only when chunky: rope ~2x and end pieces ~1.7x the flat size (visual only, hit areas unchanged)
    yarn: { name: 'Cuộn len', wf: 1.9, bs: 1.7,
      // a real 2-ply yarn: fuzzy halo, darker core, slanted plies laid along the strand (fixed to arc length so they
      // don't crawl while the ball winds it up), a light glint on every ply and a few stray fibres
      strand(g, o) {
        if (YARN.ready) return yarnStrandSprite(g, o);
        const W = o.LW, base = o.base;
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
    button: { name: 'Cúc áo', wf: 1.8, bs: 1.85,
      strand(g, o) {
        if (BTN.ready) return yarnStrandSprite(g, Object.assign({}, o, { tile: 'Button_Strand' }));
        sk(g, o.LW, css(o.edge)); sk(g, o.LW - 2 * o.OL, css(o.base));
        sk(g, Math.max(1, o.LW * 0.08), css(tint(o.base, 0.6)), [o.LW * 0.4, o.LW * 0.3], o.off || 0);   // stitch line fallback
      },
      ball(g, X, Y, R, o) { if (BTN.ready) return buttonSprite(g, X, Y, R, o); glossBall(g, X, Y, R, o); } },
    // demo themes: ww = strand width, wd = end sprite size (board units); rv = visible end radius / sprite size
    ropebtn:  { name: 'Rope Buttons', desc: 'Cúc mờ trên dây thừng xoắn', demo: true, wf: 1.5, bs: 1, ww: 0.14, wd: 0.7, rv: 0.39, strand: ropeStrand, ball: sheetEnd('ropebtn'), bg: 'plain-cream' },
    ropeyarn: { name: 'Rope Yarn', desc: 'Cuộn len to trên dây thừng', demo: true, wf: 1.5, bs: 1, ww: 0.14, wd: 0.7, rv: 0.39, strand: ropeStrand, ball: sheetEnd('ropeyarn'), bg: 'plain-cream' },
    starknit: { name: 'Star Knit', desc: 'Cúc đan trên dây cotton', demo: true, wf: 1.5, bs: 1, ww: 0.13, wd: 0.7, rv: 0.39, strand: cordStrand, ball: sheetEnd('starknit'), bg: 'linen' },
    buttons:  { name: 'Buttons', desc: 'Cúc nỉ và chỉ thêu', demo: true, wf: 1.5, bs: 1, ww: 0.095, wd: 0.7, rv: 0.39, strand: threadStrand, ball: feltEnd, bg: 'plain-cream' },
    cozy:     { name: 'Cozy', desc: 'Len mềm, cuộn len ở hai đầu', demo: true, wf: 1.5, bs: 1, ww: 0.16, wd: 0.52, rv: 0.45, strand: cozyStrand, ball: cozyEnd, bg: 'knit-cream' },
  };
  let material = 'flat';   // regular sessions always play the flat art; the stored choice applies only in the dev preview
  if (DEV) try { const m = localStorage.getItem('lt_material'); if (m && MATS[m]) material = m; } catch (e) { }
  // board backgrounds (dev preview): each material brings its own; the side panel can pick another one
  const A = 'assets/art/';
  const BGS = {
    'default':    { name: 'Mặc định', css: null, swatch: '#FAEBDE' },
    'knit-cream': { name: 'Cream knit', css: `#F3E8D8 url(${A}Themes/bg-knit-cream.webp) center/cover no-repeat` },
    'plain-cream':{ name: 'Plain cream', css: 'radial-gradient(120% 80% at 50% 40%,#FFFAF1 0%,#F5ECDD 70%,#EEE2CE 100%)' },
    'plain-blue': { name: 'Plain blue', css: 'radial-gradient(120% 80% at 50% 40%,#DDF2FD 0%,#C4E5F8 70%,#B5DDF5 100%)' },
    'linen':      { name: 'Linen', css: `#F4E6DA url(${A}Themes/bg-fabric.webp) center/cover no-repeat` },
    'knit-tile':  { name: 'Vải đan', css: `#F6E6D3 url(${A}Materials/Yarn/Yarn_Board_Knit.png) 0 0/300px 300px repeat` },
    'linen-tile': { name: 'Vải lanh', css: `#F8E6D8 url(${A}Materials/Button/Button_Board_Linen.png) 0 0/300px 300px repeat` },
  };
  let bgKey = 'default';   // the background is its own choice: picking a theme never changes it
  if (DEV) try { const b = localStorage.getItem('lt_bg'); if (b && BGS[b]) bgKey = b; } catch (e) { }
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
  function previewMaterial(cvs, key, palKey = 'red1', square = false) {
    const M = MATS[key], pal = PALETTE[palKey], x = cvs.getContext('2d'), w = cvs.width, h = cvs.height, k = square ? w / 128 : h / 64;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); x.lineJoin = 'round'; x.lineCap = 'round';
    const pts = [], cum = [0];
    for (let i = 0; i <= 80; i++) {
      const u = i / 80;
      pts.push(square ? [w * (0.1 + 0.52 * u), h * (0.86 - 0.5 * u) + Math.sin(u * Math.PI) * h * 0.1]   // a short rising curl to the end piece
        : [14 * k + u * (w - 40 * k), h / 2 + Math.sin(u * Math.PI * 2) * 12 * k]);
      if (i) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
    x.beginPath(); pts.forEach(([X, Y], i) => i ? x.lineTo(X, Y) : x.moveTo(X, Y));
    const sample = p => { let i = 0; while (i < cum.length - 2 && cum[i + 1] < p) i++; const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, f = (p - cum[i]) / l;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const col = YARN_TINT.get(pal) || pal.ball, ed = mix(col, pal.dark, 0.75);
    M.strand(x, { LW: (square ? (M.demo ? 14 : 12) : (M.demo ? 9 : 10)) * k, OL: 1.6 * k, base: col, edge: ed, dark: pal.dark, off: 0, p0: 0, p1: cum[cum.length - 1], sample, tint: YARN_TINT.get(pal), pal, seed: 1 });
    const [ex, ey] = square ? pts[80] : [w - 22 * k, h / 2];
    M.ball(x, ex, ey, (square ? (M.demo ? 38 : 26) : (M.demo ? 17 : 11)) * k, { ol: 1.6 * k, base: col, edge: ed, dark: pal.dark, seed: 3, tint: YARN_TINT.get(pal), pal });
  }

  // ---------- render: Cartoon 2D ----------
  // Sizes are design px of the 1080-wide UI (UI.scale converts to screen px) and grow with zoom (z):
  // stroke STRAND_PX total with a 2-unit darker outline each side, endpoint diameter 2 x BALL_PX (small, larger from level data).
  const D = () => (window.UI && UI.scale ? UI.scale : 0.4) * (cam.s / (cam.ref || cam.s));
  // in the dev preview both materials use the same colour set (the wool tints), so the comparison shows the material only
  const hue = t => (DEV && YARN_TINT.get(t.pal)) || t.pal.ball, edge = t => mix(hue(t), t.pal.dark, 0.75);
  function drawBall(t, x, y, r, extra = {}) {
    const M = MATS[material], big = material === 'flat' ? r / BALL_R : Math.min(1.15, r / BALL_R);   // textured ends: oversized ends capped
    let X = sx(x), Y = sy(y), R = M.wd ? M.wd / 2 * cam.s * big : BALL_PX * big * D();
    if (t.shake > 0) { const k = Math.sin(t.shake * 60) * 3 * (t.shake / 0.3); X += t.shakeDir[0] * k; Y -= t.shakeDir[1] * k; }
    R *= (extra.scale ?? 1) * (M.bs || 1);
    if (R < 0.5) return;
    const ol = Math.max(1, 2 * D());
    g.globalAlpha = extra.alpha ?? 1;
    const spin = extra.roll ? extra.roll * cam.s / Math.max(1, R) : 0;   // rolled distance / radius = turn angle
    MATS[material].ball(g, X, Y, R, { ol, base: hue(t), edge: edge(t), dark: t.pal.dark, seed: t.id || 0, spin, grow: extra.grow || 1, tint: YARN_TINT.get(t.pal), pal: t.pal });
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
  // a zoomed-in picture is larger than the board: clip every stroke to the board band (full width, viewport height) so
  // strands never paint over the HUD above or the booster row below
  function render() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (!level) return;
    g.save(); g.beginPath(); g.rect(0, view.y, W, view.h); g.clip();
    drawBoard();
    g.restore();
  }
  function drawBoard() {
    g.lineCap = 'round'; g.lineJoin = 'round';
    const op = opening, ease = 1 - Math.pow(1 - op, 3), d = D();
    const LW = STRAND_PX * d, OL = 2 * d, M = MATS[material];
    const SW = M.ww ? M.ww * cam.s : LW * M.wf;   // on-screen strand width: board units for demo themes, UI units otherwise
    const ht = cutMode ? null : (hint || tutorialTarget());
    // lines in level order; each strand = outline pass + fill pass so crossings stay traceable.
    // While a Hint is showing, the hinted rope (with its halo) is drawn last so no other rope covers it.
    const hinted = ht && ht.t.state === 'idle' ? ht.t : null;
    const hintSet = hinted ? (hinted.chain ? [hinted, hinted.chain] : [hinted]) : [];   // a chained pair leaves together: both glow
    const drawOrder = hinted ? tapes.filter(u => !hintSet.includes(u)).concat(hintSet) : tapes;
    for (const t of drawOrder) {
      let rg = lineRange(t); if (!rg) continue;
      if (op < 1) rg = [rg[0], rg[0] + (rg[1] - rg[0]) * ease];
      if (cutMode && cutTarget === t) strokeRange(t, rg[0], rg[1], SW + 10 * d, 'rgba(233,86,80,0.95)'); // the line the selector resolves
      if (hintSet.includes(t)) {   // Hint / first-move cue: breathing golden bloom + warm white rim on the whole rope and both ends
        const k = 0.5 + 0.5 * Math.sin(time * 5), W0 = SW;
        // soft golden bloom (real blur, breathing) around a warm white rim
        pathRange(t, 0, t.L);   // whole rope, both end balls included
        g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
        g.shadowColor = `rgba(255,190,40,${(0.75 + 0.25 * k).toFixed(3)})`; g.shadowBlur = (16 + 14 * k) * d * dpr * 2;
        g.lineWidth = W0 + (22 + 6 * k) * d; g.strokeStyle = 'rgba(255,205,60,0.9)'; g.stroke();
        g.shadowBlur = 0; g.lineWidth = W0 + 12 * d; g.strokeStyle = 'rgba(255,253,240,1)'; g.stroke();
        g.restore();
      }
      if (t.tapGlow > 0) strokeRange(t, rg[0], rg[1], SW + 9 * d, `rgba(255,255,255,${(0.75 * t.tapGlow / 0.3).toFixed(3)})`);
      pathRange(t, rg[0], rg[1]);
      const base = t.flash > 0 ? mix(hue(t), [255, 30, 30], 0.6) : hue(t);
      const sample = p => {                                       // screen point + unit tangent at p screen-px of arc length
        const a = at(t, p / cam.s), i = Math.min(a[2], t.P.length / 2 - 2);
        let tx = t.P[2 * i + 2] - t.P[2 * i], ty = -(t.P[2 * i + 3] - t.P[2 * i + 1]); const l = Math.hypot(tx, ty) || 1;
        return [sx(a[0]), sy(a[1]), tx / l, ty / l];
      };
      const yt = YARN_TINT.get(t.pal), tint = yt && (t.flash > 0 ? mix(yt, [255, 60, 60], 0.6) : yt);
      MATS[material].strand(g, { LW: SW, OL, base, edge: edge(t), dark: t.pal.dark, off: rg[0] * cam.s, p0: rg[0] * cam.s, p1: rg[1] * cam.s, sample, tint, pal: t.pal, seed: t.id || 0 });
      if (cutMode && t.state === 'idle') { pathRange(t, rg[0], rg[1]); g.save(); g.setLineDash([7 * d, 9 * d]); g.lineDashOffset = -time * 40 * d; g.lineWidth = Math.max(1.5, LW * 0.24); g.strokeStyle = 'rgba(255,255,255,0.95)'; g.stroke(); g.restore(); }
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
        if (hintSet.includes(t)) for (const [e, r] of [[p, t.rS], [q, t.rE]]) {   // both end balls get the same breathing golden glow
          const k = 0.5 + 0.5 * Math.sin(time * 5), big = material === 'flat' ? r / BALL_R : Math.min(1.15, r / BALL_R), R0 = (M.wd ? M.wd * M.rv * cam.s : BALL_PX * d * (M.bs || 1)) * big, X = sx(e[0]), Y = sy(e[1]);
          g.save(); g.shadowColor = `rgba(255,190,40,${(0.75 + 0.25 * k).toFixed(3)})`; g.shadowBlur = (16 + 14 * k) * d * dpr * 2;
          g.fillStyle = 'rgba(255,205,60,0.9)'; g.beginPath(); g.arc(X, Y, R0 + (9 + 3 * k) * d, 0, 7); g.fill();
          g.shadowBlur = 0; g.fillStyle = 'rgba(255,253,240,1)'; g.beginPath(); g.arc(X, Y, R0 + 5 * d, 0, 7); g.fill();
          g.restore();
        }
        drawBall(t, p[0], p[1], t.rS, { scale: ease }); drawBall(t, q[0], q[1], t.rE, { scale: ease });
      } else { const far = t.dir > 0 ? endPos(t) : startPos(t); drawBall(t, far[0], far[1], farR(t)); }
    }
    drawBlockers(d);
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
      } else if (f.k === 'keyfly' || f.k === 'unlock' || f.k === 'boom') { drawBlockerFx(f, d);
      } else if (f.k === 'dfx') { drawDemoFx(f);
      } else if (f.k === 'pop') { drawPop(f, d);
      } else if (f.k === 'splash') {
        const t = f.t, rev = Math.min(1, t / 0.22), dis = Math.max(0, (t - 0.3) / 0.55);
        const S = BALL_PX * (f.r / BALL_R) * d * 6 * (0.6 + 0.4 * rev);
        if (f.img.complete) {
          g.save(); g.translate(sx(f.x), sy(f.y)); g.rotate(f.rot);
          g.globalAlpha = (1 - dis) * 0.95;
          g.drawImage(tintSplash(f.img, f.c), -S / 2, -S / 2, S, S); g.restore(); g.globalAlpha = 1;
        }
      }
    }
    // lock intro: a bobbing hand points at the key until the key strand is played (the key strand is free to go)
    const kc = keyCue();
    if (kc) {   // hand sized from the key on screen, so it follows the zoom (pinch in -> bigger, whole board -> smaller)
      const a = at(kc, kc.L / 2), K = lockPx(kc) * 1.25, hs = Math.max(0.4, Math.min(1.3, K * 1.5 / 80));
      UIHand(sx(a[0]) + K * 0.1, sy(a[1]) + K * (0.45 - Math.abs(Math.sin(time * 4)) * 0.3), hs);
    }   // fingertip taps just under the key
    else UIHand(null);
  }
  let keyCueOn = true;
  function keyCue() {
    if (!keyCueOn || !level || level.blkIntro !== 'lock' || frozen || opening < 1 || hint) return null;
    return tapes.find(t => t.keyFor && t.state === 'idle' && !blocked(t)) || null;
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
  function UIHand(x, y, still) {   // still = a fixed scale (no pulse)
    if (!handEl) { handEl = document.getElementById('hand'); }
    if (x === null) { handEl.style.display = 'none'; return; }
    handEl.style.display = 'block';
    const b = still ? still : 1 + 0.12 * Math.sin(time * 7);
    handEl.style.transform = `translate(${x}px,${y}px) scale(${b})`;
  }

  // ---------- input: tap, drag-pan, pinch / wheel zoom, double-tap zoom ----------
  // pinch: the board point under the two-finger midpoint stays under it (zoom and pan in one gesture); lifting one
  // finger hands over to a one-finger pan from where that finger is (no jump); a released pinch below the resting scale
  // glides back; a flicked pan keeps sliding briefly.
  function bindInput() {
    const pts = new Map(); let downAt = null, moved = false, pinch = null, lastEmpty = null, trail = [];
    const rel = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const startPinch = () => {
      const [a, b] = [...pts.values()], c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      pinch = { d: Math.max(10, Math.hypot(a[0] - b[0], a[1] - b[1])), s: cam.s, wx: wx(c[0]), wy: wy(c[1]) };
      cam.intro = null; cam.glide = null; cam.fling = null; cam.user = true;
    };
    const anchor = (p, keepMoved) => { downAt = { p, cam: { x: cam.x, y: cam.y }, t: time, panning: keepMoved }; trail = [[p[0], p[1], performance.now()]]; };
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId); const p = rel(e); pts.set(e.pointerId, p);
      cam.fling = null;
      if (pts.size === 1) { anchor(p, false); downAt.touch = e.pointerType !== 'mouse'; moved = false; cutTarget = cutMode ? pickTape(p[0], p[1]) : null; }
      if (pts.size === 2) { startPinch(); moved = true; }
    });
    cv.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; const p = rel(e); pts.set(e.pointerId, p);
      if (pts.size >= 2 && pinch) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        let s = pinch.s * d / pinch.d;
        // soft limits: past min / max the pinch gives way slowly (rubber band); a release below the rest scale glides back
        if (s < cam.minS) s = cam.minS * Math.pow(s / cam.minS, 0.35);
        if (s > cam.maxS) s = cam.maxS * Math.pow(s / cam.maxS, 0.25);
        cam.s = s; cam.x = pinch.wx - (c[0] - vcx()) / s; cam.y = pinch.wy + (c[1] - vcy()) / s; clampCam();
      } else if (downAt && pts.size === 1) {
        const dx = p[0] - downAt.p[0], dy = p[1] - downAt.p[1];
        if (!downAt.panning && Math.hypot(dx, dy) > (downAt.touch === false ? 6 : TAP_MOVE)) {   // start panning from here: no jump
          moved = true; anchor(p, true); return;
        }
        if (downAt.panning && cam.s > cam.fit * 1.02) {
          cam.intro = null; cam.glide = null; cam.user = true;
          cam.x = downAt.cam.x - dx / cam.s; cam.y = downAt.cam.y + dy / cam.s; clampCam();
          const now = performance.now(); trail.push([p[0], p[1], now]); while (trail.length > 2 && now - trail[0][2] > 90) trail.shift();
        }
      }
    });
    const up = e => {
      if (!pts.has(e.pointerId)) return;
      const p = rel(e); pts.delete(e.pointerId);
      if (pts.size === 1 && pinch) { pinch = null; anchor([...pts.values()][0], true); return; }   // pinch -> one-finger pan
      if (pts.size < 2) pinch = null;
      if (pts.size === 0) {
        if (!moved && downAt && downAt.t - loadedAt > 0.4) {   // a press that began right as the board loaded (2nd tap on Continue) is not a move
          if (cutMode) { const t = pickTape(p[0], p[1]); if (t && cut(t)) { cutMode = false; lastCut = time; } }
          else if (time - lastCut > 0.35) {   // a fast second tap after a cut does nothing
            const h = pick(p[0], p[1]);
            if (h) { tap(h.t, h.dir); lastEmpty = null; }
            else if (lastEmpty && time - lastEmpty.t < 0.32 && Math.hypot(p[0] - lastEmpty.p[0], p[1] - lastEmpty.p[1]) < 40) { toggleZoom(p[0], p[1]); lastEmpty = null; }
            else lastEmpty = { t: time, p };
          }
        } else if (downAt && downAt.panning && trail.length > 1 && cam.s >= (cam.base || 0)) {   // flick
          const a = trail[0], b = trail[trail.length - 1], dt = (b[2] - a[2]) / 1000;
          if (dt > 0.01 && performance.now() - b[2] < 60) {
            const vx = (b[0] - a[0]) / dt, vy = (b[1] - a[1]) / dt, v = Math.hypot(vx, vy), cap = 2600;
            if (v > 250) cam.fling = { vx: vx * Math.min(1, cap / v), vy: vy * Math.min(1, cap / v) };
          }
        }
        downAt = null; cutTarget = null; trail = [];
        if (cam.s < (cam.base || cam.minS) * 0.999 || cam.s > cam.maxS) {   // released past a limit: glide back in range
          const s1 = Math.max(cam.base || cam.minS, Math.min(cam.maxS, cam.s)), [x0, y0, x1, y1] = bounds();
          const back = s1 === (cam.base || cam.minS);
          cam.fling = null;
          cam.glide = { x0: cam.x, y0: cam.y, s0: cam.s, x1: back ? (x0 + x1) / 2 : cam.x, y1: back ? (y0 + y1) / 2 : cam.y, s1, t: 0 };
        }
      }
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); const p = rel(e); zoomAt(p[0], p[1], cam.s * Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
    cv.addEventListener('dblclick', e => e.preventDefault());
  }
  function zoomAt(px, py, s) {   // pinch / wheel: the player takes over the camera (cancels the opening zoom)
    cam.intro = null; cam.glide = null; cam.user = true;
    const x = wx(px), y = wy(py);
    cam.s = Math.max(cam.minS, Math.min(cam.maxS, s));
    cam.x = x - (px - vcx()) / cam.s; cam.y = y + (py - vcy()) / cam.s;
    clampCam();
  }

  let last = performance.now();
  const perf = { fps: 60, ms: 0 };   // dev panel readout: frames per second and the cost of one update + render
  let lowPower = false;
  function loop(now) {
    const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now;
    requestAnimationFrame(loop); // schedule first: one bad frame must never stop the board
    if (raw > 0 && raw < 1) perf.fps += (1 / raw - perf.fps) * 0.08;
    if (level) { const t0 = performance.now(); update(dt); render(); perf.ms += (performance.now() - t0 - perf.ms) * 0.1; }
  }
  function emit(k, ...a) { if (ev[k]) ev[k](...a); }
  return {
    init, load, resize, setViewInsets, setViewport, showHint, refill, findHint, progress, summary, ev,
    get materials() { return Object.fromEntries(Object.entries(MATS).map(([k, v]) => [k, v.name])); },
    get material() { return material; },
    get fxStyles() { return FX_STYLES.slice(); },
    get fxStyle() { return fxStyle; },
    set fxStyle(v) { if (FX_STYLES.includes(v)) { fxStyle = v; try { localStorage.setItem('lt_fx', v); } catch (e) { } } },
    set material(k) { if (MATS[k]) { material = k; try { localStorage.setItem('lt_material', k); } catch (e) { } dispatchEvent(new Event('lt-material')); } },
    get cam() { return cam; },   // read-only peek for the dev panel / debugging
    get camMode() { return camMode; }, set camMode(v) { camMode = v; if (level) fitCamera(true); },
    get camScale() { return camScale; }, set camScale(v) { camScale = +v; if (level) fitCamera(true); },
    perf, get dpr() { return dpr; }, get lowPower() { return lowPower; }, set lowPower(v) { lowPower = !!v; resize(); },
    get materialInfo() { return Object.fromEntries(Object.entries(MATS).map(([k, v]) => [k, { name: v.name, desc: v.desc || '' }])); },
    get bgs() { return BGS; }, get bg() { return bgKey; }, get bgCss() { return BGS[bgKey].css; },
    set bg(k) { if (BGS[k]) { bgKey = k; try { localStorage.setItem('lt_bg', k); } catch (e) { } dispatchEvent(new Event('lt-material')); } },
    previewMaterial, paintPath, DEV, tutorialActive: () => !!(tutorial && !tutorial.done && tutorial.type !== 3),
    get hearts() { return hearts; }, get tapes() { return tapes; }, get level() { return level; },
    set frozen(v) { frozen = v; }, get frozen() { return frozen; },
    get keyFlying() { return fx.some(f => f.k === 'keyfly'); },   // a key is on its way to a lock (that strand frees in < 1 s)
    set cutMode(v) { cutMode = !!v; cutTarget = null; }, get cutMode() { return cutMode; },
    focusHint, get hintActive() { return !!(hint && tapes.includes(hint.t) && hint.t.state === 'idle'); },
    clear() { level = null; tapes = []; g && g.clearRect(0, 0, cv.width, cv.height); UIHand(null); },
    // test helpers
    _setHearts: n => { hearts = n; },
    _pickTape: (px, py) => { const t = pickTape(px, py); return t && t.id; },
    _pick: (px, py) => { const h = pick(px, py); return h && [h.t.id, h.dir]; },
    _ballPx: id => { const t = tapes.find(u => u.id === id); return t && ballPx(t, t.rS); },
    _screenOf: (x, y) => [sx(x), sy(y)],
    _burst: (id) => { const t = tapes.find(u => u.id === id) || tapes[0]; if (t) burst(t, startPos(t), t.rS); },
    addIce, addLock, addArrow, addBomb, addChain, clearBlockers, BOMB, introPic, paintArrowBadge, paintChevron, paintBomb, paintChain,
    blockerState: () => tapes.filter(t => t.state !== 'gone').map(t => ({ id: t.id, ice: t.ice, locked: !!t.locked, key: t.keyFor ? t.keyFor.id : null, arrow: t.arrow, bomb: t.bombMax ? t.bomb : 0, chain: t.chain ? t.chain.id : null, state: t.state })),
    _canGo: (id, dir) => { const t = tapes.find(u => u.id === id); return !!(t && canGo(t, dir)); },
    _tap: (id, dir) => { const t = tapes.find(u => u.id === id); if (t && t.state === 'idle') tap(t, dir); },
    _routeClear: routeClear,
    _cut: id => { const t = tapes.find(u => u.id === id); return !!(t && cut(t)); },
  };
})();
