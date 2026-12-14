'use strict';
// Game flow + Tangle Art UI (13-screen pass). Layout: design px on a 1080 x 1920 canvas; shared slots and every
// sprite binding live in js/ui-map.js (UIMAP), the per-popup rectangles below follow the UI spec screen by screen.
(async () => {
  const qs = new URLSearchParams(location.search);
  const SKEY = 'lt_save' + (qs.get('slot') || '');
  // boosters start at 0: Hint is handed out (x2) when it unlocks at level 4, Cut at level 7 (see UNLOCK)
  const save = Object.assign({ idx: 0, hints: 0, cuts: 0, unlocked: {}, coins: 500, lives: 5, lifeAt: 0, noAds: false, today: 0, day: '', dailyDone: '' },
    JSON.parse(localStorage.getItem(SKEY) || '{}'));
  const persist = () => localStorage.setItem(SKEY, JSON.stringify(save));
  const today = new Date().toISOString().slice(0, 10);
  if (save.day !== today) { save.day = today; save.today = 0; persist(); }

  // ---------- economy / catalog (prototype values) ----------
  const MAX_LIVES = 5, REGEN_MS = 20 * 60 * 1000;
  const REVIVE_COST = 100, REVIVE_HEARTS = 3, REFILL_COST = 300, DAILY_REWARD = 100;
  const WIN_REWARD = [20, 30, 40, 40]; // by difficulty
  const BOOST = {
    hint: { n: 3, cost: 150, name: 'Hint', skin: 'icon.hint', desc: 'Shows a safe move' },
    cut: { n: 3, cost: 200, name: 'Cut', skin: 'icon.cut', desc: 'Removes one rope you choose' },
  };
  // ONE coin catalog for the Shop cards, the purchase dialog and the award (id, quantity, demo USD price).
  // Value audit (coins per USD): 100 -> 50.3, 300 -> 60.1 (was 37.5 at $7.99, below three 100-packs at $5.97),
  // 1000 -> 66.7, 2000 -> 66.7, 5000 -> 90.9, 10000 -> 100.0. With a live store its localized prices are authoritative
  // and the 300 SKU must be updated in the store catalog to keep this order.
  const PACKS = [{ id: 'coins_100', n: 100, price: '$1.99' }, { id: 'coins_300', n: 300, price: '$4.99' }, { id: 'coins_1000', n: 1000, price: '$14.99' },
    { id: 'coins_2000', n: 2000, price: '$29.99' }, { id: 'coins_5000', n: 5000, price: '$54.99' }, { id: 'coins_10000', n: 10000, price: '$99.99' }];
  const usd = p => parseFloat(String(p.price).replace(/[^0-9.]/g, '')) || 0;
  const OFFER = { id: 'adfree_bundle', price: '$14.99', noAds: true, hints: 3, cuts: 3, coins: 2000, once: true }; // Ad-Free Deal: ONE source for banner + popup
  // store backend: none in this project (demo build). With a real store set real: true and provide restore() / localized prices.
  const STORE = { real: false, restore: null };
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
  const DIFF = [null, ['Hard', '#E2433B'], ['Super Hard', '#8A2BE2']];   // 1 in 5 levels Hard, 1 in 10 Super Hard (data/config.json diff)
  const order = CFG.order;
  function levelName(i) {
    if (i < order.length) return order[i];
    const ls = CFG.loopStart - 1, span = order.length - ls;
    return order[ls + ((i - order.length) % span)];
  }
  const diffOf = name => Math.min(2, CFG.diff[name] || 0);   // old data may still say 3 (Nightmare): shown as Super Hard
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
  function loseLife() { delete save.pendingLife; if (save.lives >= MAX_LIVES) save.lifeAt = Date.now(); save.lives = Math.max(0, save.lives - 1); persist(); }
  const fmtT = ms => { const t = Math.ceil(Math.max(0, ms) / 1000), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), sec = t % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(sec).padStart(2, '0'); };
  const nextLifeMs = () => save.lives >= MAX_LIVES ? 0 : Math.max(0, REGEN_MS - (Date.now() - save.lifeAt));
  const fullLivesMs = () => save.lives >= MAX_LIVES ? 0 : nextLifeMs() + (MAX_LIVES - save.lives - 1) * REGEN_MS;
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
    const icon = K.art(root, kind === 'coin' ? L.icon : (L.heartIcon || L.icon), kind === 'coin' ? 'icon.coin' : 'icon.heart');   // the heart art is wide (536x476): own box so it reads as big as the round coin
    const value = tx(root, L.value, '', L.size, NAVY);   // same navy as every other HUD label
    K.art(root, L.plus, 'button.plus');
    K.tap(root, onTap);
    if (kind === 'coin') coinValues.push(value);
    return { root, icon, value };
  }
  function refreshCoins() { for (let i = coinValues.length - 1; i >= 0; i--) { const v = coinValues[i]; if (v._tmp && !v.isConnected) coinValues.splice(i, 1); else K.setText(v, String(save.coins)); } }
  // popups show what the player holds: coins + lives at the top-left, above the scrim (read only, no plus)
  const PILL_POP = { icon: [-52, -11, 110, 110], heartIcon: [-60, -11, 124, 110], value: [64, 12, 124, 64], plus: [188, 12, 64, 64], size: 42 };
  function modalWallet(layer) {
    const w = K.mk('u mwallet', layer.col);
    // on Home the copies sit exactly over Home's own lives / coins pills; elsewhere coins top-left with lives right of it
    const onHome = home.classList.contains('on') && !game.classList.contains('on') && !shop.classList.contains('on');
    const r = K.rectOf('game.wallet'), L = onHome ? PILL_HOME : PILL_POP;
    const c = pill(w, onHome ? K.rectOf('home.coins') : r, 'top', 'coin', L, () => { });
    const l = pill(w, onHome ? K.rectOf('home.lives') : [r[0] + r[2] + 80, r[1], 304, r[3]], 'top', 'heart', L, () => { });
    if (!onHome) l.value.style.width = '200px';   // the wider lives pill: timer centred in the room left of the heart
    for (const p of [c, l]) { p.root.lastChild.remove(); p.root.style.pointerEvents = 'none'; }   // drop the plus: display only
    c.value._tmp = true; K.setText(c.value, String(save.coins));
    const n = tx(l.icon, onHome ? [0, -4, 140, 124] : [0, -4, 124, 110], '', onHome ? 54 : 48, WHITE); n.classList.add('hnum');
    const upd = () => {
      if (!layer.isConnected) return clearInterval(tm);
      tickLives(); K.setText(n, String(save.lives)); K.setText(l.value, save.lives >= MAX_LIVES ? 'Full' : fmtT(nextLifeMs()));
      K.setText(c.value, String(save.coins));
    };
    const tm = setInterval(upd, 500); upd();
  }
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
    modalWallet(layer);
    const root = K.place(K.mk('u mroot', layer.col), [120, (1920 - H) / 2, 840, H], 'center');
    // ribbon sits low on the panel's top edge (about a third above it) and the X tucks into the top-right corner
    K.art(root, [12, 66, 816, H - 78], 'modal.body');
    K.art(root, wide ? [84, 44, 656, 132] : [136, 44, 568, 132], 'modal.ribbon');
    const t = tx(root, wide ? [108, 63, 608, 82] : [158, 63, 524, 82], '', 56, WHITE); t._minf = 46 / 56; K.setText(t, title);
    if (closable) {
      const x = K.art(root, [722, 70, 104, 104], 'button.close');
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
    modalWallet(layer);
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
  // menu background (dev option): the same choices as the gameplay background, applied to Home only; 'default' = Home art
  let menuBg = 'default';
  if (Board.DEV) try { const v = localStorage.getItem('lt_menubg'); if (v && Board.bgs[v]) menuBg = v; } catch (e) { }
  const homeBg = document.createElement('div'); homeBg.className = 'matbg'; (home._bg || home.firstChild).after(homeBg);
  function applyMenuBg() { const c = Board.bgs[menuBg] && Board.bgs[menuBg].css; homeBg.style.display = c ? '' : 'none'; if (c) homeBg.style.background = c; }
  applyMenuBg();
  const H = {};
  H.cord = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); H.cord.setAttribute('class', 'cord'); home.col.appendChild(H.cord);
  H.cordCv = document.createElement('canvas'); H.cordCv.className = 'cord'; home.col.appendChild(H.cordCv);   // material cord (e.g. yarn)
  addEventListener('lt-material', () => layoutHome());
  H.nodes = K.mk('u', home.col);
  // big heart / coin sit ON the pill's left end (centred on its edge, taller than the pill), text clear of icon and plus
  const PILL_HOME = { icon: [-58, -12, 124, 124], heartIcon: [-66, -12, 140, 124], value: [86, 16, 156, 68], plus: [250, 14, 72, 72], size: 46 };
  H.lives = pill(home.col, K.rectOf('home.lives'), 'top', 'heart', PILL_HOME, () => openLives());
  H.livesN = tx(H.lives.icon, [0, -4, 140, 124], '', 54, WHITE); H.livesN.classList.add('hnum');
  H.lifeCap = tx(H.lives.root, [86, 10, 156, 34], 'Next life in', 28, BROWN);   // timer is paired with its meaning
  H.lifeTime = tx(H.lives.root, [86, 42, 156, 48], '', 40, NAVY);
  H.coins = pill(home.col, K.rectOf('home.coins'), 'top', 'coin', PILL_HOME, () => openShop({ from: 'home', scroll: COINS_Y }));   // wallet -> coin packs
  function updLifePill() {
    tickLives(); K.setText(H.livesN, String(save.lives));
    const full = save.lives >= MAX_LIVES;
    H.lives.value.style.display = full ? '' : 'none'; H.lifeCap.style.display = H.lifeTime.style.display = full ? 'none' : '';
    if (full) K.setText(H.lives.value, 'Full'); else K.setText(H.lifeTime, fmtT(nextLifeMs()));
  }
  function activity(slotName, iconKey, plateKey, caption, color, fn) {
    const r = K.put(slotName, home.col);
    K.art(r, K.rectOf('activity.icon'), iconKey, 'dsh');
    K.el(r, K.rectOf('activity.plate'), 'aplate');   // shared label plate: gold rim + maroon face, softly rounded (CSS)
    const t = tx(r, K.rectOf('activity.caption'), caption, 37, WHITE, 'multi'); t.style.lineHeight = '40px'; t._minf = 0.9;
    t.classList.add('astroke');
    K.tap(r, fn); return r;
  }
  H.daily = activity('home.daily', 'icon.daily', 'home.dailyPlate', 'Daily\nChallenge', NAVY, () => playDaily());
  H.dailyCheck = K.mk('check', H.daily); Object.assign(H.dailyCheck.style, { left: '118px', top: '-6px' }); H.dailyCheck.textContent = '✓';
  H.noAds = activity('home.noAds', 'icon.tvNoAds', 'home.noAdsPlate', 'No Ads\nOffer', WHITE, () => buyDeal({ onClose: refreshHome }));   // straight to the offer
  H.cta = K.put('home.cta', home.col, { cls: 'cshadow' });
  // always a big green "Play": bouncing white rim + a gloss sweep every 5 s; with no lives the tap opens Refill lives
  H.cta.classList.add('ctaplay');
  const gloss = K.el(H.cta, [0, 0, 580, 164], 'ctagloss'); gloss.style.pointerEvents = 'none';
  K.el(H.cta, [-9, -9, 598, 194], 'ctaring').style.pointerEvents = 'none';
  H.ctaT = tx(H.cta, [20, 4, 540, 156], 'Play', 96, WHITE);   // centred on the raised face (176 - 12 lower edge)
  K.tap(H.cta, () => { tickLives(); if (save.lives <= 0) openLives(null, () => startLevel(save.idx)); else startLevel(save.idx); });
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
  function levelNode(parent, state, num, cx, cy, diff = 0) {   // diff: 1 Hard (red), 2 Super Hard (purple); finished levels stay blue
    const d = Math.round(NODE_D * (state === 'current' ? NODE_CUR : 1)), key = state !== 'done' && diff ? (diff > 1 ? 'node.superhard' : 'node.hard') : 'node.' + state, S = K.M.skins[key];
    const n = K.el(parent, [cx - d / 2, cy - d / 2, d, d], 'node nshadow ' + state);
    K.skin(n, key); n._R = d / 2;
    // gloss sweep like the Play button, every 5 s; nodes go one after another from the bottom up
    const gl = K.el(n, [d * 0.04, d * 0.03, d * 0.92, d * 0.88], 'ngloss'); gl.style.pointerEvents = 'none';
    gl.style.setProperty('--gd', (-(4 - (num - 1) % 5) * 0.18).toFixed(2) + 's');
    const m = digitMetrics(), size = Math.round(d * NUM_H / m.cap), L = Math.round(size * 1.4);
    const faceCy = d / 2 - d * 0.05 * 0.5 - d * 0.01;       // optical centre of the lifted face (base shows below)
    const top = faceCy - L / 2;                               // K.text centres the digits themselves on the box centre
    const t = K.text(n, [0, top, d, L], String(num), size, WHITE, 'nnum');
    t._minf = 1; t.style.textShadow = `0 ${Math.max(2, d * 0.022).toFixed(1)}px 1px ${S.numShadow || 'rgba(0,0,0,.3)'}`;
    if (state !== 'done' && diff) {   // small ribbon under the disk: HARD / SUPER HARD
      const tag = diff > 1 ? 'SUPER HARD' : 'HARD', h = Math.round(d * 0.25), w = Math.round(K.textWidth(tag, h * 0.7) + h * 1.1);
      const b = K.el(n, [(d - w) / 2, d - h * 0.55, w, h], 'ntag ' + (diff > 1 ? 'superhard' : 'hard'));
      K.text(b, [0, 0, w, h], tag, Math.round(h * 0.7), WHITE);
    }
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
    // 5-node window: current level in the middle, but never below level 1 (at levels 1-2 the window starts at level 1,
    // so level 1 sits in the bottom slot and the map stays full)
    const base = Math.max(0, save.idx - 2);
    for (let k = 0; k < 5; k++) {
      const lvl = base + 4 - k, cy = Y(NODE_Y[k]);
      const state = lvl === save.idx ? 'current' : lvl < save.idx ? 'done' : 'future';
      const n = levelNode(H.nodes, state, lvl + 1, 540, cy, diffOf(levelName(lvl)));
      disks.push({ x: 540, y: cy, r: n._R });
      if (state === 'current') K.tap(n, () => startLevel(save.idx));
      else if (state === 'done') { /* finished levels are decoration only: no replay from the map */ }
      else K.tap(n, () => { shake(n); toast(`Finish level ${save.idx + 1} first`); });
    }
    H.disks = disks;
    // one continuous 18-unit gold cord: from the gap between the wallets, straight through every disk centre,
    // bowing gently between rims (x = cx + s*A*sin^2(pi t), A = min(38, 0.42 g)), ending behind the CTA centre
    const pts = [], sx = 540, startY = 28 + 50 + sfTop, endY = ctaTop + 82;   // 82 = centre of the raised face
    const span = (y0, y1, sign) => {
      const g = y1 - y0; if (g <= 0) return;
      const A = 0, n = 2;   // straight cord: no bow between nodes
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
    H.cord.innerHTML = P('#E2A40C', 30) + P('#FFC21A', 22) + P('#FFD75C', 12, 'transform="translate(-2.5 0)"') + P('#FFF0B8', 4, 'transform="translate(-5 0)" opacity=".95"');
    H.cordPts = pts;
    // non-flat material picked in the side list: the map cord uses the same strand material (golden yarn, etc.)
    const mat = Board.material, cv = H.cordCv;
    H.cord.style.display = mat === 'flat' ? '' : 'none'; cv.style.display = mat === 'flat' ? 'none' : '';
    if (mat !== 'flat') {
      const hgt = Math.ceil(UI.refH);
      if (cv.width !== 1080 || cv.height !== hgt) { cv.width = 1080; cv.height = hgt; cv.style.width = '1080px'; cv.style.height = hgt + 'px'; }
      const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height);
      // clip off the round start cap above the first point: the materials' dark outline / shade passes would show there
      x.save(); x.beginPath(); x.rect(0, pts[0][1], cv.width, cv.height); x.clip();
      Board.paintPath(x, pts, { LW: 30, color: [255, 194, 26], dark: [150, 95, 0], gold: true });   // precoloured gold yarn tile
      x.restore();
    }
  }
  function refreshHome() {
    tickLives();
    updLifePill();
    K.setText(H.ctaT, 'Play');
    H.dailyCheck.style.display = save.dailyDone === today ? '' : 'none';
    H.noAds.style.display = save.noAds ? 'none' : '';
    refreshCoins(); layoutHome();
  }

  // ---------- 02 Lives popup ----------
  // cap, cooldown and price come from the economy constants (MAX_LIVES, REGEN_MS, REFILL_COST); the content rebuilds when the
  // state changes (full / can refill / short of coins) and the timers tick every second.
  let livesTick = null;
  // then: what to do once a life was gained (from gameplay: retry that level). Without it the popup just closes (Home).
  function openLives(onClose, then) {
    tickLives();
    // "Refill lives": cream card with the big heart + count, "Next life in" and a timer pill; then two side-by-side
    // choices: Watch ad (+1 life, orange, AD tag) and Refill (to full, coins, green). Both dim while lives are full.
    const root = modal({ H: 820, title: 'Refill lives', onClose: () => { clearInterval(livesTick); onClose && onClose(); refreshHome(); } });
    const card = K.el(root, [66, 196, 708, 360], 'mcard');
    const heart = K.art(card, [254, 20, 200, 182], 'icon.heart', 'pop');
    const n = tx(heart, [20, 32, 160, 100], '', 74, WHITE); n.classList.add('hnum');
    const label = tx(card, [20, 206, 668, 60], '', 44, BROWN);
    const pill = K.el(card, [214, 270, 280, 72], 'timepill');
    const timer = K.text(pill, [0, 0, 280, 68], '', 40, WHITE);
    const add = l => {
      save.lives = Math.min(MAX_LIVES, save.lives + l); if (save.lives >= MAX_LIVES) save.lifeAt = 0; persist(); Sfx.play('Sound_Resurrection');
      clearInterval(livesTick); closeModal(); refreshHome();
      if (then) then();                                   // gameplay: straight back into the level
    };
    const ad = twoLineBtn(root, 237, 586, 'face.orange', 'Watch ad', ['+1 life'], () => { if (save.lives < MAX_LIVES) add(1); else toast('Lives are full'); });
    const tag = K.el(ad, [-24, -30, 92, 60], 'adtag'); K.text(tag, [0, 0, 92, 56], 'AD', 34, WHITE);
    const refill = twoLineBtn(root, 603, 586, 'face.green', 'Refill', [coin(), String(REFILL_COST)], () => {
      if (save.lives >= MAX_LIVES) return toast('Lives are full');
      if (save.coins < REFILL_COST) return openShop({ from: shop.classList.contains('on') || !cur ? 'home' : 'game', cost: REFILL_COST, reason: 'to refill lives', onClose: () => openLives(onClose, then) });
      if (spend(REFILL_COST)) add(MAX_LIVES);
    });
    const upd = () => {
      tickLives(); K.setText(n, String(save.lives));
      const full = save.lives >= MAX_LIVES;
      K.setText(label, full ? 'Lives are full' : 'Next life in');
      // full: no timer, so heart + label sit lower to stay centred in the card
      heart.style.top = (full ? 52 : 20) + 'px'; label.style.top = (full ? 238 : 206) + 'px';
      pill.style.display = full ? 'none' : '';
      K.setText(timer, '🕒 ' + fmtT(nextLifeMs()));
      ad.classList.toggle('dim', full); refill.classList.toggle('dim', full);
      updLifePill();
    };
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
  S.wallet = pill(S.header, [62, 24, 300, 84], null, 'coin', { icon: [16, 14, 56, 56], value: [86, 10, 124, 64], plus: [218, 11, 62, 62], size: 42 },
    () => S.view.scrollTo({ top: COINS_Y, behavior: 'smooth' }));
  tx(S.header, [390, 16, 372, 96], 'SHOP', 66, WHITE);
  { const x = K.art(S.header, [990, 18, 96, 96], 'button.close'); K.art(x, [22, 22, 52, 52], 'glyph.close'); K.tap(x, () => closeShop(), { hit: 132 }); }
  // rows stretch with the viewport: rowH = clamp((V - 694) / 3, 410, 530); 694 = GRID_Y (20 + 558 banner + 24) + 2*22 + 48
  const BANNER_Y = 20, BANNER_H = 1020 * 376 / 687, GRID_Y = Math.round(BANNER_Y + BANNER_H + 24), COINS_Y = GRID_Y - 4;
  function buildShopContent() {
    if (!S.packBoxes || !ADF) return;   // the Ad-Free layout is still loading: a resize during boot must not build half a shop
    const V = parseFloat(S.view.style.height) || 1540, rowH = Math.max(410, Math.min(530, (V - GRID_Y - 124) / 3));
    const short = shopShort(), pick = short > 0 ? coverPack(short) : null, key = Math.round(rowH) + ':' + save.noAds + ':' + (pick ? pick.id : '');
    if (S.builtFor === key) return;
    S.builtFor = key;
    const keep = S.view.scrollTop;
    S.content.innerHTML = '';
    S.content.style.height = (GRID_Y + 124 + 3 * rowH) + 'px';   // 80 below the last row: it scrolls fully clear of the raised tab
    K.el(S.content, [-40, 0, 1160, 260]).style.background = 'linear-gradient(#46CDCD,#5ED3D0)'; // turquoise behind the top of the offer
    // ---- Ad-Free Deal banner: PNG layers from assets/art/AdFree/01_Shop_Banner (687 x 376 canvas, one uniform scale) ----
    S.deal = adfBanner(S.content, [30, BANNER_Y, 1020]);
    // ---- six coin packs: 30 side margins, 20 column gap, 500-wide cards, 22 row gaps ----
    PACKS.forEach((p, i) => {
      const y = GRID_Y + (i >> 1) * (rowH + 22);
      const card = K.art(S.content, [i % 2 ? 550 : 30, y, 500, rowH], 'shop.card', 'dsh'); card.dataset.pack = p.id;
      if (pick && pick.id === p.id) {                         // lowest-priced standalone pack that covers the shortfall
        card.classList.add('covers');
        const tag = K.el(card, [130, -20, 240, 52], 'covertag'); K.text(tag, [0, 0, 240, 52], 'Covers it', 32, WHITE);
      }
      // illustration: area starts 6% down, 42% of the card high, max 58% wide; scaled by the art's opaque bounds
      const b = S.packBoxes[p.n], aw = 290, ah = rowH * 0.42, at = rowH * 0.06;
      const bw = (b.x1 - b.x0) * b.nw, bh = (b.y1 - b.y0) * b.nh, k = Math.min(aw / bw, ah / bh);
      const w = b.nw * k, h = b.nh * k;
      K.art(card, [250 - ((b.x0 + b.x1) / 2) * w, at + ah / 2 - ((b.y0 + b.y1) / 2) * h, w, h], 'pack.' + p.n);
      tx(card, [0, rowH * 0.58 - 30, 500, 60], String(p.n), 52, NAVY);
      const f = K.art(card, [98, rowH - 26 - 94, 304, 94], 'shop.priceFace');
      tx(f, [20, 4, 264, 82], p.price, 46, WHITE);   // digits on the raised face, a touch below its geometric top half
      K.tap(f, () => buyPack(p), { hit: 132 }); f.dataset.pack = p.id;
    });
    S.view.scrollTop = keep;
  }
  S.view._onLayout = () => {
    if (S.noNav) S.view.style.height = (UI.refH - parseFloat(S.view.style.top) - (UI.safe?.bottom || 0)) + 'px';
    buildShopContent();
  };
  let shopCtx = null;
  // shortfall shown when the Shop was opened for a specific purchase (revive, booster, refill)
  const shopShort = () => shopCtx && shopCtx.cost ? Math.max(0, shopCtx.cost - save.coins) : 0;
  const coverPack = need => PACKS.filter(p => p.n >= need).sort((a, b) => usd(a) - usd(b))[0] || PACKS[PACKS.length - 1];
  S.needBar = K.place(K.mk('u needbar', shop.col), [170, 148, 740, 76], 'top'); S.needT = tx(S.needBar, [16, 0, 668, 76], '', 38, WHITE);
  function refreshShop() {
    buildShopContent(); S.deal && S.deal.setOwned(save.noAds); refreshCoins();
    const short = shopShort();
    S.needBar.style.display = short > 0 ? '' : 'none';
    if (short > 0) K.setText(S.needT, `Need ${short} more coin${short === 1 ? '' : 's'}${shopCtx.reason ? ' ' + shopCtx.reason : ''}`);
  }
  // from: 'home' (with navigation) | 'game' (overlay without navigation; closing returns to the same board)
  function openShop(ctx) {
    shopCtx = ctx; closeModal(); S.builtFor = null;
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
    if (history.state?.lt === 'shop') { S.ignorePop = true; history.back(); }   // keep history in step; this popstate must not close the popup we reopen next
    const ctx = shopCtx; shopCtx = null;
    if (ctx && ctx.from === 'game') { freeze(false); ctx.onClose && ctx.onClose(); }   // back to the paused board / originating popup
    else { refreshHome(); ctx && ctx.onClose && ctx.onClose(); }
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
    K.el(slot, [0, -30, w, 194], 'nface');                    // square teal block, drawn in CSS: no rounded corners showing gaps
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
  addEventListener('popstate', () => {
    if (S.ignorePop) { S.ignorePop = false; return; }
    if (modalNow) closeModal(); if (shop.classList.contains('on')) closeShop(); syncNav();
  });

  // ---------- 05 coin purchase ----------
  // title, art, price and award all come from the same catalog entry (p.id); the balance preview is computed from the wallet
  function buyPack(p) {
    const root = modal({ H: 900, title: `${fmtN(p.n)} Coins` });
    K.art(root, [278, 170, 284, 200], 'pack.' + p.n);
    rowItems(root, [60, 400, 720, 70], ['Balance:', coin(50), `${fmtN(save.coins)} → ${fmtN(save.coins + p.n)}`], 44);
    tx(root, [54, 500, 732, 60], STORE.real ? '' : 'Demo build: no real payment', 36, BROWN);
    let paid = false;
    cta(root, 640, 400, 112, [`Buy · ${p.price}`], { once: true, onTap: () => {
      if (paid) return; paid = true;                          // credited exactly once, however fast the button is tapped
      closeModal(); save.coins += p.n; persist(); flyCoins(p.n); Sfx.play('Sound_Unlock');
      if (shopCtx && shopCtx.cost) {                          // opened for a purchase: refresh the shortfall, go back once covered
        refreshShop(); if (shopShort() <= 0) setTimeout(closeShop, 800);
      }
    } });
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
    if (OFFER.once) { const tag = K.el(P.inner, [232, -8, 222, 40], 'oncetag'); K.text(tag, [0, 0, 222, 40], 'One-time offer', 24, WHITE, 'adft'); }
    const owned = K.el(P.inner, [411, 251, 244, 84], 'owned'); K.text(owned, [0, 0, 244, 80], 'Owned', 44, WHITE, 'adft');
    P.setOwned = on => { btn.style.display = on ? 'none' : ''; owned.style.display = on ? '' : 'none'; };
    P.setOwned(save.noAds);
    return P;
  }
  let dealPaid = false;  // in-flight guard: the bundle is granted once, however fast the button is tapped
  function buyDeal(opts = {}) {
    if (save.noAds && OFFER.noAds) { toast('Ads are already removed'); opts.onClose && opts.onClose(); return; }   // already owned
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
      '20': { s: STORE.real ? 'Restore purchases' : 'Demo build: no real payment', size: 34, color: '#7A5A45', r: [100, 666, 548, 52] },
      '22': { s: OFFER.price, size: 64, color: WHITE, shadow: SH_GREEN, r: [240, 760, 260, 74] },
    }, { '05': '04', '22': '21' });
    const close = () => { closeModal(); S.view.scrollTop = keep; opts.onClose && opts.onClose(); };   // nothing changes; the list stays where it was
    if (STORE.real) K.tap(P['20'], () => restoreAdFree().then(close));
    K.tap(P['04'], close);
    K.tap(P['21'], () => {
      if (dealPaid) return; dealPaid = true;
      grantDeal(); close();
      setTimeout(() => { dealPaid = false; }, 600);
    }, { once: true });
    return P;
  }
  // Restore: re-applies the permanent ad-removal entitlement only. Bonus coins and boosters are never awarded again.
  async function restoreAdFree() {
    if (!STORE.real || !STORE.restore) { toast('Restore needs the store backend'); return; }
    const owned = await STORE.restore(OFFER.id);
    if (owned) { save.noAds = true; persist(); refreshShop(); refreshHome(); toast('Ads removed ✓ (restored)'); } else toast('No purchase to restore');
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
  // board backdrop per strand material (dev preview): knitted fabric for yarn, linen for buttons, cream art for flat
  const matBg = document.createElement('div'); matBg.className = 'matbg'; stageBg.after(matBg);
  const syncMatBg = () => { const c = Board.bgCss; matBg.style.display = c ? '' : 'none'; if (c) matBg.style.background = c; };
  syncMatBg(); addEventListener('lt-material', syncMatBg);
  const game = K.screen('game', null, 20);
  const G = {};
  G.wallet = pill(game.col, K.rectOf('game.wallet'), 'top', 'coin', { icon: [-52, -11, 110, 110], value: [64, 12, 124, 64], plus: [188, 12, 64, 64], size: 42 },
    () => openShop({ from: 'game', scroll: COINS_Y }));
  G.level = K.put('game.level', game.col); G.levelT = tx(G.level, [16, 12, 312, 64], '', 42);   // same size, box and centre line as the wallet value
  G.set = K.put('game.settings', game.col); K.art(G.set, [22, 22, 54, 54], 'glyph.gear'); K.tap(G.set, () => openSettings(), { hit: 132 });
  G.hearts = [440, 540, 640].map(cx => { const h = K.place(K.mk('u heart', game.col), [cx - 40, 184, 80, 76], 'top'); K.skin(h, 'icon.heart'); return h; });
  G.track = K.put('game.track', game.col);
  G.clip = K.put('game.fill', game.col, { skin: null, cls: 'clip' });
  G.fill = K.art(G.clip, [0, 0, 952, 44], 'progress.fill');   // the fill gets the progress width; px-sized stripes never stretch
  G.tip = K.art(G.track, [0, -6, 56, 56], 'pbar.ball');      // yarn style only: the yarn ball rolling at the tip
  G.prog = 0; G.clip._onLayout = () => setProgress(G.prog);
  // progress bar style (dev option): 'normal' = candy stripes, 'yarn' = theme rope + rolling yarn ball, 'rope' = user's pink rope + ball
  let pbarStyle = 'normal';
  if (Board.DEV) try { pbarStyle = localStorage.getItem('lt_pbar') || 'normal'; } catch (e) { }
  function applyPbar() {
    const y = pbarStyle !== 'normal';
    K.skin(G.track, y ? 'progress.track.yarn' : 'progress.track'); K.skin(G.fill, { yarn: 'progress.fill.yarn', rope: 'progress.fill.rope' }[pbarStyle] || 'progress.fill');
    setProgress(G.prog);
  }
  // difficulty tag hanging under the level pill, and the opening banner (both hidden on Normal levels)
  G.diffTag = K.place(K.mk('u difftag', game.col), [425, 112, 230, 54], 'top'); G.diffTagT = tx(G.diffTag, [0, 2, 230, 50], '', 32, WHITE);
  G.diffIntro = K.place(K.mk('u diffintro', game.col), [140, 700, 800, 250], 'top');
  G.diffIntroT = tx(G.diffIntro, [0, 40, 800, 100], '', 70, WHITE); G.diffIntroS = tx(G.diffIntro, [0, 150, 800, 60], '', 38, WHITE);
  G.prompt = K.put('game.cutPrompt', game.col, { cls: 'prompt' }); G.promptT = tx(G.prompt, [0, 0, 660, 70], '', 38, C.coral);
  G.cutBar = K.put('game.cutBar', game.col, { cls: 'prompt cutbar' });               // Cut mode: right above the booster row
  rowItems(G.cutBar, [20, 4, 740, 76], [{ skin: 'icon.cut', w: 58, h: 58 }, 'Tap a rope to cut'], 42, C.coral);
  G.view = K.put('game.board', game.col); G.view._onLayout = () => layoutBoard();
  function booster(slotName, key, icon, label) {
    const root = K.put(slotName, game.col, { cls: 'fshadow' });
    K.mk('selring', root); // 5-unit coral outline just outside the face, behind the badge
    K.art(root, K.rectOf('booster.icon'), icon);
    const lab = tx(root, K.rectOf('booster.label'), label, 38); lab._minf = 0.6;
    const badge = K.art(root, K.rectOf('booster.badge'), 'badge');
    const n = tx(badge, [0, -2, 60, 60], '', 32, WHITE);
    K.tap(root, () => useBooster(key));
    return { root, n, lab, badge };
  }
  G.hint = booster('game.hint', 'hint', 'icon.hint', 'Hint');
  G.cut = booster('game.cut', 'cut', 'icon.cut', 'Cut');

  // ---------- tip banner: two-line guidance under the progress bar (level 1-2 tutorial, Cut mode) ----------
  const TIPS = {
    tut1: 'Tap a ball at either end: it travels\nalong its strand and leaves the board.',
    tut2: 'A ball in the way stops a strand.\nFree the outer strands first!',
    ice: 'Frozen strands can\'t move. Every other strand\nyou clear cracks the ice - 3 cracks and it melts!',
    lock: 'A locked strand opens with its key.\nClear the strand carrying the key first!',
    arrow: 'Arrow strands go one way only.\nTap the end behind the arrows!',
    bomb: 'Every move counts the bomb down.\nClear its strand before it hits 0!',
    chain: 'Chained strands leave together.\nFree a path for both, then tap one!',
    cut: 'Choose any strand to cut,\neven one hidden underneath.',
  };
  G.tipBar = K.place(K.mk('u tipbar', game.col), [80, 330, 920, 150], 'top');
  G.tipT = tx(G.tipBar, [24, 21, 872, 108], '', 44, NAVY, 'multi'); G.tipT.style.lineHeight = '54px';
  function showTip(kind) {
    if (G.tipBar._kind === kind) return;
    G.tipBar._kind = kind; K.setText(G.tipT, TIPS[kind]);
    G.tipBar.classList.remove('on'); void G.tipBar.offsetWidth; G.tipBar.classList.add('on');
  }
  function hideTip(kind) { if (!kind || G.tipBar._kind === kind) { G.tipBar.classList.remove('on'); G.tipBar._kind = null; } }

  // ---------- booster unlocks: Hint at level 4, Cut at level 7 ----------
  // Before its level a booster shows greyed out with 'Lv N'. Reaching that level the first time opens an unlock popup that
  // hands out 2 of it, then a spotlight on the button asks the player to try it. Saves already past the level count as unlocked.
  const UNLOCK = { hint: 3, cut: 6 };   // 0-based level index
  const UNLOCK_GIFT = 2;
  const BINFO = {
    hint: { name: 'Hint', skin: 'icon.hint', desc: 'Lights up a strand\nthat is free to go.', coach: ['Stuck? Tap ', 'Hint', ' to find a free strand'] },
    cut: { name: 'Cut', skin: 'icon.cut', desc: 'Removes any strand you choose,\neven one hidden underneath.', coach: ['Tap ', 'Cut', ', then choose a strand to remove'] },
  };
  const unlocked = k => !!(save.unlocked && save.unlocked[k]) || save.idx > UNLOCK[k];
  function openUnlock(key) {
    const B = BINFO[key]; freeze(true);
    const root = modal({ H: 920, title: 'Booster unlocked!', wide: true, closable: false });
    const rays = K.mk('rays', root); root.insertBefore(rays, root.children[1]);   // behind the ribbon, above the panel body
    const tile = K.faceAt(root, 420, 180, 250, 250, 'face.cream', 56); tile.classList.add('fshadow', 'pop');
    K.art(tile, [45, 40, 160, 160], B.skin);
    const n = tx(root, [520, 360, 150, 90], '×' + UNLOCK_GIFT, 70, '#3E9B2F'); n.classList.add('gift');
    tx(root, [62, 468, 716, 66], B.name, 54);
    const d = tx(root, [62, 540, 716, 110], B.desc, 38, BROWN, 'multi'); d.style.lineHeight = '50px';
    cta(root, 700, 400, 112, ['Collect'], { once: true, onTap: () => {
      save.unlocked = Object.assign({}, save.unlocked, { [key]: true });
      if (key === 'hint') save.hints += UNLOCK_GIFT; else save.cuts += UNLOCK_GIFT;
      persist(); closeModal(); updateBoosters(); Sfx.play('Sound_Unlock');
      bump((key === 'hint' ? G.hint : G.cut).root);
      setTimeout(() => coach(key), 380);
    } });
  }
  // New blocker popup (first visit of the intro level): our popup frame, NO close X, blocker name on the ribbon, a cream card
  // with gold rays + the blocker picture, one line on how it works, green 'Got it'. Picture: assets/art/Blockers/Intro_<Kind>.png
  // (see docs/Blocker-Art-Prompts.md); until that file exists the in-game sprites are laid out instead.
  const NEWBLK = {
    ice: { title: 'Frozen Strand', img: 'Intro_Ice', desc: 'Clear other strands to crack the ice.\n3 cracks and it melts!' },
    lock: { title: 'Lock & Key', img: 'Intro_Lock', desc: 'Clear the strand with the key\nto open the lock!' },
    // img: null until the Intro_<Kind>.png art lands (then set it, e.g. 'Intro_Arrow'); meanwhile Board.introPic draws it
    arrow: { title: 'One-Way Strand', img: null, desc: 'This strand only moves the way\nits arrows point!' },
    bomb: { title: 'Bomb', img: null, desc: 'Each move counts the bomb down.\nClear its strand before it hits 0!' },
    chain: { title: 'Chained Strands', img: null, desc: 'Chained strands move together.\nBoth need a clear path!' },
  };
  function openNewBlocker(kind, then) {
    const B = NEWBLK[kind]; if (!B) return then && then();
    freeze(true);
    const root = modal({ H: 900, title: B.title, wide: true, closable: false });
    const card = K.el(root, [66, 196, 708, 470], 'mcard'); card.style.overflow = 'hidden';
    const rays = K.mk('rays', card); Object.assign(rays.style, { left: '54px', top: '-120px', width: '600px', height: '600px' });
    const pic = K.el(card, [54, 20, 600, 300], 'blkpic');
    const art = f => `url(assets/art/Blockers/${f}.png)`;
    const lay = (r, f, extra) => { const e = K.el(pic, r, 'blkpic'); Object.assign(e.style, { backgroundImage: art(f), backgroundSize: '100% 100%' }, extra || {}); return e; };
    const probe = new Image();
    probe.onload = () => Object.assign(pic.style, { backgroundImage: art(B.img), backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' });
    probe.onerror = () => {   // fallback: the gameplay sprites
      if (kind === 'ice') { lay([20, 95, 560, 140], 'Ice_Strip_3'); lay([-10, 75, 180, 180], 'Ice_Cap_3'); lay([430, 75, 180, 180], 'Ice_Cap_3'); }
      else { lay([40, 60, 260, 260], 'Lock_Shackle'); lay([40, 60, 260, 260], 'Lock_Body', { filter: 'sepia(1) hue-rotate(60deg) saturate(2.2) brightness(.85)' });
             lay([310, 130, 280, 140], 'Key', { filter: 'sepia(1) hue-rotate(60deg) saturate(2.2) brightness(.85)', transform: 'rotate(-18deg)' }); }
    };
    if (B.img) probe.src = 'assets/art/Blockers/' + B.img + '.png';
    else { const c = document.createElement('canvas'); c.width = 1200; c.height = 600; Object.assign(c.style, { width: '100%', height: '100%', display: 'block' }); pic.append(c); Board.introPic(kind, c); }
    pic.classList.add('pop');
    const d = tx(card, [30, 340, 648, 110], B.desc, 40, BROWN, 'multi'); d.style.lineHeight = '52px';
    cta(root, 712, 400, 120, ['Got it'], { once: true, onTap: () => {
      save.tut = Object.assign({}, save.tut, { ['blkpop_' + kind]: true }); persist();
      closeModal(); freeze(false); Sfx.play('Sound_ClickButton'); then && then();
    } });
  }
  // spotlight: dark scrim with a round hole over the booster, a speech bubble and a tapping hand. Only the hole takes the tap;
  // it closes the spotlight and uses the booster for real.
  function coach(key) {
    if (!cur || cur.ended) return freeze(false);
    const btn = (key === 'hint' ? G.hint : G.cut).root, B = BINFO[key];
    const bx = parseFloat(btn.style.left), by = parseFloat(btn.style.top), bw = parseFloat(btn.style.width), bh = parseFloat(btn.style.height);
    const ox = UI.colX, cx = ox + bx + bw / 2, cy = by + bh / 2, R = 128;
    const layer = K.mk('coach', game.col);
    Object.assign(layer.style, { left: -ox + 'px', top: '0px', width: UI.refW + 'px', height: UI.refH + 'px',
      background: `radial-gradient(circle at ${cx}px ${cy}px, rgba(40,24,18,0) ${R}px, rgba(40,24,18,.6) ${R + 2}px)` });
    const hole = K.mk('hole', layer); Object.assign(hole.style, { left: cx - R + 'px', top: cy - R + 'px', width: 2 * R + 'px', height: 2 * R + 'px' });
    const tip = K.mk('coachtip', layer); Object.assign(tip.style, { left: ox + 90 + 'px', top: cy - R - 190 + 'px', width: '900px' });
    tip.append(B.coach[0]); const w = document.createElement('b'); w.textContent = B.coach[1]; tip.append(w, B.coach[2]);
    const hand = K.mk('coachhand', layer); Object.assign(hand.style, { left: cx - 20 + 'px', top: cy - 6 + 'px' });
    layer.addEventListener('pointerdown', e => {
      e.stopPropagation();
      const r = layer.getBoundingClientRect(), x = (e.clientX - r.left) / UI.scale, y = (e.clientY - r.top) / UI.scale;
      if (Math.hypot(x - cx, y - cy) > R) { bump(tip); return; }
      layer.remove(); freeze(false); useBooster(key);
    });
  }

  function setProgress(p) {   // the fill itself gets the width: its rounded end, gloss and bottom shade follow the tip; stripes are px-sized so they never stretch
    G.prog = p; const w = p > 0 ? Math.max(44, 952 * p) : 0;   // fill = whole track (952 x 44), no inset
    G.clip.style.width = '952px'; G.fill.style.width = w + 'px'; G.fill.style.display = w ? '' : 'none';
    G.tip.style.display = 'none';   // no yarn ball at the tip: every style shows the rope / fill only
  }
  applyPbar();
  // heart style (dev option): 'default' = glossy red, 'auto' = follows the strand theme picked in the dev panel, or one theme's
  // pair from assets/art/Gameplay/Hearts (<theme>_full / <theme>_empty). Swaps the 'icon.heart' skins, so every heart follows.
  const HEART_THEMES = ['yarn', 'button', 'ropebtn', 'ropeyarn', 'starknit', 'buttons', 'cozy'];
  let heartStyle = 'default';
  if (Board.DEV) try { heartStyle = localStorage.getItem('lt_heart') || 'default'; } catch (e) { }
  function applyHearts() {
    const t = heartStyle === 'auto' ? (HEART_THEMES.includes(Board.material) ? Board.material : null) : HEART_THEMES.includes(heartStyle) ? heartStyle : null;
    K.setSprite('icon.heart', t ? `Gameplay/Hearts/${t}_full` : 'Gameplay/Top_Heart_Full');
    K.setSprite('icon.heartEmpty', t ? `Gameplay/Hearts/${t}_empty` : 'Gameplay/Top_Heart_Empty');
    // Quit?/Retry? broken heart: <theme>_broken when that art exists, else the plain Heart_Broken (which itself falls back to 💔)
    K.setSprite('icon.heartBroken', 'Gameplay/Hearts/Heart_Broken');
    if (t) { const im = new Image(), want = t; im.onload = () => { if (want === curHeartTheme()) K.setSprite('icon.heartBroken', `Gameplay/Hearts/${t}_broken`); }; im.src = `assets/art/Gameplay/Hearts/${t}_broken.png`; }
  }
  function curHeartTheme() { return heartStyle === 'auto' ? (HEART_THEMES.includes(Board.material) ? Board.material : null) : HEART_THEMES.includes(heartStyle) ? heartStyle : null; }
  applyHearts(); addEventListener('lt-material', () => { if (heartStyle === 'auto') applyHearts(); });
  function updateBoosters() {
    K.setText(G.hint.n, save.hints > 0 ? String(save.hints) : '+');
    K.setText(G.cut.n, save.cuts > 0 ? String(save.cuts) : '+');
    const cutting = Board.cutMode;
    for (const [key, B] of [['hint', G.hint], ['cut', G.cut]]) {   // locked: greyed icon, 'Lv N' label, no badge
      const lock = !unlocked(key);
      B.root.classList.toggle('locked', lock);
      B.badge.style.display = lock || (key === 'cut' && cutting) ? 'none' : '';
      K.setText(B.lab, lock ? `Lv ${UNLOCK[key] + 1}` : key === 'cut' && cutting ? 'Cancel cut' : BINFO[key].name);
    }
    G.cut.root.classList.toggle('active', cutting);
    G.hint.root.classList.toggle('dim', cutting);              // no mode switch can consume another booster while cutting
    if (cutting) showTip('cut'); else hideTip('cut');          // the Cut instructions sit in the tip banner under the progress bar
  }
  function showPrompt(text, color, ms) {   // ms = 0: stays until hidePrompt()
    K.setText(G.promptT, text); G.promptT.style.color = color || NAVY;
    G.prompt.classList.remove('on'); void G.prompt.offsetWidth; G.prompt.classList.add('on');
    clearTimeout(showPrompt.t); if (ms) showPrompt.t = setTimeout(hidePrompt, ms);
  }
  function hidePrompt() { G.prompt.classList.remove('on'); }
  // Hard / Super Hard: a banner drops over the board for a moment as the level opens (the HUD tag under LEVEL N stays)
  function showDiffIntro(d) {
    const b = G.diffIntro; b.className = 'u diffintro ' + (d > 1 ? 'superhard' : 'hard');
    K.setText(G.diffIntroT, DIFF[d][0].toUpperCase() + ' LEVEL');
    K.setText(G.diffIntroS, d > 1 ? 'The toughest knots. Take your time!' : 'More strands, more blockers!');
    void b.offsetWidth; b.classList.add('on');
    clearTimeout(showDiffIntro.t); showDiffIntro.t = setTimeout(() => b.classList.remove('on'), 1900);
    Sfx.play('Sound_ClickButton', { vol: 0.5 });
  }
  function setHearts(n, lost) {
    G.hearts.forEach((h, i) => {
      const was = h._on !== false, on = i < n; h._on = on;
      if (h._skin !== (on ? 'icon.heart' : 'icon.heartEmpty')) K.skin(h, on ? 'icon.heart' : 'icon.heartEmpty');
      if (lost && was && !on) { h.classList.remove('lost'); void h.offsetWidth; h.classList.add('lost'); }
    });
  }
  function useBooster(key) {
    if (!cur || cur.ended) return;
    if (!unlocked(key)) { toast(`${BINFO[key].name} unlocks at level ${UNLOCK[key] + 1}`); return; }
    const stock = key === 'hint' ? save.hints : save.cuts;
    if (key === 'hint' && Board.hintActive && !Board.cutMode) { Board.focusHint(); return; }   // hint on screen: bring it back into view, never a buy popup
    if (stock <= 0) return buyBooster(key);
    if (Board.frozen) return;
    if (key === 'hint') {
      if (Board.cutMode) return toast('Cancel the cut first');   // Hint is disabled while choosing a rope
      if (Board.hintActive) Board.focusHint();             // hint already showing: just bring it back into view, no charge
      else if (Board.showHint()) { save.hints--; persist(); }
      else if (Board.keyFlying) return;                    // the lock is about to open: no 'try Cut', no charge   // showHint also glides the camera onto the hinted strand
      else toast('No free move - try Cut!');
    } else { Board.cutMode = !Board.cutMode; if (Board.cutMode && Board.hintActive) Board.focusHint(); }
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
    const title = tx(root, [146, 8, 716, 150], 'Settings', 86, WHITE); title.style.textShadow = '0 6px 0 #0B2A72';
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
    // Ads row: an honest action row ('Remove Ads ›' opens the offer) or, once owned, a static status
    const row = K.art(root, [90, 534, 828, 192], 'row.ads');
    K.art(row, [34, 31, 130, 130], 'icon.tvNoAds');
    if (save.noAds) {
      const st = tx(row, [186, 0, 600, 192], 'Ads removed ✓', 58, '#2E7D32'); st.style.textAlign = 'left';
    } else {
      const al = tx(row, [186, 0, 520, 192], 'Remove Ads', 62, '#8A4A0A'); al.style.textAlign = 'left';
      tx(row, [700, 0, 100, 184], '›', 110, '#8A4A0A');
      row.setAttribute('role', 'button');
      K.tap(row, () => buyDeal({ onClose: () => { openSettings(); } }));
    }
    // Restart / Quit: same 242 x 62 px (726 x 186), aligned edges, 12 px gap (36)
    const rs = K.art(root, [141, 786, 726, 186], 'set.green', 'fshadow'); rs._r = 52; K.skin(rs, 'set.green');
    const rl = rowItems(rs, [24, 0, 678, 170], [{ skin: 'icon.restart', w: 104, h: 104 }, 'Restart'], 72, WHITE, 24);
    rl[1].style.textShadow = '0 5px 0 rgba(20,90,10,.45)';
    rs.setAttribute('role', 'button');
    // leaving a board mid-attempt costs one life (once per attempt: a board that already took its life costs nothing more)
    // Daily: no confirm and no life cost - Restart / Quit act at once
    K.tap(rs, () => cur && cur.kind === 'daily' ? restartCur() : loseLifeBox({ title: 'Retry?', ok: 'Retry', onOk: () => {
      payLife();
      if (save.lives > 0) restartCur(); else { const { idx, kind } = cur; goHome(); openLives(null, () => startLevel(idx, kind)); }
    } }));
    const qt = K.art(root, [141, 1008, 726, 186], 'set.coral', 'fshadow'); qt._r = 52; K.skin(qt, 'set.coral');
    const ql = tx(qt, [24, 0, 678, 170], 'Quit', 72, WHITE); ql.style.textShadow = '0 5px 0 rgba(120,20,15,.45)';
    qt.setAttribute('role', 'button');
    K.tap(qt, () => cur && cur.kind === 'daily' ? goHome() : loseLifeBox({ title: 'Quit?', ok: 'Quit', onOk: () => { payLife(); goHome(); } }));
  }
  function payLife() { if (cur && !cur.lifeLost) { cur.lifeLost = true; loseLife(); } }
  // Retry? / Quit? -> (button) -> Are you sure? -> (button) -> do it. Both steps show the same card (broken heart, '-1',
  // 'You will lose 1 life!') and one centred coral button; X on either goes straight back to the game.
  function loseLifeBox({ title, ok, onOk, sure = false }) {
    const back = () => freeze(false);   // Settings froze the board; closing here resumes play
    // card 20 below the ribbon; heart + line centred in it (equal space above and below); button 36 under the card
    const root = modal({ H: 740, title: sure ? 'Are you sure?' : title, onClose: back });
    const card = K.el(root, [66, 196, 708, 320], 'mcard');
    const costs = !(cur && cur.lifeLost);
    K.art(card, costs ? [234, 2, 240, 240] : [254, 40, 200, 182], costs ? 'icon.heartBroken' : 'icon.heart', 'pop');   // broken art is a padded 1024 square
    if (costs) { const m = tx(card, [418, 126, 130, 96], '-1', 84, '#D42A4A'); m.classList.add('minus'); }
    tx(card, [20, 222, 668, 64], costs ? 'You will lose 1 life!' : 'No extra life is used.', 46, BROWN);
    popBtn(root, 552, ok, () => sure ? (closeModal(), onOk()) : loseLifeBox({ title, ok, onOk, sure: true }));
  }
  // one centred coral action button for the Quit / Retry popups
  function popBtn(root, y, label, fn) {
    const f = K.faceAt(root, 420, y, 400, 116, 'face.coral', 26); f.classList.add('fshadow');
    rowItems(f, [16, 0, 368, 110], [label], 48, WHITE);
    K.tap(f, fn, { once: true }); return f;
  }
  // small confirmation used before any action that discards progress; Cancel / X go back to the paused board's dialog
  function confirmBox({ title, lines, ok, okSkin = 'face.green', onOk, onCancel }) {
    const root = modal({ H: 760, title, onClose: onCancel });
    lines.forEach((l, i) => tx(root, [60, 200 + i * 62, 720, 60], l, 42, i === lines.length - 1 ? BROWN : NAVY));
    cta(root, 440, 340, 112, [ok], { skin: okSkin, once: true, onTap: () => { closeModal(); onOk(); } });
    cta(root, 586, 300, 104, ['Cancel'], { skin: 'face.cream', onTap: () => { closeModal(); onCancel && onCancel(); } });
  }

  // ---------- 10 Buy booster ----------
  // item, quantity and effect from BOOST; affordable -> one primary 'Buy 3 Hints · 150' + X, short -> shortfall + 'Get coins'.
  // Buying only adds inventory; using it is left to the player.
  // Layout like Refill lives: cream card (white icon tile + what it does), then two choices side by side:
  // orange 'Watch video / +1' (AD tag) and green 'Pack of 3 / coin price' (short on coins -> shop, then back here).
  function buyBooster(key) {
    const B = BOOST[key], I = BINFO[key];
    freeze(true);
    const root = modal({ H: 820, title: `Extra ${B.name}s`, onClose: () => freeze(false) });
    const card = K.el(root, [66, 196, 708, 360], 'mcard');
    const tile = K.el(card, [254, 30, 200, 200], 'itile');
    K.art(tile, [30, 30, 140, 140], B.skin);
    const d = tx(card, [30, 244, 648, 104], I.desc, 40, BROWN, 'multi'); d.style.lineHeight = '50px';
    let done = false;
    const give = n => {
      if (done) return; done = true;
      if (key === 'hint') save.hints += n; else save.cuts += n;
      persist(); closeModal(); freeze(false); updateBoosters(); Sfx.play('Sound_Unlock');
    };
    const ad = twoLineBtn(root, 237, 586, 'face.orange', 'Watch video', ['+1'], () => give(1));
    const tag = K.el(ad, [-24, -30, 92, 60], 'adtag'); K.text(tag, [0, 0, 92, 56], 'AD', 34, WHITE);
    twoLineBtn(root, 603, 586, 'face.green', `Pack of ${B.n}`, [coin(), String(B.cost)], () => {
      if (save.coins < B.cost) return openShop({ from: 'game', cost: B.cost, reason: `for ${B.n} ${B.name}s`, onClose: () => buyBooster(key) });
      if (!done && spend(B.cost)) give(B.n);
    });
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
    if (!opts.restart && save.lives <= 0) return openLives(null, () => startLevel(idx, kind, opts));   // once a life is back, go straight into the level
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
    G.diffTag.className = 'u difftag' + (d && kind !== 'daily' ? ' on ' + (d > 1 ? 'superhard' : 'hard') : '');
    K.setText(G.diffTagT, d ? DIFF[d][0].toUpperCase() : '');
    setHearts(3); setProgress(0); hidePrompt(); hideTip();
    layoutBoard();
    const tutSeen = L.tut && save.tut && save.tut[L.tut.type];   // tutorial completion is remembered
    Board.load(L, { hearts: 3, tutorial: !tutSeen, keyCue: !(save.tut && save.tut.blkwin_lock) });   // L21 hand until the lock intro is won once
    updateBoosters();
    Sfx.play('Sound_level');
    if (L.tut && !tutSeen) {
      if (L.tut.type === 1 || L.tut.type === 2) showTip('tut' + L.tut.type);   // stays until the first successful move
      else if (L.tut.type === 3) showPrompt('Pinch or double-tap to zoom', NAVY, 2800);
      cur.tutType = L.tut.type;
    } else if (d) showDiffIntro(d);
    // blocker introduction (level 11 ice, level 21 lock): the tip stays until the first ice melts / the first lock opens
    cur.blkTip = L.blkIntro && !(save.tut && save.tut['blk_' + L.blkIntro]) ? L.blkIntro : null;
    if (L.blkIntro && !(save.tut && save.tut['blkpop_' + L.blkIntro])) {   // first time: the New blocker popup, then the tip
      const c = cur, k = L.blkIntro; setTimeout(() => { if (cur === c && !c.ended) openNewBlocker(k, () => { if (cur === c && c.blkTip) showTip(c.blkTip); }); }, 900);
    } else if (cur.blkTip) { const c = cur; setTimeout(() => { if (cur === c && c.blkTip) showTip(c.blkTip); }, d ? 1700 : 600); }
    // first visit of an unlock level: the popup opens once the board has drawn in
    const gift = kind === 'main' ? Object.keys(UNLOCK).find(k => UNLOCK[k] === idx && !unlocked(k)) : null;
    if (gift) { const c = cur; setTimeout(() => { if (cur === c && !c.ended && !modalOpen()) openUnlock(gift); }, 1000); }
  }
  const playDaily = () => startLevel(-1, 'daily');
  const restartCur = () => startLevel(cur.idx, cur.kind, { restart: true });
  // board viewport (72,432,936,1100) in screen px; 28 inner padding + the largest endpoint radius (27)
  function layoutBoard() {
    const s = UI.scale, v = G.view;
    stageBg.style.cssText = `left:0;top:0;width:${UI.appW}px;height:${UI.appH}px`;
    Board.resize();
    // one uniform scale for the whole puzzle; the padding covers the largest endpoint ball (27) plus a 28-unit margin
    Board.setViewport((UI.colX + parseFloat(v.style.left)) * s, parseFloat(v.style.top) * s, parseFloat(v.style.width) * s, parseFloat(v.style.height) * s, (28 + 27) * s);
  }
  function goHome() { cur = null; closeModal(); closeShop(); Board.clear(); show(home); refreshHome(); }
  UI.onResize = () => { K.layoutScreens(); layoutBoard(); layoutHome(); };

  Board.ev.onProgress = (n, tot) => setProgress(tot ? n / tot : 0);
  Board.ev.onHit = (t, h) => setHearts(h, true);
  Board.ev.onTutorialDone = () => {
    if (!cur || !cur.tutType) return;
    save.tut = Object.assign({}, save.tut, { [cur.tutType]: true }); persist();
    hideTip('tut1'); hideTip('tut2');
  };
  Board.ev.onCut = () => { Board.cutMode = false; save.cuts = Math.max(0, save.cuts - 1); persist(); updateBoosters(); }; // stock drops only after a successful cut
  // blockers: a frozen / locked strand was tapped (no heart lost) - say why
  Board.ev.onBlocked = (t, why, detail) => toast(why === 'ice' ? `Frozen! Clear ${t.ice} more strand${t.ice > 1 ? 's' : ''} to melt it`
    : why === 'lock' ? 'Locked! Clear the strand with the key first'
    : why === 'arrow' ? (detail === 'wrong' ? 'One way only! Follow the arrows' : 'The way out is blocked - clear it first')
    : 'Chained! Both strands need a clear path');
  // bomb went off: the level is lost (Board.BOMB) - the Revive popup says why
  Board.ev.onBomb = (t, h) => { setHearts(h, true); if (cur && h <= 0) cur.boom = true; toast('Boom! The bomb went off'); };
  Board.ev.onBlkLearn = kind => blkLearned(kind);
  const blkLearned = kind => { if (!cur || cur.blkTip !== kind) return; save.tut = Object.assign({}, save.tut, { ['blk_' + kind]: true }); persist(); cur.blkTip = null; hideTip(kind); };
  Board.ev.onIceGone = () => blkLearned('ice');
  Board.ev.onUnlock = () => blkLearned('lock');
  Board.ev.onHeartsOut = () => { if (cur && !cur.lifeLost) { save.pendingLife = true; persist(); } setTimeout(() => openRevive(), 350); };   // a reload now still costs the life
  Board.ev.onWin = s => onWin(s);

  // ---------- 13 Level complete ----------
  // the result of the finished attempt is captured once and drives both the popup and the HUD behind it
  function onWin(s) {
    if (!cur || cur.won) return; cur.won = true;
    const res = { hearts: s.heartsLeft, max: 3, ropes: s.tapes, time: s.time, hits: s.hits, reward: 0, kind: cur.kind, idx: cur.idx };
    cur.ended = true; Board.cutMode = false; updateBoosters(); setHearts(res.hearts);
    if (cur.kind === 'main') { save.idx = cur.idx + 1; res.reward = WIN_REWARD[cur.diff || 0]; }
    if (cur.kind === 'daily' && save.dailyDone !== today) { save.dailyDone = today; res.reward = DAILY_REWARD; }
    const BL = Board.level && Board.level.blkIntro; if (BL) save.tut = Object.assign({}, save.tut, { ['blkwin_' + BL]: true });   // intro won: no more hand cue
    save.today++; save.coins += res.reward; persist();                   // granted exactly once (cur.won guard)
    setProgress(1); Sfx.play('Sound_GameWin');
    openVictory(res);
  }
  // Full-screen victory overlay (Tangle_Art_Level_Complete_Assets). The finished board stays faintly visible under an 85% scrim
  // that also blocks the HUD and boosters. Groups sit at fixed fractions of the safe-area height (ribbon 25.5%, coins 51.8%,
  // reward text 63.5%, button 72.9%) - exactly the 1080 x 1920 reference positions - so taller phones keep the composition.
  function openVictory(res) {
    closeModal();
    const layer = K.mk('scr modal on victory', UIroot);
    layer.col = K.mk('col', layer);
    Object.assign(layer.style, { width: UI.refW + 'px', height: UI.refH + 'px' });
    Object.assign(layer.col.style, { left: UI.colX + 'px', width: '1080px', height: UI.refH + 'px' });
    modalNow = { layer, root: layer.col, onClose: null };
    const top = UI.safe?.top || 0, Hs = UI.refH - top - (UI.safe?.bottom || 0), Y = f => top + f * Hs;
    const at = (key, cx, cy, w, h, cls = '') => K.art(layer.col, [cx - w / 2, cy - h / 2, w, h], key, 'fx ' + cls);
    const yR = Y(490 / 1920), yC = Y(995 / 1920), yT = Y(1220 / 1920), yB = Y(1400 / 1920);
    at('vic.rays', 540, yR - 125, 730, 730, 'vrays').style.opacity = 0.63;
    const lp = K.art(layer.col, [30, top, 148, 240], 'vic.pennant', 'fx');
    const rp = K.art(layer.col, [1080 - 30 - 148, top, 148, 240], 'vic.pennant', 'fx'); rp.style.transform = 'scaleX(-1)';
    K.art(layer.col, [0, yR + 125, 350, 155], 'vic.bunting', 'fx');
    K.art(layer.col, [730, yR + 125, 350, 155], 'vic.bunting', 'fx').style.transform = 'scaleX(-1)';
    at('vic.header', 540, yR - 95, 900, 520, 'vpop');                   // crown + ribbon + LEVEL / COMPLETE!
    at('vic.rays', 540, yC + 1, 425, 425, 'vrays').style.opacity = 0.40;
    at('vic.coins', 540, yC, 252, 174, 'vbounce');
    const label = res.reward ? `+${res.reward} Coins` : (res.kind === 'daily' ? 'Daily done!' : 'Well done!');
    const t = K.text(layer.col, [90, yT - 60, 900, 120], label, 92, WHITE, 'vreward'); t.style.textShadow = '0 6px 0 #10204A, 0 0 18px rgba(0,0,0,.5)';
    const btn = K.art(layer.col, [540 - 275, yB - 77, 550, 154], 'vic.continue', 'vbtn');
    btn.setAttribute('role', 'button'); btn.setAttribute('aria-label', 'Continue');
    const next = res.kind !== 'daily';
    let went = false;                                                   // one tap advances exactly one level, even mid-animation
    K.tap(btn, () => { if (went) return; went = true; next ? startLevel(save.idx) : goHome(); }, { once: true });
    if (res.reward) setTimeout(() => flyCoins(res.reward), 350); else refreshCoins();   // reward was granted once in onWin
  }
  // ---------- 11 Out of hearts ----------
  // Continue refills REVIVE_HEARTS on the same board for REVIVE_COST. 'End attempt' is the ONLY place a Home life is taken
  // (cur.lifeLost guard), so the failure dialog never deducts again.
  // Out of hearts -> X -> "Are you sure?" (same two Play on offers, the card now shows the life you'd lose) -> X -> Home,
  // which is when the life is actually taken
  function openRevive(sure = false) {
    if (!cur || cur.ended) return;
    Board.cutMode = false; updateBoosters(); setHearts(0);
    if (!cur.reviveSeen) { cur.reviveSeen = true; Sfx.play('Sound_GameFail'); }
    const giveUp = () => { if (!cur.lifeLost) { cur.lifeLost = true; loseLife(); } openFail(); };   // X on "Are you sure?": the life goes, then Level Failed
    // same rhythm as Quit?/Retry?: card 20 below the ribbon, content centred in it, buttons 36 under it
    const root = modal({ H: 780, title: sure ? 'Are you sure?' : cur.boom ? 'Boom!' : 'Out of hearts', wide: true, onClose: sure ? giveUp : () => openRevive(true) });
    const card = K.el(root, [66, 196, 708, 320], 'mcard');
    if (sure) {
      const costs = !cur.lifeLost;
      K.art(card, costs ? [234, 2, 240, 240] : [254, 40, 200, 182], costs ? 'icon.heartBroken' : 'icon.heart', 'pop');   // broken art is a padded 1024 square
      if (costs) { const m = tx(card, [418, 126, 130, 96], '-1', 84, '#D42A4A'); m.classList.add('minus'); }
      tx(card, [20, 222, 668, 64], costs ? 'You will lose 1 life!' : 'Your progress on this board is lost.', 42, BROWN);
    } else {
      [212, 354, 496].forEach(x => K.art(card, [x - 66, 52, 132, 122], 'icon.heart', 'pop'));
      const plus = tx(card, [546, 122, 120, 80], '+' + REVIVE_HEARTS, 64, '#3E9B2F'); plus.classList.add('gift');
      const line = tx(card, [20, 214, 668, 64], '', 42, BROWN);
      line.innerHTML = `Continue with <b style="color:${NAVY}">${REVIVE_HEARTS} more hearts</b>`;
    }
    const revive = () => { cur.boom = false; delete save.pendingLife; persist(); closeModal(); Sfx.play('Sound_Resurrection'); Board.refill(REVIVE_HEARTS); setHearts(REVIVE_HEARTS); };
    const playOn = (cx, skin, bottom, fn, dim) => {
      const f = K.faceAt(root, cx, 552, 340, 156, skin, 30); f.classList.add('fshadow'); if (dim) f.classList.add('dim');
      tx(f, [10, 16, 320, 50], 'Play on', 38, WHITE);
      rowItems(f, [10, 70, 320, 62], bottom, 50, WHITE, 12);
      K.tap(f, fn); return f;
    };
    const short = REVIVE_COST - save.coins;
    playOn(237, 'face.green', [coin(), String(REVIVE_COST)], () => {
      if (short > 0) return openShop({ from: 'game', cost: REVIVE_COST, reason: 'to continue', onClose: () => { if (cur && !cur.ended && Board.hearts <= 0) openRevive(sure); } });
      if (spend(REVIVE_COST)) revive();
    });
    const adUsed = !!cur.adRevive;
    const ad = playOn(603, 'face.orange', [adUsed ? 'Used' : 'Free'], () => { if (adUsed) return; cur.adRevive = true; revive(); }, adUsed);
    const tag = K.el(ad, [-14, -34, 92, 60], 'adtag'); K.text(tag, [0, 0, 92, 56], 'AD', 34, WHITE);
    holdToPeek(root, 792);
  }
  // popup choice button: small label on top, big value row below (Play on / 100, Watch ad / +1 life, Refill / 300)
  function twoLineBtn(root, cx, y, skin, top, bottom, fn) {
    const f = K.faceAt(root, cx, y, 340, 156, skin, 30); f.classList.add('fshadow');
    tx(f, [10, 16, 320, 50], top, 38, WHITE);
    rowItems(f, [10, 70, 320, 62], bottom, 50, WHITE, 12);
    K.tap(f, fn); return f;
  }
  // pill under the panel: while held, the popup (and its scrim) fades out to show the board; letting go brings it back
  function holdToPeek(root, y) {
    const pill = K.el(root, [250, y, 340, 76], 'peek');
    K.text(pill, [0, 0, 340, 72], 'Hold to see board', 34, WHITE);
    const layer = modalNow.layer;
    const show = on => layer.classList.toggle('peeking', on);
    pill.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { pill.setPointerCapture(e.pointerId); } catch (_) { } show(true); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => pill.addEventListener(ev, () => show(false)));
    pill.addEventListener('contextmenu', e => e.preventDefault());
  }
  // ---------- 12 Level failed ----------
  // shows the actual result; opening or reopening it never takes a life (that happened once, in 'End attempt')
  function openFail() {
    const first = !cur.ended; cur.ended = true; if (first) Sfx.play('Sound_Boo');
    // same frame as Out of hearts: card with only the themed broken heart, then Home (red, left) and Retry (green, right),
    // both the size of the Play on buttons. Retry with no lives left opens Refill lives, which retries once a life is back.
    const root = modal({ H: 780, title: 'Level Failed', wide: true, closable: false });
    const card = K.el(root, [66, 196, 708, 320], 'mcard');
    K.art(card, [224, 30, 260, 260], 'icon.heartBroken', 'pop');   // broken art is a padded 1024 square
    const minus = tx(card, [438, 150, 130, 96], '-1', 84, '#D42A4A'); minus.classList.add('minus');   // the life this attempt cost
    const big = (cx, skin, label, fn) => {
      const f = K.faceAt(root, cx, 552, 340, 156, skin, 30); f.classList.add('fshadow');
      tx(f, [10, 0, 320, 148], label, 60, WHITE);
      K.tap(f, fn, { once: true }); return f;
    };
    big(237, 'face.coral', 'Home', () => goHome());
    big(603, 'face.green', 'Retry', () => { tickLives(); if (save.lives > 0) restartCur(); else openLives(() => openFail(), () => restartCur()); });
  }

  // ---------- boot ----------
  if (save.pendingLife) loseLife();   // the last run ran out of hearts and the page was left / reloaded before reviving
  Board.init(document.getElementById('board'));
  Sfx.preload(['Sound_ClickTrue', 'Sound_Hit', 'Sound_ClickFalse', 'Sound_roll', 'Sound_Splash01', 'Sound_Splash02', 'Sound_Splash03', 'Sound_Splash04', 'Sound_ClickButton', 'Sound_GetCoin']);
  setInterval(() => { if (home.classList.contains('on') && !modalOpen()) updLifePill(); }, 1000);
  H.boxes = {}; for (const k of ['node.future', 'node.current', 'node.done', 'node.hard', 'node.superhard']) H.boxes[k] = await K.artBox(k);
  S.packBoxes = {}; for (const p of PACKS) S.packBoxes[p.n] = await K.artBox('pack.' + p.n);
  adfRegister(await fetch('assets/art/AdFree/Layout.json').then(r => r.json()));
  K.layoutScreens(); layoutBoard(); refreshHome(); show(home);
  setLoad(1);
  const ld = document.getElementById('loading'); ld.style.opacity = 0; setTimeout(() => ld.remove(), 450);
  addEventListener('pointerdown', () => Sfx.bgm(true), { once: true });
  if (qs.get('level') || qs.get('play')) startLevel(save.idx, 'main', { restart: true });
  window.LT = { openNewBlocker, updateBoosters, buyBooster, get menuBg() { return menuBg; }, set menuBg(v) { if (Board.bgs[v]) { menuBg = v; try { localStorage.setItem('lt_menubg', v); } catch (e) { } applyMenuBg(); } }, get pbar() { return pbarStyle; }, set pbar(v) { pbarStyle = ['yarn', 'rope'].includes(v) ? v : 'normal'; try { localStorage.setItem('lt_pbar', pbarStyle); } catch (e) { } applyPbar(); }, HEART_THEMES, get heart() { return heartStyle; }, set heart(v) { heartStyle = v === 'auto' || HEART_THEMES.includes(v) ? v : 'default'; try { localStorage.setItem('lt_heart', heartStyle); } catch (e) { } applyHearts(); }, ECON: { MAX_LIVES, REGEN_MS, REVIVE_COST, REVIVE_HEARTS, REFILL_COST, DAILY_REWARD, WIN_REWARD }, diffOf, tickLives, refreshCoins, toast, cur: () => cur, refreshHome, shopCtx: () => shopCtx, onWin, openFail, useBooster, BOOST, STORE, H, OFFER, grantDeal, S, N, syncNav, Board, startLevel, save, CFG, levelName, openShop, goHome, persist, openLives, openSettings, buyBooster, buyPack, buyDeal, openRevive, K, closeModal, PACKS };
})();
