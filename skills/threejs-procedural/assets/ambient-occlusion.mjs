// Screen-space ambient occlusion from the depth buffer alone, at half size, with no stripes. WebGL 2, perspective camera.
// Paste what you need into the game, or import it. `T` is the THREE namespace.
//
//   const ao = makeAO(T);                                   // or makeAO(T, { radius: 1.2 }), in world units
//   on resize:  ao.setSize(w, h);                           // the size of the main target in real pixels, not CSS pixels
//   each frame: draw the scene into a target that has a depthTexture (NearestFilter), then
//               ao.render(renderer, main.depthTexture, camera);
//   last pass:  uniforms tAO = ao.texture, uAOPx = ao.texel;  paste AO_BLUR into the shader, then
//               c *= mix(1., aoBlur(tAO, uv, uAOPx), strength * clamp(1.2 - dot(c, vec3(.3)) * .5, .15, 1.));
//               (the clamp lets lit and glowing places keep their light: this shade belongs to the dim ones)
//
// THE RULE: every depth lookup goes through P(), and P() first moves to the centre of a depth pixel. At half size, the
// centre of an AO pixel lies exactly on the line between two depth pixels. Rounding then picks one or the other, from row
// to row, and flat floors get dark lines. Sizes that are not exactly double can look clean, so a test in an odd window
// proves nothing. scripts/check-ao.mjs shows it in numbers.
// Not for logarithmicDepthBuffer or a reversed depth buffer: P() would have to undo those first.
export const AO_DEFAULTS = { radius: .75, samples: 11, gain: 1.09, bias: .02, biasPerUnit: .004, reach: .22, far: 60 };

const f = v => { const s = String(v); return /[.e]/.test(s) ? s : s + '.'; };
export const aoFragment = (opt = {}) => { const o = { ...AO_DEFAULTS, ...opt }; return `
uniform sampler2D tDepth; uniform mat4 uPInv; uniform vec2 uPx; uniform float uFocal; varying vec2 vUv;
// view-space place of the depth pixel at u. Depth and place both use the snapped u, so they speak of the same point.
// "- .5" before floor() keeps the half-size case in the middle of a step; floor(u / uPx) alone, or texelFetch, would sit on its edge again
vec3 P(vec2 u) { u = (floor(u / uPx - .5) + .5) * uPx; vec4 q = uPInv * vec4(u * 2. - 1., texture2D(tDepth, u).x * 2. - 1., 1.); return q.xyz / q.w; }
void main() {
  vec3 p = P(vUv); if (-p.z > ${f(o.far)}) { gl_FragColor = vec4(1.); return; }
  // normal from the neighbours; of each pair the nearer in depth, so an edge does not bend it
  vec3 a = P(vUv + vec2(uPx.x, 0.)) - p, b = p - P(vUv - vec2(uPx.x, 0.)), c = P(vUv + vec2(0., uPx.y)) - p, d = p - P(vUv - vec2(0., uPx.y));
  vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
  // a spiral of samples, turned by a different angle in each pixel (interleaved gradient noise); the 4x4 blur removes the grain
  float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, R = ${f(o.radius)}, s = min(R * uFocal / -p.z, ${f(o.reach)}), occ = 0.;
  for (int i = 0; i < ${o.samples | 0}; i++) {
    float t = (float(i) + .5) / ${f(o.samples | 0)}, g = turn + float(i) * 2.39996; vec3 q = P(vUv + vec2(cos(g) * uPx.x / uPx.y, sin(g)) * s * t) - p; float l = dot(q, q);
    occ += max(0., dot(q, n) - ${f(o.bias)} - ${f(o.biasPerUnit)} * -p.z) / (l + .02) * smoothstep(R * R * 1.6, R * R * .3, l);   // the last factor drops things far in front: no dark halo round them
  }
  gl_FragColor = vec4(clamp(1. - occ * ${f(o.gain)} / ${f(o.samples | 0)}, 0., 1.));
}`; };

/** for the last pass: sixteen AO pixels round the spot, so each angle of the noise counts about once */
export const AO_BLUR = `float aoBlur(sampler2D t, vec2 u, vec2 px) { float a = 0.; for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) a += texture2D(t, u + (vec2(float(i), float(j)) - 1.5) * px).r; return a / 16.; }`;

export const makeAO = (T, opt = {}) => {
  const v = value => ({ value }), mat = new T.ShaderMaterial({ uniforms: { tDepth: v(null), uPInv: v(new T.Matrix4()), uPx: v(new T.Vector2(1, 1)), uFocal: v(1) }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: aoFragment(opt) });
  const target = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }), texel = new T.Vector2(1, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2), mat), cam = new T.Camera(); quad.frustumCulled = false;
  return { mat, target, texel, texture: target.texture,
    setSize(w, h) { const a = Math.max(1, w >> 1), b = Math.max(1, h >> 1); target.setSize(a, b); texel.set(1 / a, 1 / b); mat.uniforms.uPx.value.set(1 / w, 1 / h); },   // uPx is a DEPTH pixel, not an AO pixel
    render(renderer, depthTexture, camera) { const U = mat.uniforms, was = renderer.getRenderTarget(); U.tDepth.value = depthTexture; U.uPInv.value.copy(camera.projectionMatrixInverse); U.uFocal.value = camera.projectionMatrix.elements[5] / 2; renderer.setRenderTarget(target); renderer.render(quad, cam); renderer.setRenderTarget(was); },
    dispose() { target.dispose(); mat.dispose(); quad.geometry.dispose(); } };
};
