# 3D controls: twins behind HTML elements

The idea: each button stays an ordinary HTML `<button>` with its text, icon, focus ring and events. An attribute, `data-hw="key"`, asks for a **twin**: a small 3D model at exactly the same place, drawn on a canvas behind the page. The element says *what*, the twin shows *how it looks*. You keep accessibility, sharp text, layout, touch and tests, and get real bevels, shadows, reflections and travel.

Tested code: `single-file-game/assets/starter.html` §9 `KIT` (about 60 lines), with the CSS fallback in §1.

## One unit is one pixel

A perspective camera straight in front of the page, at the distance where its view is as high as the window:

```js
const D = H / 2 / Math.tan(fov / 2);                  // fov 30°
cam.position.set(W / 2, -H / 2, D);                   // looking along -z
twin.position.set(r.left + r.width / 2, -(r.top + r.height / 2), 0);      // r = el.getBoundingClientRect()
```

On the plane z = 0, one world unit is now one CSS pixel, so sizes come straight from the element: `slab(r.width, r.height, depth, radius, bevel)`. Build so that **front faces lie near z = 0**: what stands far in front grows and slides outwards in the perspective, and no longer sits behind its own text.

## Build by kind

| Kind | Made of |
|---|---|
| housing | leather slab 6 px behind the rest, with a thin brass frame |
| well | wooden frame *around* the element; the game's world shows inside |
| plate | shallow brass slab, two slotted screws if wider than 70 px |
| key | dark base with a separate cap 8 px in front; the cap is what moves |
| rocker | brass surround, dark base, and a paddle that rotates ±0.3 rad about its middle |
| dial | turned bezel, printed face (canvas texture), hands on pivots |
| slot | felt recess, rim, and a little 3D tool that rises when chosen |
| lamp | half-sunk sphere with its *own* material, so its glow is its own |

`slab` is an extruded rounded rectangle with a bevel, moved so the front is at z = 0. `frame` is the same with a hole. Bevels of 1.5 to 3 px are what catch the light; without them it looks like a flat rectangle again.

**Materials and light.** Take colours from the CSS tokens, so the theme changes both. Metal needs something to reflect: make a small environment once with `PMREMGenerator` from a gradient sphere with one bright spot, or brass is black. One key light from the upper left with a soft shadow, plus a hemisphere light. Under the theme's night version, dim the lights and keep the text contrast.

## Keep it cheap

- Make the list of twins from `[data-hw]` whenever something may have moved (`queue()` sets a flag, the next frame measures once). **Rebuild a twin only if its size or variant changed**: put both in a key string. Otherwise just move it. Dispose of geometry when an element is gone.
- Call `queue()` after: resize, fonts loaded, a label that changed width, a toolbar scrolled, a theme change. A twin that lags behind its button always means a missing `queue()`.
- Draw only while something moves. Each part eases towards what its element says (`damp(v, target, 28, dt)`), and the loop stops when all have arrived.
- `shadowMap.autoUpdate = false`, and set `needsUpdate` only when a part moved.
- In a scrolling strip, clip with two `clippingPlanes` at its edges, set on the materials of slots and tools only. `renderer.localClippingEnabled = true`.

## One canvas for world and kit

Two WebGL contexts cost memory, and phones drop one. Draw the world first, into the rectangle of its frame (`setViewport`, `setScissor`; y counts from the bottom), then `clearDepth()`, then the kit over the whole canvas. Remember to switch the scissor test off again.

The canvas lies *behind* the page (`position: fixed; inset: 0`) and the page above it has no backgrounds. Where you do see a background, a fallback rule is active by mistake.

## Press, sound and state

`pointerdown` (or Enter and Space going down) adds the class `down` and plays the click. `pointerup`, `pointercancel` and `blur` remove it. The **action** is still the `click` event, so sliding off cancels it. State that lasts lives in ARIA (`aria-pressed`, `aria-checked`), and the twin reads it from there: it can never show something different from what a screen reader says.

Move the icon with the cap: `.key.down .face { transform: translateY(1px) scale(.985); }`.

## Always with a fallback

With WebGL missing, the kit switched off in Settings, or the Low preset, put `no3d` on `<html>`. The same elements then get backgrounds and `inset` shadows from CSS (`.no3d .key { … }`). Build this first: it takes ten lines, it is the version you can check most easily, and it keeps the game playable everywhere.

## Faults seen

- **With the kit off, the world is gone:** "flat kit" and "no WebGL" are two different states. In the first, the canvas still draws the game, so the frame around it must have no background. Use two classes (`no3d`, `nogl`), and give only the second one a picture or text in place of the world. Every size and state needs a look at a screenshot: a check on classes and errors passes this fault.
- **The caps are black or dull:** no environment map, or `metalness: 1` on a dark colour.
- **Everything shifted by a few pixels on phones:** the canvas used `innerHeight`, the page the visual viewport. Use one measured height for both.
- **Twins float over an open menu:** they don't, if sheets are HTML above the canvas. Don't give sheets `data-hw`.
- **Labels unreadable on brass or leather:** measure contrast against a screenshot of the lit material. A 1 px light text-shadow below dark letters looks engraved and helps.
