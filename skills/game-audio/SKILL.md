---
name: game-audio
description: Web Audio for games that cannot run away - synthesised sound effects, ambience beds, engines, music and spatial sound with structural limits against recursion, stacking and endless loops, plus a probe that proves it without playing a note. Use it whenever you add, change, debug or review sound in a web game or app - effects, background hum, footsteps, dice, typewriter, bells, wind, music, volume settings - and always when sound piles up, gets louder, crackles, won't stop, keeps playing in a hidden tab, or freezes the tab or the machine.
---

# Game audio that is bounded by construction

Sound is the one part of a web game that can hurt: a loop that schedules notes without an end has frozen a user's whole computer, not just the tab. Such bugs don't show in code review ("the gap shrinks until it reaches the end") or in a quick try. So the limits must be in the structure, where no caller can forget them.

`../single-file-game/assets/starter.html` §7 is a tested module of 30 lines with all of this. Start there.

## The rules, and what each prevents

1. **A continuous sound is one graph, built once.** Wind, engine, brush, hum: create the looping source at unlock, with gain 0, and from then on only move `gain` and `frequency` with `setTargetAtTime`. Starting a source per frame or per event is how sound stacks.
2. **Every one-shot passes one gate.** `can(kind, gapMs)` refuses if the context isn't running, if this kind played less than `gapMs` ago, or if `voices >= MAX` (24 is plenty). A held key, sixty collisions in a frame or a bug in the caller then costs one sound.
3. **Every source gets a `stop()` when it starts,** with a hard maximum (about 3 s), and returns its voice in `onended`. Never count voices with a timer.
4. **Loops count.** A sequence of bounces, coins or steps is `for (let k = 0; k < 4 && t < end; k++)`. Never `while (t < end)` with a changing step: gaps of 72% of the last one add up to a fixed sum, so `t` may never reach `end`, and the loop schedules nodes until memory is gone. Give the step a floor as well.
5. **Sound never starts sound.** Nothing is scheduled from `onended`, and no timer triggers effects. Music uses a look-ahead scheduler called from the frame loop, which adds only the notes due in the next 0.2 s and counts through a finite array.
6. **No cycles in the graph.** No delay feeding itself. For an echo, schedule two quieter copies, or use a convolver with a short generated impulse.
7. **A modulator may never feed the master gain.** An LFO connected to `master.gain` *adds* to its value, so it still sounds at volume 0 and after mute. Modulate a gain of the sound's own, before the bus.
8. **What starts with a state ends with it.** A drone for a machine or a room needs an off switch tied to that state, checked when the state changes, when a menu opens and when a save is loaded. Ask of each bed: what if the player leaves now?
9. **A hidden tab suspends the context,** and coming back resumes it, if sound is on. Create the context on the first user gesture, and only if sound is on.

Write these in the section's banner, so the next edit keeps them.

## Sounding right

- Envelope: attack of about 4 ms from 0.0001 (no click), then an exponential fall. An exponential ramp to 0 throws an error: end at 0.0001 and stop just after.
- A `DynamicsCompressor` before the destination catches several sounds at once. Buses for effects, interface, ambience and music give the settings page its sliders.
- Set volumes with `setTargetAtTime(v, now, .05)`, not `.value =`, to avoid a zipper sound.
- Recipes: a knock or key is 20 to 30 ms of band-passed noise plus a short sine falling from about 150 to 70 Hz. Wood is low (225 to 310 Hz for a die; higher reads as plastic). A bell is five sines at 1, 2, 2.4, 3 and 4.5 times the base, higher ones quieter and shorter. Wind is looped noise through a low-pass whose cut-off wanders. Vary pitch by a few percent on each hit.
- Generate one noise buffer and share it, starting each use at a random offset.
- In space: one distance curve shared by all sources, ears at the *character* and not at a far camera, and only the nearest few emitters audible. Keep separate limits for what the game asks for and what is heard.
- When the user says a sound is wrong, ask what they heard (too high, too long, too many?) before you retune. Then change one thing.

## Prove it

You can't hear the result, and the worst case shouldn't be tried on real hardware first. `scripts/audio-probe.mjs` is a stand-in `AudioContext` that counts. It throws, with a stack trace, as soon as more than 400 sources start at once, and it reports sources without a stop, feedback loops, ramps to zero, NaN times, and how many voices were alive at the peak.

```js
import { PROBE_SCRIPT } from '<skills>/game-audio/scripts/audio-probe.mjs';
const { page } = await openGame({ root, file: 'game.html', hook: 'window.__T = { AUDIO };', init: PROBE_SCRIPT });   // openGame: game-testing
console.log(await page.evaluate(names => {
  const A = __T.AUDIO, P = __AUDIO; A.unlock(); let now = 1e6; performance.now = () => now;      // so the gates see time pass too
  for (let f = 0; f < 600; f++) { for (const n of names) for (let k = 0; k < 5; k++) A.sfx(n); P.advance(1 / 60); now += 16.7; }
  const busy = P.report(); P.advance(5); return { busy, after: P.report().stillPlaying, voices: A.voices };
}, ['key', 'bell', 'coins']));
```

Good: `peakAtOnce` stays near your cap (a sound of five partials can pass the gate at 23 and end at 28), `after` equals the number of beds you built, `voices` is back to 0, `faults` is empty. Test long sequences separately too: with everything at once, the cap hides them. The probe proves limits, not taste, so say in your report that nobody has listened yet.
