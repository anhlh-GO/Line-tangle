'use strict';
// Game flow + Tangle Art UI (13-screen pass). Layout: design px on a 1080 x 1920 canvas; shared slots and every
// sprite binding live in js/ui-map.js (UIMAP), the per-popup rectangles below follow the UI spec screen by screen.
(async () => {
  const qs = new URLSearchParams(location.search);
  const SKEY = 'lt_save' + (qs.get('slot') || '');
  const save = Object.assign({ idx: 0, hints: 3, cuts: 2, coins: 500, lives: 5, lifeAt: 0, noAds: false, today: 0, day: '', dailyDone: '' },
    JSON.parse(localStorage.getItem(SKEY) || '{}'));
  const persist = () => localStorage.setItem(SKEY, JSON.stringify(save));
  const today = new Date().toISOString().slice(0, 10);
  if (save.day !== today) { save.day = today; save.today = 0; persist(); }

  // ---------- economy / catalog (prototype values) ----------
  const MAX_LIVES = 5, REGEN_MS = 20 * 60 * 1000;
  const REVIVE_COST = 100, REVIVE_HEARTS = 3, REFILL_COST = 300, DAILY_REWARD = 100;
  const WIN_REWARD = [20, 30, 40, 40]; // by difficulty
  const BOOST = {
    hint: { n: 3, cost: 150, name: 'Hint', skin: 'icon.hint', desc: 'Lights up a ball whose path is clear\nand shows you where to tap.' },
    cut: { n: 3, cost: 200, name: 'Cut', skin: 'icon.cut', desc: 'Tap any line on the board\nto cut it away.' },
  };
  const PACKS = [{ n: 100, price: '$1.99' }, { n: 300, price: '$7.99' }, { n: 1000, price: '$14.99' },
    { n: 2000, price: '$29.99' }, { n: 5000, price: '$54.99' }, { n: 10000, price: '$99.99' }];
  const OFFER = { price: '$14.99', noAds: true, hints: 3, cuts: 3, coins: 2000 }; // Ad-Free Deal: ONE source for the Shop banner + purchase popup
  const fmtN = n => String(n);   // plain digits, no thousands separator (2000)

  const bar = document.querySelector('#loading .bar i');
  const setLoad = f => bar.style.width = (f * 100) + '%';
  await UI.init(); setLoad(0.1);
  const CFG = await fetch('data/config.json').then(r => r.json()); setLoad(0.2);
  await document.fonts.load('40px BalooDa').catch(() => { });
  {
    const files = await fetch('assets/art/manifest.json').then(r => r.json()).catch(() => []);
    let done = 0;
    await Promise.all(files.map(f => new Promise(res => { const im = new Image(); im.onload = im.onerror = () => { setLoad(0.2 + 0.7 * (++done / files.length)); res(); }; im.src = 'assets/art/' + f; })));
  }

  const K = UIKit, C = K.M.color, WHITE = C.white, NAVY = C.navy, BROWN = C.brown;
  const UIroot = document.getElementById('ui');
  const tx = (parent, r, s, size, color = NAVY, cls = '') => K.text(parent, r, s, size, color, cls + (color === WHITE ? ' tsh' : ''));
  // lay out [text | {skin, w, h}] items centred in box with a 16-unit gap (icon + text CTAs, coin rows)
  function rowItems(parent, box, items, size, color = NAVY, gap = 16) {
    const ws = items.map(it => typeof it === 'string' ? K.textWidth(it, size) : it.w);
    const total = ws.reduce((a, b) => a + b, 0) + gap * (items.length - 1), k = Math.min(1, box[2] / total);
    let x = box[0] + (box[2] - total * k) / 2;
    return items.map((it, i) => {
      const w = ws[i] * k, e = typeof it === 'string' ? tx(parent, [x - 2, box[1], w + 4, box[3]], it, size * k, color)
        : K.art(parent, [x, box[1] + (box[3] - it.h * k) / 2, it.w * k, it.h * k], it.skin);
      x += w + gap * k; return e;
    });
  }
  const coin = (s = 48) => ({ skin: 'icon.coin', w: s, h: s });
  function toast(text, ms = 1500) {
    const t = K.mk('toast', UIroot); t.textContent = text;
    t.style.left = (UI.colX + 540) + 'px'; t.style.top = (UI.refH * 0.36) + 'px';
    setTimeout(() => t.remove(), ms);
  }
  const bump = e => { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); };
  const shake = e => { e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); };

  // ---------- levels ----------
  const DIFF = [null, ['Hard', '#E2433B'], ['Super Hard', '#8A2BE2'], ['Nightmare', '#5A2BD6']];
  const order = CFG.order;
  function levelName(i) {
    if (i < order.length) return order[i];
    const ls = CFG.loopStart - 1, span = order.length - ls;
    return order[ls + ((i - order.length) % span)];
  }
  const diffOf = name => CFG.diff[name] || 0;
  const dailyId = (CFG.daily.find(d => d[0] === today) || CFG.daily[(new Date().getDate() + new Date().getMonth() * 31) % CFG.daily.length])[1];

  // ---------- lives (Home resource; distinct from the 3 run hearts) ----------
  function tickLives() {
    if (save.lives >= MAX_LIVES) { save.lifeAt = 0; return; }
    if (!save.lifeAt) save.lifeAt = Date.now();
    let changed = false;
    while (save.lives < MAX_LIVES && Date.now() - save.lifeAt >= REGEN_MS) { save.lives++; save.lifeAt += REGEN_MS; changed = true; }
    if (save.lives >= MAX_LIVES) save.lifeAt = 0;
    if (changed) persist();
  }
  function loseLife() { if (save.lives >= MAX_LIVES) save.lifeAt = Date.now(); save.lives = Math.max(0, save.lives - 1); persist(); }
  function lifeTimer() {
    if (save.lives >= MAX_LIVES) return 'Full';
    const s = Math.ceil(Math.max(0, REGEN_MS - (Date.now() - save.lifeAt)) / 1000);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  // =====================================================================================
  // SHARED COMPONENTS
  // =====================================================================================
  const coinValues = [];
  // resource pill: cream wallet, icon left, live value middle, green plus right; the whole pill is the action
  function pill(parent, rect, anchor, kind, L, onTap) {
    const root = K.place(K.mk('u', parent), rect, anchor); K.skin(root, 'pill.cream');
    const icon = K.art(root, L.icon, kind === 'coin' ? 'icon.coin' : 'icon.heart');
    const value = tx(root, L.value, '', L.size, NAVY);   // same navy as every other HUD label
    K.art(root, L.plus, 'button.plus');
    K.tap(root, onTap);
    if (kind === 'coin') coinValues.push(value);
    return { root, icon, value };
  }
  function refreshCoins() { for (const v of coinValues) K.setText(v, String(save.coins)); }
  function flyCoins(n) {
    const target = shop.classList.contains('on') ? S.wallet.value : game.classList.contains('on') ? G.wallet.value : H.coins.value;
    const rr = UIroot.getBoundingClientRect(), s = UI.scale;
    const b = target.getBoundingClientRect(), x1 = (b.left + b.width / 2 - rr.left) / s, y1 = (b.top + b.height / 2 - rr.top) / s;
    const x0 = UI.colX + 540, y0 = UI.refH / 2;
    for (let i = 0; i < Math.min(8, 3 + Math.floor(n / 500)); i++) {
      const c = K.mk('coinfly', UIroot); c.style.left = (x0 - 40 + (Math.random() - 0.5) * 160) + 'px'; c.style.top = (y0 - 40 + (Math.random() - 0.5) * 120) + 'px';
      setTimeout(() => { c.style.left = (x1 - 40) + 'px'; c.style.top = (y1 - 40) + 'px'; c.style.opacity = 0; }, 30 + i * 60);
      setTimeout(() => c.remove(), 900 + i * 60);
    }
    setTimeout(() => { refreshCoins(); bump(target); Sfx.play('Sound_GetCoin'); }, 700);
  }
  // modal: scrim + 840 x H root centred in the safe area; body, teal ribbon + title, optional X
  let modalNow = null;
  function modal({ H, title, wide = false, onClose = null, closable = true }) {
    closeModal();
    const layer = K.mk('scr modal on', UIroot);
    layer.col = K.mk('col', layer);
    Object.assign(layer.style, { width: UI.refW + 'px', height: UI.refH + 'px' });
    Object.assign(layer.col.style, { left: UI.colX + 'px', width: '1080px', height: UI.refH + 'px' });
    const root = K.place(K.mk('u mroot', layer.col), [120, (1920 - H) / 2, 840, H], 'center');
    K.art(root, [12, 78, 816, H - 90], 'modal.body');
    K.art(root, wide ? [84, 8, 656, 132] : [136, 8, 568, 132], 'modal.ribbon');
    const t = tx(root, wide ? [108, 27, 608, 82] : [158, 27, 524, 82], '', 56, WHITE); t._minf = 46 / 56; K.setText(t, title);
    if (closable) {
      const x = K.art(root, [728, 42, 104, 104], 'button.close');
      K.art(x, [25, 25, 54, 54], 'glyph.close');
      K.tap(x, () => { closeModal(); onClose && onClose(); }, { hit: 132 });
    }
    modalNow = { layer, root, onClose };
    return root;
  }
  function closeModal() { if (modalNow) { modalNow.layer.remove(); modalNow = null; } }
  // bare modal: dark scrim + W x H root centred in the safe area (custom popups draw their own panel)
  function modalShell(W, H, onClose = null) {
    closeModal();
    const layer = K.mk('scr modal on', UIroot);
    layer.col = K.mk('col', layer);
    Object.assign(layer.style, { width: UI.refW + 'px', height: UI.refH + 'px' });
    Object.assign(layer.col.style, { left: UI.colX + 'px', width: '1080px', height: UI.refH + 'px' });
    const root = K.place(K.mk('u mroot', layer.col), [(1080 - W) / 2, (1920 - H) / 2, W, H], 'center');
    modalNow = { layer, root, onClose };
    return root;
  }
  const modalOpen = () => !!modalNow;
  // popup action: compact face W x H centred at local x=420, top y; live label inset 20 per side; a price group is
  // text + 48 coin + amount with 12-unit gaps. Font 42 (38 for the longer Continue group).
  function cta(root, y, w, h, items, { skin = 'face.green', onTap, once = false, dim = false, size = 42 } = {}) {
    const f = K.faceAt(root, 420, y, w, h, skin, 22); f.classList.add('fshadow');
    rowItems(f, [20, 0, w - 40, h - 5], items, size, skin === 'face.cream' ? NAVY : WHITE, 12);
    if (dim) f.classList.add('dim');
    K.tap(f, onTap, { once });
    return f;
  }
  function spend(n) {
    if (save.coins < n) { toast('Not enough coins'); return false; }
    save.coins -= n; persist(); refreshCoins(); return true;
  }

  // =====================================================================================
  // 01 HOME
  // =====================================================================================
  const home = K.screen('home', 'bg.home', 10); home.classList.add('solid');
  const H = {};
  H.cord = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); H.cord.setAttribute('class', 'cord'); home.col.appendChild(H.cord);
  H.cordCv = document.createElement('canvas'); H.cordCv.className = 'cord'; home.col.appendChild(H.cordCv);   // material cord (e.g. yarn)
  addEventListener('lt-material', () => layoutHome());
  H.nodes = K.mk('u', home.col);
  const PILL_HOME = { icon: [12, 9, 82, 82], value: [100, 16, 200, 68], plus: [310, 14, 72, 72], size: 46 };
  H.lives = pill(home.col, K.rectOf('home.lives'), 'top', 'heart', PILL_HOME, () => openLives());
  H.livesN = tx(H.lives.icon, [0, -2, 82, 82], '', 44, WHITE);
  H.coins = pill(home.col, K.rectOf('home.coins'), 'top', 'coin', PILL_HOME, () => openShop({ from: 'home' }));
  function activity(slotName, iconKey, plateKey, caption, color, fn) {
    const r = K.put(slotName, home.col);
    K.art(r, K.rectOf('activity.icon'), iconKey, 'dsh');
    K.art(r, K.rectOf('activity.plate'), plateKey);
    const t = tx(r, K.rectOf('activity.caption'), caption, 28, color, 'multi'); t.style.lineHeight = '28px'; t.style.paddingTop = '2px';
    K.tap(r, fn); return r;
  }
  H.daily = activity('home.daily', 'icon.daily', 'home.dailyPlate', 'Daily\nChallenge', NAVY, () => playDaily());
  H.dailyCheck = K.mk('check', H.daily); Object.assign(H.dailyCheck.style, { left: '118px', top: '-6px' }); H.dailyCheck.textContent = '✓';
  H.noAds = activity('home.noAds', 'icon.tvNoAds', 'home.noAdsPlate', 'No Ads\nOffer', WHITE, () => openShop({ from: 'home' }));
  H.cta = K.put('home.cta', home.col, { cls: 'cshadow' });
  H.ctaT = tx(H.cta, [20, 3, 392, 118], '', 48, WHITE);   // centred on the raised face (136 - 12 lower edge)
  K.tap(H.cta, () => startLevel(save.idx));
  H.cta._onLayout = () => layoutHome();

  // ---------- level node: one reusable component (face skin 'node.<state>' + separate live number label) ----------
  // standard diameter 186, current 118% (219); always centred on (cx, cy) so the cord keeps its anchor when it grows.
  // Numeral: bold rounded white, visible digit height 38% of the diameter, optically centred on the lifted face.
  const NODE_D = 186, NODE_CUR = 1.18, NUM_H = 0.38;
  let digitM = null;
  function digitMetrics() { // ratio of the visible digit height / ascent to font size for the UI font
    if (digitM) return digitM;
    const g = document.createElement('canvas').getContext('2d'); g.font = `700 100px ${K.M.font}`;
    const m = g.measureText('0123456789'), m4 = g.measureText('4');
    return (digitM = { cap: (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 100, asc: m.actualBoundingBoxAscent / 100,
      fA: (m4.fontBoundingBoxAscent ?? 95) / 100, fD: (m4.fontBoundingBoxDescent ?? 35) / 100 });
  }
  function levelNode(parent, state, num, cx, cy) {
    const d = Math.round(NODE_D * (state === 'current' ? NODE_CUR : 1)), key = 'node.' + state, S = K.M.skins[key];
    const n = K.el(parent, [cx - d / 2, cy - d / 2, d, d], 'node nshadow ' + state);
    K.skin(n, key); n._R = d / 2;
    const m = digitMetrics(), size = Math.round(d * NUM_H / m.cap), L = Math.round(size * 1.4);
    const faceCy = d / 2 - d * 0.05 * 0.5 - d * 0.01;       // optical centre of the lifted face (base shows below)
    const top = faceCy - L / 2;                               // K.text centres the digits themselves on the box centre
    const t = K.text(n, [0, top, d, L], String(num), size, WHITE, 'nnum');
    t._minf = 1; t.style.textShadow = `0 ${Math.max(2, d * 0.022).toFixed(1)}px 1px ${S.numShadow || 'rgba(0,0,0,.3)'}`;
    return n;
  }
  // five nodes: reference centres y=282/552/824/1096/1366 inside the band HUD bottom (128) .. CTA top (1520)
  const NODE_Y = [282, 552, 824, 1096, 1366];
  function layoutHome() {
    if (!H.nodes || !H.boxes) return;
    const sfTop = UI.safe?.top || 0, top0 = 128 + sfTop, ctaTop = parseFloat(H.cta.style.top) || 1508;
    const Y = y => top0 + (y - 128) * (ctaTop - top0) / (1508 - 128);
    H.nodes.innerHTML = '';
    const disks = []; // visible-art centre + radius of every drawn disk, map-local (= column) coords
    for (let k = 0; k < 5; k++) {
      const lvl = save.idx + 2 - k, cy = Y(NODE_Y[k]);
      if (lvl < 0) continue; // real progression: nothing below level 1
      const state = lvl === save.idx ? 'current' : lvl < save.idx ? 'done' : 'future';
      const n = levelNode(H.nodes, state, lvl + 1, 540, cy);
      disks.push({ x: 540, y: cy, r: n._R });
      if (state === 'current') K.tap(n, () => startLevel(save.idx));
      else if (state === 'done') K.tap(n, () => startLevel(lvl));
      else K.tap(n, () => { shake(n); toast(`Finish level ${save.idx + 1} first`); });
    }
    H.disks = disks;
    // one continuous 18-unit gold cord: from the gap between the wallets, straight through every disk centre,
    // bowing gently between rims (x = cx + s*A*sin^2(pi t), A = min(38, 0.42 g)), ending behind the CTA centre
    const pts = [], sx = 540, startY = 28 + 50 + sfTop, endY = ctaTop + 62;   // 62 = centre of the raised face
    const span = (y0, y1, sign) => {
      const g = y1 - y0; if (g <= 0) return;
      const A = Math.min(38, 0.42 * g), n = Math.max(8, Math.ceil(g / 6));
      for (let i = 1; i <= n; i++) { const t = i / n; pts.push([sx + sign * A * Math.sin(Math.PI * t) ** 2, y0 + g * t]); }
    };
    pts.push([sx, startY]);
    let y = startY, sign = 1;
    for (const d of disks) {
      span(y, d.y - d.r, sign); sign = -sign;
      pts.push([sx, d.y - d.r], [sx, d.y], [sx, d.y + d.r]); // hidden part: straight down through the centre
      y = d.y + d.r;
    }
    span(y, endY, sign);
    const dpath = 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
    H.cord.setAttribute('width', 1080); H.cord.setAttribute('height', UI.refH);
    // one golden-yellow round strand: slightly darker edge, body, narrow highlight lit from the upper left
    const P = (c, wd, extra = '') => `<path d="${dpath}" fill="none" stroke="${c}" stroke-width="${wd}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
    H.cord.innerHTML = P('#E2A40C', 18) + P('#FFC21A', 13) + P('#FFD75C', 7, 'transform="translate(-1.5 0)"') + P('#FFF0B8', 2.5, 'transform="translate(-3 0)" opacity=".95"');
    H.cordPts = pts;
    // non-flat material picked in the side list: the map cord uses the same strand material (golden yarn, etc.)
    const mat = Board.material, cv = H.cordCv;
    H.cord.style.display = mat === 'flat' ? '' : 'none'; cv.style.display = mat === 'flat' ? 'none' : '';
    if (mat !== 'flat') {
      const hgt = Math.ceil(UI.refH);
      if (cv.width !== 1080 || cv.height !== hgt) { cv.width = 1080; cv.height = hgt; cv.style.width = '1080px'; cv.style.height = hgt + 'px'; }
      const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height);
      Board.paintPath(x, pts, { LW: 15, color: [255, 194, 26], dark: [150, 95, 0], gold: true });   // precoloured gold yarn tile
    }
  }
  function refreshHome() {
    tickLives();
    K.setText(H.livesN, String(save.lives)); K.setText(H.lives.value, lifeTimer());
    K.setText(H.ctaT, 'Level ' + (save.idx + 1));
    H.dailyCheck.style.display = save.dailyDone === today ? '' : 'none';
    H.noAds.style.display = save.noAds ? 'none' : '';
    refreshCoins(); layoutHome();
  }

  // ---------- 02 Lives popup ----------
  let livesTick = null;
  function openLives(onClose) {
    tickLives();
    const root = modal({ H: 860, title: 'Lives', onClose: () => { clearInterval(livesTick); onClose && onClose(); refreshHome(); } });
    K.art(root, [322, 170, 196, 170], 'icon.heart');
    const n = tx(root, [348, 201, 144, 96], '', 70, WHITE);
    const timer = tx(root, [68, 378, 704, 66], '', 46);
    const rule = tx(root, [74, 459, 692, 54], '', 34, BROWN);
    let btn = null;
    const upd = () => {
      tickLives(); K.setText(n, String(save.lives));
      const full = save.lives >= MAX_LIVES;
      K.setText(timer, full ? 'Lives are full!' : 'Next life in ' + lifeTimer());
      K.setText(rule, full ? '' : `1 life every ${REGEN_MS / 60000} min`);
      if (btn) btn.classList.toggle('dim', full);
      K.setText(H.livesN, String(save.lives)); K.setText(H.lives.value, lifeTimer());
    };
    btn = cta(root, 650, 376, 112, ['Refill', coin(), String(REFILL_COST)], { onTap: () => {
      if (save.lives >= MAX_LIVES) return toast('Lives are full');
      if (!spend(REFILL_COST)) return;
      save.lives = MAX_LIVES; save.lifeAt = 0; persist(); Sfx.play('Sound_Resurrection'); upd();
    } });
    upd();
    clearInterval(livesTick); livesTick = setInterval(() => modalNow && modalNow.root === root ? upd() : clearInterval(livesTick), 1000);
  }

  // =====================================================================================
  // 03 / 04 SHOP
  // =====================================================================================
  // Rebuilt to the approved demo (Screens/Shop.png): one connected storefront (fascia + attached awning), a strong
  // Ad-Free hero card, six cards whose rows stretch with the viewport, glossy green price faces and a Shop-only tray.
  // Every rectangle is listed in js/ui-map.js under "03/04 Shop"; every sprite binding under skins 'shop.*'.
  const shop = K.screen('shop', 'bg.home', 40); shop.classList.add('solid');
  const S = {};
  K.place(K.mk('u', shop.col), [-40, 100, 1160, 130], 'top').style.background = 'linear-gradient(#2FC2C6,#46CDCD)'; // turquoise behind the scallops
  S.view = K.put('shop.viewport', shop.col, { cls: 'list' });
  S.content = K.mk('content', S.view);
  S.awning = K.put('shop.awning', shop.col);                 // drawn first: its top bar sits under the fascia, scallops attached
  S.header = K.put('shop.header', shop.col, { cls: 'dsh' });
  S.wallet = pill(S.header, [62, 24, 300, 84], null, 'coin', { icon: [8, 5, 74, 74], value: [86, 10, 124, 64], plus: [218, 11, 62, 62], size: 42 },
    () => S.view.scrollTo({ top: COINS_Y, behavior: 'smooth' }));
  tx(S.header, [390, 16, 372, 96], 'SHOP', 66, WHITE);
  { const x = K.art(S.header, [990, 18, 96, 96], 'button.close'); K.art(x, [22, 22, 52, 52], 'glyph.close'); K.tap(x, () => closeShop(), { hit: 132 }); }
  // rows stretch with the viewport: rowH = clamp((V - 694) / 3, 410, 530); 694 = GRID_Y (20 + 558 banner + 24) + 2*22 + 48
  const BANNER_Y = 20, BANNER_H = 1020 * 376 / 687, GRID_Y = Math.round(BANNER_Y + BANNER_H + 24), COINS_Y = GRID_Y - 4;
  function buildShopContent() {
    if (!S.packBoxes) return;
    const V = parseFloat(S.view.style.height) || 1540, rowH = Math.max(410, Math.min(530, (V - GRID_Y - 92) / 3));
    if (S.builtFor === Math.round(rowH) + ':' + save.noAds) return;
    S.builtFor = Math.round(rowH) + ':' + save.noAds;
    const keep = S.view.scrollTop;
    S.content.innerHTML = '';
    S.content.style.height = (GRID_Y + 92 + 3 * rowH) + 'px';
    K.el(S.content, [-40, 0, 1160, 260]).style.background = 'linear-gradient(#46CDCD,#5ED3D0)'; // turquoise behind the top of the offer
    // ---- Ad-Free Deal banner: PNG layers from assets/art/AdFree/01_Shop_Banner (687 x 376 canvas, one uniform scale) ----
    S.deal = adfBanner(S.content, [30, BANNER_Y, 1020]);
    // ---- six coin packs: 30 side margins, 20 column gap, 500-wide cards, 22 row gaps ----
    PACKS.forEach((p, i) => {
      const y = GRID_Y + (i >> 1) * (rowH + 22);
      const card = K.art(S.content, [i % 2 ? 550 : 30, y, 500, rowH], 'shop.card', 'dsh');
      // illustration: area starts 6% down, 42% of the card high, max 58% wide; scaled by the art's opaque bounds
      const b = S.packBoxes[p.n], aw = 290, ah = rowH * 0.42, at = rowH * 0.06;
      const bw = (b.x1 - b.x0) * b.nw, bh = (b.y1 - b.y0) * b.nh, k = Math.min(aw / bw, ah / bh);
      const w = b.nw * k, h = b.nh * k;
      K.art(card, [250 - ((b.x0 + b.x1) / 2) * w, at + ah / 2 - ((b.y0 + b.y1) / 2) * h, w, h], 'pack.' + p.n);
      tx(card, [0, rowH * 0.58 - 30, 500, 60], String(p.n), 52, NAVY);
      const f = K.art(card, [98, rowH - 26 - 94, 304, 94], 'shop.priceFace');
      tx(f, [20, 4, 264, 82], p.price, 46, WHITE);   // digits on the raised face, a touch below its geometric top half
      K.tap(f, () => buyPack(p), { hit: 132 });
    });
    S.view.scrollTop = keep;
  }
  S.view._onLayout = () => {
    if (S.noNav) S.view.style.height = (UI.refH - parseFloat(S.view.style.top) - (UI.safe?.bottom || 0)) + 'px';
    buildShopContent();
  };
  let shopCtx = null;
  function refreshShop() { buildShopContent(); S.deal && S.deal.setOwned(save.noAds); refreshCoins(); }
  // from: 'home' (with navigation) | 'game' (overlay without navigation; closing returns to the same board)
  function openShop(ctx) {
    shopCtx = ctx; closeModal();
    S.noNav = ctx.from === 'game';
    if (history.state?.lt !== 'shop') history.pushState({ lt: 'shop' }, '');   // device/browser back closes the shop
    if (S.noNav) freeze(true);
    K.relayout(); refreshShop();
    shop.classList.add('on'); syncNav();
    S.view.scrollTop = ctx.scroll || 0;
  }
  function closeShop() {
    if (!shop.classList.contains('on')) return;
    shop.classList.remove('on'); syncNav();
    if (history.state?.lt === 'shop') history.back();                       // keep the history in step (popstate then finds it closed)
    const ctx = shopCtx; shopCtx = null;
    if (ctx && ctx.from === 'game') { freeze(false); ctx.onClose && ctx.onClose(); } else refreshHome();
  }
  // ---------- bottom navigation: ONE shared component for Home and Shop, driven by the displayed route ----------
  // Row = interactive 164 units, y=0 at the visible top of the ivory tray; three equal columns x = W*i/3 .. W*(i+1)/3 (360 each
  // on the 1080 reference, shared edges rounded the same way by the uniform #ui transform). The selected face fills its column
  // edge to edge from y=-30 to the row bottom (360 x 194, 26-unit upper corners) as an unclipped overlay above the tray and the
  // list; icon + label lift 22 together and the label turns white. Safe-area padding sits below the row, separate.
  const navL = K.screen('nav', null, 45);
  const N = { cur: null, slots: {} };
  N.row = K.put('nav.row', navL.col, { cls: 'navrow' });
  N.tray = K.put('nav.tray', N.row);
  N.row._onLayout = () => { const h = 211 + (UI.safe?.bottom || 0); if (N.tray._h !== h) { K.at(N.tray, [-40, -7, 1160, h]); K.skin(N.tray, 'nav.tray'); } };
  [['shop', 'icon.navShop', 'Shop'], ['home', 'icon.navHome', 'Home'], ['soon', 'icon.navLock', 'Coming Soon']].forEach(([key, icon, label], i) => {
    const x0 = Math.round(1080 * i / 3), x1 = Math.round(1080 * (i + 1) / 3), w = x1 - x0;
    const slot = K.el(N.row, [x0, 0, w, 164], 'navslot');
    if (key === 'soon') {                                      // grey, locked, disabled: no input at all
      const f = K.el(slot, [0, 0, w, 164], 'nsoon');         // grey covers the full column, level with the bar
      K.skin(K.el(f, [0, 0, w, 164]), 'nav.disabledFull');
      K.art(f, [(w - 90) / 2, 22, 90, 76], icon, 'dsh');
      tx(f, [8, 100, w - 16, 44], label, 30, WHITE);
      return;
    }
    const face = K.el(slot, [0, -30, w, 194], 'nface');      // matching rounded teal base under the art (art corners/bevel stay inside)
    K.skin(K.el(face, [0, 0, w, 194]), 'nav.selected');
    const body = K.el(slot, [0, 0, w, 164], 'nbody');         // icon + label move together
    K.art(body, [(w - 90) / 2, 22, 90, 76], icon, 'dsh');
    const t = tx(body, [8, 100, w - 16, 44], label, 36, NAVY); t.classList.add('nlabel');
    const hit = K.el(slot, [0, -30, w, 194], 'hitx');        // full column incl. the raised part, never wider than its column
    hit.style.display = 'none';
    K.tap(slot, () => {
      if (N.cur === key) return;                               // pressing the selected tab keeps its resting look
      if (key === 'shop') openShop({ from: 'home' }); else closeShop();
    });
    N.slots[key] = { slot, hit, t };
  });
  // final state always comes from what is displayed (load, tap, release, back navigation)
  function syncNav() {
    const route = shop.classList.contains('on') ? (S.noNav ? null : 'shop') : home.classList.contains('on') ? 'home' : null;
    const wasHidden = !N.cur;
    navL.classList.toggle('on', !!route);
    if (route === N.cur) return;
    navL.classList.toggle('noanim', wasHidden);               // appearing from hidden: no slide, just the right state
    for (const [k, o] of Object.entries(N.slots)) {
      const on = k === route;
      o.slot.classList.toggle('sel', on); o.hit.style.display = on ? '' : 'none';
      o.t.style.color = on ? WHITE : NAVY; o.t.classList.toggle('tsh', on);
    }
    N.cur = route;
    if (wasHidden) requestAnimationFrame(() => requestAnimationFrame(() => navL.classList.remove('noanim')));
  }
  addEventListener('popstate', () => { if (modalNow) closeModal(); if (shop.classList.contains('on')) closeShop(); syncNav(); });

  // ---------- 05 coin purchase ----------
  function buyPack(p) {
    const root = modal({ H: 840, title: 'Coins' });
    K.art(root, [278, 178, 284, 200], 'pack.' + p.n);
    rowItems(root, [80, 398, 680, 70], [coin(52), `${p.n} coins`], 46);
    tx(root, [54, 496, 732, 60], 'Demo build: no real payment', 34, BROWN);
    cta(root, 638, 296, 112, [p.price], { once: true, onTap: () => { closeModal(); save.coins += p.n; persist(); flyCoins(p.n); } });
  }
  // ---------- 06 Ad-Free Deal: banner + purchase popup, both assembled from PNG layers (assets/art/AdFree/Layout.json) ----------
  // Each component is laid out on its own canvas (banner 687 x 376, popup 760 x 920) and given ONE uniform scale, so icons,
  // text and buttons scale together. Layers follow layers_in_draw_order; 'fx' layers (halo, rays) never take input and the
  // halo breathes 65% -> 100% -> 65% over 2.4 s. Value text (amounts, quantities, price) is live, bound to OFFER, and drawn in
  // the slot of the PNG it replaces (that PNG is then not drawn), so each value appears exactly once.
  let ADF = null;
  const ADF_DIR = { '01_Shop_Banner': 'AdFree/01_Shop_Banner/', '02_Purchase_Popup': 'AdFree/02_Purchase_Popup/' };
  const adfKey = (name, file) => 'adf.' + name.slice(0, 2) + '.' + file.slice(0, 2);
  function adfRegister(layout) { // every layer becomes a replaceable UIMAP skin, e.g. 'adf.01.19' = banner price face
    ADF = layout;
    for (const [name, L] of Object.entries(layout.layouts))
      for (const l of L.layers_in_draw_order)
        K.M.skins[adfKey(name, l.file)] = { sprite: ADF_DIR[name] + l.file.replace(/\.png$/, ''), fit: l.fit === 'stretch' ? 'stretch' : 'contain' };
  }
  // live: { 'NN': { s, size, color, shadow } } replaces text layer NN; nest: { child: parent } draws a layer inside another
  // (price label in its button face, X in its round button) so they press together but stay separately replaceable.
  function assemble(parent, [x, y, W], name, live = {}, nest = {}) {
    const L = ADF.layouts[name], [cw, ch] = L.canvas_px_at_1x, k = W / cw;
    const box = K.el(parent, [x, y, W, ch * k], 'adf');
    const inner = K.el(box, [0, 0, cw, ch]); inner.style.transform = `scale(${k})`; inner.style.transformOrigin = '0 0';
    const parts = { box, inner, k };
    for (const l of L.layers_in_draw_order) {
      const id = l.file.slice(0, 2), host = nest[id] ? parts[nest[id]] : inner;
      const ox = nest[id] ? host._lx : 0, oy = nest[id] ? host._ly : 0, r = [l.x - ox, l.y - oy, l.w, l.h];
      let e;
      if (live[id] === null) { parts[id] = null; continue; }            // merged into a neighbouring live label
      if (live[id]) {
        const v = live[id], rr = v.r ? [v.r[0] - ox, v.r[1] - oy, v.r[2], v.r[3]] : r;
        e = K.text(host, rr, v.s, v.size, v.color, 'adft'); e._minf = 0.75; K.setText(e, v.s);
        e.style.textShadow = v.shadow || 'none';
      } else {
        e = K.art(host, r, adfKey(name, l.file), l.role === 'fx' ? 'fx' + (/Halo/.test(l.file) ? ' halo' : '') : '');
      }
      e._lx = l.x; e._ly = l.y; parts[id] = e;
    }
    return parts;
  }
  // all text on the Ad-Free components is live (crisp at any scale, one consistent bold rounded face, values bound to OFFER).
  // Each label sits in the slot of the text PNG it replaces; 'Hint' + '×3' style pairs share one label so spacing is natural.
  const SH_VIOLET = '0 3px 0 rgba(55,10,95,.6)', SH_ORANGE = '0 3px 0 rgba(150,60,0,.55)', SH_GREEN = '0 3px 0 rgba(25,100,10,.6)', SH_TEAL = '0 3px 0 rgba(0,90,90,.55)';
  function adfBanner(parent, rect) {
    const P = assemble(parent, rect, '01_Shop_Banner', {
      '11': { s: fmtN(OFFER.coins), size: 40, color: WHITE, shadow: SH_VIOLET, r: [262, 183, 150, 56] },
      '13': { s: `Hint ×${OFFER.hints}`, size: 35, color: WHITE, shadow: SH_VIOLET, r: [512, 62, 136, 54] }, '14': null,   // centred in the tile space right of the bulb
      '16': { s: `Cut ×${OFFER.cuts}`, size: 35, color: WHITE, shadow: SH_VIOLET, r: [520, 151, 128, 54] }, '17': null,   // centred right of the scissors
      '18': { s: 'Ad-Free Deal', size: 46, color: WHITE, shadow: SH_ORANGE, r: [30, 260, 372, 64] },   // centred in the footer left of the button
      '20': { s: OFFER.price, size: 44, color: WHITE, shadow: SH_GREEN, r: [431, 262, 204, 60] },
    }, { '20': '19' });
    const btn = P['19'];
    K.tap(btn, () => buyDeal());
    const owned = K.el(P.inner, [411, 251, 244, 84], 'owned'); K.text(owned, [0, 0, 244, 80], 'Owned', 44, WHITE, 'adft');
    P.setOwned = on => { btn.style.display = on ? 'none' : ''; owned.style.display = on ? '' : 'none'; };
    P.setOwned(save.noAds);
    return P;
  }
  let dealPaid = false;  // in-flight guard: the bundle is granted once, however fast the button is tapped
  function buyDeal() {
    if (save.noAds && OFFER.noAds) return;
    const keep = S.view.scrollTop;
    const W = 840, Hh = Math.round(920 * W / 760);          // 760 x 920 canvas at one uniform scale (840 wide like every popup)
    const root = modalShell(W, Hh);                          // full-screen dim over the Shop
    const NAVY_T = '#1B2A57';
    const P = assemble(root, [0, 0, W], '02_Purchase_Popup', {
      '03': { s: 'Ad-Free Deal', size: 62, color: WHITE, shadow: SH_TEAL, r: [172, 32, 420, 74] },
      '09': { s: 'Removes forced ads', size: 44, color: NAVY_T, r: [120, 350, 520, 54] },
      '10': { s: 'and banner ads.', size: 44, color: NAVY_T, r: [120, 400, 520, 54] },
      '14': { s: `${fmtN(OFFER.coins)} coins`, size: 40, color: NAVY_T, r: [56, 596, 232, 54] }, '15': null,
      '16': { s: `Hint ×${OFFER.hints}`, size: 40, color: NAVY_T, r: [300, 598, 168, 54] }, '17': null,
      '18': { s: `Cut ×${OFFER.cuts}`, size: 40, color: NAVY_T, r: [500, 598, 164, 54] }, '19': null,
      '20': { s: 'Demo build: no real payment', size: 34, color: '#7A5A45', r: [100, 666, 548, 52] },
      '22': { s: OFFER.price, size: 64, color: WHITE, shadow: SH_GREEN, r: [240, 760, 260, 74] },
    }, { '05': '04', '22': '21' });
    const close = () => { closeModal(); S.view.scrollTop = keep; };   // nothing changes; the list stays where it was
    K.tap(P['04'], close);
    K.tap(P['21'], () => {
      if (dealPaid) return; dealPaid = true;
      grantDeal(); close();
      setTimeout(() => { dealPaid = false; }, 600);
    }, { once: true });
    return P;
  }
  function grantDeal() {
    if (save.noAds && OFFER.noAds) return;                  // already owned: never grant twice
    save.noAds = save.noAds || OFFER.noAds; save.coins += OFFER.coins; save.hints += OFFER.hints; save.cuts += OFFER.cuts; persist();
    refreshShop(); updateBoosters(); Sfx.play('Sound_Unlock');
    if (OFFER.coins) flyCoins(OFFER.coins); else refreshCoins();
    toast(`Ads removed! +${fmtN(OFFER.coins)} coins, +${OFFER.hints} Hint, +${OFFER.cuts} Cut`);
  }

  // =====================================================================================
  // 07 GAMEPLAY HUD
  // =====================================================================================
  const stageBg = K.mk('u', document.getElementById('stage')); document.getElementById('stage').prepend(stageBg);
  K.skin(stageBg, 'bg.game');
  const game = K.screen('game', null, 20);
  const G = {};
  G.wallet = pill(game.col, K.rectOf('game.wallet'), 'top', 'coin', { icon: [4, 7, 74, 74], value: [78, 12, 116, 64], plus: [198, 12, 64, 64], size: 42 },
    () => openShop({ from: 'game', scroll: COINS_Y }));
  G.level = K.put('game.level', game.col); G.levelT = tx(G.level, [16, 12, 312, 64], '', 42);   // same size, box and centre line as the wallet value
  G.set = K.put('game.settings', game.col); K.art(G.set, [22, 22, 54, 54], 'glyph.gear'); K.tap(G.set, () => openSettings(), { hit: 132 });
  G.hearts = [440, 540, 640].map(cx => { const h = K.place(K.mk('u heart', game.col), [cx - 40, 184, 80, 76], 'top'); K.skin(h, 'icon.heart'); return h; });
  K.put('game.track', game.col);
  G.clip = K.put('game.fill', game.col, { skin: null, cls: 'clip' });
  G.fill = K.art(G.clip, [0, 0, 928, 14], 'progress.fill');
  G.prog = 0; G.clip._onLayout = () => { G.clip.style.width = (928 * G.prog) + 'px'; };
  G.prompt = K.put('game.cutPrompt', game.col, { cls: 'prompt' }); G.promptT = tx(G.prompt, [0, 0, 660, 70], '', 36, C.coral);
  G.view = K.put('game.board', game.col); G.view._onLayout = () => layoutBoard();
  function booster(slotName, key, icon, label) {
    const root = K.put(slotName, game.col, { cls: 'fshadow' });
    K.mk('selring', root); // 5-unit coral outline just outside the face, behind the badge
    K.art(root, K.rectOf('booster.icon'), icon);
    tx(root, K.rectOf('booster.label'), label, 38);
    const badge = K.art(root, K.rectOf('booster.badge'), 'badge');
    const n = tx(badge, [0, -2, 60, 60], '', 32, WHITE);
    K.tap(root, () => useBooster(key));
    return { root, n };
  }
  G.hint = booster('game.hint', 'hint', 'icon.hint', 'Hint');
  G.cut = booster('game.cut', 'cut', 'icon.cut', 'Cut');

  function setProgress(p) { G.prog = p; G.clip.style.width = (928 * p) + 'px'; }
  function updateBoosters() {
    K.setText(G.hint.n, save.hints > 0 ? String(save.hints) : '+');
    K.setText(G.cut.n, save.cuts > 0 ? String(save.cuts) : '+');
    G.cut.root.classList.toggle('active', Board.cutMode);
    if (Board.cutMode) showPrompt('Tap a line to cut it', C.coral, 0); else if (G.prompt._cut) hidePrompt();
  }
  function showPrompt(text, color, ms) {
    G.prompt._cut = !ms; K.setText(G.promptT, text); G.promptT.style.color = color || NAVY;
    G.prompt.classList.remove('on'); void G.prompt.offsetWidth; G.prompt.classList.add('on');
    clearTimeout(showPrompt.t); if (ms) showPrompt.t = setTimeout(hidePrompt, ms);
  }
  function hidePrompt() { G.prompt.classList.remove('on'); G.prompt._cut = false; }
  function setHearts(n, lost) {
    G.hearts.forEach((h, i) => {
      const was = h._on !== false, on = i < n; h._on = on;
      if (h._skin !== (on ? 'icon.heart' : 'icon.heartEmpty')) K.skin(h, on ? 'icon.heart' : 'icon.heartEmpty');
      if (lost && was && !on) { h.classList.remove('lost'); void h.offsetWidth; h.classList.add('lost'); }
    });
  }
  function useBooster(key) {
    if (!cur || cur.ended) return;
    const stock = key === 'hint' ? save.hints : save.cuts;
    if (stock <= 0) return buyBooster(key);
    if (Board.frozen) return;
    if (key === 'hint') {
      if (Board.cutMode) Board.cutMode = false;
      if (Board.showHint()) { save.hints--; persist(); }
      else toast('No free move - try Cut!');
    } else Board.cutMode = !Board.cutMode;
    updateBoosters();
  }

  // ---------- 08 Settings ----------
  // Blue Settings popup. Reference: 336 x 432 px at a 360 px phone = 1008 x 1296 design units (x3); everything below is in
  // design units on that root and scales uniformly with the canvas. Layers stay separate: panel rim/face, plaque rim/face,
  // title text, round X + glyph, tile faces, icons, OFF slash, ADS row, switch track/knob/label, button faces, icon, label.
  function openSettings() {
    if (!cur || cur.ended) return;
    freeze(true);
    const resume = () => freeze(false);
    const root = modalShell(1008, 1296, resume);
    K.art(root, [0, 60, 1008, 1236], 'set.panelRim');                       // thick ivory outer rim
    K.art(root, [20, 80, 968, 1196], 'set.panelFace');                      // saturated blue face, darker inner edge
    K.art(root, [132, 0, 744, 186], 'set.plaqueRim');                        // raised royal-blue plaque 248 x 62 px
    K.art(root, [146, 12, 716, 162], 'set.plaqueFace');
    const title = tx(root, [146, 8, 716, 150], 'Setting', 86, WHITE); title.style.textShadow = '0 6px 0 #0B2A72';
    const x = K.art(root, [906, 36, 120, 120], 'button.close');             // red X 40 x 40 px at the upper-right corner
    K.art(x, [29, 29, 62, 62], 'glyph.close');
    K.tap(x, () => { closeModal(); resume(); }, { hit: 150 });
    x.setAttribute('aria-label', 'Close');
    // Music / Sound / Vibration: 74 px tiles (222), 20 px gaps (60), icons 42 px (126); ON green, OFF coral + slash
    [[111, 'music', 'icon.music', 'Music'], [393, 'sound', 'icon.sound', 'Sound'], [675, 'vibe', 'icon.vibe', 'Vibration']].forEach(([tx0, k, icon, name]) => {
      const tile = K.el(root, [tx0, 246, 222, 222], 'fshadow'); tile._r = 44;
      K.art(tile, [48, 40, 126, 126], icon);
      const slash = K.art(tile, [36, 28, 150, 150], 'tile.slash');
      const show = () => {
        K.skin(tile, Sfx.S[k] ? 'set.green' : 'set.coral'); slash.style.display = Sfx.S[k] ? 'none' : '';
        tile.setAttribute('aria-label', `${name} ${Sfx.S[k] ? 'on' : 'off'}`);
      };
      show();
      K.tap(tile, () => { Sfx.S[k] = !Sfx.S[k]; Sfx.apply(); show(); if (k === 'music') Sfx.bgm(Sfx.S.music); if (k === 'vibe' && Sfx.S.vibe) Sfx.vibrate(40); });
    });
    // ADS row: cream-and-gold inset 276 x 64 px (828 x 192); TV, label, switch centred vertically
    const row = K.art(root, [90, 534, 828, 192], 'row.ads');
    K.art(row, [34, 31, 130, 130], 'icon.tvNoAds');
    const al = tx(row, [186, 0, 260, 192], 'ADS', 62, '#8A4A0A'); al.style.textAlign = 'left';
    const on = !save.noAds, tog = K.art(row, [548, 50, 240, 92], on ? 'toggle.on' : 'toggle.off');
    K.art(tog, [on ? 154 : 10, 10, 72, 72], 'toggle.knob');
    tx(tog, on ? [14, 0, 136, 88] : [90, 0, 136, 88], on ? 'On' : 'Off', 44, on ? '#146600' : WHITE);
    K.tap(row, () => { if (save.noAds) toast('Ads are already removed'); else openShop({ from: 'game', onClose: openSettings }); });
    // Restart / Quit: same 242 x 62 px (726 x 186), aligned edges, 12 px gap (36)
    const rs = K.art(root, [141, 786, 726, 186], 'set.green', 'fshadow'); rs._r = 52; K.skin(rs, 'set.green');
    K.art(rs, [(726 - 120) / 2, (186 - 16 - 120) / 2, 120, 120], 'icon.restart');
    rs.setAttribute('aria-label', 'Restart'); rs.setAttribute('role', 'button');
    K.tap(rs, () => { closeModal(); restartCur(); });
    const qt = K.art(root, [141, 1008, 726, 186], 'set.coral', 'fshadow'); qt._r = 52; K.skin(qt, 'set.coral');
    const ql = tx(qt, [24, 0, 678, 170], 'Quit', 72, WHITE); ql.style.textShadow = '0 5px 0 rgba(120,20,15,.45)';
    qt.setAttribute('role', 'button');
    K.tap(qt, () => goHome());
  }

  // ---------- 10 Buy booster ----------
  function buyBooster(key) {
    const B = BOOST[key];
    freeze(true);
    const root = modal({ H: 1040, title: B.name, onClose: () => freeze(false) });
    K.art(root, [328, 166, 184, 168], B.skin);
    tx(root, [62, 350, 716, 62], `Get ${B.n} ${B.name}s`, 46);
    const d = tx(root, [68, 422, 704, 92], B.desc, 34, BROWN, 'multi'); d.style.lineHeight = '46px';
    const poor = save.coins < B.cost;
    rowItems(root, [76, 536, 688, 62], [coin(48), poor ? `You have ${save.coins} (need ${B.cost})` : `You have ${save.coins}`], 40, poor ? C.coral : NAVY);
    cta(root, 656, 336, 112, ['Buy', coin(), String(B.cost)], { dim: poor, once: !poor, onTap: () => {
      if (!spend(B.cost)) return;
      if (key === 'hint') save.hints += B.n; else save.cuts += B.n;
      persist(); closeModal(); freeze(false); updateBoosters(); Sfx.play('Sound_Unlock');
    } });
    cta(root, 822, 296, 104, ['Shop'], { skin: 'face.cream', onTap: () => openShop({ from: 'game', scroll: COINS_Y, onClose: () => buyBooster(key) }) });
  }

  // =====================================================================================
  // FLOW
  // =====================================================================================
  let cur = null;
  const freeze = on => {
    if (!cur) return;
    if (on) Board.frozen = true;
    else if (!cur.ended && Board.hearts > 0 && !modalOpen() && !shop.classList.contains('on')) Board.frozen = false;
  };
  function show(scr) { for (const s of [home, game]) s.classList.toggle('on', s === scr); syncNav(); }

  // kind: 'main' (progress index), 'replay' (finished level), 'daily'
  async function startLevel(idx, kind = idx === save.idx ? 'main' : 'replay', opts = {}) {
    tickLives();
    if (!opts.restart && save.lives <= 0) return openLives();
    const name = kind === 'daily' ? 'level' + dailyId : (qs.get('level') && kind === 'main' && !startLevel.used ? qs.get('level') : levelName(idx));
    startLevel.used = true;
    let L;
    try { L = await fetch('data/levels/' + name + '.json').then(r => r.json()); }
    catch (e) { if (kind === 'daily') { toast('Daily level missing'); return; } throw e; }
    closeModal(); closeShop();
    cur = { name, L, diff: diffOf(name), idx, kind, ended: false, lifeLost: false };
    show(game);
    const d = cur.diff;
    K.setText(G.levelT, kind === 'daily' ? 'DAILY' : 'LEVEL ' + (idx + 1));
    G.levelT.style.color = d ? DIFF[d][1] : NAVY;
    setHearts(3); setProgress(0); hidePrompt();
    layoutBoard();
    Board.load(L, { hearts: 3 });
    updateBoosters();
    Sfx.play('Sound_level');
    if (L.tut) {
      const msg = { 1: 'Tap a ball to roll it away', 2: 'Ball collisions cost a heart', 3: 'Pinch to zoom' }[L.tut.type];
      if (msg) showPrompt(msg, NAVY, 2600);
    } else if (d) showPrompt(DIFF[d][0] + ' level!', DIFF[d][1], 1600);
  }
  const playDaily = () => startLevel(-1, 'daily');
  const restartCur = () => startLevel(cur.idx, cur.kind, { restart: true });
  // board viewport (72,432,936,1100) in screen px; 28 inner padding + the largest endpoint radius (27)
  function layoutBoard() {
    const s = UI.scale, v = G.view;
    stageBg.style.cssText = `left:0;top:0;width:${UI.appW}px;height:${UI.appH}px`;
    Board.resize();
    Board.setViewport((UI.colX + 72) * s, parseFloat(v.style.top) * s, 936 * s, parseFloat(v.style.height) * s, (28 + 27) * s);
  }
  function goHome() { cur = null; closeModal(); closeShop(); Board.clear(); show(home); refreshHome(); }
  UI.onResize = () => { K.layoutScreens(); layoutBoard(); layoutHome(); };

  Board.ev.onProgress = (n, tot) => setProgress(tot ? n / tot : 0);
  Board.ev.onHit = (t, h) => setHearts(h, true);
  Board.ev.onCut = () => { Board.cutMode = false; save.cuts = Math.max(0, save.cuts - 1); persist(); updateBoosters(); }; // stock drops only after a successful cut
  Board.ev.onHeartsOut = () => setTimeout(openRevive, 350);
  Board.ev.onWin = s => onWin(s);

  // ---------- 13 Level complete ----------
  function onWin(s) {
    cur.ended = true; Board.cutMode = false; updateBoosters();
    let reward = 0;
    if (cur.kind === 'main') { save.idx = cur.idx + 1; reward = WIN_REWARD[cur.diff || 0]; }
    if (cur.kind === 'daily' && save.dailyDone !== today) { save.dailyDone = today; reward = DAILY_REWARD; }
    save.today++; save.coins += reward; persist();
    setProgress(1); Sfx.play('Sound_GameWin');
    const root = modal({ H: 1020, title: cur.kind === 'daily' ? 'Daily Complete!' : `Level ${cur.idx + 1} Complete!`, wide: true, closable: false });
    [280, 420, 560].forEach((x, i) => { const h = K.art(root, [x - 50, 186, 100, 92], i < s.heartsLeft ? 'icon.heart' : 'icon.heartEmpty', 'pop'); h.style.animationDelay = (0.2 + i * 0.18) + 's'; h.style.animationFillMode = 'both'; });
    tx(root, [64, 316, 712, 72], s.hits === 0 ? 'Perfect!' : s.heartsLeft === 1 ? 'Close call!' : 'Well done!', 50);
    const m = Math.floor(s.time / 60), sec = Math.floor(s.time % 60);
    tx(root, [46, 408, 748, 60], `Time ${m}:${String(sec).padStart(2, '0')} · ${s.tapes} lines`, 36, BROWN);
    if (reward) rowItems(root, [174, 500, 492, 82], [coin(66), '+' + reward], 56);
    const next = cur.kind !== 'daily';
    cta(root, 646, 360, 112, [next ? 'Next Level' : 'Home'], { once: true, onTap: () => next ? startLevel(save.idx) : goHome() });
    if (next) cta(root, 812, 296, 104, ['Home'], { skin: 'face.cream', once: true, onTap: () => goHome() });
    Board.clear(); refreshCoins();
  }
  // ---------- 11 Out of hearts ----------
  function openRevive() {
    if (!cur || cur.ended) return;
    Board.cutMode = false; updateBoosters(); setHearts(0);
    Sfx.play('Sound_GameFail');
    const root = modal({ H: 920, title: 'Out of Hearts', wide: true, closable: false });
    [296, 420, 544].forEach(x => K.art(root, [x - 42, 192, 84, 80], 'icon.heartEmpty'));
    tx(root, [64, 316, 712, 76], 'Keep going?', 52);
    tx(root, [64, 408, 712, 60], `Continue with ${REVIVE_HEARTS} hearts`, 38, BROWN);
    cta(root, 546, 416, 112, ['Continue', coin(), String(REVIVE_COST)], { size: 38, onTap: () => {
      if (save.coins < REVIVE_COST) { toast('Not enough coins'); return openShop({ from: 'game', scroll: COINS_Y, onClose: () => { if (cur && Board.hearts <= 0) openRevive(); } }); }
      spend(REVIVE_COST); closeModal(); Sfx.play('Sound_Resurrection'); Board.refill(REVIVE_HEARTS); setHearts(REVIVE_HEARTS);
    } });
    cta(root, 722, 296, 104, ['Give Up'], { skin: 'face.coral', once: true, onTap: () => { if (!cur.lifeLost) { cur.lifeLost = true; loseLife(); } openFail(); } });
  }
  // ---------- 12 Level failed ----------
  function openFail() {
    cur.ended = true; Sfx.play('Sound_Boo');
    const p = Board.progress();
    const root = modal({ H: 920, title: 'Level Failed', wide: true, closable: false });
    rowItems(root, [252, 174, 336, 120], [{ skin: 'icon.heart', w: 112, h: 104 }, '−1'], 54);
    tx(root, [68, 334, 704, 70], `Lives left: ${save.lives}`, 46);
    tx(root, [68, 424, 704, 58], `Progress ${Math.round(p * 100)}%`, 36, BROWN);
    cta(root, 548, 296, 112, ['Retry'], { onTap: () => { if (save.lives > 0) restartCur(); else openLives(() => goHome()); } });
    cta(root, 722, 296, 104, ['Home'], { skin: 'face.cream', onTap: () => goHome() });
  }

  // ---------- boot ----------
  Board.init(document.getElementById('board'));
  Sfx.preload(['Sound_ClickTrue', 'Sound_Hit', 'Sound_ClickFalse', 'Sound_roll', 'Sound_Splash01', 'Sound_Splash02', 'Sound_Splash03', 'Sound_Splash04', 'Sound_ClickButton', 'Sound_GetCoin']);
  setInterval(() => { if (home.classList.contains('on') && !modalOpen()) { tickLives(); K.setText(H.lives.value, lifeTimer()); K.setText(H.livesN, String(save.lives)); } }, 1000);
  H.boxes = {}; for (const k of ['node.future', 'node.current', 'node.done']) H.boxes[k] = await K.artBox(k);
  S.packBoxes = {}; for (const p of PACKS) S.packBoxes[p.n] = await K.artBox('pack.' + p.n);
  adfRegister(await fetch('assets/art/AdFree/Layout.json').then(r => r.json()));
  K.layoutScreens(); layoutBoard(); refreshHome(); show(home);
  setLoad(1);
  const ld = document.getElementById('loading'); ld.style.opacity = 0; setTimeout(() => ld.remove(), 450);
  addEventListener('pointerdown', () => Sfx.bgm(true), { once: true });
  if (qs.get('level') || qs.get('play')) startLevel(save.idx, 'main', { restart: true });
  window.LT = { H, OFFER, grantDeal, S, N, syncNav, Board, startLevel, save, CFG, levelName, openShop, goHome, persist, openLives, openSettings, buyBooster, buyPack, buyDeal, openRevive, K, closeModal, PACKS };
})();
