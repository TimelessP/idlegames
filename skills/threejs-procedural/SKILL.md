---
name: threejs-procedural
description: Build good-looking three.js models, textures, lighting and cameras from code, without loading assets, and avoid the faults that waste whole evenings - lathes that are inside out, NaN vertices that erase a mesh, z-fighting, twisted sweeps, sparkling bump maps, hollows that look like hills, scanlines from ambient occlusion. Comes with a tested modelling kit, a geometry auditor and a stripe-free ambient occlusion pass. Use it whenever you write or debug THREE.js geometry, procedural meshes or textures, LatheGeometry, ExtrudeGeometry, custom BufferGeometry, characters, buildings, terrain or digging, shadows and shadow map types, ambient occlusion (SSAO) or other passes that read the depth buffer, camera easing, fitting a camera to a model at any screen shape, frame rate, a `THREE.` deprecation warning in the console, or when a model is invisible, hollow, dark, flickering, shows its inside, or has odd spikes or streaks, or the screen shows fine lines or bands.
---

# Procedural three.js

Everything on screen is made at boot from code: no model files, no texture files. It stays small, works offline, and any detail can change with the game. The price is that nobody has looked at the mesh in an editor, so measure it.

- `assets/forge.mjs`: `lathe`, `loft`, `slab`, `frame`, `merge`, `Figure`. Tested: every closed shape passes the audit. Copy what you need.
- `scripts/audit-geometry.mjs`: `auditGeometry(geo)` and `auditScene(root)` report inward faces (per connected shell), NaN, holes, flipped normals and the bounding size. Runs in Node with three, or in the page through the test hook. **Run it on every new model**; it takes a second, and the faults below are invisible from the angle you happen to look from.
- `assets/ambient-occlusion.mjs`: `makeAO(T)`, a half-size ambient occlusion pass from the depth buffer, and `AO_BLUR` for the last pass.
- `scripts/check-ao.mjs`: works out on the CPU whether such a pass draws stripes on a flat floor and wall. `node check-ao.mjs [width height]`, about ten seconds.

## Winding: which side is the outside

Triangles are visible from the side where their corners run anticlockwise. Get it wrong and the front is culled: you see the *far inside wall*, which looks like odd lighting, a hollow, or a slight transparency. This has shipped twice, with an oil pool and with a bell.

**LatheGeometry:** the profile `[[radius, height], ...]` runs **up the outside, bottom to top**.

```js
lathe([[.5, 0], [.4, .3], [.1, .9], [0, 1]])            // right: rim first, then up to the axis
lathe([[0, 1], [.1, .9], [.4, .3], [.5, 0]])            // inside out
lathe([[0, .8], [.3, .3], [.42, 0],  [.5, 0], [.4, .35], [0, 1]])   // a bell: inside, top down to the rim, THEN the outside, rim up
```

- Test without looking: the sum of `(r0² + r0·r1 + r1²)(y1 − y0)` over the profile must be positive. `forge.lathe` throws if it isn't, and the static checker in `single-file-game` finds literal profiles.
- A hollow shape needs its whole inner wall, not just a lip. A bell or bowl is seen from below sooner or later.
- After you fix a winding, look again at what the fault was hiding. A bow inside a bell was invisible only because the wall in front of it was.
- `side: DoubleSide` is for leaves, cloth and paper. On a solid it hides the mistake, costs time, and gives wrong shadows.
- A negative scale flips winding. three.js corrects this for a mesh, but not once you bake the matrix into merged geometry: swap two corners of each triangle (`Figure.add` does).
- Extruded shapes are safe in either direction; hand-made index buffers are where the audit pays.

## NaN: one bad number, no mesh

`computeBoundingSphere(): Computed radius is NaN` in the console means at least one coordinate. The usual source is a fractional power of something that should end at 0 and ends at −1e−16: `Math.pow(1 - (t - .7) / .3, .7)`. Clamp every such base: `Math.pow(Math.max(0, x), .7)`. The same goes for `Math.sqrt`, `Math.acos` (clamp to ±1), dividing by a length that can be 0, and normalising a zero vector. Audit each variant alone: in a merged or randomised scene it is easy to blame the wrong model.

## Shape

