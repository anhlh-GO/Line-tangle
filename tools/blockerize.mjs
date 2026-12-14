// Build the blocker level set (v2): re-order levels 8+ by difficulty and add the 5 blockers.
// usage: node tools/blockerize.mjs            -> writes data/levels/v2/*.json (and removes v2 files no longer used), updates
//                                                data/config.json (order, diff) and data/level_stats.json; prints a summary.
//                                                Original level files are untouched.
//
// Rules (level numbers are 1-based; v4):
//  - levels 1-7 stay as they are (tap / hint / pinch tutorials, Hint unlock at 4, Cut unlock at 7)
//  - difficulty: level 10 and every level ending in 4 or 7 = Hard, every level ending in 0 from 20 = Super Hard, others
//    Normal. The pool is re-ordered so each slot gets a level whose measured difficulty fits its tier
//  - one NEW blocker every 10 levels: 11 Ice, 21 Lock & Key, 31 Arrow, 41 Bomb, 51 Chain (blkIntro -> New blocker popup),
//    and the 2 levels after an intro carry ONLY that blocker (12-13 ice, 22-23 lock, 32-33 arrow, 42-43 bomb, 52-53 chain)
//  - from level 11 every other level carries blockers, mixing the kinds already introduced (the newest one more often while
//    it is fresh); Hard / Super Hard carry more kinds and more of each. No breathers: every level from 11 has a blocker
//  - PIN = level number -> source level forced into that slot (the hand-picked intro boards)
//  - every blocker level is checked with a solver that knows all the rules (see solve below)
import fs from 'fs';
const ROOT = new URL('../', import.meta.url);
const rd = p => JSON.parse(fs.readFileSync(new URL(p, ROOT)));
const BALL_R = 0.2, SWEEP = 0.2, SKIN = 0.1, ICE = 3;

