// Build the blocker level set (v2): re-order levels 11+ by difficulty and add Ice / Lock-Key blockers.
// usage: node tools/blockerize.mjs            -> writes data/levels/v2/*.json, updates data/config.json (order, diff) and
//                                                data/level_stats.json; prints a summary. Original level files are untouched.
//
// Rules (level numbers are 1-based):
//  - levels 1-10 stay as they are
//  - difficulty from level 11: last digit 3 or 8 = Hard (medium), 5 = Super Hard, 0 = Nightmare, others = Normal;
//    the pool of levels 11-400 is re-ordered so each slot gets a level whose measured difficulty fits its tier, rising slowly
//  - Ice from level 11: 11-13 introduce it (ice only), later levels may have ice
//  - Lock & Key from level 21: 21-23 introduce it (lock only), later levels may have ice, locks or both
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
const head = base.slice(0, 10), pool = base.slice(10);
const info = {};
for (const n of base) {
  const L = rd(`data/levels/${n}.json`), T = prep(L), s = solve(T);
  const free0 = [...s.layer.values()].filter(r => r === 1).length;
  info[n] = { L, T, tapes: T.length, rounds: s.rounds, free0, ok: s.ok,
    score: s.rounds * 1.0 + T.length * 0.06 + (1 - free0 / T.length) * 1.5 };
}
// slots 11..400: tier by last digit, target rises with the level number
const tierOf = n => { const d = n % 10; return d === 3 || d === 8 ? 1 : d === 5 ? 2 : d === 0 ? 3 : 0; };
const BONUS = [0, 0.55, 0.95, 1.35];
const slots = pool.map((_, i) => { const n = i + 11; return { n, tier: tierOf(n), target: (n / 400) * 1.2 + BONUS[tierOf(n)] }; });
const byScore = pool.slice().sort((a, b) => info[a].score - info[b].score);
const byTarget = slots.slice().sort((a, b) => a.target - b.target || a.n - b.n);
byTarget.forEach((s, i) => { s.name = byScore[i]; });

// blocker plan for a level number
function plan(n, tier, R) {
  if (n < 11) return { ice: 0, locks: 0 };
  if (n <= 13) return { ice: n === 13 ? 2 : 1, locks: 0, intro: n === 11 ? 'ice' : null };
  if (n <= 20) return { ice: R() < 0.65 || tier >= 2 ? 1 + (tier >= 2 ? 1 : 0) + (R() < 0.25 ? 1 : 0) : 0, locks: 0 };
  if (n <= 23) return { ice: 0, locks: n === 23 ? 2 : 1, intro: n === 21 ? 'lock' : null };
  const p = R(), heavy = tier >= 2;
  if (p < (heavy ? 0.1 : 0.25)) return { ice: 0, locks: 0 };                       // a breather now and then
  const both = heavy ? p > 0.45 : p > 0.75, iceOnly = !both && R() < 0.55;
  const ice = both || iceOnly ? 1 + (heavy ? 1 : 0) + (R() < 0.3 ? 1 : 0) : 0;
  const locks = both || !iceOnly ? 1 + (heavy && R() < 0.5 ? 1 : 0) : 0;
  return { ice, locks };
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
head.forEach((n, i) => rows.push(statsRow(n, i + 1, info[n], C.diff[n] || 0, 0, 0)));
const taken = new Set();
for (const s of slots.sort((a, b) => a.n - b.n)) {
  const R = rng(s.n * 7919 + 13);
  let want = plan(s.n, s.tier, R), name = s.name, res = null;
  // if this level cannot carry the planned blockers, swap in the nearest-difficulty level from later slots that can
  const tryName = nm => { const T = info[nm].T; return (want.ice || want.locks) ? place(T, want, rng(s.n * 31 + nm.length)) : { ice: {}, key: {} }; };
  res = tryName(name);
  if (!res) {
    const later = slots.filter(x => x.n > s.n && !taken.has(x.name)).sort((a, b) => Math.abs(info[a.name].score - info[name].score) - Math.abs(info[b.name].score - info[name].score));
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
const T = rows.slice(10);
const avg = k => [0, 1, 2, 3].map(t => { const r = T.filter(x => x[4] === t); return `${['N', 'H', 'SH', 'NM'][t]} ${r.length} lv, rounds ${(r.reduce((a, x) => a + x[2], 0) / r.length).toFixed(1)}, strands ${(r.reduce((a, x) => a + x[1], 0) / r.length).toFixed(1)}`; });
console.log(avg().join('\n'));
console.log('with ice', T.filter(x => x[5]).length, 'with locks', T.filter(x => x[6]).length, 'both', T.filter(x => x[5] && x[6]).length);
console.log('first 30:', rows.slice(0, 30).map((r, i) => `${i + 1}:${['N', 'H', 'S', 'X'][r[4]]}${r[5] ? 'i' + r[5] : ''}${r[6] ? 'k' + r[6] : ''}`).join(' '));
console.log(log.length ? log.join('\n') : 'no swaps needed');