- **Turn, loft and extrude real sections.** Scaled boxes and cylinders always look like scaled boxes and cylinders. A pipe is bent on a radius, a beam has a section, a wing an aerofoil.
- **A loft is a path and a cross-section that changes along it**, with rounded ends. Nearly everything organic is a few overlapping lofts. Carry the frame along the path (parallel transport): a fixed "up" vector flips where the path turns vertical, which looks like a pinched twist. Give a straight path enough stations, or a profile that swells has nothing to bend.
- **Gaps make detail.** Vertebrae, planks, teeth and tiles read as separate because of the dark between them. Leave a gap before you add polygons.
- **Print the bounding box of each new model** with its name. Swapped axes and wrong units show up there at once. Write down in the section's banner which way models face and where their origin is, and check that the sign of a spine or tail agrees.
- **A symbol sits on the world; a place is made of it.** To make a spot readable, build it from the ground it stands on (a kerb, worn earth, a step), not with a marker laid on top.
- **Things stand for a reason:** posts under beams, feet under machines, ropes from a real hook to a real peg. People notice the missing one without knowing what they noticed.
- **Z-fighting:** two surfaces facing the same way must not share a plane. Give parts that meet different thicknesses and offsets on purpose (0.083, 0.079, 0.071, never 0.08 and 0.08).
- **Draw a profile where it is seen, then extrude through it.** A knight's head is a side view extruded through its thickness. Drawn face-on and turned afterwards, it came out a box. `ExtrudeGeometry` runs from z = 0 to z = depth, so centre it with `translate(0, 0, -depth / 2)` (plus the bevel). Geometry transforms bake in the order you call them: turn a slot, then move it to where it goes.
- **What leaves a surface lands on the next one.** Pieces taken off a board drop to the table when they pass its edge (blend the height over a short distance), rather than hovering at board height.
- **Smooth last, protect the joins.** If a form must meet something exactly, build that end in the frame of the thing it meets and keep it out of later smoothing.

When something looks wrong in a clean, geometric way (a straight edge, a regular pattern), suspect geometry before renderer settings. When streaks move with the camera or a lamp, suspect the light.

## Texture

- Paint on a canvas at boot: base colour, large soft variation, then marks that tell a history (wear on edges, dust in hollows, streaks below bolts). Make height, normal and roughness from the same drawing, so they agree.
- **Fine detail goes in the colour; height holds only broad forms.** A one-texel step in height makes a normal that is almost sideways, and a low sun turns it into white sparks. Ramp steps over a few texels, keep cracks shallow, cap the slope.
- UVs in real units (metres), so grain has one size everywhere. A flat texture swirls at the pole of a lathe: use a plain material there.
- Don't tint a detailed texture with a material colour. It crushes the highlights. Make a second sheet.
- `colorSpace = SRGBColorSpace` on colour maps only. Metal needs an environment map, or it is black.
- Check under the harshest light the game has (sun at the horizon, lamp on the floor), not only from the front.

## Light

