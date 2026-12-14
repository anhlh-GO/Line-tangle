// Build the 3 intro levels for the new blockers (one-way Arrow, count-down Bomb, Chained pair) and check them with a
// solver that knows those rules.
// usage: node tools/newblockers.mjs          -> writes data/levels/v2/blk_arrow.json, blk_bomb.json, blk_chain.json,
//                                               appends them (once) to the END of data/config.json "order" as one block
//        node tools/newblockers.mjs --check  -> only re-checks the three files (and any level with arrow/bomb/chain)
//
// Rules (same as js/board.js):
//  - arrow: the strand leaves only in its arrow direction (1 = start ball rolls to the end); a blocked arrow strand only shakes
//  - bomb N: every launched move counts it down; it must be launched at move <= N (launching it at move N is still in time)
//  - chain: both strands leave in one move, only when both routes are free at the same time (each other's balls included)
// Removal never blocks anything, so a greedy solver is exact for arrow / chain; for bombs it plays the bomb strand as soon
// as it can and otherwise removes a strand that is in the bomb strand's way, which gives the fewest moves to reach it.
import fs from 'fs';
const ROOT = new URL('../', import.meta.url);
const rd = p => JSON.parse(fs.readFileSync(new URL(p, ROOT)));
const BALL_R = 0.2, SWEEP = 0.2, SKIN = 0.1;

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
const prep = L => L.tapes.map(d => { const P = sample(d.segs); return { id: d.id, P, len: arcLen(P), rS: BALL_R * (d.ev || 1), rE: BALL_R * (d.eev || 1) }; });

// first strand whose ball sits on t's route (dir), or null when the route is clear
function blocker(T, gone, t, dir) {
  const rm = SWEEP * ((dir > 0 ? t.rS : t.rE) / BALL_R), pts = dir > 0 ? t.P : [...t.P].reverse();
  for (const p of pts) for (const u of T) {
    if (u === t || gone.has(u.id)) continue;
    for (const o of [[...u.P[0], u.rS], [...u.P[u.P.length - 1], u.rE]]) { const lim = rm + o[2] - SKIN; if ((p[0] - o[0]) ** 2 + (p[1] - o[1]) ** 2 < lim * lim) return u; }
  }
  return null;
}
// B = { arrow: {id: 1|-1}, bomb: {id: N}, chain: {id: partnerId} (both ways) }
function solve(T, B = {}) {
  const arrow = B.arrow || {}, bomb = B.bomb || {}, chain = {};
  for (const [a, b] of Object.entries(B.chain || {})) { chain[a] = b; chain[b] = a; }
  const byId = Object.fromEntries(T.map(t => [t.id, t])), gone = new Set(), seq = [], count = { ...bomb };
  const dirs = t => arrow[t.id] ? [arrow[t.id]] : [1, -1];
  const freeDir = t => { for (const d of dirs(t)) if (!blocker(T, gone, t, d)) return d; return 0; };
  const move = t => { const d = freeDir(t); if (!d) return null; const u = chain[t.id] && byId[chain[t.id]]; if (u && !gone.has(u.id)) { const du = freeDir(u); if (!du) return null; return [[t, d], [u, du]]; } return [[t, d]]; };
  let boom = 0;
  for (; ;) {
    const left = T.filter(t => !gone.has(t.id)); if (!left.length) break;
    const opts = left.map(t => [t, move(t)]).filter(x => x[1]);
    if (!opts.length) break;
    // bomb strands first (lowest count), then a strand in a bomb strand's way, then the first free one
    const bombs = left.filter(t => count[t.id]).sort((a, b) => count[a.id] - count[b.id]);
    let pick = opts.find(([t]) => bombs.includes(t));
    if (!pick && bombs.length) { const want = new Set(); for (const b of bombs) for (const d of dirs(b)) { const u = blocker(T, gone, b, d); if (u) want.add(u.id); } pick = opts.find(([t]) => want.has(t.id)); }
    if (!pick) pick = opts[0];
    for (const [t, d] of pick[1]) { gone.add(t.id); seq.push(t.id + (d > 0 ? '+' : '-')); }
    for (const t of left) if (count[t.id] && !gone.has(t.id)) { count[t.id]--; if (count[t.id] <= 0) boom++; }
    seq.push('|');
  }
  const moves = seq.filter(x => x === '|').length;
  return { ok: gone.size === T.length && !boom, left: T.length - gone.size, boom, moves, seq: seq.join(' ').replace(/ \|/g, ',').replace(/,$/, '') };
}
// how many moves until each strand can first leave (any direction), with plain rules
function rounds(T) {
  const gone = new Set(), layer = {}; let r = 0;
  for (; ;) { const now = T.filter(t => !gone.has(t.id) && (!blocker(T, gone, t, 1) || !blocker(T, gone, t, -1))); if (!now.length) break; r++; for (const t of now) { layer[t.id] = r; gone.add(t.id); } }
  return layer;
}