function sample(segs) {
  const P = [];
  segs.forEach(([x0, y0, x1, y1, x2, y2, x3, y3], k) => {
    const len = Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2);
    const n = Math.max(4, Math.ceil(len / 0.03));
    for (let i = k ? 1 : 0; i <= n; i++) { const t = i / n, u = 1 - t; P.push([u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]); }
  });
  return P;
}
const arcLen = P => { let s = 0; for (let i = 1; i < P.length; i++) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return s; };
function prep(L) {
  const T = L.tapes.map(d => { const P = sample(d.segs); return { id: d.id, P, len: arcLen(P), rS: BALL_R * (d.ev || 1), rE: BALL_R * (d.eev || 1) }; });
  // balls never move until their strand leaves, so who blocks whom is fixed: per strand and direction, the strands whose
  // balls sit on the route, in the order the route meets them
  for (const t of T) {
    t.blk = {};
    for (const dir of [1, -1]) {
      const rm = SWEEP * ((dir > 0 ? t.rS : t.rE) / BALL_R), pts = dir > 0 ? t.P : [...t.P].reverse(), first = new Map();
      pts.forEach((p, i) => { for (const u of T) if (u !== t && !first.has(u)) for (const o of [[...u.P[0], u.rS], [...u.P[u.P.length - 1], u.rE]]) { const lim = rm + o[2] - SKIN; if ((p[0] - o[0]) ** 2 + (p[1] - o[1]) ** 2 < lim * lim) { first.set(u, i); break; } } });
      t.blk[dir] = [...first.entries()].sort((a, b) => a[1] - b[1]).map(e => e[0]);
    }
  }
  return T;
}
// the first strand whose ball sits on t's route (dir) and is still on the board, or null when the route is clear
function blocker(T, gone, t, dir) { for (const u of t.blk[dir]) if (!gone.has(u.id)) return u; return null; }
// solve with all blockers. B = { ice: {id: stages}, key: {keyId: lockedId}, arrow: {id: 1|-1}, bomb: {id: N}, chain: {id: partnerId} }
//  ice: frozen until `stages` other strands are gone; lock: until its key strand is gone; arrow: leaves only that way;
//  chain: both strands leave in one move, only when both routes are free; bomb: must be launched at move <= N.
// Removal never blocks anything, so without bombs the greedy is exact. With bombs it plays the bomb strand as soon as it
// can, else a strand in its way (or its key), else any - so a 'yes' is always a real solution (conservative for bombs).
// returns { ok, rounds, layer: Map id -> round (plain rules), moves }
function solve(T, B = {}) {
  const ice = B.ice || {}, arrow = B.arrow || {}, bomb = B.bomb || {}, chain = {}, lockOf = {};
  for (const [k, l] of Object.entries(B.key || {})) lockOf[l] = k;
  for (const [a, b] of Object.entries(B.chain || {})) { chain[a] = b; chain[b] = a; }
  const byId = Object.fromEntries(T.map(t => [t.id, t])), gone = new Set(), count = { ...bomb };
  const dirs = t => arrow[t.id] ? [arrow[t.id]] : [1, -1];
  const unblocked = t => (ice[t.id] || 0) <= gone.size && !(lockOf[t.id] && !gone.has(lockOf[t.id]));
  const freeDir = t => { if (!unblocked(t)) return 0; for (const d of dirs(t)) if (!blocker(T, gone, t, d)) return d; return 0; };
  const move = t => { if (!freeDir(t)) return null; const u = chain[t.id] && byId[chain[t.id]]; if (u && !gone.has(u.id)) { if (!freeDir(u)) return null; return [t, u]; } return [t]; };
  let moves = 0, boom = false;
  for (; ;) {
    const left = T.filter(t => !gone.has(t.id)); if (!left.length) break;
    const opts = left.map(t => [t, move(t)]).filter(x => x[1]);
    if (!opts.length) break;
    const bombs = left.filter(t => count[t.id] !== undefined).sort((a, b) => count[a.id] - count[b.id]);
    let pick = opts.find(([t]) => bombs.includes(t));
    if (!pick && bombs.length) {
      const want = new Set();
      for (const b of bombs) { if (lockOf[b.id]) want.add(lockOf[b.id]); for (const d of dirs(b)) { const u = blocker(T, gone, b, d); if (u) want.add(u.id); } }
      pick = opts.find(([t]) => want.has(t.id));
    }
    if (!pick) pick = opts[0];
    moves++;
    for (const t of pick[1]) { gone.add(t.id); delete count[t.id]; }
    for (const id of Object.keys(count)) if (--count[id] <= 0) boom = true;
  }
  // plain layers (how deep each strand sits) for placement
  const g2 = new Set(), layer = new Map(); let r = 0;
  for (; ;) { const now = T.filter(t => !g2.has(t.id) && (!blocker(T, g2, t, 1) || !blocker(T, g2, t, -1))); if (!now.length) break; r++; for (const t of now) { layer.set(t.id, r); g2.add(t.id); } }
  return { ok: gone.size === T.length && !boom, rounds: r, layer, moves };
}
// seeded rng per level so the build is reproducible
const rng = s => () => ((s = (s * 16807) % 2147483647) / 2147483647);

const C = rd('data/config.json');
const base = C.orderV1 || C.order;                 // always rebuild from the original v1 order
const HEAD = 7;
const INTRO = { 11: 'ice', 21: 'lock', 31: 'arrow', 41: 'bomb', 51: 'chain' };
const PIN = { 11: 'level27', 21: 'new21', 31: 'level67', 41: 'level61', 51: 'level16' };   // hand-picked intro boards
const head = base.slice(0, HEAD), pool = base.slice(HEAD);
const info = {};
for (const n of new Set([...base, ...Object.values(PIN)])) {
  const L = rd(`data/levels/${n}.json`), T = prep(L), s = solve(T);
  const free0 = [...s.layer.values()].filter(r => r === 1).length;
  info[n] = { L, T, tapes: T.length, rounds: s.rounds, free0, ok: s.ok,
    score: s.rounds * 1.0 + T.length * 0.06 + (1 - free0 / T.length) * 1.5 };
}
// slots 8..400: tier by last digit, target rises with the level number
const tierOf = n => { if (n < 10 || PIN[n]) return 0; if (n === 10) return 1; const d = n % 10; return d === 4 || d === 7 ? 1 : d === 0 ? 2 : 0; };
const BONUS = [0, 1.1, 2.0];
const slots = pool.map((_, i) => { const n = i + HEAD + 1; return { n, tier: tierOf(n), target: (n / 400) * 1.2 + BONUS[tierOf(n)] }; });
const pinned = new Set(Object.values(PIN));
for (const s of slots) if (PIN[s.n]) s.name = PIN[s.n];
const byScore = pool.filter(n => !pinned.has(n)).sort((a, b) => info[a].score - info[b].score);
const byTarget = slots.filter(s => !PIN[s.n]).sort((a, b) => a.target - b.target || a.n - b.n);
byTarget.forEach((s, i) => { s.name = byScore[i]; });   // pins taken from outside the pool push the hardest leftovers out

