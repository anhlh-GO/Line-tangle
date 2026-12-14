// Dev rail (RIGHT of the phone frame, modelled on the Yarn Untangle demo rail). Not part of gameplay: only with
// ?dev=1 or ?preview=1, and only where there is room beside the frame. Sections: intro, theme, background, how to play,
// demo wallet (Home / shop / rewards), economy check (simulated free players), level picker, difficulty charts, sound,
// camera, performance (FPS, low-power, auto-play) and the rules as the code implements them.
'use strict';
(() => {
  if (!Board.DEV) return;
  const PANEL_W = 380;
  const el = document.createElement('aside'); el.id = 'matpanel';
  document.body.appendChild(el);
  const $ = s => el.querySelector(s);
  const LT = () => window.LT;
  let STATS = [];

  el.innerHTML = `
  <div class="mp-eyebrow">Bản dev · 400 level</div>
  <h1 class="mp-h1">Line <em>Tangle</em></h1>
  <p class="mp-lede">Mỗi level là một hình vẽ bằng dây. Bấm bi ở đầu dây: dây chạy dọc đường của nó và rời bàn. Nếu đường chạy đụng bi của dây khác thì dây dội lại và mất một tim, nên phải gỡ từ ngoài vào.</p>

  <h3>Blocker (thử trên bàn đang chơi)</h3>
  <div class="mp-chips" id="mpBlk"><button class="mp-chip" data-b="ice">+ Băng 3 nấc (2 dây)</button><button class="mp-chip" data-b="lock">+ Khóa – chìa</button><button class="mp-chip" data-b="clear">Xóa blocker</button><button class="mp-chip" data-b="pop_ice">Popup băng</button><button class="mp-chip" data-b="pop_lock">Popup khóa</button><button class="mp-chip" data-b="arrow">+ Mũi tên (2 dây)</button><button class="mp-chip" data-b="bomb">+ Bom 5 lượt</button><button class="mp-chip" data-b="chain">+ Xích đôi</button><button class="mp-chip" data-b="pop_arrow">Popup mũi tên</button><button class="mp-chip" data-b="pop_bomb">Popup bom</button><button class="mp-chip" data-b="pop_chain">Popup xích</button></div>
  <p class="mp-note" id="mpBlkNote">Vào một level rồi bấm. Băng: mỗi dây khác gỡ xong thì nứt 1 nấc, 3 nấc thì tan. Khóa – chìa: gỡ dây có chìa thì chìa bay vào khóa, dây có khóa được mở. Level thiết kế sẵn: thêm "ice": 3 vào dây, hoặc "key": "&lt;id dây bị khóa&gt;" vào dây mang chìa; "arrow": 1 hoặc -1 (1 = bi đầu chạy về bi cuối), "bomb": N, "chain": "&lt;id dây kia&gt;".</p>
  <h3>Theme</h3><div class="mp-list" id="mpThemes" role="radiogroup" aria-label="Theme"></div>
  <h3>Background gameplay</h3><div class="mp-bgs" id="mpBgs" role="radiogroup" aria-label="Background gameplay"></div>
  <p class="mp-note">Nền chọn riêng, không đổi theo theme.</p>
  <h3>Background menu</h3><div class="mp-bgs" id="mpMenuBgs" role="radiogroup" aria-label="Background menu"></div>
  <p class="mp-note">Chỉ áp dụng cho màn Home. Mặc định = ảnh nền Home gốc.</p>
  <h3>Thanh tiến trình</h3>
  <div class="mp-chips" id="mpPbar"><button class="mp-chip mp-tog" data-v="normal">Thường (sọc hồng)</button><button class="mp-chip mp-tog" data-v="yarn">Len (dây thừng + cuộn len)</button><button class="mp-chip mp-tog" data-v="rope">Dây hồng (ảnh mới)</button></div>
  <h3>Hiệu ứng gỡ dây</h3>
  <div class="mp-chips" id="mpFx"><button class="mp-chip mp-tog" data-v="confetti">Pháo giấy</button><button class="mp-chip mp-tog" data-v="wool">Bông len</button><button class="mp-chip mp-tog" data-v="fluff">Bông + sao nhỏ</button><button class="mp-chip mp-tog" data-v="star">Sao thường</button><button class="mp-chip mp-tog" data-v="staryarn">Sao len</button><button class="mp-chip mp-tog" data-v="smokeblue">Khói xanh</button><button class="mp-chip mp-tog" data-v="smokepink">Khói hồng</button></div>
  <h3>Trái tim</h3>
  <div class="mp-chips" id="mpHeart"></div>
  <p class="mp-note">Theo theme: tim đổi theo theme dây đang chọn (Phẳng dùng tim đỏ bóng). Ảnh ở <code>assets/art/Gameplay/Hearts</code>.</p>

  <h3>Cách chơi</h3>
  <ol class="mp-how">
    <li><b>1</b><span>Bấm một bi ở đầu dây. Dây chạy theo đường của nó về phía đầu kia và rời bàn.</span></li>
    <li><b>2</b><span>Dây được phép bắt chéo nhau. Chỉ <b>bi nằm trên đường chạy</b> mới chặn.</span></li>
    <li><b>3</b><span>Bấm dây bị chặn: dây chạy tới bi chặn, dội lại và mất 1 tim. Mỗi lượt có 3 tim.</span></li>
    <li><b>4</b><span>Kéo để xem quanh, chụm hai ngón hoặc lăn chuột để zoom. Hint chỉ một dây gỡ được, Cut gỡ ngay dây bạn chọn.</span></li>
  </ol>

  <h3>Home, Shop và phần thưởng</h3>
  <p class="mp-note">Game mở vào Home. Coin đến từ thắng level (20 / 30 / 40 theo độ khó) và Daily (100); dùng để mua booster, hồi sinh và hồi tim. Shop là bản demo, không trừ tiền thật.</p>
  <div class="mp-tiles" id="mpWallet"></div>
  <p class="mp-note" id="mpWalletNote"></p>
  <div class="mp-chips" id="mpWalletBtns"></div>

  <h3>Kinh tế · 400 người chơi free (mô phỏng)</h3>
  <div class="mp-tiles" id="mpEcoTiles"></div>
  <div class="mp-chart"><b>Coin trong ví sau mỗi level</b><canvas id="mpEco" width="660" height="300"></canvas></div>
  <p class="mp-note">Đường: người chơi trung vị; dải: 80% ở giữa. Mô hình, không phải dữ liệu thật: khả năng hết 3 tim tăng theo số vòng gỡ của level (4% + 3% mỗi vòng, +10% level khó); 55% người chơi trả 100 coin để hồi sinh khi đủ tiền; mua Hint ở level khó khi hết; 2–6 level một ngày, mỗi ngày +100 Daily; không mua gói. "Thiếu coin" = tỉ lệ lần muốn hồi sinh mà không đủ tiền.</p>

  <h3>Level</h3>
  <div class="mp-chips"><button class="mp-chip" id="mpPrev" aria-label="Level trước">‹</button><select class="mp-chip mp-sel" id="mpSel" aria-label="Chọn level"></select><button class="mp-chip" id="mpNext" aria-label="Level sau">›</button></div>
  <p class="mp-note" id="mpLvNote"></p>

  <h3>Độ khó theo level</h3>
  <div class="mp-chart"><b>Số dây mỗi level</b><canvas id="mpC1" width="660" height="220"></canvas></div>
  <div class="mp-chart"><b>Số vòng phải gỡ theo thứ tự</b><canvas id="mpC2" width="660" height="220"></canvas></div>
  <p class="mp-note" id="mpChartNote">Rê chuột để đọc level, bấm để mở. Vòng = số lượt gỡ tối thiểu (mỗi lượt gỡ hết các dây đang tự do). Chấm đỏ = level khó trở lên.</p>

  <h3>Âm thanh</h3>
  <div class="mp-chips"><button class="mp-chip mp-tog" id="mpSnd">Hiệu ứng</button><button class="mp-chip mp-tog" id="mpMus">Nhạc nền</button><button class="mp-chip mp-tog" id="mpVib">Rung</button></div>
  <label class="mp-range">Hiệu ứng <input type="range" id="mpVS" min="0" max="1" step="0.05"></label>
  <label class="mp-range">Nhạc <input type="range" id="mpVM" min="0" max="1" step="0.05"></label>
  <details class="mp-det"><summary>Bảng âm thanh: bấm để nghe từng âm</summary><div class="mp-chips" id="mpBoard"></div></details>

  <h3>Camera</h3>
  <div class="mp-row"><span>Chế độ</span><div class="mp-chips" id="mpCamMode"></div></div>
  <div class="mp-row"><span>Tỉ lệ</span><div class="mp-chips" id="mpCamScale"></div></div>
  <p class="mp-note">Vừa màn: cả hình luôn vừa bàn chơi (mặc định). Cố định: mọi level cùng một tỉ lệ bàn chơi như game gốc; hình lớn tràn màn, kéo / chụm để xem.</p>

  <h3>Hiệu năng</h3>
  <div class="mp-tiles" id="mpPerf"></div>
  <div class="mp-chips"><button class="mp-chip mp-tog" id="mpLow">Tiết kiệm pin</button><button class="mp-chip mp-tog" id="mpAuto">Tự chơi</button></div>
  <p class="mp-note">Tiết kiệm pin: pixel ratio 1. Tự chơi: bot liên tục gỡ một dây đang tự do, tiện để kiểm tra level.</p>

  <h3>Luật chơi (đọc từ code)</h3>
  <ul class="mp-rules">
    <li>Bấm bi ở một đầu: dây chạy dọc chính nó về phía đầu kia, tăng tốc dần (tối đa 11 đơn vị/giây, 16 khi mọi dây còn lại đã chắc chắn gỡ được). <code>board.js · tap</code></li>
    <li>Bi đang chạy là một hình tròn quét theo đường (bán kính 0,2, quét 0,2). Chạm bi khác thì dừng; chạm sượt dưới 0,1 không tính. <code>sweep · SKIN 0.1</code></li>
    <li>Bị chặn: dây chạy tới bi chặn, nảy lại, mất 1 tim; cả hai bi chớp đỏ. Hết 3 tim thì hiện popup hồi sinh. <code>onHit</code></li>
    <li>Cut gỡ ngay dây được chọn (dây trên cùng ở chỗ chồng nhau), chỉ trừ lượt khi cắt thành công. Hint chọn một dây có đường thoát. <code>cut · findHint</code></li>
    <li>Tất cả 587 level đều có lời giải, kiểm bằng <code>tools/solve.mjs</code>. Thứ tự level lấy từ <code>data/config.json</code>.</li>
  </ul>
  <p class="mp-note">Chưa có so với demo: "UI style · 3 lựa chọn" (game chỉ có một bộ giao diện) và nhạc tổng hợp theo hợp âm khi gỡ dây (game dùng âm thanh ghi sẵn).</p>`;

  // ---------------------------------------------------------------- theme + background
  const ORDER = ['flat', 'ropebtn', 'ropeyarn', 'starknit', 'buttons', 'cozy', 'yarn', 'button'];
  const DESC = { flat: 'Dây nhựa bóng, bi tròn', yarn: 'Len xoắn, cuộn len (bộ cũ)', button: 'Chỉ khâu, cúc 4 lỗ (bộ cũ)' };
  const info = Board.materialInfo, themes = [], bgs = [];
  for (const key of ORDER.filter(k => info[k]).concat(Object.keys(info).filter(k => !ORDER.includes(k)))) {
    const b = document.createElement('button'); b.className = 'mp-item'; b.type = 'button'; b.setAttribute('role', 'radio');
    b.innerHTML = `<canvas width="120" height="120"></canvas><span><b>${info[key].name}</b><small>${info[key].desc || DESC[key] || ''}</small></span>`;
    b.addEventListener('click', () => { Board.material = key; });
    $('#mpThemes').appendChild(b); themes.push({ key, b, cv: b.querySelector('canvas') });
  }
  for (const [key, v] of Object.entries(Board.bgs)) {
    const b = document.createElement('button'); b.className = 'mp-bg'; b.type = 'button'; b.setAttribute('role', 'radio');
    b.innerHTML = `<i style="background:${v.css || v.swatch}"></i>${v.name}`;
    b.addEventListener('click', () => { Board.bg = key; });
    $('#mpBgs').appendChild(b); bgs.push({ key, b });
  }
  const menuBgs = [];   // same choices, Home only (LT.menuBg)
  for (const [key, v] of Object.entries(Board.bgs)) {
    const b = document.createElement('button'); b.className = 'mp-bg'; b.type = 'button'; b.setAttribute('role', 'radio');
    b.innerHTML = `<i style="background:${key === 'default' ? '#FBEBDD url(assets/art/Home/Background_Thread_Full.png) center/cover' : (v.css || v.swatch)}"></i>${v.name}`;
    b.addEventListener('click', () => { if (LT()) { LT().menuBg = key; syncThemes(); } });
    $('#mpMenuBgs').appendChild(b); menuBgs.push({ key, b });
  }
  const on = (b, v) => { b.classList.toggle('on', !!v); b.setAttribute('aria-pressed', String(!!v)); };
  function syncThemes() {
    for (const it of themes) on(it.b, Board.material === it.key);
    for (const it of bgs) on(it.b, Board.bg === it.key);
    for (const it of menuBgs) on(it.b, (LT() ? LT().menuBg : 'default') === it.key);
  }
  function drawThemes() { for (const it of themes) Board.previewMaterial(it.cv, it.key, 'purple1', true); syncThemes(); }

  // ---------------------------------------------------------------- progress bar style
  for (const b of $('#mpBlk').children) b.onclick = () => {
    if (b.dataset.b.startsWith('pop_')) return LT() && LT().openNewBlocker(b.dataset.b.slice(4));
    const B = Board, k = b.dataset.b; if (!B.level) { $('#mpBlkNote').textContent = 'Vào một level trước rồi bấm.'; return; }
    const r = k === 'ice' ? B.addIce(2, 3) : k === 'lock' ? B.addLock() : k === 'arrow' ? B.addArrow(2) : k === 'bomb' ? B.addBomb(5) : k === 'chain' ? B.addChain() : (B.clearBlockers(), 'ok');
    $('#mpBlkNote').textContent = k === 'ice' ? `Đã đóng băng: ${(r || []).join(', ') || 'không còn dây phù hợp'}` : k === 'lock' ? (r ? `Chìa trên ${r[0]} mở khóa trên ${r[1]}` : 'Không tìm được cặp dây phù hợp')
      : k === 'arrow' ? (r && r.length ? `Mũi tên trên: ${r.join(', ')}` : 'Không còn dây gỡ được ngay để gắn mũi tên')
      : k === 'bomb' ? (r ? `Bom 5 lượt trên ${r} (mỗi lượt rút dây -1, về 0 mất ${B.BOMB.damage} tim)` : 'Không còn dây phù hợp')
      : k === 'chain' ? (r ? `Xích ${r[0]} với ${r[1]}` : 'Cần 2 dây gỡ được ngay') : 'Đã xóa blocker trên bàn.';
  };
  const syncPbar = () => { for (const b of $('#mpPbar').children) on(b, LT() && LT().pbar === b.dataset.v); };
  for (const b of $('#mpPbar').children) b.onclick = () => { if (LT()) { LT().pbar = b.dataset.v; syncPbar(); } };

  // ---------------------------------------------------------------- clear effect (Board.fxStyle, saved per browser)
  const syncFx = () => { for (const b of $('#mpFx').children) on(b, Board.fxStyle === b.dataset.v); };
  const tryFx = () => { const t = (Board.tapes || []).find(u => u.state !== 'gone' && u.state !== 'done') || (Board.tapes || [])[0]; if (t) Board._burst(t.id); };
  for (const b of $('#mpFx').children) b.onclick = () => { Board.fxStyle = b.dataset.v; syncFx(); tryFx(); };
  syncFx();

  // ---------------------------------------------------------------- heart style (one chip per theme pair + default + follow theme)
  const HEARTS = [['default', 'Mặc định', 'Gameplay/Top_Heart_Full'], ['auto', 'Theo theme', null],
    ...['yarn', 'button', 'ropebtn', 'ropeyarn', 'starknit', 'buttons', 'cozy'].map(k => [k, (info[k] && info[k].name) || k, `Gameplay/Hearts/${k}_full`])];
  for (const [v, label, img] of HEARTS) {
    const b = document.createElement('button'); b.className = 'mp-chip mp-tog mp-heart'; b.type = 'button'; b.dataset.v = v;
    b.innerHTML = (img ? `<img src="assets/art/${img}.png" alt="" width="22" height="20">` : '') + label;
    b.onclick = () => { if (LT()) { LT().heart = v; syncHeart(); } };
    $('#mpHeart').appendChild(b);
  }
  const syncHeart = () => { for (const b of $('#mpHeart').children) on(b, LT() && LT().heart === b.dataset.v); };

  // ---------------------------------------------------------------- wallet
  const fmtT = ms => { const s = Math.ceil(ms / 1000), m = Math.floor(s / 60); return `${m}:${String(s % 60).padStart(2, '0')}`; };
  const tile = (label, value) => `<div class="mp-tile"><small>${label}</small><b>${value}</b></div>`;
  function syncWallet() {
    const L = LT(); if (!L) return;
    L.tickLives(); const sv = L.save, E = L.ECON;
    $('#mpWallet').innerHTML = tile('Coin', sv.coins) + tile('Tim', `${sv.lives}/${E.MAX_LIVES}`) + tile('Hint · Cut', `${sv.hints} · ${sv.cuts}`) + tile('Level', sv.idx + 1);
    const next = sv.lives >= E.MAX_LIVES ? 'đầy' : 'tim tiếp theo sau ' + fmtT(Math.max(0, E.REGEN_MS - (Date.now() - sv.lifeAt)));
    $('#mpWalletNote').textContent = `Tim ${next} · Daily hôm nay: ${sv.dailyDone ? 'đã nhận' : 'chưa nhận'} · Gỡ quảng cáo: ${sv.noAds ? 'có' : 'không'}.`;
  }
  const WALLET = [
    ['Ngày tiếp theo', L => { L.save.dailyDone = ''; if (L.save.lifeAt) L.save.lifeAt -= 864e5; L.tickLives(); }],
    ['+500 coin', L => { L.save.coins += 500; }],
    ['Hết coin', L => { L.save.coins = 0; }],
    ['Mất hết tim', L => { L.save.lives = 0; L.save.lifeAt = Date.now(); }],
    ['Đầy tim', L => { L.save.lives = L.ECON.MAX_LIVES; L.save.lifeAt = 0; }],
    // also unlocks the booster, otherwise a locked one (before level 4 / 7) keeps hiding its count
    ['+3 Hint', L => { L.save.hints += 3; L.save.unlocked = Object.assign({}, L.save.unlocked, { hint: true }); }],
    ['+3 Cut', L => { L.save.cuts += 3; L.save.unlocked = Object.assign({}, L.save.unlocked, { cut: true }); }],
    ['Bỏ gỡ quảng cáo', L => { L.save.noAds = false; }],
    ['Mở hết level', L => { L.save.idx = Math.max(L.save.idx, STATS.length - 1); }],
    ['Reset demo', () => {
      if (confirm('Xóa toàn bộ tiến độ demo (coin, level, tim) và tải lại?')) { Object.keys(localStorage).filter(k => k.startsWith('lt_save')).forEach(k => localStorage.removeItem(k)); location.reload(); }
      return true; }],
  ];
  for (const [label, fn] of WALLET) {
    const b = document.createElement('button'); b.className = 'mp-chip'; b.type = 'button'; b.textContent = label;
    b.addEventListener('click', () => { const L = LT(); if (!L) return; if (fn(L)) return; L.persist(); L.refreshHome(); L.refreshCoins(); L.updateBoosters && L.updateBoosters(); syncWallet(); });
    $('#mpWalletBtns').appendChild(b);
  }

  // ---------------------------------------------------------------- economy simulation (a model, fixed seed)
  const rng = seed => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  function simulate() {
    const L = LT(); if (!L || !STATS.length) return null;
    const E = L.ECON, N = 400, LV = Math.min(100, STATS.length), R = rng(12345), wallets = Array.from({ length: LV }, () => []);
    let paid = 0, wanted = 0, short = 0;
    for (let p = 0; p < N; p++) {
      let coins = 500, hints = 3, today = 0;
      const perDay = 2 + Math.floor(R() * 5);
      for (let i = 0; i < LV; i++) {
        const rounds = STATS[i][2], diff = STATS[i][4];
        if (today === 0) coins += E.DAILY_REWARD;
        if (diff > 0 && R() < 0.35) { if (hints > 0) hints--; else if (coins >= 150) { coins -= 150; hints += 2; } }
        for (let tries = 0; tries < 6; tries++) {
          if (R() >= 0.04 + 0.03 * rounds + (diff > 0 ? 0.1 : 0)) break;   // cleared without running out of hearts
          wanted++;
          if (R() < 0.55) { if (coins >= E.REVIVE_COST) { coins -= E.REVIVE_COST; paid++; if (R() < 0.85) break; } else short++; }
        }
        coins += E.WIN_REWARD[diff || 0];
        wallets[i].push(coins);
        today = (today + 1) % perDay;
      }
    }
    const q = (a, f) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(f * s.length))]; };
    return { med: wallets.map(a => q(a, 0.5)), lo: wallets.map(a => q(a, 0.1)), hi: wallets.map(a => q(a, 0.9)), paid: paid / N, short: wanted ? short / wanted : 0 };
  }
  let ecoDone = false;
  function drawEco() {
    const r = simulate(); if (!r) return; ecoDone = true;
    const n = r.med.length;
    $('#mpEcoTiles').innerHTML = tile('Trung vị, L25', r.med[24]) + tile('Trung vị, L' + n, r.med[n - 1]) + tile('Hồi sinh trả', r.paid.toFixed(1)) + tile('Thiếu coin', Math.round(r.short * 100) + '%');
    const c = $('#mpEco'), g = c.getContext('2d'), W = c.width, H = c.height, pl = 56, pr = 14, pt = 14, pb = 34;
    g.clearRect(0, 0, W, H);
    const max = Math.ceil(Math.max(...r.hi, 400) / 500) * 500, X = i => pl + (W - pl - pr) * i / (n - 1), Y = v => pt + (H - pt - pb) * (1 - v / max);
    g.font = '600 18px BalooDa, sans-serif'; g.fillStyle = '#8A7F90'; g.strokeStyle = '#EEE6DC'; g.lineWidth = 1;
    for (let v = 0; v <= max; v += max / 2) { g.beginPath(); g.moveTo(pl, Y(v)); g.lineTo(W - pr, Y(v)); g.stroke(); g.fillText(String(v), 6, Y(v) + 6); }
    for (const i of [0, 24, 49, 74, n - 1]) g.fillText(String(i + 1), X(i) - 8, H - 8);
    g.beginPath(); r.hi.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); for (let i = n - 1; i >= 0; i--) g.lineTo(X(i), Y(r.lo[i]));
    g.closePath(); g.fillStyle = 'rgba(201,70,110,.16)'; g.fill();
    g.beginPath(); r.med.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.strokeStyle = '#C9466E'; g.lineWidth = 3; g.stroke();
    const rv = LT().ECON.REVIVE_COST; g.setLineDash([6, 5]); g.strokeStyle = '#6B5E73'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(pl, Y(rv)); g.lineTo(W - pr, Y(rv)); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#6B5E73'; g.fillText(`hồi sinh 3 tim = ${rv}`, W - pr - 180, Y(rv) - 6);
  }

  // ---------------------------------------------------------------- level picker + charts
  const DIFFN = ['Thường', 'Khó', 'Rất khó', 'Ác mộng'];
  const lvText = i => { const s = STATS[i]; return s ? `Level ${i + 1} · ${s[0]}: ${s[1]} dây, ${s[2]} vòng, ${s[3]} dây tự do lúc đầu, độ khó ${DIFFN[s[4]] || s[4]}.` : ''; };
  function openLevel(i) {
    const L = LT(); if (!L || !STATS.length) return; i = Math.max(0, Math.min(STATS.length - 1, i));
    $('#mpSel').value = String(i); $('#mpLvNote').textContent = lvText(i);
    if (i > L.save.idx) { L.save.idx = i; L.persist(); }
    L.startLevel(i); drawCharts();
  }
  $('#mpPrev').onclick = () => openLevel(+$('#mpSel').value - 1);
  $('#mpNext').onclick = () => openLevel(+$('#mpSel').value + 1);
  $('#mpSel').onchange = () => openLevel(+$('#mpSel').value);
  function chart(cv, col) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height, pl = 40, pr = 10, pt = 12, pb = 30, n = STATS.length;
    const vals = STATS.map(s => s[col]), max = Math.max(...vals) * 1.08, X = i => pl + (W - pl - pr) * i / (n - 1), Y = v => pt + (H - pt - pb) * (1 - v / max);
    const cur = +$('#mpSel').value;
    g.clearRect(0, 0, W, H); g.font = '600 18px BalooDa, sans-serif'; g.fillStyle = '#8A7F90'; g.strokeStyle = '#EEE6DC'; g.lineWidth = 1;
    for (const v of [0, Math.round(max / 2), Math.round(max)]) { g.beginPath(); g.moveTo(pl, Y(v)); g.lineTo(W - pr, Y(v)); g.stroke(); g.fillText(String(v), 4, Y(v) + 6); }
    for (const i of [0, 99, 199, 299, n - 1]) if (i < n) g.fillText(String(i + 1), X(i) - 10, H - 6);
    g.beginPath(); vals.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.strokeStyle = '#C9466E'; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = '#E2433B'; STATS.forEach((s, i) => { if (s[4] > 0) { g.beginPath(); g.arc(X(i), Y(vals[i]), 2.6, 0, 7); g.fill(); } });
    g.strokeStyle = '#2A2433'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(cur), pt); g.lineTo(X(cur), H - pb); g.stroke(); g.setLineDash([]);
    cv._n = n; cv._pl = pl; cv._pr = pr;
  }
  for (const id of ['#mpC1', '#mpC2']) {
    const cv = $(id), idx = ev => { const r = cv.getBoundingClientRect(), x = (ev.clientX - r.left) * cv.width / r.width; return Math.round((x - cv._pl) / (cv.width - cv._pl - cv._pr) * (cv._n - 1)); };
    cv.addEventListener('mousemove', ev => { const i = idx(ev); if (i >= 0 && i < STATS.length) { cv.title = lvText(i); $('#mpChartNote').textContent = lvText(i); } });
    cv.addEventListener('click', ev => { const i = idx(ev); if (i >= 0 && i < STATS.length) openLevel(i); });
  }
  function drawCharts() { if (STATS.length) { chart($('#mpC1'), 1); chart($('#mpC2'), 2); } }

  // ---------------------------------------------------------------- sound
  const SOUNDS = ['Sound_ClickTrue', 'Sound_ClickFalse', 'Sound_Hit', 'Sound_Splash01', 'Sound_Splash02', 'Sound_Splash03', 'Sound_Splash04', 'Sound_roll', 'Sound_level',
    'Sound_GameWin', 'Sound_victory', 'Sound_GameFail', 'Sound_Boo', 'Sound_Resurrection', 'Sound_Unlock', 'Sound_GetCoin', 'Sound_ClickButton', 'Sound_star', 'Sound_Encouragement', 'Sound_01'];
  for (const n of SOUNDS) { const b = document.createElement('button'); b.className = 'mp-chip mp-small'; b.type = 'button'; b.textContent = n.replace('Sound_', ''); b.onclick = () => Sfx.play(n); $('#mpBoard').appendChild(b); }
  function syncSound() { on($('#mpSnd'), Sfx.S.sound); on($('#mpMus'), Sfx.S.music); on($('#mpVib'), Sfx.S.vibe); $('#mpVS').value = Sfx.S.vSfx ?? 1; $('#mpVM').value = Sfx.S.vMusic ?? 0.45; }
  $('#mpSnd').onclick = () => { Sfx.S.sound = !Sfx.S.sound; Sfx.apply(); syncSound(); };
  $('#mpMus').onclick = () => { Sfx.S.music = !Sfx.S.music; Sfx.apply(); Sfx.bgm(Sfx.S.music); syncSound(); };
  $('#mpVib').onclick = () => { Sfx.S.vibe = !Sfx.S.vibe; Sfx.apply(); syncSound(); };
  $('#mpVS').oninput = e => { Sfx.S.vSfx = +e.target.value; Sfx.apply(); };
  $('#mpVM').oninput = e => { Sfx.S.vMusic = +e.target.value; Sfx.apply(); };

  // ---------------------------------------------------------------- camera
  const camBtns = (box, list, set) => { for (const [v, label] of list) { const b = document.createElement('button'); b.className = 'mp-chip mp-tog'; b.type = 'button'; b.textContent = label; b.dataset.v = v; b.onclick = () => { set(v); syncCam(); }; $(box).appendChild(b); } };
  camBtns('#mpCamMode', [['auto', 'Tự động (toàn map → zoom)'], ['fit', 'Vừa màn'], ['orig', 'Cố định như game gốc']], v => { Board.camMode = v; });
  camBtns('#mpCamScale', [['1', '1.0'], ['1.1', '1.1'], ['1.25', '1.25']], v => { Board.camScale = v; });
  function syncCam() {
    for (const b of $('#mpCamMode').children) on(b, b.dataset.v === Board.camMode);
    for (const b of $('#mpCamScale').children) { on(b, +b.dataset.v === Board.camScale); b.disabled = Board.camMode === 'fit'; }
  }

  // ---------------------------------------------------------------- performance + auto-play
  let auto = null;
  $('#mpLow').onclick = () => { Board.lowPower = !Board.lowPower; on($('#mpLow'), Board.lowPower); };
  $('#mpAuto').onclick = () => {
    if (auto) { clearInterval(auto); auto = null; }
    else auto = setInterval(() => { const h = Board.findHint && Board.findHint(); if (h && !Board.frozen) Board._tap(h.t.id, h.dir); }, 900);
    on($('#mpAuto'), !!auto);
  };
  function syncPerf() {
    const T = Board.tapes || [], left = T.filter(t => t.state !== 'gone' && t.state !== 'done').length;
    $('#mpPerf').innerHTML = tile('FPS', Math.round(Board.perf.fps)) + tile('Frame ms', Board.perf.ms.toFixed(1)) + tile('Dây', `${left}/${T.length}`) + tile('Pixel ratio', Board.dpr.toFixed(1));
  }

  // ---------------------------------------------------------------- placement + refresh
  function place() {
    const app = document.getElementById('app'), r = app ? app.getBoundingClientRect() : { right: innerWidth };
    el.style.display = innerWidth - r.right >= PANEL_W + 32 ? '' : 'none';
    el.style.left = Math.min(innerWidth - PANEL_W - 12, r.right + 28) + 'px';
  }
  fetch('data/level_stats.json').then(r => r.json()).then(d => {
    STATS = d.rows;
    $('#mpSel').innerHTML = STATS.map((s, i) => `<option value="${i}">Level ${i + 1} · ${s[0]}</option>`).join('');
    const i = LT() ? Math.min(LT().save.idx, STATS.length - 1) : 0; $('#mpSel').value = String(i); $('#mpLvNote').textContent = lvText(i);
    drawCharts(); drawEco();
  }).catch(() => { });
  syncThemes(); syncSound(); syncCam(); on($('#mpLow'), Board.lowPower); place();
  addEventListener('resize', () => setTimeout(place, 0));
  if (window.ResizeObserver) new ResizeObserver(place).observe(document.getElementById('app'));
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { drawThemes(); place(); drawCharts(); drawEco(); });
  addEventListener('lt-material', drawThemes);
  setTimeout(drawThemes, 400);
  let lastLv = -1;
  setInterval(() => {
    if (el.style.display === 'none') return;
    syncWallet(); syncPerf(); syncPbar(); syncHeart();
    if (!ecoDone) drawEco();   // the game (window.LT) may finish booting after the level stats arrive
    const c = LT() && LT().cur(), i = c && c.kind !== 'daily' ? c.idx : -1;   // follow the level being played
    if (i >= 0 && i !== lastLv && i < STATS.length) { lastLv = i; $('#mpSel').value = String(i); $('#mpLvNote').textContent = lvText(i); drawCharts(); }
  }, 1000);
  setTimeout(() => { syncWallet(); syncPerf(); }, 600);
})();