const BUILD = !process.argv.includes('--check') && !process.argv.includes('--scan');
const C = rd('data/config.json');
const OUT = {
  arrow: { src: 'level67', name: 'v2/blk_arrow' },
  bomb: { src: 'level61', name: 'v2/blk_bomb' },
  chain: { src: 'level16', name: 'v2/blk_chain' },
};

// ---- arrow: 4 one-way strands. Two of them point the way that is blocked at the start (their other end is free right
// away, so the first instinct shakes and the player learns to read the arrows), the rest point their free way.
function placeArrow(T) {
  const lay = rounds(T), arrow = {}, gone = new Set();
  const freeNow = (t, d) => !blocker(T, gone, t, d);
  // traps: free one way only right now; the arrow points the OTHER (blocked) way, and the board must still be solvable
  const traps = T.filter(t => t.len >= 1 && freeNow(t, 1) !== freeNow(t, -1));
  for (const t of traps) {
    if (Object.keys(arrow).length >= 2) break;
    const a2 = { ...arrow, [t.id]: freeNow(t, 1) ? -1 : 1 }; if (solve(T, { arrow: a2 }).ok) Object.assign(arrow, a2);
  }
  // the rest: point the way that is free first (start ball first when both are)
  for (const t of T.filter(t => !arrow[t.id] && t.len >= 1).sort((a, b) => lay[a.id] - lay[b.id] || b.len - a.len)) {
    if (Object.keys(arrow).length >= 4) break;
    const order = freeNow(t, -1) && !freeNow(t, 1) ? [-1, 1] : [1, -1];
    for (const d of order) { const a2 = { ...arrow, [t.id]: d }; if (solve(T, { arrow: a2 }).ok) { Object.assign(arrow, a2); break; } }
  }
  return { arrow };
}
// ---- bomb: one bomb on a strand that needs 2-3 other moves first; count = fewest moves to reach it + 2 spare moves
function placeBomb(T) {
  const lay = rounds(T);
  const cands = T.filter(t => lay[t.id] >= 2 && t.len >= 1).sort((a, b) => Math.abs(lay[a.id] - 3) - Math.abs(lay[b.id] - 3) || b.len - a.len);
  for (const t of cands) {
    for (let n = 2; n <= 8; n++) if (solve(T, { bomb: { [t.id]: n } }).ok) { const N = n + 2; return { bomb: { [t.id]: N }, need: n }; }
  }
  return null;
}
// ---- chain: one pair of long strands, one free at the start and its partner one or two moves deep, so the player clears
// the partner's way first. The chain is drawn between the closest points of the two middle halves (as js/board.js does),
// which must be 0.6-2 apart: long enough for a few links, short enough to read as one pair
const at = (t, f) => t.P[Math.min(t.P.length - 1, Math.round(f * (t.P.length - 1)))];
function anchorDist(a, b) { let best = 1e9; for (let i = 0; i <= 28; i++) for (let j = 0; j <= 28; j++) { const p = at(a, 0.25 + 0.5 * i / 28), q = at(b, 0.25 + 0.5 * j / 28), d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < best) best = d; } return best; }
function placeChain(T) {
  const lay = rounds(T), opts = [];
  for (const a of T) for (const b of T) if (a !== b && lay[a.id] === 1 && lay[b.id] >= 2 && lay[b.id] <= 3 && a.len >= 1.5 && b.len >= 1.5) {
    const d = anchorDist(a, b);
    if (d < 0.6 || d > 2) continue;
    if (!solve(T, { chain: { [a.id]: b.id } }).ok) continue;
    opts.push({ a, b, d, score: Math.abs(d - 1) + (lay[b.id] === 2 ? 0 : 0.3) - Math.min(a.len, b.len) * 0.05 });
  }
  opts.sort((x, y) => x.score - y.score);
  return opts.length ? { chain: { [opts[0].a.id]: opts[0].b.id }, d: +opts[0].d.toFixed(2) } : null;
}
const PLACE = { arrow: placeArrow, bomb: placeBomb, chain: placeChain };

