// Does a half-size ambient occlusion pass draw stripes? Works it out on the CPU, so it needs neither a browser nor a GPU.
//   node check-ao.mjs                 the usual screen sizes
//   node check-ao.mjs 1905 937        one size, in real pixels
// It looks at one flat floor and one flat wall. Neither has a corner, so the shade must be 1.0000 everywhere; whatever
// is missing is the fault, and "row to row" and "col to col" show how hard the lines are. Two ways to look up depth:
//   raw       texture2D(tDepth, uv): the fault, but only when the AO target is exactly half the size. 1905x937 looks clean
//   snapped   to the centre of a depth pixel first, as P() in assets/ambient-occlusion.mjs does
// It is a model of that shader with the same numbers (AO_DEFAULTS), not the shader itself. Change the maths in both.
import { AO_DEFAULTS as O } from '../assets/ambient-occlusion.mjs';
const F = Math.fround, NEAR = .06, FAR = 90, TAN = Math.tan(36 * Math.PI / 180);
const PLANES = { floor: [0, Math.cos(.25), Math.sin(.25), -1.06], wall: [.75, 0, .6614, -1.6] };   // n · p = d, in view space

function pass(W, H, [nx, ny, nz, d], mode) {
  const asp = W / H, px = F(1 / W), py = F(1 / H), D = new Float32Array(W * H), ray = (u, v) => [(u * 2 - 1) * TAN * asp, (v * 2 - 1) * TAN];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const [x, y] = ray((i + .5) / W, (j + .5) / H), k = nx * x + ny * y - nz; let z = Math.abs(k) > 1e-6 ? d / k : FAR; if (!(z > 0 && z < FAR)) z = FAR; D[j * W + i] = (FAR + NEAR) / (FAR - NEAR) / 2 + .5 - FAR * NEAR / (FAR - NEAR) / z; }
  const snap = (u, p) => F(F(Math.floor(F(F(u / p) - .5)) + .5) * p), at = (n, N) => n < 0 ? 0 : n >= N ? N - 1 : n;
  const P = (u, v) => { u = F(u); v = F(v); const su = snap(u, px), sv = snap(v, py), a = mode === 'raw' ? u : su, b = mode === 'raw' ? v : sv, dd = D[at(Math.floor(F(b * H)), H) * W + at(Math.floor(F(a * W)), W)], z = FAR * NEAR / (FAR - NEAR) / ((FAR + NEAR) / (FAR - NEAR) / 2 + .5 - dd), [x, y] = ray(a, b); return [x * z, y * z, -z]; };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, fr = x => x - Math.floor(x);
  const w = W >> 1, h = H >> 1, A = new Float32Array(w * h).fill(1), Z = new Float32Array(w * h), R = O.radius;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = F((i + .5) / w), v = F((j + .5) / h), p = P(u, v); Z[j * w + i] = -p[2]; if (-p[2] > 9) continue;   // beyond that the lines are too fine to matter
    const a = sub(P(u + px, v), p), b = sub(p, P(u - px, v)), c = sub(P(u, v + py), p), e = sub(p, P(u, v - py)), s = Math.abs(a[2]) < Math.abs(b[2]) ? a : b, t = Math.abs(c[2]) < Math.abs(e[2]) ? c : e;
    const n = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]], L = Math.hypot(...n) || 1, turn = fr(52.9829189 * fr((i + .5) * .06711056 + (j + .5) * .00583715)) * 6.2832, reach = Math.min(R * .5 / TAN / -p[2], O.reach); let occ = 0;
    for (let k = 0; k < O.samples; k++) { const g = turn + k * 2.39996, r = reach * (k + .5) / O.samples, q = sub(P(u + Math.cos(g) * px / py * r, v + Math.sin(g) * r), p), l = q[0] * q[0] + q[1] * q[1] + q[2] * q[2]; occ += Math.max(0, (q[0] * n[0] + q[1] * n[1] + q[2] * n[2]) / L - O.bias - O.biasPerUnit * -p[2]) / (l + .02) * step(R * R * 1.6, R * R * .3, l); }
    A[j * w + i] = Math.min(1, Math.max(0, 1 - occ * O.gain / O.samples));
  }
  // the 4x4 blur of the last pass, then the mean of each row and column
  const row = new Float64Array(h), rn = new Float64Array(h), col = new Float64Array(w), cn = new Float64Array(w); let sum = 0, n = 0;
  for (let j = 4; j < h - 4; j++) for (let i = 4; i < w - 4; i++) { const z = Z[j * w + i]; if (!(z > .4 && z < 8)) continue; let a = 0; for (let y = -1; y < 3; y++) for (let x = -1; x < 3; x++) a += A[(j + y) * w + i + x]; a /= 16; row[j] += a; rn[j]++; col[i] += a; cn[i]++; sum += a; n++; }
  const jump = (S, N) => { let m = 0; for (let i = 1; i < S.length; i++) if (N[i] > 50 && N[i - 1] > 50) m = Math.max(m, Math.abs(S[i] / N[i] - S[i - 1] / N[i - 1])); return m; };
  return { mean: sum / n, rows: jump(row, rn), cols: jump(col, cn) };
}

const [a, b] = process.argv.slice(2).map(Number), sizes = a && b ? [[a, b]] : [[1905, 937], [1920, 1080], [2560, 1440]]; let bad = 0;
for (const [W, H] of sizes) for (const name in PLANES) for (const mode of ['raw', 'snapped']) {
  const r = pass(W, H, PLANES[name], mode), pc = v => (v * 100).toFixed(2).padStart(5) + '%', fault = r.mean < .9995 || r.rows > .0005 || r.cols > .0005; if (mode === 'snapped' && fault) bad++;
  console.log(`${(W + 'x' + H).padEnd(10)}${name.padEnd(6)}${mode.padEnd(8)} shade ${r.mean.toFixed(4)}   row to row ${pc(r.rows)}   col to col ${pc(r.cols)}   ${fault ? 'STRIPES' : 'clean'}`);
}
console.log(bad ? `\n${bad} snapped cases are not clean: the pass itself is wrong` : '\nSnapped lookups are clean.'); process.exit(bad ? 1 : 0);
