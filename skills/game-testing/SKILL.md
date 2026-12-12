---
name: game-testing
description: Test a browser game by playing it with a machine - open the single HTML file in headless Chromium without a server, reach its internals through a hook, audit every screen for leaked "null", clipped labels and covered buttons, play activities to the end, fuzz taps, drive keyboard and gamepad, and stop time - then report honestly what was and wasn't tried. Use it whenever you are about to say a game, level, menu or fix works, when a bug report needs reproducing, when asked for screenshots or a playtest, or before handing over any change to an HTML, canvas or three.js game.
---

# Testing a game

Looking at the code tells you what you meant. Playing it tells you what it does. Most faults players reported were on paths nobody had walked: between two screens, at the end of an activity, on the second try.

First respect how this person works. Some prefer to test by hand and want only static checks. If they have said so, run the checkers and stop there, or ask once.

## Order of work

1. `node <skills>/single-file-game/scripts/check-game.mjs game.html`: parse, index, known traps. Seconds.
2. Open it, take a screenshot and **look at it**. Read the image yourself at desktop, phone and landscape size.
3. `audit(page)` on every screen you can reach.
4. Play each activity **to its end** by machine, at each size, through the buttons a player would use.
5. Prove the rest with focused checks: audio probe, geometry audit, solver, save from an older version.

## The harness

`scripts/harness.mjs` serves the page from disk through request routing: no server, no network, and missing files are listed. It needs `playwright-core` in the folder you run it from (use a scratch folder, not the game's project) and an installed Chromium.

```js
import { openGame, shot, audit, wait, close, SIZES } from '<skills>/game-testing/scripts/harness.mjs';
for (const size of Object.keys(SIZES)) {
  const { page, errors, missing, ctx } = await openGame({ root: '/path/to/project', file: 'game.html', size, touch: size !== 'desktop',
    hook: 'window.__T = { GAME, LAYERS, SETTINGS, get G() { return G; } };',        // runs inside the module, just before boot()
    alias: { '/assets/vendor/three/': '/path/to/project/node_modules/three/build' } });   // files the build step would have put there
  await page.click('#menu-btn'); await wait(400); await shot(page, `menu-${size}.png`);
  console.log(size, await audit(page), errors, missing); await ctx.close();
}
await close();
```

- **The hook** reaches variables that a module hides. Use getters for anything reassigned. It is inserted into the served copy only, never the file.
- `gl: false` makes WebGL fail: the fallback must be playable. `storage` starts from a given save. `init` runs a script before the page's own (the audio probe, a fake clock).
- `audit` lists leaked words (`null`, `undefined`, `NaN`, `[object`), a page wider than the screen, labels spilling out of buttons, small targets, and controls covered by something else. After writing a new check, plant a fault once to see it caught.

## Playing by machine

- **Through the real door.** Open menus by clicking, not by calling `openShop()`. Half the faults are in focus, pausing, history and overlays, which a direct call skips.
- **Journeys, not only places.** Take screenshots *during* a transition: freeze the clock (`dt = 0`) at 0, 25, 50, 75 and 100%. Zooms and page turns break in the middle.
- **An auto-player for each activity** uses the same solver or rules that the game has and the same inputs as a person. If it can't finish, a person may not either.
- **Fuzz taps:** 300 random taps with a fixed seed, recording what each one picked. This is how invisible tap boxes behind the camera were found.
- **Both hands:** hold a key while a menu opens, press Back twice quickly, double-tap on two neighbours, press on one thing and release on another, rotate in the middle of a drag, close the tab in the middle of a save.
- **Gamepad:** replace `navigator.getGamepads` with an object you control and dispatch `gamepadconnected`. Press, wait three `requestAnimationFrame`s inside the page, release. A press measured in milliseconds can fall between two frames on a slow machine, and the test then fails at random.
- **Pinch:** CDP `Input.dispatchTouchEvent`, with two points.
- **Waiting:** wait for a condition, not a fixed time. A software renderer runs at a few frames per second, which is also useful: timing faults on slow phones show up there first. Don't "fix" them by making the test slower.
- **Time:** set the date through a test link or a fake clock, then try midnight, the last day, and a device whose clock went backwards.

## When a test fails

Suspect the test as readily as the game. Was it the right screen, the right day, the right button (text selectors match partial words)? Was the hook there? Reproduce it by hand in the simplest way before changing the game. And when something passes, ask what would have made it fail.

When a player reports a fault, believe the symptom and question the cause, your own theory first. Reproduce it in their situation (their save, their screen size, their input), find the moment it goes wrong, then repair, then run the same steps again. Compare with the last good version: `git show HEAD:game.html`. If another app does the same thing well, read how before defending yours.

Never run a possible runaway (sound, recursion, allocation) on real hardware first. Use the probe in `game-audio`, and put a count on every loop in the test as well.

## Reporting

Say what you ran and what came out, with numbers. Then list, plainly, what nobody has tried: real phone, real GPU, real gamepad, sound heard by ears, a long session. Mention any failure you left. Don't give away the story while describing it.
