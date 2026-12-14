// Build the blocker level set (v2): re-order levels 11+ by difficulty and add Ice / Lock-Key blockers.
// usage: node tools/blockerize.mjs            -> writes data/levels/v2/*.json, updates data/config.json (order, diff) and
//                                                data/level_stats.json; prints a summary. Original level files are untouched.
//
// Rules (level numbers are 1-based; v3, Henry feedback: blockers earlier and denser, Hard 1/5 + Super Hard 1/10):
//  - levels 1-7 stay as they are (tap / hint / pinch tutorials, Hint unlock at 4, Cut unlock at 7)
//  - difficulty: level 10 and every level ending in 4 or 7 = Hard, every level ending in 0 from 20 = Super Hard, others
//    Normal (no Nightmare any more). The pool of levels 8-400 is re-ordered so each slot gets a level whose measured
//    difficulty fits its tier (Hard / Super Hard get clearly bigger levels) and blockers scale with the tier
//  - Ice: level 8 introduces it (PIN level27, blkIntro 'ice'), 9-12 carry ice
//  - Lock & Key: level 13 introduces it (PIN new21, blkIntro 'lock', the key hand), every level 14-50 has blockers
//  - PIN = level number -> source level forced into that slot (add the new blocker intro levels here to slot them in)
//  - every blocker level is checked with a greedy solver that knows the blocker rules (removal never blocks anything,
//    so greedy is exact): a frozen strand needs `ice` other strands cleared first; a locked strand needs its key strand gone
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
  return L.tapes.map(d => { const P = sample(d.segs); return { id: d.id, P, len: arcLen(P), rS: BALL_R * (d.ev || 1), rE: BALL_R * (d.eev || 1) }; });
}
// greedy solve with blockers; returns { ok, rounds, order (ids), layer: Map id -> round }
function solve(T, ice = {}, key = {}) {   // ice: id -> stages; key: keyId -> lockedId
  const gone = new Set(), lockOf = {}; for (const [k, l] of Object.entries(key)) lockOf[l] = k;
  const clear = (t, dir) => {
    const obs = [];
    for (const u of T) if (u !== t && !gone.has(u.id)) { obs.push([...u.P[0], u.rS]); obs.push([...u.P[u.P.length - 1], u.rE]); }
    const rm = SWEEP * ((dir > 0 ? t.rS : t.rE) / BALL_R), pts = dir > 0 ? t.P : [...t.P].reverse();
    for (const p of pts) for (const o of obs) { const lim = rm + o[2] - SKIN; if ((p[0] - o[0]) ** 2 + (p[1] - o[1]) ** 2 < lim * lim) return false; }
    return true;
  };
  const free = t => (ice[t.id] || 0) <= gone.size && !(lockOf[t.id] && !gone.has(lockOf[t.id]));
  const layer = new Map(); let round = 0;
  for (; ;) {   // rounds: everything removable now goes together (round = how deep a strand sits)
    const now = T.filter(t => !gone.has(t.id) && free(t) && (clear(t, 1) || clear(t, -1)));
    if (!now.length) break;
    round++;
    // remove one at a time inside a round so ice counts stay exact, but tag all with this round
    for (const t of now) { layer.set(t.id, round); gone.add(t.id); }
  }
  return { ok: gone.size === T.length, rounds: round, layer, left: T.length - gone.size };
}
// seeded rng per level so the build is reproducible
const rng = s => () => ((s = (s * 16807) % 2147483647) / 2147483647);

