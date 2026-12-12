// Faults in generated geometry that are hard to see and easy to measure. No dependencies; works on any BufferGeometry.
//   import { auditGeometry, auditScene, latheVolume } from './audit-geometry.mjs';
//   auditGeometry(geo)      -> { tris, size: [x, y, z], volume, faults: [...] }
//   auditScene(root, depth) -> every fault under an Object3D, with the path to each mesh
//   latheVolume(profile)    -> negative when [[r, y], ...] is listed top-down, i.e. inside out
// In a page: paste the functions in through the test harness's `hook`, or page.addScriptTag({ type: 'module' }).
export const latheVolume = P => { let v = 0; for (let i = 1; i < P.length; i++) { const [a, y0] = P[i - 1], [b, y1] = P[i]; v += (a * a + a * b + b * b) / 3 * (y1 - y0); } return v * Math.PI; };

export function auditGeometry(geo, { open = false } = {}) {
  const p = geo.attributes.position, a = p.array, n = p.count, ix = geo.index ? geo.index.array : null, T = (ix ? ix.length : n) / 3, faults = [];
  let nan = 0; const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const v = p.getComponent(i, k); if (!Number.isFinite(v)) nan++; else { if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } }
  const size = lo.map((v, k) => hi[k] - v), big = Math.max(...size) || 1; if (nan) faults.push(`${nan} coordinates are NaN or infinite: the whole mesh may vanish`);
  // weld by position, so seams in the UVs do not count as holes
  const id = new Map(), w = new Uint32Array(n), q = 1e5 / big; for (let i = 0; i < n; i++) { const k = `${Math.round(p.getX(i) * q)},${Math.round(p.getY(i) * q)},${Math.round(p.getZ(i) * q)}`; if (!id.has(k)) id.set(k, i); w[i] = id.get(k); }
  let vol = 0, flat = 0, against = 0; const edges = new Map(), parent = new Map(), root = x => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; }, N = geo.attributes.normal, tri = [];
  for (let t = 0; t < T; t++) { const r = [0, 1, 2].map(k => ix ? ix[t * 3 + k] : t * 3 + k), [A, B, C] = r.map(i => [p.getX(i), p.getY(i), p.getZ(i)]), c = [(B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])];
    const ar = Math.hypot(...c) / 2; if (!(ar > big * big * 1e-12)) { flat++; continue; } const v = (A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6; vol += v;
    if (N) { let d = 0; for (const i of r) d += N.getX(i) * c[0] + N.getY(i) * c[1] + N.getZ(i) * c[2]; if (d < 0) against++; }
    const W = r.map(i => w[i]); for (const x of W) if (!parent.has(x)) parent.set(x, x); parent.set(root(W[0]), root(W[1])); parent.set(root(W[1]), root(W[2])); tri.push([W[0], v]);
    for (let k = 0; k < 3; k++) { const x = W[k], y = W[(k + 1) % 3]; if (x === y) continue; const key = x < y ? `${x}_${y}` : `${y}_${x}`, e = edges.get(key) || [0, 0, x]; e[x < y ? 0 : 1]++; edges.set(key, e); } }
  // each connected shell on its own: one inside-out part hides easily in the sum of a merged mesh
  const shells = new Map(); for (const [x, v] of tri) { const r = root(x), s = shells.get(r) || { v: 0, holes: 0, n: 0 }; s.v += v; s.n++; shells.set(r, s); } let mixed = 0; for (const [f, b, x] of edges.values()) { if (f + b === 1) shells.get(root(x)).holes++; else if (f !== b) mixed++; }
  const closed = [...shells.values()].filter(s => !s.holes), inside = closed.filter(s => s.v < -1e-9 * big ** 3), holes = [...shells.values()].filter(s => s.holes);
  if (inside.length) faults.push(`${inside.length} of ${closed.length} closed shells are inside out (${inside.reduce((m, s) => m + s.n, 0)} triangles): reverse the profile or the index order`);
  if (holes.length && !open) faults.push(`${holes.length} shells have open edges: fine for a sheet, but on a solid the back can be seen through them`);
  if (mixed) faults.push(`${mixed} edges join triangles wound in opposite directions, or more than two triangles`); if (against) faults.push(`${against} triangles face against their own normals`); if (T && flat / T > .4) faults.push(`${flat} of ${T} triangles have no area`);
  return { tris: T, size: size.map(v => +v.toPrecision(3)), volume: +vol.toPrecision(4), shells: shells.size, faults };
}

export function auditScene(root, opt) { const out = []; root.traverse(o => { if (!o.isMesh || !o.geometry.attributes.position) return; const r = auditGeometry(o.geometry, opt); let path = o.name || o.type; for (let p = o.parent; p && p !== root; p = p.parent) path = (p.name || p.type) + '/' + path;
  if (r.faults.some(f => /inside out/.test(f)) && [].concat(o.material).every(m => m && m.side === 1)) r.faults = r.faults.filter(f => !/inside out/.test(f));   // a sky dome is meant to be seen from within
  if (o.matrixWorld.determinant() < 0) r.note = 'mirrored by a negative scale (three.js flips the winding for this; merged geometry does not)'; if (r.faults.length) out.push({ path, ...r }); }); return out; }
