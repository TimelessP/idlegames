---
name: game-thumbnails
description: Draw launcher and store thumbnails for games and apps as hand-written SVG scenes - symbolic, lifestyle-like still lifes with real light, materials and depth and no lettering - and build them to WebP. Includes a finished example scene and a checker with preview. Use it whenever a game or app needs a thumbnail, cover, card picture, icon scene, hero image or social preview, when an existing one has the title baked in, looks flat or gets cropped, or when asked for SVG illustration in this style.
---

# Thumbnails as SVG scenes

The card under the picture already says the name and what it does. So the picture has another job: to make someone feel what it is like to be in there. A desk with a mug and an open organiser. A fossil half brushed out of the sand, the camera and brush beside it. A dice cup just tipped over. No title, no tagline, no logo.

`assets/scene.svg` is a finished example (a bell in a belfry at first light). Copy its skeleton: the `<defs>`, the order of layers, the comments.

## Find the scene

1. **One sentence:** who has just been here, and what were they doing? Then draw what they left.
2. **One hero**, about half the height of the picture, off centre. Two or three companions that tell what you *do* (tool, map, cup), and at most one small surprise to find later.
3. **Catch a moment:** dice in the air, steam, a rope pulled tight, a lamp swinging. Two faint arcs show movement or sound.
4. Choose the place from the game's own world, with its own colours. Cards sit side by side, so no two should share a palette.

Show a screen or a page only as an object on a table, with its **writing as bars** of different lengths. Real letters need a font the build machine may not have, can't be read at card size, and have to be translated.

## Draw it

**Size:** `width="640" height="320" viewBox="0 0 640 320"`. Cards show 2:1 and crop the rest. Keep what matters 24 px from the edges, and let *something* run off the edge on two sides: it makes the place larger than the picture.

**Layers, back to front,** each in a commented group: ground or sky, large forms, hero, near things, dust or light, vignette.

**Light from the upper left, everywhere.** It is what makes separate shapes one scene.

- One gradient per *material*, named after it (`oak`, `brass`, `paper`), with the lit end first. Metal has a narrow bright band near the light and a dark far edge. Use it for everything made of that material.
- Two drop-shadow filters: soft and wide for big things, tight for small ones, both falling down and to the right, in a dark tint of the ground and not black. Give the filter region room (`x="-30%" … height="170%"`) or the shadow is cut off.
- A broad, transparent radial glow where the light enters, and a vignette last.
- On the hero: one soft highlight stroke along the lit edge, one darker line where parts meet, and a thin light edge beside a dark one wherever something is cut into something else.
- Grain from a tiny `<pattern>` of dots at 10 to 25% opacity stops large areas from looking like plastic.

**Looseness:** turn objects by a few degrees each, differently. Let them overlap. Vary repeated things (planks, ribs, trees) in size and angle by hand or with a seeded script.

**Colour:** three families, background quiet, one accent used once or twice. The hero has the strongest contrast in the picture.

**Plain SVG only:** shapes, paths, gradients, patterns, clip paths, blur and drop shadow. No `foreignObject`, scripts, external images, web fonts or emoji: the converter ignores them or draws them differently. 5 to 12 KB is typical. If you trace or generate more than about 60 KB, simplify.

Write the picture by hand, in order, checking coordinates as you go: where does this thing touch the ground, and is its shadow there? For anything repetitive or with perspective, write a small script that prints the SVG.

## Check and build

```
node scripts/check-thumbnail.mjs --out preview.png path/to/name.svg      # run inside a project that has sharp
```

It reports lettering, emoji, missing ids, external files, a shape that will be cropped, and a second source with the same name. The preview shows 640 px, card size, and a small grey one. **Open the preview and look.** In the grey one you should still see what the hero is. Then look again for parts that float, shadows on the wrong side, and lines poking through. Two or three rounds are normal.

Then the project's own build turns it into WebP. In a project like `idlegames`:

- The source goes to `assets/thumbnails/<name>.svg`; `npm run build:thumbnails` writes `assets/thumbnails/webp/<name>.webp` (640 wide, quality 78), skips what is up to date and removes pictures without a source.
- The launcher entry names the `.webp`. Only those are shipped.
- If an old `name.png` is replaced, delete it: two sources with one name write the same file, and which one wins is chance.
- Write `alt` text that says what the app is, not what is in the picture, unless the launcher already gives the name beside it.
