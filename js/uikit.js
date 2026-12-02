// UIKit: builds the UI from UIMAP (js/ui-map.js). Every control is a stable root element whose size comes from its slot;
// art is a skin painted into that box (nine-slice baked into one bitmap, proportional icons, cover backgrounds), so a
// replacement PNG never moves text, hit areas or neighbours. Coordinates are design px on the 1080 x 1920 canvas.
'use strict';
const UIKit = (() => {
  const M = window.UIMAP, ART = 'assets/art/';
  const skinUsers = new Map();   // skin key -> Set(elements) for live swaps
  const anchored = [];           // screen-level slots re-placed on resize
  let measureCtx = null;

  const mk = (cls, parent, tag = 'div') => { const e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; };
  function at(e, r) { // r = [l, t, w, h] in the parent's frame
    const s = e.style; s.left = r[0] + 'px'; s.top = r[1] + 'px'; s.width = r[2] + 'px'; s.height = r[3] + 'px';
    e._w = r[2]; e._h = r[3]; return e;
  }
  const el = (parent, r, cls = '') => at(mk('u ' + cls, parent), r);

  // ---------------- skins ----------------
  const imgCache = new Map();
  function loadImg(src) {
    if (!imgCache.has(src)) imgCache.set(src, new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }));
    return imgCache.get(src);
  }
  const bakeCache = new Map();
  // opt.trim = [x0, y0, x1, y1] source px: cut baked transparent gutters off first (slice fractions are of the trimmed box)
  // opt.k = corner scale (design units per source px), e.g. radius 26 / art radius 120, instead of the sprite's own proportions
  function bake(img, sl, w, h, opt = {}) { // nine-slice into one bitmap (no seams); sl = fractions [t, r, b, l]
    const key = img.src + '|' + sl.join(',') + '|' + Math.round(w) + 'x' + Math.round(h) + '|' + (opt.trim || '') + '|' + (opt.k || '');
    if (bakeCache.has(key)) return bakeCache.get(key);
    const [ox0, oy0] = opt.trim || [0, 0];
    const nw = opt.trim ? opt.trim[2] - opt.trim[0] : img.naturalWidth, nh = opt.trim ? opt.trim[3] - opt.trim[1] : img.naturalHeight;
    let [st, sr, sb, sL] = [sl[0] * nh, sl[1] * nw, sl[2] * nh, sl[3] * nw];
    const cw = Math.max(1, Math.round(w)), ch = Math.max(1, Math.round(h));
    let k = opt.k || Math.min(cw / nw, ch / nh);              // corners keep the sprite's proportions
    k = Math.min(k, cw / (sL + sr || 1), ch / (st + sb || 1));  // never let opposite borders overlap
    const dt = st * k, db = sb * k, dl = sL * k, dr = sr * k;
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    const xs = [[0, sL, 0, dl], [sL, nw - sL - sr, dl, cw - dl - dr], [nw - sr, sr, cw - dr, dr]];
    const ys = [[0, st, 0, dt], [st, nh - st - sb, dt, ch - dt - db], [nh - sb, sb, ch - db, db]];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      const [sx, sw, dx, dw] = xs[i], [sy, sh, dy, dh] = ys[j];
      if (sw <= 0 || sh <= 0 || dw <= 0 || dh <= 0) continue;
      const ox = i === 1 ? 1 : 0, oy = j === 1 ? 1 : 0;           // centre pieces overlap 1px under the borders
      g.drawImage(img, sx + ox0, sy + oy0, sw, sh, dx - ox, dy - oy, dw + 2 * ox, dh + 2 * oy);
    }
    const url = c.toDataURL();
    bakeCache.set(key, url); return url;
  }
  // compact action face: rounded rectangle (straight sides, flat top/bottom, circular corners of radius e._r),
  // 3-unit upper-left highlight, 5-unit lower bevel; outline identical in every state
  function face(S, w, h, r) {
    const key = ['face', S.top, S.mid, S.bottom, S.edge, S.depth, S.rim, S.rimColor, Math.round(w), Math.round(h), r].join('|');
    if (bakeCache.has(key)) return bakeCache.get(key);
    const ow = Math.max(1, Math.round(w)), oh = Math.max(1, Math.round(h));
    const c = document.createElement('canvas'); c.width = ow; c.height = oh;
    const g = c.getContext('2d');
    const rr = (x, y, w2, h2, rad) => { g.beginPath(); g.roundRect(x, y, w2, h2, Math.max(0, Math.min(rad, w2 / 2, h2 / 2))); };
    let cw = ow, ch = oh;
    if (S.rim) {                                                                  // optional thick ivory outer rim
      rr(0, 0, ow, oh, r); const rg = g.createLinearGradient(0, 0, 0, oh);
      rg.addColorStop(0, S.rimColor || '#FFF8EA'); rg.addColorStop(1, S.rimShade || '#EBD6B6'); g.fillStyle = rg; g.fill();
      g.translate(S.rim, S.rim); cw = ow - 2 * S.rim; ch = oh - 2 * S.rim; r = Math.max(0, r - S.rim * 0.8);
    }
    rr(0, 0, cw, ch, r); g.fillStyle = S.edge; g.fill();                       // 3-unit border
    const dp = S.depth || 5;                                                     // lower edge depth (5 default; 'fuller' faces use more)
    rr(3, 3, cw - 6, ch - 6, r - 3); g.fillStyle = S.bevel; g.fill();          // lower bevel shows under the body
    const gr = g.createLinearGradient(0, 3, 0, ch - 3 - dp); gr.addColorStop(0, S.top); if (S.mid) gr.addColorStop(0.5, S.mid); gr.addColorStop(1, S.bottom);
    rr(3, 3, cw - 6, ch - 6 - dp, r - 3); g.fillStyle = gr; g.fill();          // body, dp units shorter = bevel
    g.save(); rr(3, 3, cw - 6, ch - 6 - dp, r - 3); g.clip();                // one upper-left highlight, inset 3 from the border
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 4; g.lineCap = 'round';
    const hr = Math.max(4, r - 6), x0 = 6 + hr, y0 = 6 + hr;
    g.beginPath(); g.moveTo(6, Math.min(ch * 0.55, y0 + hr * 0.6)); g.lineTo(6, y0); g.arc(x0, y0, hr, Math.PI, 1.5 * Math.PI); g.lineTo(Math.min(cw * 0.42, x0 + cw * 0.3), 6); g.stroke();
    g.restore();
    const url = c.toDataURL(); bakeCache.set(key, url); return url;
  }
  // level node 'enamel piece': three visible layers lit from the upper left
  //   1. thin warm-ivory outer rim (+ warm hairline so the edge reads on cream)
  //   2. darker coloured base, showing along the bottom by S.lift (fraction of the diameter, default 5%)
  //   3. gently domed face: upper (10 o'clock) -> mid (rich centre, behind the number) -> shade (5 o'clock),
  //      a broad soft highlight crescent along the upper-left edge (S.gloss alpha) and, optionally, a small curved edge glint
  function disk(S, w, h) {
    const key = ['disk', S.upper, S.mid, S.shade, S.base, S.rim, S.gloss, S.glint, Math.round(w)].join('|');
    if (bakeCache.has(key)) return bakeCache.get(key);
    const cw = Math.max(1, Math.round(w)), ch = Math.max(1, Math.round(h)), c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const g = c.getContext('2d'), cx = cw / 2, cy = ch / 2, R = Math.min(cw, ch) / 2 - 0.5, D = 2 * R;
    const circ = (x, y, r) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, Math.PI * 2); };
    // 1. rim
    circ(cx, cy, R); g.fillStyle = S.hairline || '#C7A985'; g.fill();
    const rg = g.createLinearGradient(cx - R * 0.5, cy - R, cx + R * 0.5, cy + R);
    rg.addColorStop(0, S.rimTop || '#FFFDF6'); rg.addColorStop(1, S.rimBot || '#E9D8BF');
    circ(cx, cy, R - Math.max(1.5, D * 0.009)); g.fillStyle = rg; g.fill();
    const ri = R - D * (S.rim || 0.05);
    // 2. base (thin dark ring + base colour)
    circ(cx, cy, ri); g.fillStyle = S.baseEdge || 'rgba(0,0,0,.25)'; g.fill();
    circ(cx, cy, ri - 1); g.fillStyle = S.base; g.fill();
    // 3. face, lifted by S.lift * D and clipped to the base circle -> base shows as a crescent along the bottom
    const lift = D * (S.lift || 0.05), fy = cy - lift, fr = ri - 1;
    g.save(); circ(cx, cy, ri - 1); g.clip();
    const p1 = [cx - fr * 0.62, fy - fr * 0.72], p2 = [cx + fr * 0.55, fy + fr * 0.9];
    const fg = g.createLinearGradient(p1[0], p1[1], p2[0], p2[1]);
    fg.addColorStop(0, S.upper); fg.addColorStop(0.42, S.mid); fg.addColorStop(0.62, S.mid); fg.addColorStop(1, S.shade);
    circ(cx, fy, fr); g.fillStyle = fg; g.fill();
    // soft rim shadow inside the face bottom-right (dome), very light
    const dg = g.createRadialGradient(cx - fr * 0.25, fy - fr * 0.3, fr * 0.55, cx, fy, fr * 1.02);
    dg.addColorStop(0, 'rgba(0,0,0,0)'); dg.addColorStop(1, S.domeShade || 'rgba(0,0,0,.16)');
    circ(cx, fy, fr); g.fillStyle = dg; g.fill();
    // broad soft highlight near 10 o'clock: crescent = face minus a circle shifted to the lower right
    g.save(); circ(cx, fy, fr * 0.97); g.clip();
    g.beginPath(); g.arc(cx, fy, fr * 0.97, 0, Math.PI * 2); g.arc(cx + fr * 0.16, fy + fr * 0.2, fr * 0.96, 0, Math.PI * 2, true);
    const hg = g.createLinearGradient(cx - fr * 0.7, fy - fr * 0.7, cx, fy);
    hg.addColorStop(0, `rgba(255,255,255,${S.gloss ?? 0.35})`); hg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = hg; g.fill('evenodd'); g.restore();
    if (S.glint) { // small curved highlight along the upper-left edge
      g.strokeStyle = `rgba(255,255,255,${S.glint})`; g.lineCap = 'round'; g.lineWidth = Math.max(2, fr * 0.07);
      g.beginPath(); g.arc(cx, fy, fr * 0.8, Math.PI * 1.08, Math.PI * 1.38); g.stroke();
      g.lineWidth = Math.max(2, fr * 0.06); g.beginPath(); g.arc(cx, fy, fr * 0.8, Math.PI * 1.44, Math.PI * 1.49); g.stroke();
    }
    g.restore();
    const url = c.toDataURL(); bakeCache.set(key, url); return url;
  }
  // 'lobes': for scalloped strips (awning). S.lobes = [leftEnd, tileEnd, rightStart] as fractions of the sprite width:
  // the left end and right end keep their shape, whole tiles (e.g. one red + one cream lobe) repeat in between.
  function lobes(img, S, w, h) {
    const key = img.src + '|lobes|' + Math.round(w) + 'x' + Math.round(h);
    if (bakeCache.has(key)) return bakeCache.get(key);
    const nw = img.naturalWidth, nh = img.naturalHeight, k = h / nh, [a, b, c] = S.lobes;
    const cw = Math.max(1, Math.round(w)), ch = Math.max(1, Math.round(h));
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
    const L = a * nw * k, R = (1 - c) * nw * k, T0 = (b - a) * nw * k * (S.stretch || 1);
    const n = Math.max(1, Math.round((cw - L - R) / T0)), T = (cw - L - R) / n;
    g.drawImage(img, 0, 0, a * nw, nh, 0, 0, L + 0.5, ch);
    for (let i = 0; i < n; i++) g.drawImage(img, a * nw, 0, (b - a) * nw, nh, L + i * T - 0.5, 0, T + 1, ch);
    g.drawImage(img, c * nw, 0, (1 - c) * nw, nh, cw - R - 0.5, 0, R + 0.5, ch);
    const url = cv.toDataURL(); bakeCache.set(key, url); return url;
  }
  function fallback(e, f) {
    e.classList.add('fb');
    if (!f) { e.style.background = 'rgba(0,0,0,.06)'; e.style.borderRadius = '20px'; return; }
    if (f.bg) e.style.background = f.bg;
    if (f.radius) e.style.borderRadius = f.radius;
    if (f.text) { const g = mk('fbt', e); g.textContent = f.text; g.style.color = f.color || ''; g.style.fontSize = Math.round((e._h || 60) * 0.7) + 'px'; }
  }
  function paint(e, key) {
    const S = M.skins[key];
    if (!S) return fallback(e);
    if (S.fit === 'css' && !S.sprite) { e.classList.remove('fb'); Object.assign(e.style, S.css); return; } // drawn frame; give it a sprite to use art
    if (S.fit === 'face' && !S.sprite) {
      e.classList.remove('fb'); e.style.background = ''; e.style.borderRadius = '';
      e.style.backgroundImage = `url("${face(S, e._w, e._h, e._r ?? 22)}")`; e.style.backgroundSize = '100% 100%';
      return;
    }
    if (S.fit === 'disk' && !S.sprite) {
      e.classList.remove('fb'); e.style.background = ''; e.style.borderRadius = '';
      e.style.backgroundImage = `url("${disk(S, e._w, e._h)}")`; e.style.backgroundSize = '100% 100%';
      return;
    }
    const tag = (e._paint = (e._paint || 0) + 1);
    loadImg(ART + S.sprite + '.png').then(img => {
      if (tag !== e._paint) return;
      e.classList.remove('fb'); e.querySelectorAll(':scope > .fbt').forEach(n => n.remove()); e.style.background = ''; e.style.borderRadius = '';
      if (!img) return fallback(e, S.fallback);
      if (S.fit === 'lobes' && S.lobes) { e.style.backgroundImage = `url("${lobes(img, S, e._w, e._h)}")`; e.style.backgroundSize = '100% 100%'; }
      else if ((S.fit === 'slice' || S.fit === 'face') && S.slice) { e.style.backgroundImage = `url("${bake(img, S.slice, e._w, e._h, S)}")`; e.style.backgroundSize = '100% 100%'; }
      else { e.style.backgroundImage = `url("${img.src}")`; e.style.backgroundSize = S.fit === 'stretch' ? '100% 100%' : S.fit === 'cover' ? 'cover' : 'contain'; }
    });
  }
  function skin(e, key) { // (re)bind an element to a skin key
    if (e._skin) skinUsers.get(e._skin)?.delete(e);
    e._skin = key; if (!skinUsers.has(key)) skinUsers.set(key, new Set());
    skinUsers.get(key).add(e); e.classList.add('skin'); paint(e, key); return e;
  }
  function setSprite(key, sprite, slice) {
    M.skins[key].sprite = sprite; if (slice) M.skins[key].slice = slice;
    for (const e of skinUsers.get(key) || []) paint(e, key);
  }
  // visible circular art of a sprite (alpha bounds), as fractions of the image: {cx, cy, r} (r relative to width)
  const boxCache = new Map();
  function artBox(key) {
    const S = M.skins[key];
    if (!S.sprite) return Promise.resolve({ cx: 0.5, cy: 0.5, r: 0.5, aspect: 1, x0: 0, y0: 0, x1: 1, y1: 1, nw: 1, nh: 1 }); // drawn skins fill their box
    if (boxCache.has(S.sprite)) return boxCache.get(S.sprite);
    const job = loadImg(ART + S.sprite + '.png').then(img => {
      if (!img) return { cx: 0.5, cy: 0.5, r: 0.5, aspect: 1, x0: 0, y0: 0, x1: 1, y1: 1, nw: 1, nh: 1 };
      const c = document.createElement('canvas'), w = c.width = img.naturalWidth, h = c.height = img.naturalHeight, g = c.getContext('2d');
      g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, w, h).data;
      let x0 = w, y0 = h, x1 = 0, y1 = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      return { cx: (x0 + x1 + 1) / 2 / w, cy: (y0 + y1 + 1) / 2 / h, r: (x1 - x0 + 1) / 2 / w, aspect: w / h, x0: x0 / w, y0: y0 / h, x1: (x1 + 1) / w, y1: (y1 + 1) / h, nw: w, nh: h };
    });
    boxCache.set(S.sprite, job); return job;
  }
  const art = (parent, r, key, cls = '') => skin(el(parent, r, 'art ' + cls), key);

  // ---------------- text ----------------
  function textWidth(str, size) {
    if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
    measureCtx.font = `700 ${size}px ${M.font}`; return measureCtx.measureText(str).width;   // same weight as the rendered UI text
  }
  function setText(t, str) { // shrink to fit the slot width (never below t._minf, default 70%)
    t.textContent = str; const base = t._size;
    const w = Math.max(...String(str).split('\n').map(l => textWidth(l, base))), room = t._w - 4;
    const fs = w > room ? Math.max(base * (t._minf || 0.7), base * room / w) : base;
    t.style.fontSize = fs + 'px';
    t.style.transform = `translateY(${(fs * opticalDrop()).toFixed(2)}px)`;   // digits/caps centred in the box, not the em box
    return t;
  }
  // BalooDa's line box puts glyphs high (tall ascent metric): baseline sits at L/2 + (ascent - descent)/2, the cap/digit
  // centre at baseline - capHeight/2. opticalDrop() = how far (x font size) to move text down so caps sit on the box centre.
  let optDrop = null;
  function opticalDrop() {
    if (optDrop != null) return optDrop;
    if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
    measureCtx.font = `700 100px ${M.font}`; const m = measureCtx.measureText('H0123456789');
    const v = ((m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 - (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2) / 100;
    if (document.fonts && !document.fonts.check(`700 100px ${M.font}`)) return 0.045;   // not loaded yet: measured value for BalooDa
    return (optDrop = Number.isFinite(v) ? v : 0.045);
  }
  function text(parent, r, str, size, color, cls = '') {
    const t = el(parent, r, 'txt ' + cls); t._size = size; t.style.color = color || M.color.navy;
    t.style.lineHeight = r[3] + 'px'; setText(t, str); return t;
  }

  // ---------------- input ----------------
  function tap(e, fn, { hit = 0, sound = true, once = false } = {}) {
    e.classList.add('tap');
    if (hit) { // expand small isolated controls to ~hit x hit design px of touch area
      const x = mk('hitx', e), w = Math.max(hit, e._w), h = Math.max(hit, e._h);
      Object.assign(x.style, { left: (e._w - w) / 2 + 'px', top: (e._h - h) / 2 + 'px', width: w + 'px', height: h + 'px' });
    }
    e.addEventListener('click', ev => {
      ev.stopPropagation();
      if (e.classList.contains('disabled') || e._busy) return;
      if (once) e._busy = true;
      if (sound) Sfx.play('Sound_ClickButton');
      fn(ev);
    });
    return e;
  }

  // ---------------- slots + anchoring ----------------
  function slot(name) { const s = M.slots[name]; if (!s) throw new Error('UIMAP slot missing: ' + name); return s; }
  function place(e, rect, anchor) {
    e._rect = rect; e._anchor = anchor;
    if (anchor) { anchored.push(e); relayoutOne(e); } else at(e, rect);
    return e;
  }
  function relayoutOne(e) {
    const [l, t, w, h] = e._rect, R = UI.refH, sf = UI.safe || { top: 0, bottom: 0 };
    const extra = R - 1920 - sf.top - sf.bottom;
    let top = t, hh = h;
    if (e._anchor === 'top') top = t + sf.top;
    else if (e._anchor === 'bottom') top = t + extra + sf.top;
    else if (e._anchor === 'center') top = t + extra / 2 + sf.top;
    else if (e._anchor === 'fill') { top = t + sf.top; hh = h + extra; }
    at(e, [l, top, w, hh]);
    if (e._onLayout) e._onLayout();
  }
  function relayout() { for (const e of anchored) if (e.isConnected) relayoutOne(e); }
  // build a slot from UIMAP: put('home.cta', parentEl) -> element sized by its rect, skinned by its default skin
  function put(name, parent, { skin: sk, rect, cls = '' } = {}) {
    const [, r, anchor, defSkin, extra] = slot(name);
    const e = mk('u ' + cls, parent); place(e, rect || r, anchor || null);
    if (extra && extra.radius != null) e._r = extra.radius;
    const k = sk === undefined ? defSkin : sk; if (k) skin(e, k);
    return e;
  }
  const rectOf = name => slot(name)[1];
  const sizeOf = name => (slot(name)[4] || {}).size;

  // screen: full-bleed layer (background) + a 1080-wide content column centred in the safe area
  function screen(id, bgKey, z = 10) {
    const s = mk('scr', document.getElementById('ui')); s.id = id; s.style.zIndex = z;
    if (bgKey) { s._bg = mk('u bg', s); skin(s._bg, bgKey); }
    s.col = mk('col', s);
    return s;
  }
  function layoutScreens() {
    for (const s of document.querySelectorAll('#ui > .scr')) {
      s.style.width = UI.refW + 'px'; s.style.height = UI.refH + 'px';
      if (s._bg) at(s._bg, [0, 0, UI.refW, UI.refH]);
      Object.assign(s.col.style, { left: UI.colX + 'px', width: '1080px', height: UI.refH + 'px' });
    }
    relayout();
  }

  // face: rounded-rect action face of an explicit size, centred on cx (radius per the UI spec)
  function faceAt(parent, cx, top, w, h, key, radius) { const e = el(parent, [cx - w / 2, top, w, h], 'face'); e._r = radius; return skin(e, key); }
  return { M, mk, at, el, art, skin, setSprite, artBox, faceAt, text, setText, textWidth, tap, put, place, rectOf, sizeOf, screen, layoutScreens, relayout, anchored };
})();