const C = rd('data/config.json');
const base = C.orderV1 || C.order;                 // always rebuild from the original v1 order
const HEAD = 7, PIN = { 8: 'level27', 13: 'new21' };
const head = base.slice(0, HEAD), pool = base.slice(HEAD);
const info = {};
for (const n of base) {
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
byTarget.forEach((s, i) => { s.name = byScore[i]; });

// blocker plan for a level number
function plan(n, tier, R) {
  if (n < 8) return { ice: 0, locks: 0 };
  if (n === 8) return { ice: 1, locks: 0, intro: 'ice' };
  if (n <= 12) return { ice: tier ? 2 + (R() < 0.5 ? 1 : 0) : 1 + (R() < 0.4 ? 1 : 0), locks: 0 };
  if (n === 13) return { ice: 0, locks: 1, intro: 'lock' };
  if (n <= 16) return { ice: tier ? 2 : (R() < 0.5 ? 1 : 0), locks: 1 + (tier ? 1 : 0) };
  if (tier === 2) return { ice: 3 + (R() < 0.5 ? 1 : 0), locks: 2 };                 // Super Hard: both, heavy
  if (tier === 1) return { ice: 2 + (R() < 0.4 ? 1 : 0), locks: 1 + (R() < 0.5 ? 1 : 0) };   // Hard: both
  const p = R();
  if (n > 50 && p < 0.2) return { ice: 0, locks: 0 };                                 // a breather now and then (none before 50)
  if (p < 0.55) return { ice: 1 + (R() < 0.45 ? 1 : 0), locks: 0 };
  if (p < 0.8) return { ice: 0, locks: 1 };
  return { ice: 1, locks: 1 };
}
// place blockers on a level; returns { ice: {id: 3}, key: {keyId: lockId} } or null
function place(T, want, R) {
  const base = solve(T); if (!base.ok) return null;
  const L = base.layer, used = new Set(), ice = {}, key = {};
  const long = t => t.len >= 1.1;                                             // room for a lock / key icon mid-strand
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  for (let k = 0; k < want.locks; k++) {
    let done = false;
    const locks = shuffle(T.filter(t => !used.has(t.id) && long(t) && L.get(t.id) >= 2));
    for (const lt of locks) {
      const keys = shuffle(T.filter(t => !used.has(t.id) && t !== lt && long(t) && L.get(t.id) < L.get(lt.id)));
      for (const kt of keys) {
        const k2 = { ...key, [kt.id]: lt.id };
        if (solve(T, ice, k2).ok) { Object.assign(key, k2); used.add(kt.id); used.add(lt.id); done = true; break; }
      }
      if (done) break;
    }
    if (!done) return null;
  }
  for (let k = 0; k < want.ice; k++) {
    let done = false;
    const cands = shuffle(T.filter(t => !used.has(t.id))).sort((a, b) => L.get(b.id) - L.get(a.id));   // deeper strands first
    for (const t of cands) {
      const i2 = { ...ice, [t.id]: ICE };
      if (solve(T, i2, key).ok) { Object.assign(ice, i2); used.add(t.id); done = true; break; }
    }
    if (!done) return null;
  }
  return { ice, key };
}

fs.mkdirSync(new URL('data/levels/v2/', ROOT), { recursive: true });
const order = head.slice(), diff = { ...C.diff }, rows = [], log = [];
const statsRow = (name, n, I, d, nIce, nLock) => [name, I.tapes, I.rounds, I.free0, d, nIce, nLock];
head.forEach((n, i) => { rows.push(statsRow(n, i + 1, info[n], 0, 0, 0)); diff[n] = 0; });
const taken = new Set();
for (const s of slots.sort((a, b) => a.n - b.n)) {
  const R = rng(s.n * 7919 + 13);
  let want = plan(s.n, s.tier, R), name = s.name, res = null;
  // if this level cannot carry the planned blockers, swap in the nearest-difficulty level from later slots that can
  const tryName = nm => { const T = info[nm].T; return (want.ice || want.locks) ? place(T, want, rng(s.n * 31 + nm.length)) : { ice: {}, key: {} }; };
  res = tryName(name);
  if (!res) {
    const later = slots.filter(x => x.n > s.n && !taken.has(x.name) && !PIN[x.n] && !PIN[s.n]).sort((a, b) => Math.abs(info[a.name].score - info[name].score) - Math.abs(info[b.name].score - info[name].score));
    for (const x of later.slice(0, 40)) { const r = tryName(x.name); if (r) { const t = x.name; x.name = name; name = t; res = r; log.push(`L${s.n}: swapped in ${name}`); break; } }
  }
  if (!res) { log.push(`L${s.n}: no room for ${JSON.stringify(want)} on ${name}, left without blockers`); want = { ice: 0, locks: 0 }; res = { ice: {}, key: {} }; }
  taken.add(name);
  const L = JSON.parse(JSON.stringify(info[name].L));
  for (const t of L.tapes) { delete t.ice; delete t.key; if (res.ice[t.id]) t.ice = res.ice[t.id]; if (res.key[t.id]) t.key = res.key[t.id]; }
  if (want.intro) L.blkIntro = want.intro; else delete L.blkIntro;
  if (L.tut && L.tut.type === 1) delete L.tut;                         // the first-move tutorial belongs to level 1 only
  const nm = 'v2/' + name;
  L.name = nm; L.source = name; L.diff = s.tier;
  fs.writeFileSync(new URL(`data/levels/${nm}.json`, ROOT), JSON.stringify(L));
  order.push(nm); diff[nm] = s.tier;
  rows.push(statsRow(nm, s.n, info[name], s.tier, Object.keys(res.ice).length, Object.keys(res.key).length));
}
C.orderV1 = base; C.order = order; C.diff = diff;
fs.writeFileSync(new URL('data/config.json', ROOT), JSON.stringify(C));
fs.writeFileSync(new URL('data/level_stats.json', ROOT), JSON.stringify({ note: 'per main-order level: [name, strands, rounds, free at start, diff, ice strands, lock pairs]; built by tools/blockerize.mjs', rows }));
const T = rows.slice(HEAD);
const avg = T => [0, 1, 2].map(t => { const r = T.filter(x => x[4] === t), m = k => (r.reduce((a, x) => a + x[k], 0) / r.length).toFixed(1); return `${['N', 'H', 'SH'][t]} ${r.length} lv, rounds ${m(2)}, strands ${m(1)}, ice ${m(5)}, locks ${m(6)}`; });
console.log('levels 8-400\n' + avg(T).join('\n'));
console.log('levels 8-50\n' + avg(rows.slice(HEAD, 50)).join('\n'));
console.log('blockers in 1-50:', rows.slice(0, 50).filter(x => x[5] || x[6]).length, 'levels');
console.log('with ice', T.filter(x => x[5]).length, 'with locks', T.filter(x => x[6]).length, 'both', T.filter(x => x[5] && x[6]).length);
console.log('first 50:', rows.slice(0, 50).map((r, i) => `${i + 1}:${['N', 'H', 'S', 'X'][r[4]]}${r[5] ? 'i' + r[5] : ''}${r[6] ? 'k' + r[6] : ''}`).join(' '));
console.log(log.length ? log.join('\n') : 'no swaps needed');