// blocker plan for a level number: { ice, locks, arrows, bombs, chains, intro }
const NONE = { ice: 0, locks: 0, arrows: 0, bombs: 0, chains: 0 };
const AMOUNT = {   // per kind: [normal, hard, super hard] -> [min, max]
  ice: [[1, 2], [2, 3], [3, 4]], locks: [[1, 1], [1, 2], [2, 2]], arrows: [[2, 3], [3, 4], [4, 5]], bombs: [[1, 1], [1, 1], [1, 2]], chains: [[1, 1], [1, 2], [2, 2]],
};
const FIELD = { ice: 'ice', lock: 'locks', arrow: 'arrows', bomb: 'bombs', chain: 'chains' };
function plan(n, tier, R) {
  if (n < 11) return { ...NONE };
  const amt = f => { const [a, b] = AMOUNT[f][tier]; return a + Math.floor(R() * (b - a + 1)); };
  const lastIntro = Math.max(...Object.keys(INTRO).map(Number).filter(m => m <= n));
  if (n === lastIntro) { const f = FIELD[INTRO[n]]; return { ...NONE, [f]: f === 'arrows' ? 3 : 1, intro: INTRO[n] }; }
  if (n - lastIntro <= 2) { const f = FIELD[INTRO[lastIntro]]; return { ...NONE, [f]: amt(f) }; }   // the 2 levels after an intro: that blocker only
  const kinds = Object.entries(INTRO).filter(([m]) => +m <= n).map(([, k]) => k);
  // how many kinds on this board: Normal 1-2, Hard 2, Super Hard 2-3 (never more than are unlocked)
  const nk = Math.min(kinds.length, tier === 0 ? 1 + (R() < 0.4 ? 1 : 0) : tier === 1 ? 2 : 2 + (R() < 0.5 ? 1 : 0));
  const pick = [], left = kinds.slice(), newest = INTRO[lastIntro];
  if (n - lastIntro < 10 && R() < 0.6) { pick.push(newest); left.splice(left.indexOf(newest), 1); }   // the fresh one shows up more
  while (pick.length < nk) pick.push(left.splice(Math.floor(R() * left.length), 1)[0]);
  const out = { ...NONE };
  for (const k of pick) out[FIELD[k]] = amt(FIELD[k]);
  return out;
}
// place blockers on a level; returns the B map for solve() or null. One blocker per strand.
const SLACK = [3, 2, 1];   // spare moves on a bomb: Normal / Hard / Super Hard (intro level: 2)
const at = (t, f) => t.P[Math.min(t.P.length - 1, Math.round(f * (t.P.length - 1)))];
function anchorDist(a, b) { let best = 1e9; for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) { const p = at(a, 0.25 + 0.5 * i / 20), q = at(b, 0.25 + 0.5 * j / 20), d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < best) best = d; } return best; }
function place(T, want, tier, R) {
  const base = solve(T); if (!base.ok) return null;
  const L = base.layer, used = new Set(), B = { ice: {}, key: {}, arrow: {}, bomb: {}, chain: {} };
  const long = t => t.len >= 1.1;                                             // room for a lock / key / badge / bomb mid-strand
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ok = () => solve(T, B).ok;
  const intro = !!want.intro, gone0 = new Set();
  for (let k = 0; k < want.locks; k++) {
    let done = false;
    for (const lt of shuffle(T.filter(t => !used.has(t.id) && long(t) && L.get(t.id) >= 2))) {
      for (const kt of shuffle(T.filter(t => !used.has(t.id) && t !== lt && long(t) && L.get(t.id) < L.get(lt.id)))) {
        B.key[kt.id] = lt.id; if (ok()) { used.add(kt.id); used.add(lt.id); done = true; break; } delete B.key[kt.id];
      }
      if (done) break;
    }
    if (!done) return null;
  }
  for (let k = 0; k < want.chains; k++) {   // a long pair, one strand free sooner than the other, chain 0.6-2 long
    const opts = [];
    for (const a of T) for (const b of T) if (a !== b && !used.has(a.id) && !used.has(b.id) && a.len >= 1.2 && b.len >= 1.2 && L.get(a.id) < L.get(b.id)) {
      const d = anchorDist(a, b); if (d < 0.6 || d > 2) continue;
      opts.push({ a, b, score: Math.abs(d - 1) + (L.get(b.id) - L.get(a.id) > 2 ? 0.5 : 0) + R() * (intro ? 0.05 : 0.6) });
    }
    opts.sort((x, y) => x.score - y.score);
    let done = false;
    for (const o of opts.slice(0, 40)) { B.chain[o.a.id] = o.b.id; if (ok()) { used.add(o.a.id); used.add(o.b.id); done = true; break; } delete B.chain[o.a.id]; }
    if (!done) return null;
  }
  for (let k = 0; k < want.ice; k++) {
    let done = false;
    for (const t of shuffle(T.filter(t => !used.has(t.id))).sort((a, b) => L.get(b.id) - L.get(a.id))) {   // deeper strands first
      B.ice[t.id] = ICE; if (ok()) { used.add(t.id); done = true; break; } delete B.ice[t.id];
    }
    if (!done) return null;
  }
  // arrows: every other one points the way that is blocked at the start (its free end only shakes: read the arrows!)
  const freeNow = (t, d) => !blocker(T, gone0, t, d);
  const oneWay = t => freeNow(t, 1) !== freeNow(t, -1);
  for (let k = 0; k < want.arrows; k++) {
    let done = false;
    const trapFirst = k % 2 === 0;
    for (const t of shuffle(T.filter(t => !used.has(t.id) && t.len >= 1)).sort((a, b) => oneWay(b) - oneWay(a))) {
      const trapDir = oneWay(t) ? (freeNow(t, 1) ? -1 : 1) : 0;
      const dirs = trapDir ? (trapFirst ? [trapDir, -trapDir] : [-trapDir, trapDir]) : (R() < 0.5 ? [1, -1] : [-1, 1]);
      for (const d of dirs) { B.arrow[t.id] = d; if (ok()) { used.add(t.id); done = true; break; } delete B.arrow[t.id]; }
      if (done) break;
    }
    if (!done) return null;
  }
  // bombs last: on the strand whose earliest launch move is closest to 3 (it must be a real race, not a long wait);
  // count = that move + spare moves
  for (let k = 0; k < want.bombs; k++) {
    const opts = [];
    for (const t of T.filter(t => !used.has(t.id) && t.len >= 1 && L.get(t.id) >= 2)) {
      for (let n = 2; n <= 8; n++) { B.bomb[t.id] = n; if (ok()) { opts.push([t, n, Math.abs(n - 3) + R() * (intro ? 0.01 : 1.5)]); break; } }
      delete B.bomb[t.id];
    }
    if (!opts.length) return null;
    const [t, n] = opts.sort((a, b) => a[2] - b[2])[0];
    B.bomb[t.id] = n + (intro ? 2 : SLACK[tier]); used.add(t.id);
  }
  return B;
}

