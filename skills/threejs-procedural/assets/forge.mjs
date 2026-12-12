// A small modelling kit for three.js: turned shapes, lofts, slabs, and figures of merged, vertex-coloured parts.
// Paste what you need into the game, or import it. `T` is the THREE namespace, so it works with any way of loading three.
// Every closed shape here passes scripts/audit-geometry.mjs (no inward faces, no holes, no NaN).
export const makeForge = T => {
  const V2 = p => new T.Vector2(p[0], p[1]), V3 = p => new T.Vector3(p[0], p[1], p[2] || 0);
  /** turned shape. Profile [[radius, height], ...] runs UP the outside: [[R, 0], ..., [0, top]]. A solid starts on the axis: [0, 0].
   *  A hollow one lists its INSIDE first, top down to the rim, then the outside, rim up. Throws when it is the wrong way round */
  const lathe = (pts, { sides = 40, smooth = 0 } = {}) => {
    let v = 0; for (let i = 1; i < pts.length; i++) { const [a, y0] = pts[i - 1], [b, y1] = pts[i]; v += (a * a + a * b + b * b) * (y1 - y0); } if (v < 0) throw new Error('lathe: the profile runs top-down, so every face would point inward. Reverse it');
    const P = smooth ? new T.SplineCurve(pts.map(V2)).getPoints(smooth) : pts.map(V2); for (const p of P) p.x = Math.max(0, p.x); return new T.LatheGeometry(P, sides); };
  /** loft: a tube with its own cross-section at every station. prof(t) -> [a, b] radii (b towards the side), optionally [a, b, lobes, amount].
   *  Frames are carried along the path (parallel transport), so a steep or vertical stretch does not twist. Rounded ends */
  const loft = (path, prof, { stations = 16, sides = 12, cap = 3, blunt = .85 } = {}) => {
    const pts = path.map(V3), L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1]));
    const P = Array.from({ length: stations }, (_, s) => { const d = s / (stations - 1) * L[L.length - 1]; let k = 1; while (k < L.length - 1 && L[k] < d) k++; return pts[k - 1].clone().lerp(pts[k], (d - L[k - 1]) / (L[k] - L[k - 1] || 1)); });
    const tan = P.map((_, i) => P[Math.min(i + 1, stations - 1)].clone().sub(P[Math.max(i - 1, 0)]).normalize()), n = new T.Vector3(...(Math.abs(tan[0].z) > .9 ? [0, 1, 0] : [0, 0, 1])).cross(tan[0]).normalize(), rings = [], pos = [], uv = [], idx = [];
    const F = tan.map(t => { n.addScaledVector(t, -n.dot(t)).normalize(); return [n.clone(), t.clone().cross(n)]; });
    const R = (i, off, k, t) => rings.push({ c: P[i].clone().addScaledVector(tan[i], off), f: F[i], k, t });
    const ends = [0, 1].map(e => { const [a, b] = prof(e); return Math.max(a, b) * blunt; });
    for (let q = cap; q > 0; q--) { const h = q / (cap + 1) * Math.PI / 2; R(0, -Math.sin(h) * ends[0], Math.cos(h), 0); } for (let i = 0; i < stations; i++) R(i, 0, 1, i / (stations - 1)); for (let q = 1; q <= cap; q++) { const h = q / (cap + 1) * Math.PI / 2; R(stations - 1, Math.sin(h) * ends[1], Math.cos(h), 1); }
    for (const r of rings) { const [a, b, lobes = 0, amt = 0] = prof(r.t); for (let j = 0; j <= sides; j++) { const th = j / sides * Math.PI * 2, m = r.k * (1 + amt * Math.cos(lobes * th)), p = r.c.clone().addScaledVector(r.f[0], Math.cos(th) * a * m).addScaledVector(r.f[1], Math.sin(th) * b * m); pos.push(p.x, p.y, p.z); uv.push(j / sides, r.t); } }
    const W = sides + 1, N = rings.length, tip = e => { const i = e ? stations - 1 : 0, p = P[i].clone().addScaledVector(tan[i], (e ? 1 : -1) * ends[e]); pos.push(p.x, p.y, p.z); uv.push(.5, e); return pos.length / 3 - 1; }, A = tip(0), B = tip(1);
    for (let r = 0; r < N - 1; r++) for (let j = 0; j < sides; j++) { const a = r * W + j, b = a + 1, c = a + W, d = c + 1; idx.push(a, b, c, b, d, c); } for (let j = 0; j < sides; j++) idx.push(A, j + 1, j, B, (N - 1) * W + j, (N - 1) * W + j + 1);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  /** rounded rectangle block with a bevel; its front face is at z = 0 */
  const round = (w, h, r) => { const s = new T.Shape(), x = w / 2, y = h / 2; r = Math.min(r, x, y); s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };
  const slab = (w, h, d, r = 4, bevel = 1.5) => { const g = new T.ExtrudeGeometry(round(w - bevel * 2, h - bevel * 2, r), { depth: d, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 5 }); g.translate(0, 0, -d - bevel); return g; };
  const frame = (w, h, edge, d, r = 4, bevel = 1) => { const s = round(w + edge * 2, h + edge * 2, r + edge); s.holes.push(round(w, h, r)); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * .6, bevelSegments: 2, curveSegments: 5 }); g.translate(0, 0, -d - bevel); return g; };
  /** join geometries that share a material: one draw call. Attributes: position, normal, color */
  const merge = list => { const G = list.map(g => g.index ? g.toNonIndexed() : g), out = new T.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { if (!G.every(g => g.attributes[k])) continue; const a = new Float32Array(G.reduce((n, g) => n + g.attributes[k].array.length, 0)); let o = 0; for (const g of G) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new T.BufferAttribute(a, 3)); } return out; };
  /** a figure made of parts that can move. Everything added to a part is merged per material and coloured by vertex:
   *    const f = new Figure({ m: matt, s: shiny }); f.add('m', new T.SphereGeometry(.3), '#b54', [0, .3, 0]); f.part('head', [0, .6, 0]).add(...); const group = f.done(); f.parts.head.rotation.y = .3 */
  class Figure {
    constructor(mats) { this.mats = mats; this.group = new T.Group(); this.parts = {}; this.lists = new Map(); this.part('base'); }
    part(name, at = [0, 0, 0], parent) { const g = new T.Group(); g.name = name; g.position.set(...at); (parent ? this.parts[parent] : this.group).add(g); this.parts[name] = this.cur = g; this.lists.set(g, {}); return this; }
    to(name) { this.cur = this.parts[name]; return this; }
    add(mat, geo, color, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1]) { const g = geo.index ? geo.toNonIndexed() : geo.clone(), c = new T.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
      const M = new T.Matrix4().compose(new T.Vector3(...at), new T.Quaternion().setFromEuler(new T.Euler(...turn)), new T.Vector3(...size)); g.applyMatrix4(M);
      if (M.determinant() < 0) for (const k in g.attributes) { const A = g.attributes[k], s = A.itemSize; for (let i = 0; i < n; i += 3) for (let q = 0; q < s; q++) { const x = A.array[(i + 1) * s + q]; A.array[(i + 1) * s + q] = A.array[(i + 2) * s + q]; A.array[(i + 2) * s + q] = x; } }   // a mirrored part would come out inside out
      g.setAttribute('color', new T.BufferAttribute(a, 3)); (this.lists.get(this.cur)[mat] ||= []).push(g); return this; }
    done() { for (const [g, by] of this.lists) for (const m in by) { const me = new T.Mesh(merge(by[m]), this.mats[m]); me.castShadow = me.receiveShadow = true; g.add(me); } this.lists.clear(); return this.group; }
  }
  return { lathe, loft, slab, frame, merge, Figure };
};
