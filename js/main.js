'use strict';
// Game flow + Tangle Art UI (Home, Gameplay, Settings, Shop, popups). Layout follows docs/UI-Assembly-Guide.md;
// coordinates are in the 1080px-wide #ui frame (height UI.refH). Static labels use the art's Text PNGs,
// dynamic text (coins, lives, level numbers) uses DejaVu Sans Bold, the font those PNGs were rendered with.
(async () => {
  const qs = new URLSearchParams(location.search);
  const SKEY = 'lt_save' + (qs.get('slot') || '');
  const save = Object.assign({ idx: 0, hints: 3, cuts: 2, coins: 500, lives: 5, lifeAt: 0, noAds: false, today: 0, day: '', dailyDone: '' },
    JSON.parse(localStorage.getItem(SKEY) || '{}'));
  const persist = () => localStorage.setItem(SKEY, JSON.stringify(save));
  const today = new Date().toISOString().slice(0, 10);
  if (save.day !== today) { save.day = today; save.today = 0; persist(); }

  // ---------- economy (prototype defaults) ----------
  const MAX_LIVES = 5, REGEN_MS = 20 * 60 * 1000;
  const REVIVE_COST = 100, REFILL_COST = 300, DAILY_REWARD = 100;
  const WIN_REWARD = [20, 30, 40, 40]; // by difficulty
  const BOOST = { hint: { n: 3, cost: 150, name: 'Hint', icon: 'Gameplay/Bottom_Left_Hint_Icon' }, cut: { n: 3, cost: 200, name: 'Cut', icon: 'Gameplay/Bottom_Right_Cut_Icon' } };
  const PACKS = [[100, '$1.99', 'Pack_100_Coin_Icon'], [300, '$7.99', 'Pack_300_Coin_Icon'], [1000, '$14.99', 'Pack_1000_Coin_Icon'],
    [2000, '$29.99', 'Pack_2000_Coin_Icon'], [5000, '$54.99', 'Pack_5000_Coin_Bag_Icon'], [10000, '$99.99', 'Pack_10000_Coin_Chest_Icon']];

  const bar = document.querySelector('#loading .bar i');
  const setLoad = f => bar.style.width = (f * 100) + '%';
  await UI.init(); setLoad(0.1);
  const CFG = await fetch('data/config.json').then(r => r.json()); setLoad(0.2);
  await document.fonts.load('40px DejaVuB').catch(() => { });

  // ---------- DOM helpers ----------
  const ART = 'assets/art/';
  const root = document.getElementById('ui');
  const mk = (cls, parent, tag = 'div') => { const e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; };
  const url = p => `url("${ART}${p}.png")`;
  function sp(path, parent, cls = '') { const e = mk('sp ' + cls, parent); e.style.backgroundImage = url(path); return e; }
  // place by centre (cx, cy) and size; fromBottom: cy is measured from the bottom edge
  function box(e, cx, cy, w, h, fromBottom) {
    const s = e.style; s.left = (cx - w / 2) + 'px'; s.width = w + 'px'; s.height = h + 'px';
    if (fromBottom) { s.bottom = (cy - h / 2) + 'px'; s.top = ''; } else { s.top = (cy - h / 2) + 'px'; s.bottom = ''; }
    return e;
  }
  function txt(parent, cls, text, size) { const e = mk('t ' + cls, parent); e.textContent = text; if (size) e.style.fontSize = size + 'px'; return e; }
  function onTap(e, fn, sound = true) {
    e.classList.add('btn');
    e.addEventListener('click', ev => { ev.stopPropagation(); if (sound) Sfx.play('Sound_ClickButton'); fn(ev); });
    return e;
  }
  // live text in the art's colours (crisp at any scale; replaces the Text/*.png labels)
  const WHITE = '#fffdf7', NAVY = '#0c3370';
  function lbl(parent, text, color, cx, cy, size, w = 700) {
    const e = box(txt(parent, color === WHITE ? 'tsh' : '', text, size), cx, cy, w, size * 1.4);
    e.style.color = color; e.style.pointerEvents = 'none'; return e;
  }
  // 9-slice (3-slice when top/bottom = 0: only stretched sideways, no horizontal seams): corners keep their shape. [srcW, srcH, top, right, bottom, left] in source px
  const SLICE = {
    'Shared/Top_Level_Coin_Wallet_Blank': [293, 112, 0, 56, 0, 56], 'Shared/Bottom_Green_Button_Blank': [358, 129, 0, 64, 0, 64],
    'Navigation/Bottom_Tray_Blank': [422.5, 126, 0, 57, 0, 57], 'Shop/Top_Header_Blank': [430, 123, 0, 62, 0, 62],
    'Home/Left_Daily_Label_Blank': [393, 175, 0, 87, 0, 87], 'Home/Right_No_Ads_Badge_Blank': [337, 201, 0, 100, 0, 100],
    'Gameplay/Top_Progress_Track_Blank': [392, 50, 0, 25, 0, 25], 'Gameplay/Top_Progress_Fill_Orange': [394, 51, 0, 25, 0, 25],
  };
  function nine(el, path, h) { // el already sized; h = its rendered height (ref px)
    const [W, Hs, t, r, b, l] = SLICE[path], k = h / Hs;
    el.style.backgroundImage = 'none'; el.style.isolation = 'isolate';
    const f = mk('nine'); el.prepend(f);
    Object.assign(f.style, { borderWidth: `${t * k}px ${r * k}px ${b * k}px ${l * k}px`,
      borderImageSource: url(path), borderImageSlice: `${t / Hs * 100}% ${r / W * 100}% ${b / Hs * 100}% ${l / W * 100}% fill` });
    return el;
  }
  // stretched blank with 9-slice, placed like box()
  function blank(path, parent, cls, cx, cy, w, h, fromBottom) {
    const e = box(sp(path, parent, cls), cx, cy, w, h, fromBottom), [W, Hs] = SLICE[path], r = (w / h) / (W / Hs);
    return r > 0.87 && r < 1.15 ? e : nine(e, path, h); // near-native aspect: plain image, no slice seams
  }
  const pic = (path, w, h, parent) => { const e = mk('pic', parent); e.style.backgroundImage = url(path); e.style.width = w + 'px'; e.style.height = h + 'px'; return e; };
  function toast(text, ms = 1500) {
    const t = mk('toast', root); t.textContent = text; t.style.top = (UI.refH * 0.34) + 'px';
    setTimeout(() => t.remove(), ms);
  }
  const bump = e => { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); };

  // preload every art PNG we use (avoids pop-in on first open)
  {
    const files = await fetch(ART + 'manifest.json').then(r => r.json()).catch(() => []);
    let done = 0;
    await Promise.all(files.map(f => new Promise(res => { const im = new Image(); im.onload = im.onerror = () => { setLoad(0.2 + 0.7 * (++done / files.length)); res(); }; im.src = ART + f; })));
  }

  // ---------- levels ----------
  const DIFF = [null, ['Hard', '#e2433b'], ['Super Hard', '#8a2be2'], ['Nightmare', '#5a2bd6']];
  const order = CFG.order;
  function levelName(i) { // 0-based progress index (loops after the list)
    if (i < order.length) return order[i];
    const ls = CFG.loopStart - 1, span = order.length - ls;
    return order[ls + ((i - order.length) % span)];
  }
  const diffOf = name => CFG.diff[name] || 0;
  const dailyId = (CFG.daily.find(d => d[0] === today) || CFG.daily[(new Date().getDate() + new Date().getMonth() * 31) % CFG.daily.length])[1];

  // ---------- lives ----------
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
    const ms = Math.max(0, REGEN_MS - (Date.now() - save.lifeAt)), s = Math.ceil(ms / 1000);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  // ---------- shared widgets ----------
  const coinLabels = [];
  // pill (Top_Level_Coin_Wallet_Blank) + icon on the left + plus button on the right
  function wallet(parent, kind, cx, cy, w, h, onPlus) {
    const g = box(mk('grp', parent), cx, cy, w, h);
    nine(sp('Shared/Top_Level_Coin_Wallet_Blank', g, 'full'), 'Shared/Top_Level_Coin_Wallet_Blank', h);
    const icon = box(sp(kind === 'coin' ? 'Shared/Top_Coin_Icon' : 'Gameplay/Top_Heart_Full', g, 'fit dsh'), h * 0.42, h / 2, h * 1.3, h * 1.3);
    const label = txt(g, 'plum', '', h * 0.5); label.style.left = (h * 1.05) + 'px'; label.style.right = (h * 0.95) + 'px'; label.style.top = '0'; label.style.bottom = '0';
    const plus = onTap(box(sp('Shared/Top_Plus_Button', g, 'fit'), w - h * 0.42, h / 2, h * 0.95, h * 0.95), onPlus);
    label.dataset.max = h * 0.5; label.dataset.room = w - h * 2;
    if (kind === 'coin') coinLabels.push(label);
    return { g, icon, label, plus };
  }
  function refreshCoins() {
    const v = String(save.coins);
    for (const l of coinLabels) { l.textContent = v; l.style.fontSize = Math.min(+l.dataset.max, +l.dataset.room / (v.length * 0.68)) + 'px'; }
  }
  function flyCoins(n, fromEl) { // little coin burst towards the visible wallet
    const target = shop.classList.contains('on') ? S.wallet.label : game.classList.contains('on') ? G.wallet.label : H.coins.label;
    const rr = root.getBoundingClientRect(), s = UI.scale;
    const loc = el => { const b = el.getBoundingClientRect(); return [(b.left + b.width / 2 - rr.left) / s, (b.top + b.height / 2 - rr.top) / s]; };
    const [x0, y0] = fromEl ? loc(fromEl) : [540, UI.refH / 2], [x1, y1] = loc(target);
    const k = Math.min(8, 3 + Math.floor(n / 50));
    for (let i = 0; i < k; i++) {
      const c = mk('coinfly', root); c.style.left = (x0 - 45 + (Math.random() - 0.5) * 160) + 'px'; c.style.top = (y0 - 45 + (Math.random() - 0.5) * 120) + 'px';
      setTimeout(() => { c.style.left = (x1 - 45) + 'px'; c.style.top = (y1 - 45) + 'px'; c.style.opacity = 0; }, 30 + i * 60);
      setTimeout(() => c.remove(), 900 + i * 60);
    }
    setTimeout(() => { refreshCoins(); bump(target); Sfx.play('Sound_GetCoin'); }, 700);
  }

  // bottom navigation (Home + Shop): Shop | Home | Coming Soon
  function navBar(parent, selected) {
    const g = box(mk('grp', parent), 540, 140, 950, 250, true);
    const tray = sp('Navigation/Bottom_Tray_Blank', g, 'full'); tray.style.top = '70px'; tray.style.height = '180px';
    nine(tray, 'Navigation/Bottom_Tray_Blank', 180);
    const tab = (cx, key, icon, iw, ih, label, size) => {
      const sel = key === selected;
      const t = box(mk('grp', g), cx - 65, 125, 290, sel ? 270 : 236);
      t.style.top = ''; t.style.bottom = sel ? '-5px' : '6px';
      if (sel) sp('Navigation/Selected_Tab_Blank', t, 'full');
      if (key === 'soon') sp('Navigation/Disabled_Tab_Blank', t, 'full');
      box(sp(icon, t, 'fit dsh'), 145, sel ? 100 : 90, iw, ih);
      lbl(t, label, key === 'soon' || sel ? WHITE : NAVY, 145, sel ? 214 : 190, size, 290);
      return t;
    };
    const shop = tab(225, 'shop', 'Navigation/Left_Shop_Icon', 165, 136, 'Shop', 50);
    const home = tab(540, 'home', 'Navigation/Center_Home_Icon', 170, 142, 'Home', 50);
    const soon = tab(855, 'soon', 'Navigation/Right_Lock_Icon', 96, 120, 'Coming Soon', 33);
    if (selected !== 'shop') onTap(shop, () => openShop({ from: 'home' }));
    if (selected !== 'home') onTap(home, () => { closeShop(); });
    onTap(soon, () => { soon.classList.remove('shake'); void soon.offsetWidth; soon.classList.add('shake'); toast('Coming soon!'); });
    return g;
  }

  // ---------- popups ----------
  const popLayer = mk('poplayer', root);
  let popClose = null;
  // { title | titleImg, body: Element, buttons: [{label|img|html, red, dim, fn}], close: fn|false }
  function popup(o) {
    popLayer.innerHTML = ''; popLayer.classList.add('on');
    const panel = mk('ppanel pop', popLayer);
    const rb = mk('pribbon', panel);
    if (o.titleImg) sp(o.titleImg, rb, 'fit ti');
    else { rb.textContent = o.title; rb.style.fontSize = Math.min(70, Math.floor(820 / Math.max(1, o.title.length))) + 'px'; }
    popClose = o.close || null;
    if (o.close) onTap(mk('pclose', panel), () => { hidePopup(); o.close(); });
    if (o.body) panel.appendChild(o.body);
    for (const b of o.buttons || []) {
      const el = mk('pbtn' + (b.red ? ' red' : '') + (b.dim ? ' dim' : ''), panel);
      if (b.icon) pic(b.icon, b.iconW || 90, b.iconH || 90, el);
      if (b.img) { const i = mk('ti', el); i.style.backgroundImage = url(b.img); i.style.width = (b.imgW || 300) + 'px'; }
      if (b.label) mk('', el, 'span').textContent = b.label;
      onTap(el, () => b.fn(el));
    }
    return panel;
  }
  function hidePopup() { popLayer.classList.remove('on'); popLayer.innerHTML = ''; popClose = null; }
  const body = (...kids) => { const b = mk('pbody'); kids.forEach(k => k && b.appendChild(typeof k === 'string' ? Object.assign(mk(''), { textContent: k }) : k)); return b; };
  const row = (...kids) => { const r = mk('prow'); kids.forEach(k => k && r.appendChild(typeof k === 'string' ? Object.assign(mk('', null, 'span'), { textContent: k }) : k)); return r; };
  const small = text => Object.assign(mk('small'), { textContent: text });
  const coinCost = n => ({ icon: 'Shared/Top_Coin_Icon', iconW: 96, iconH: 96, label: String(n) });

  function spend(n, then) {
    if (save.coins < n) { toast('Not enough coins'); return false; }
    save.coins -= n; persist(); refreshCoins(); then && then(); return true;
  }

  // =====================================================================================
  // HOME
  // =====================================================================================
  const home = mk('scr solid', root); home.id = 'home';
  const H = {};
  H.lives = wallet(home, 'heart', 305, 120, 390, 104, () => openLives());
  H.livesCount = txt(H.lives.icon, 'white tsh', '', 60); Object.assign(H.livesCount.style, { left: 0, right: 0, top: '-4%', bottom: 0 });
  H.coins = wallet(home, 'coin', 775, 120, 390, 104, () => openShop({ from: 'home' }));
  // Daily Challenge (left) and No Ads (right) hugging the edges
  H.daily = onTap(box(mk('grp', home), 170, 330, 230, 250), () => playDaily());
  box(sp('Home/Left_Daily_Challenge_Icon', H.daily, 'fit dsh'), 115, 85, 150, 170);
  const dl = blank('Home/Left_Daily_Label_Blank', H.daily, '', 115, 205, 236, 96);
  const dlt = txt(dl, 'navy', '', 30); dlt.style.inset = '0'; dlt.style.whiteSpace = 'normal'; dlt.style.textAlign = 'center'; dlt.style.lineHeight = '1.1'; dlt.innerHTML = 'Daily<br>Challenge';
  H.dailyCheck = mk('check', H.daily); H.dailyCheck.textContent = '✓'; Object.assign(H.dailyCheck.style, { left: '160px', top: '10px' });
  H.noads = onTap(box(mk('grp', home), 910, 330, 230, 250), () => openShop({ from: 'home' }));
  box(sp('Home/Right_No_Ads_TV_Icon_AD', H.noads, 'fit dsh'), 115, 85, 165, 172);
  const nb = blank('Home/Right_No_Ads_Badge_Blank', H.noads, '', 115, 205, 226, 104);
  const nbt = txt(nb, 'white', '', 30); nbt.style.inset = '0'; nbt.style.textAlign = 'center'; nbt.style.lineHeight = '1.1'; nbt.style.whiteSpace = 'normal'; nbt.innerHTML = 'No Ads<br>Offer';
  H.path = mk('grp', home); Object.assign(H.path.style, { left: 0, top: 0, width: '1080px', height: '100%' });
  H.play = onTap(blank('Shared/Bottom_Green_Button_Blank', home, 'playbtn dsh', 540, 425, 800, 215, true), () => startLevel(save.idx));
  H.playTxt = txt(H.play, 'white tsh', '', 96); H.playTxt.style.inset = '0 0 12px 0';
  navBar(home, 'home');

  function layoutHome() {
    const R = UI.refH, top = 250, bottom = R - 560;
    const N = R < 1900 ? 3 : 5; // fewer nodes on short (wide) frames
    const gap = (bottom - top) / N, size = Math.min(270, gap * 0.84);
    H.path.innerHTML = '';
    const first = Math.max(0, save.idx - (N >> 1)); // bottom = oldest
    const ys = [...Array(N).keys()].map(k => top + gap * (k + 0.5)); // ys[0] = top node
    const pts = [150, ...ys, R - 530];
    for (let i = 0; i < pts.length - 1; i++) {
      const h = pts[i + 1] - pts[i], w = Math.min(150, h * 0.55);
      const c = box(sp('Home/Center_Golden_Cord_Segment', H.path, ''), 540, (pts[i] + pts[i + 1]) / 2, w, h + 24);
      if (i % 2) c.style.transform = 'scaleX(-1)';
    }
    for (let k = 0; k < N; k++) {
      const lvl = first + (N - 1 - k), cur = lvl === save.idx, done = lvl < save.idx;
      const s = cur ? size * 1.16 : done ? size * 0.92 : size * 0.95;
      const n = box(sp(cur ? 'Home/Center_Node_Current_Green' : done ? 'Home/Center_Node_Completed_Blue' : 'Home/Center_Node_Future_Gray', H.path, 'node fit dsh' + (cur ? ' cur' : '')), 540, ys[k], s, s);
      const t = txt(n, 'white tsh', String(lvl + 1), s * (lvl + 1 >= 1000 ? 0.26 : 0.33)); t.style.inset = '0 0 4% 0';
      if (cur) onTap(n, () => startLevel(save.idx));
      else if (done) onTap(n, () => startLevel(lvl));
      else onTap(n, () => { n.classList.remove('shake'); void n.offsetWidth; n.classList.add('shake'); toast(`Finish level ${save.idx + 1} first`); });
    }
  }
  function refreshHome() {
    tickLives();
    H.livesCount.textContent = String(save.lives);
    H.lives.label.textContent = lifeTimer();
    H.playTxt.textContent = 'Level ' + (save.idx + 1);
    H.dailyCheck.style.display = save.dailyDone === today ? '' : 'none';
    H.noads.style.display = save.noAds ? 'none' : '';
    refreshCoins();
  }

  // =====================================================================================
  // SHOP
  // =====================================================================================
  const shop = mk('scr solid', root); shop.id = 'shop'; shop.style.zIndex = 40;
  mk('band', shop);
  const S = {};
  S.list = mk('list', shop); S.inner = mk('inner', S.list);
  // header (drawn after the list so cards scroll under the awning)
  blank('Shop/Top_Header_Blank', shop, 'dsh', 540, 115, 950, 170);
  box(sp('Shop/Top_Awning', shop, ''), 540, 240, 950, 110);
  S.wallet = wallet(shop, 'coin', 265, 110, 320, 92, () => { S.list.scrollTo({ top: 680, behavior: 'smooth' }); });
  lbl(shop, 'SHOP', WHITE, 610, 108, 72, 300);
  onTap(box(sp('Shared/Top_Right_Red_Close_Button_Blank', shop, 'fit'), 920, 110, 116, 116), () => closeShop());
  box(sp('Shared/Close_X_Icon', shop, 'fit'), 920, 110, 62, 62).style.pointerEvents = 'none';
  // premium Ad-Free card (930 x 620)
  {
    const c = box(sp('Shop/Center_Ad_Free_Card_Blank', S.inner, 'dsh'), 540, 340, 930, 620);
    box(sp('Home/Right_No_Ads_TV_Icon_AD', c, 'fit'), 215, 190, 270, 280);
    box(sp('Shop/Pack_1000_Coin_Icon', c, 'fit'), 300, 310, 215, 150);
    const rowB = (cy, icon, label) => {
      const r = box(sp('Shop/Center_Booster_Row_Blank', c, ''), 680, cy, 400, 155);
      box(sp(icon, r, 'fit'), 85, 78, 80, 90);
      lbl(r, label, WHITE, 240, 78, 46, 280);
    };
    rowB(140, 'Gameplay/Bottom_Left_Hint_Icon', 'Hint ×3');
    rowB(305, 'Gameplay/Bottom_Right_Cut_Icon', 'Cut ×3');
    lbl(c, 'Ad-Free Deal', NAVY, 240, 528, 52, 460);
    S.dealBtn = onTap(blank('Shared/Bottom_Green_Button_Blank', c, 'dsh', 690, 528, 370, 138), () => buyDeal());
    lbl(S.dealBtn, '$14.99', WHITE, 185, 63, 58, 370);
    S.dealOwned = box(mk('owned', c), 690, 528, 350, 120); S.dealOwned.textContent = 'Owned';
  }
  // coin packs, 2 columns x 3 rows (445 x 445 cards)
  PACKS.forEach(([n, price, icon], i) => {
    const cx = i % 2 ? 780 : 300, cy = 902 + Math.floor(i / 2) * 475;
    const c = box(sp('Shop/Center_Coin_Card_Blank', S.inner, 'dsh'), cx, cy, 445, 445);
    box(sp('Shop/' + icon, c, 'fit'), 222, 128, 210, 175);
    lbl(c, String(n), NAVY, 222, 262, 60, 440);
    const b = onTap(blank('Shared/Bottom_Green_Button_Blank', c, '', 222, 362, 345, 118), () => buyPack(n, price, icon, b));
    lbl(b, price, WHITE, 172, 57, 54, 345);
  });
  S.inner.style.height = (902 + 2 * 475 + 222 + 60) + 'px';
  S.nav = navBar(shop, 'shop');
  let shopCtx = null;
  function layoutShop() { S.list.style.height = (UI.refH - 300 - (S.nav.style.display === 'none' ? 0 : 270)) + 'px'; }
  function refreshShop() {
    S.dealBtn.style.display = save.noAds ? 'none' : '';
    S.dealOwned.style.display = save.noAds ? '' : 'none';
    refreshCoins();
  }
  // from: 'home' (with navigation) | 'game' (overlay, no navigation; close returns to the level)
  function openShop(ctx) {
    shopCtx = ctx;
    hidePopup();
    S.nav.style.display = ctx.from === 'game' ? 'none' : '';
    if (ctx.from === 'game') freeze(true);
    layoutShop(); refreshShop();
    shop.classList.add('on');
    S.list.scrollTop = ctx.scroll || 0; // after showing: scrollTop is ignored while display:none
  }
  function closeShop() {
    if (!shop.classList.contains('on')) return;
    shop.classList.remove('on');
    const ctx = shopCtx; shopCtx = null;
    if (ctx && ctx.from === 'game') { freeze(false); ctx.onClose && ctx.onClose(); }
    else refreshHome();
  }
  function buyPack(n, price, icon, btn) {
    popup({
      title: 'Coins', close: () => { },
      body: body(pic('Shop/' + icon, 300, 240), row(pic('Shared/Top_Coin_Icon', 70, 70), String(n) + ' coins'), small('Demo build: no real payment')),
      buttons: [{ label: price, fn: () => { hidePopup(); save.coins += n; persist(); flyCoins(n, btn); } }],
    });
  }
  function buyDeal() {
    popup({
      title: 'Ad-Free Deal', close: () => { },
      body: body(row(pic('Home/Right_No_Ads_TV_Icon_AD', 200, 206), pic('Shop/Pack_1000_Coin_Icon', 180, 126)), 'No ads forever', row(pic(BOOST.hint.icon, 60, 80), 'Hint ×3', pic(BOOST.cut.icon, 70, 76), 'Cut ×3'), small('Demo build: no real payment')),
      buttons: [{ label: '$14.99', fn: () => {
        hidePopup(); save.noAds = true; save.hints += 3; save.cuts += 3; persist();
        refreshShop(); updateBoosters(); Sfx.play('Sound_Unlock'); toast('Ads removed! +3 Hint, +3 Cut');
      } }],
    });
  }

  // =====================================================================================
  // GAMEPLAY HUD
  // =====================================================================================
  const game = mk('scr', root); game.id = 'game';
  const G = {};
  G.wallet = wallet(game, 'coin', 225, 110, 270, 88, () => openShop({ from: 'game', scroll: 680 }));
  const lvlPill = blank('Shared/Top_Level_Coin_Wallet_Blank', game, '', 548, 110, 310, 92);
  G.label = txt(lvlPill, 'navy', '', 50); G.label.style.inset = '0 0 4px 0';
  G.setting = onTap(box(sp('Gameplay/Top_Right_Settings_Button_Blank', game, 'fit dsh'), 940, 110, 104, 104), () => openSettings());
  box(sp('Gameplay/Top_Right_Settings_Icon', G.setting, 'fit'), 52, 52, 66, 66);
  G.hearts = [432, 540, 648].map(cx => box(sp('Gameplay/Top_Heart_Full', game, 'fit heart'), cx, 242, 92, 84));
  blank('Gameplay/Top_Progress_Track_Blank', game, '', 540, 346, 860, 28);
  G.prog = box(mk('progwrap', game), 540, 346, 860, 28);
  G.fill = sp('Gameplay/Top_Progress_Fill_Orange', G.prog, ''); G.fill.style.width = '860px'; nine(G.fill, 'Gameplay/Top_Progress_Fill_Orange', 28);
  G.banner = mk('banner', game); G.bannerTxt = mk('navy', G.banner, 'span'); G.banner.style.top = '410px';
  function booster(cx, key, icon, iw, ih, label) {
    const b = onTap(box(mk('grp booster', game), cx, 190, 238, 238, true), () => useBooster(key));
    sp('Gameplay/Bottom_Booster_Button_Blank', b, 'full');
    box(sp(icon, b, 'fit'), 119, 92, iw, ih);
    lbl(b, label, NAVY, 119, 188, 50, 238);
    const badge = box(sp('Gameplay/Bottom_Booster_Badge_Blank', b, 'fit'), 214, 22, 82, 82);
    const n = txt(badge, 'white', '', 46); n.style.inset = '0 0 6% 0';
    return { b, n };
  }
  G.hint = booster(389, 'hint', 'Gameplay/Bottom_Left_Hint_Icon', 96, 132, 'Hint');
  G.cut = booster(670, 'cut', 'Gameplay/Bottom_Right_Cut_Icon', 126, 136, 'Cut');

  function updateBoosters() {
    G.hint.n.textContent = save.hints > 0 ? String(save.hints) : '+';
    G.cut.n.textContent = save.cuts > 0 ? String(save.cuts) : '+';
    G.cut.b.classList.toggle('active', Board.cutMode);
  }
  function setHearts(n, lost) {
    G.hearts.forEach((h, i) => {
      const was = h.dataset.on !== '0', on = i < n;
      h.dataset.on = on ? '1' : '0';
      h.style.backgroundImage = url(on ? 'Gameplay/Top_Heart_Full' : 'Gameplay/Top_Heart_Empty');
      if (lost && was && !on) { h.classList.remove('lost'); void h.offsetWidth; h.classList.add('lost'); }
    });
  }
  function banner(text, ms = 1600, color) {
    G.bannerTxt.textContent = text; G.bannerTxt.style.color = color || '';
    G.banner.classList.remove('on'); void G.banner.offsetWidth; G.banner.classList.add('on');
    clearTimeout(banner.t); banner.t = setTimeout(() => G.banner.classList.remove('on'), ms);
  }
  function useBooster(key) {
    if (!cur || cur.ended) return;
    const stock = key === 'hint' ? save.hints : save.cuts;
    if (stock <= 0) return buyBooster(key);
    if (Board.frozen) return;
    if (key === 'hint') {
      if (Board.cutMode) { Board.cutMode = false; updateBoosters(); }
      if (Board.showHint()) { save.hints--; persist(); updateBoosters(); }
      else toast('No free move - try Cut!');
    } else {
      Board.cutMode = !Board.cutMode; updateBoosters();
      if (Board.cutMode) banner('Tap a line to cut it', 2200, '#d8432f');
      else G.banner.classList.remove('on');
    }
  }
  function buyBooster(key) {
    const B = BOOST[key];
    freeze(true);
    popup({
      title: B.name, close: () => freeze(false),
      body: body(pic(B.icon, 200, 220), `Get ${B.n} ${B.name}s`, row(pic('Shared/Top_Coin_Icon', 60, 60), `You have ${save.coins}`)),
      buttons: [coinCost(B.cost), { label: 'Shop', red: true }].map((b, i) => Object.assign(b, {
        fn: i === 0 ? () => {
          if (!spend(B.cost)) return;
          if (key === 'hint') save.hints += B.n; else save.cuts += B.n;
          persist(); hidePopup(); freeze(false); updateBoosters(); Sfx.play('Sound_Unlock');
        } : () => openShop({ from: 'game', scroll: 680 }),
      })),
    });
  }

  // =====================================================================================
  // FLOW
  // =====================================================================================
  let cur = null;
  const freeze = on => {
    if (!cur) return;
    if (on) Board.frozen = true;
    else if (!cur.ended && Board.hearts > 0 && !popLayer.classList.contains('on') && !shop.classList.contains('on')) Board.frozen = false;
  };
  function show(scr) { for (const s of [home, game]) s.classList.toggle('on', s === scr); }

  // kind: 'main' (progress index), 'replay' (finished level), 'daily'
  async function startLevel(idx, kind = idx === save.idx ? 'main' : 'replay', opts = {}) {
    tickLives();
    if (!opts.restart && save.lives <= 0) return openLives();
    const name = kind === 'daily' ? 'level' + dailyId : (qs.get('level') && kind === 'main' && !startLevel.used ? qs.get('level') : levelName(idx));
    startLevel.used = true;
    let L;
    try { L = await fetch('data/levels/' + name + '.json').then(r => r.json()); }
    catch (e) { if (kind === 'daily') { toast('Daily level missing'); return; } throw e; }
    hidePopup(); closeShop();
    cur = { name, L, diff: diffOf(name), idx, kind, ended: false };
    show(game);
    const d = cur.diff;
    G.label.textContent = kind === 'daily' ? 'DAILY' : 'LEVEL ' + (idx + 1);
    G.label.style.color = d ? DIFF[d][1] : '';
    setHearts(3);
    G.fill.parentElement.style.width = '0px';
    layoutBoard();
    Board.load(L, { hearts: 3 });
    updateBoosters();
    Sfx.play('Sound_level');
    if (L.tut) {
      const msg = { 1: 'Tap a ball to roll it away', 2: 'Ball collisions cost a heart', 3: 'Pinch to zoom' }[L.tut.type];
      if (msg) banner(msg, 2600);
    } else if (d) banner(DIFF[d][0] + ' level!', 1600, DIFF[d][1]);
  }
  const playDaily = () => startLevel(-1, 'daily');
  const restartCur = () => startLevel(cur.idx, cur.kind, { restart: true });
  function layoutStage() { // 9-slice the cream frame behind the board (screen px)
    const st = document.getElementById('stage'), k = UI.appW / 286;
    st.style.setProperty('--bv', 60 * k + 'px'); st.style.setProperty('--bh', 50 * k + 'px');
  }
  function layoutBoard() {
    const s = UI.scale;
    Board.resize();
    Board.setViewInsets(400 * s, 330 * s);
  }
  function goHome() {
    cur = null; hidePopup(); closeShop(); Board.clear(); show(home); refreshHome(); layoutHome();
  }
  UI.onResize = () => {
    if (cur && game.classList.contains('on')) layoutBoard(); else Board.resize();
    layoutHome(); layoutShop(); layoutStage();
  };

  Board.ev.onProgress = (n, tot) => { G.prog.style.width = (860 * (tot ? n / tot : 0)) + 'px'; };
  Board.ev.onHit = (t, h) => setHearts(h, true);
  Board.ev.onCut = () => { Board.cutMode = false; save.cuts = Math.max(0, save.cuts - 1); persist(); updateBoosters(); G.banner.classList.remove('on'); };
  Board.ev.onHeartsOut = () => setTimeout(openRevive, 350);
  Board.ev.onWin = s => onWin(s);

  // ---------- win ----------
  function onWin(s) {
    cur.ended = true;
    let reward = 0;
    if (cur.kind === 'main') { save.idx = cur.idx + 1; reward = WIN_REWARD[cur.diff || 0]; }
    if (cur.kind === 'daily' && save.dailyDone !== today) { save.dailyDone = today; reward = DAILY_REWARD; }
    save.today++; save.coins += reward; persist();
    Sfx.play('Sound_GameWin');
    const hearts = mk('prow');
    for (let i = 0; i < 3; i++) { const h = pic(i < s.heartsLeft ? 'Gameplay/Top_Heart_Full' : 'Gameplay/Top_Heart_Empty', 130, 118, hearts); h.classList.add('pop'); h.style.animationDelay = (0.25 + i * 0.2) + 's'; h.style.animationFillMode = 'both'; }
    const title = s.hits === 0 ? 'Perfect!' : s.heartsLeft === 1 ? 'Close call!' : 'Well done!';
    const m = Math.floor(s.time / 60), sec = Math.floor(s.time % 60);
    const b = body(hearts, title, small(`Time ${m}:${String(sec).padStart(2, '0')}  ·  ${s.tapes} lines`),
      reward ? row(pic('Shared/Top_Coin_Icon', 90, 90), '+' + reward) : null);
    Board.clear();
    const next = cur.kind === 'main' || cur.kind === 'replay';
    popup({
      title: cur.kind === 'daily' ? 'Daily Done!' : 'Level ' + (cur.idx + 1),
      body: b,
      buttons: [
        next ? { label: 'Next Level', fn: () => startLevel(save.idx) } : { label: 'Home', fn: () => goHome() },
        next ? { label: 'Home', red: true, fn: () => goHome() } : null,
      ].filter(Boolean),
    });
    if (reward) setTimeout(() => refreshCoins(), 600);
  }

  // ---------- out of hearts -> continue / give up ----------
  function openRevive() {
    if (!cur) return;
    const p = Board.progress();
    Sfx.play('Sound_GameFail');
    popup({
      title: 'Out of Hearts',
      body: body(row(pic('Gameplay/Top_Heart_Empty', 110, 100), pic('Gameplay/Top_Heart_Empty', 110, 100), pic('Gameplay/Top_Heart_Empty', 110, 100)),
        p >= 0.5 ? `You're ${Math.round(p * 100)}% done!` : 'Keep going?', small('Continue with 3 hearts')),
      buttons: [
        Object.assign(coinCost(REVIVE_COST), { fn: () => {
          if (save.coins < REVIVE_COST) { toast('Not enough coins'); return openShop({ from: 'game', scroll: 680, onClose: () => { if (cur && Board.hearts <= 0) openRevive(); } }); }
          spend(REVIVE_COST); hidePopup(); Sfx.play('Sound_Resurrection'); Board.refill(3); setHearts(3);
        } }),
        { label: 'Give Up', red: true, fn: () => { loseLife(); openFail(); } },
      ],
    });
  }
  function openFail() {
    cur.ended = true;
    Sfx.play('Sound_Boo');
    const p = Board.progress();
    popup({
      title: 'Level Failed',
      body: body(row(pic('Gameplay/Top_Heart_Full', 130, 118), '-1'), `Lives left: ${save.lives}`, small(`Progress ${Math.round(p * 100)}%`)),
      buttons: [
        { label: save.lives > 0 ? 'Retry' : 'Get Lives', fn: () => { if (save.lives > 0) restartCur(); else openLives(() => goHome()); } },
        { label: 'Home', red: true, fn: () => goHome() },
      ],
    });
  }

  // ---------- lives popup (home "+" or no lives left) ----------
  let livesTick = null;
  function openLives(onClose) {
    tickLives();
    const heart = pic('Gameplay/Top_Heart_Full', 230, 210); heart.style.position = 'relative';
    const n = txt(heart, 'white tsh', String(save.lives), 100); n.style.inset = '0 0 8% 0';
    const info = mk(''); const sm = small('');
    const upd = () => {
      tickLives(); n.textContent = String(save.lives);
      info.textContent = save.lives >= MAX_LIVES ? 'Lives are full!' : 'Next life in ' + lifeTimer();
      sm.textContent = save.lives >= MAX_LIVES ? '' : `1 life every ${REGEN_MS / 60000} min`;
    };
    upd();
    popup({
      title: 'Lives', close: () => { clearInterval(livesTick); onClose && onClose(); refreshHome(); },
      body: body(heart, info, sm),
      buttons: [Object.assign(coinCost(REFILL_COST), { label: `Refill  ${REFILL_COST}`, dim: save.lives >= MAX_LIVES, fn: () => {
        if (save.lives >= MAX_LIVES) return toast('Lives are full');
        if (!spend(REFILL_COST)) return;
        save.lives = MAX_LIVES; save.lifeAt = 0; persist(); Sfx.play('Sound_Resurrection');
        clearInterval(livesTick); hidePopup(); refreshHome(); onClose && onClose();
      } })],
    });
    clearInterval(livesTick); livesTick = setInterval(() => popLayer.classList.contains('on') ? upd() : clearInterval(livesTick), 1000);
  }

  // ---------- settings (gear in gameplay) ----------
  function openSettings() {
    if (!cur || cur.ended) return;
    freeze(true);
    const b = mk('pbody');
    const tg = mk('toggles', b);
    for (const [k, icon] of [['music', 'Settings/Top_Left_Music_Icon'], ['sound', 'Settings/Top_Center_Sound_Icon'], ['vibe', 'Settings/Top_Right_Vibration_Icon']]) {
      const t = mk('tog' + (Sfx.S[k] ? '' : ' off'), tg); mk('', t, 'i').style.backgroundImage = url(icon); mk('', t, 'b');
      onTap(t, () => {
        Sfx.S[k] = !Sfx.S[k]; Sfx.apply(); t.classList.toggle('off', !Sfx.S[k]);
        if (k === 'music') Sfx.bgm(Sfx.S.music);
        if (k === 'vibe' && Sfx.S.vibe) Sfx.vibrate(40);
      });
    }
    const ads = mk('adsrow', b);
    box(sp('Home/Right_No_Ads_TV_Icon_AD', ads, 'fit'), 100, 85, 128, 132);
    lbl(ads, 'ADS', '#93520c', 270, 85, 56, 200);
    const tr = mk('adtrack' + (save.noAds ? ' off' : ''), ads); mk('knob', tr);
    const ol = mk('lbl t', tr); ol.textContent = save.noAds ? 'Off' : 'On'; ol.style.color = save.noAds ? WHITE : '#146600';
    onTap(ads, () => { if (save.noAds) toast('Ads are already removed'); else openShop({ from: 'game', onClose: openSettings }); });
    popup({
      title: 'Settings',
      close: () => freeze(false),
      body: b,
      buttons: [
        { icon: 'Settings/Bottom_Restart_Arrow_Icon', iconW: 86, iconH: 86, label: 'Restart', fn: () => { hidePopup(); restartCur(); } },
        { red: true, label: 'Quit', fn: () => goHome() },
      ],
    });
  }

  // ---------- boot ----------
  Board.init(document.getElementById('board'));
  Sfx.preload(['Sound_ClickTrue', 'Sound_Hit', 'Sound_ClickFalse', 'Sound_roll', 'Sound_Splash01', 'Sound_Splash02', 'Sound_Splash03', 'Sound_Splash04', 'Sound_ClickButton', 'Sound_GetCoin']);
  setInterval(() => { if (home.classList.contains('on') && !popLayer.classList.contains('on')) { tickLives(); H.lives.label.textContent = lifeTimer(); H.livesCount.textContent = String(save.lives); } }, 1000);
  refreshHome(); layoutHome(); layoutStage(); show(home);
  setLoad(1);
  const ld = document.getElementById('loading'); ld.style.opacity = 0; setTimeout(() => ld.remove(), 450);
  addEventListener('pointerdown', () => Sfx.bgm(true), { once: true });
  if (qs.get('level') || qs.get('play')) startLevel(save.idx, 'main', { restart: true });
  window.LT = { Board, startLevel, save, CFG, levelName, openShop, goHome, persist };
})();