- In a top-down or map view, **light comes from the top of the screen**, always, even as the sun moves across the day. People read relief that way; from below, every hole turns into a bump.
- Digging and sculpting: holding sets a depth and dragging clears *to that level*. A dab for each sample leaves pockmarks.
- One key light with shadow, one hemisphere light, an environment. Add others only for a lamp that is in the scene.
- **Shadow type:** `PCFShadowMap`, softened by `light.shadow.radius` (2 to 3). `PCFSoftShadowMap` was removed in r182; three now falls back with a console warning. `VSMShadowMap` gave moiré on distant terrain in airmail.
- Fit the shadow camera to what is visible, and update the map only when something moved (`shadowMap.autoUpdate = false`).
- Anything that should cast a shadow but not be seen (the player's own body in first person) goes on a layer that only the light's camera has.

## Ambient occlusion, and any pass that reads depth

Soft shade in corners does more for a cave or a room than another lamp. Half size is enough and costs a quarter. It has one trap, and it looks so much like a deliberate scanline effect that a tester praised it before asking to have it removed.

**Fine dark lines over the whole screen: rows on floors, columns on walls.** The centre of a half-size pixel lies exactly on the line between two depth pixels. `NearestFilter` has to round, and rounding goes one way in this row and the other way in the next. The place worked out from the uv and the depth then disagree by a pixel, and a flat floor shades itself. Move to the centre of a depth pixel before every lookup, and use that same uv for the place:

```glsl
vec3 P(vec2 u) { u = (floor(u / uPx - .5) + .5) * uPx;   // uPx = 1 / size of the DEPTH texture, not of this pass
  vec4 q = uPInv * vec4(u * 2. - 1., texture2D(tDepth, u).x * 2. - 1., 1.); return q.xyz / q.w; }
```

- The `- .5` inside `floor` matters. `floor(u / uPx)` and `texelFetch(tDepth, ivec2(u * size), 0)` sit on the same edge and round just as badly.
- The lines come and go with the window: exactly double shows them, 1905×937 does not. Judge it at 1920×1080 and 2560×1440, never in one odd window. `check-ao.mjs` finds jumps of 12 to 17% between neighbouring rows there, and none once snapped.
- A flat, open surface must come out at exactly 1. If it doesn't, find out why; more blur or more bias only hides it. The whole picture gets slightly brighter when the stripes go, because they were darkening it by 3 to 5%.
- Normals from depth: take the *smaller* of the two differences on each axis, or every edge gets a rim.
- Let the bias grow with distance, drop samples far in front of the surface (no dark halo round a near object), and stop at some distance.
- Turn the samples by a noise angle per pixel and blur 4×4 afterwards. In the last pass, weaken the shade where the picture is bright, so lamps and lit walls stay clean.
- Give it a switch in the picture settings. It also answers "what draws these lines?" in one click. If they stay with AO off, look at shadow bias and at other half-size passes that read depth.

## Camera

- Ease *every* property that moves: position, target, zoom, up. One that jumps spoils the rest. `v = target + (v - target) * Math.exp(-k * dt)`.
- A drag or a pinch follows the finger exactly, without easing. Take wheel and trackpad events one by one, and zoom about the pointer.
- Snow, labels or rain on a canvas of their own must follow the camera during a zoom, or the illusion breaks: apply the same transform.
- **Fit the camera to the model, for any screen shape.** A fixed distance crops the model on a tall phone and leaves it tiny on a square foldable. Pick the few points that must stay in view: the corners of the footprint and the top, not every vertex. Leave out anything allowed to crop, like the piles beside a board. Then search for the distance at which they all project inside the frame. Cache the result by aspect and pitch, and let user zoom multiply it. The same number tells the page layout how big the model will be in each candidate layout (see `web-ui-craft`, layout-theming, "Square screens").

```js
function fitDistance(T, pts, aspect, pitch, fov, target = new T.Vector3()) {   // pts: THREE.Vector3[]
  const cam = new T.PerspectiveCamera(fov, aspect, .1, 1000), v = new T.Vector3();
  const fits = d => { cam.position.set(0, Math.sin(pitch) * d, Math.cos(pitch) * d).add(target); cam.lookAt(target); cam.updateMatrixWorld();
    return pts.every(p => { v.copy(p).project(cam); return v.z < 1 && Math.abs(v.x) <= .975 && v.y <= .8 && v.y >= -.93; }); };   // .8: room for a status pill at the top
  let lo = .5, hi = 500; for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (fits(m)) hi = m; else lo = m; } return hi;
}
```
- Far terrain should come from the same height function as the near part, sampled more coarsely. A second function never meets the first. Keep a list of everything that counts as ground: feet, wheels, shadows and clicks all need the same one.

## Speed

- Draw when something changes, not always: `request()` asks for one frame, and the loop goes on only while something moves. Cap the rate, cap the pixel ratio at 2, clamp `dt` to 0.05 s.
- Merge parts that share a material, and colour them by vertex: a detailed figure is then two or three draw calls. Instance whatever repeats.
- Cut large rebuilds into slices of about 3 ms with a generator, or do them behind the loading screen.
- Dispose of geometry, textures and render targets you replace. `renderer.info.memory` should return to the same numbers after leaving a level and coming back.
- Handle `webglcontextlost`: prevent the default, stop drawing, say what to do, and keep the save safe. Offer a Low preset that turns off the dearest things first.
- A software renderer in tests is slow and slightly different. It proves shapes and errors, not frame rate.

## Keeping up with three.js

The pages here load the version in `package.json` (r186 at the end of 2026), vendored into `dist/` by the build. When three changes, old calls keep working for a while with a warning in the console, then stop. A tester pasting such a warning is a bug report. The current ones:

| Warning | Use instead |
|---|---|
| `PCFSoftShadowMap has been removed` | `PCFShadowMap` plus `light.shadow.radius` 2 to 3 |
| `Clock: This module has been deprecated` | `Timer`: `timer.update(now)` once a frame, then `getDelta()`; `timer.connect(document)` skips the time spent in a background tab |
| `Matrix3: .rotate() / .scale() / .translate() is deprecated` | `makeRotation`, `makeScale`, `makeTranslation` (these replace the matrix rather than multiply it, so multiply yourself if you chained them) |
| `ColorManagement: .fromWorkingColorSpace() / .toWorkingColorSpace() has been renamed` | `.workingToColorSpace()`, `.colorSpaceToWorking()` |
| `"Source" has been renamed` | `TextureSource` |

After an upgrade, list what the new version warns about, and search the pages for those calls:

```sh
grep -ohE "warn(Once)?\( *['\`][^'\`]*(deprecated|removed|renamed)[^'\`]*['\`]" node_modules/three/build/three.core.js node_modules/three/build/three.module.js | sort -u
```

A test run should fail on any console warning that starts with `THREE.`, not only on errors. Code comments that mention an old name are fine; the warning is the test.