if (process.argv.includes('--scan')) {   // which unused source levels can carry which blocker
  const srcs = process.argv.slice(process.argv.indexOf('--scan') + 1);
  for (const n of srcs) {
    const T = prep(rd(`data/levels/${n}.json`)), lay = rounds(T), plain = solve(T);
    const row = [n, T.length + ' strands', 'depth ' + Math.max(...Object.values(lay)), 'moves ' + plain.moves];
    for (const [k, f] of Object.entries(PLACE)) { const r = f(T); row.push(k + ':' + (r ? JSON.stringify(r) : '-')); }
    console.log(row.join('  '));
  }
  process.exit(0);
}
if (BUILD) {
  for (const [kind, o] of Object.entries(OUT)) {
    const L = rd(`data/levels/${o.src}.json`), T = prep(L), res = PLACE[kind](T);
    if (!res) { console.log(kind, 'no placement on', o.src); process.exit(1); }
    for (const t of L.tapes) {
      delete t.ice; delete t.key; delete t.arrow; delete t.bomb; delete t.chain;
      if (res.arrow && res.arrow[t.id]) t.arrow = res.arrow[t.id];
      if (res.bomb && res.bomb[t.id]) t.bomb = res.bomb[t.id];
      if (res.chain && res.chain[t.id]) t.chain = res.chain[t.id];
    }
    delete L.tut; L.name = o.name; L.source = o.src; L.diff = 0; L.blkIntro = kind;
    fs.writeFileSync(new URL(`data/levels/${o.name}.json`, ROOT), JSON.stringify(L));
  }
  // one block at the end of the main order (another branch re-orders the early levels; move the block where it belongs)
  const names = Object.values(OUT).map(o => o.name);
  C.order = C.order.filter(n => !names.includes(n)).concat(names);
  fs.writeFileSync(new URL('data/config.json', ROOT), JSON.stringify(C));
}
// ---- check
for (const [kind, o] of Object.entries(OUT)) {
  const L = rd(`data/levels/${o.name}.json`), T = prep(L), B = { arrow: {}, bomb: {}, chain: {} };
  for (const t of L.tapes) { if (t.arrow) B.arrow[t.id] = t.arrow; if (t.bomb) B.bomb[t.id] = t.bomb; if (t.chain) B.chain[t.id] = t.chain; }
  const r = solve(T, B), plain = solve(T);
  console.log(`${o.name} (${kind}, from ${o.src}, ${T.length} strands, level ${C.order.indexOf(o.name) + 1}): ${r.ok ? 'OK' : 'STUCK'} in ${r.moves} moves (plain ${plain.moves})`,
    JSON.stringify(Object.fromEntries(Object.entries(B).filter(([, v]) => Object.keys(v).length))));
  console.log('   ', r.seq);
}