fs.mkdirSync(new URL('data/levels/v2/', ROOT), { recursive: true });
const order = head.slice(), diff = { ...C.diff }, rows = [], log = [];
const KEYS = ['ice', 'key', 'arrow', 'bomb', 'chain'];
const statsRow = (name, I, d, B) => [name, I.tapes, I.rounds, I.free0, d, ...KEYS.map(k => Object.keys(B[k]).length)];
const EMPTY = () => ({ ice: {}, key: {}, arrow: {}, bomb: {}, chain: {} });
head.forEach(n => { rows.push(statsRow(n, info[n], 0, EMPTY())); diff[n] = 0; });
const taken = new Set();
const any = w => w.ice || w.locks || w.arrows || w.bombs || w.chains;
for (const s of slots.sort((a, b) => a.n - b.n)) {
  const R = rng(s.n * 7919 + 13);
  let want = plan(s.n, s.tier, R), name = s.name, res = null;
  // if this level cannot carry the planned blockers, swap in the nearest-difficulty level from later slots that can
  const tryName = nm => any(want) ? place(info[nm].T, want, s.tier, rng(s.n * 31 + nm.length)) : EMPTY();
  res = tryName(name);
  if (!res && !PIN[s.n]) {
    const later = slots.filter(x => x.n > s.n && !taken.has(x.name) && !PIN[x.n]).sort((a, b) => Math.abs(info[a.name].score - info[name].score) - Math.abs(info[b.name].score - info[name].score));
    for (const x of later.slice(0, 40)) { const r = tryName(x.name); if (r) { const t = x.name; x.name = name; name = t; res = r; log.push(`L${s.n}: swapped in ${name}`); break; } }
  }
  if (!res) { log.push(`L${s.n}: no room for ${JSON.stringify(want)} on ${name}, left without blockers`); want = { ...NONE }; res = EMPTY(); }
  taken.add(name);
  const L = JSON.parse(JSON.stringify(info[name].L));
  for (const t of L.tapes) { for (const k of KEYS) delete t[k]; for (const k of KEYS) if (res[k][t.id]) t[k] = res[k][t.id]; }
  if (want.intro) L.blkIntro = want.intro; else delete L.blkIntro;
  if (L.tut && L.tut.type === 1) delete L.tut;                         // the first-move tutorial belongs to level 1 only
  const nm = 'v2/' + name;
  L.name = nm; L.source = name; L.diff = s.tier;
  fs.writeFileSync(new URL(`data/levels/${nm}.json`, ROOT), JSON.stringify(L));
  order.push(nm); diff[nm] = s.tier;
  rows.push(statsRow(nm, info[name], s.tier, res));
}
// v2 files the order no longer uses (older builds) are removed
for (const f of fs.readdirSync(new URL('data/levels/v2/', ROOT))) if (f.endsWith('.json') && !order.includes('v2/' + f.slice(0, -5))) fs.unlinkSync(new URL('data/levels/v2/' + f, ROOT));
for (const k of Object.keys(diff)) if (k.startsWith('v2/') && !order.includes(k)) delete diff[k];
C.orderV1 = base; C.order = order; C.diff = diff;
fs.writeFileSync(new URL('data/config.json', ROOT), JSON.stringify(C));
fs.writeFileSync(new URL('data/level_stats.json', ROOT), JSON.stringify({ note: 'per main-order level: [name, strands, rounds, free at start, diff, ice strands, lock pairs, arrows, bombs, chain pairs]; built by tools/blockerize.mjs', rows }));
const T = rows.slice(HEAD);
const avg = T => [0, 1, 2].map(t => { const r = T.filter(x => x[4] === t), m = k => (r.reduce((a, x) => a + x[k], 0) / r.length).toFixed(1); return `${['N', 'H', 'SH'][t]} ${r.length} lv, rounds ${m(2)}, strands ${m(1)}, ice ${m(5)}, locks ${m(6)}, arrows ${m(7)}, bombs ${m(8)}, chains ${m(9)}`; });
console.log('levels 8-400\n' + avg(T).join('\n'));
console.log('levels 11-60\n' + avg(rows.slice(10, 60)).join('\n'));
console.log('levels 11-400 without blockers:', rows.slice(10).filter(x => !x.slice(5).some(Boolean)).length);
const tag = r => ['i', 'k', 'a', 'b', 'c'].map((c, j) => r[5 + j] ? c + r[5 + j] : '').join('');
console.log('first 70:', rows.slice(0, 70).map((r, i) => `${i + 1}:${['N', 'H', 'S'][r[4]]}${tag(r)}`).join(' '));
console.log(log.length ? log.join('\n') : 'no swaps needed');
