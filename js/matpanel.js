// Strand material picker: a list OUTSIDE the game frame (left of the phone frame on desktop). Not part of gameplay:
// pick a material and the board switches live; the choice is remembered (localStorage 'lt_material').
'use strict';
(() => {
  const PANEL_W = 236;
  const el = document.createElement('aside'); el.id = 'matpanel';
  el.innerHTML = '<h3>Chất liệu dây</h3><div class="mp-list" role="radiogroup" aria-label="Chất liệu dây"></div><p class="mp-note">Chỉ để xem thử, không nằm trong game.</p>';
  document.body.appendChild(el);
  const list = el.querySelector('.mp-list');
  const items = [];
  for (const [key, name] of Object.entries(Board.materials)) {
    const lab = document.createElement('label'); lab.className = 'mp-item';
    lab.innerHTML = `<input type="radio" name="mat" value="${key}"><canvas width="336" height="128"></canvas><span>${name}</span>`;
    const inp = lab.querySelector('input');
    inp.checked = Board.material === key;
    inp.addEventListener('change', () => { if (inp.checked) { Board.material = key; sync(); } });
    list.appendChild(lab); items.push({ key, lab, cv: lab.querySelector('canvas') });
  }
  function sync() { for (const it of items) it.lab.classList.toggle('on', Board.material === it.key); }
  function draw() { items.forEach((it, i) => Board.previewMaterial(it.cv, it.key, ['red1', 'orange1'][i % 2])); }
  // only where there is room beside the frame (desktop / landscape); phones keep the full-bleed game
  function place() {
    const app = document.getElementById('app'), w = app ? app.getBoundingClientRect() : { left: 0 };
    const room = w.left;
    el.style.display = room >= PANEL_W + 32 ? '' : 'none';
    el.style.left = Math.max(16, room - PANEL_W - 28) + 'px';
  }
  sync(); place();
  addEventListener('resize', () => setTimeout(place, 0));
  if (window.ResizeObserver) new ResizeObserver(place).observe(document.getElementById('app'));   // follows the frame as UI sizes it
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { draw(); place(); });
  addEventListener('lt-material', draw);   // redraw previews once the yarn sprites arrive
  setTimeout(draw, 300);
})();
