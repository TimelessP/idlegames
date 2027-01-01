---
name: single-file-game
description: How to structure, write and change a browser game that lives in one HTML file - the section index in the leading comment, matching § banners in the CSS, HTML and script, module objects, saves and settings that survive updates, boot order, and delivery into a launcher or PWA. Comes with a tested starter game and a static checker that finds an index out of step, "null" printed in the UI, inside-out lathes, NaN traps and unbounded loops. Use it whenever you start, extend, review or repair an HTML/JS game or toy (canvas, three.js or DOM), even for a small change or when only "make me a game" was said. It is also the entry point to the other game skills.
---

# Single-file games

One HTML file, opened from disk or a server, with no build step of its own. That keeps a game easy to share, archive and edit for years. The cost is length: files of 3,000 to 20,000 lines are normal, so the structure has to do the work that folders usually do.

| You are working on | Read |
|---|---|
| menus, setting pages, 3D buttons and switches, notices, words in the UI | `../game-ui/SKILL.md` |
| input on every device, sheets, Back, layout, theming | `../web-ui-craft/SKILL.md` |
| models, textures, lighting, cameras in three.js | `../threejs-procedural/SKILL.md` |
| sound effects, ambience, music | `../game-audio/SKILL.md` |
| generated levels, seeds, solvers, rules, save compatibility, AI players | `../game-worlds/SKILL.md` |
| story, letters, jokes, any text with blanks to fill | `../game-writing/SKILL.md` |
| the launcher picture | `../game-thumbnails/SKILL.md` |
| finding out whether it works | `../game-testing/SKILL.md` |
| a page in the Idle Games repo: head block, parental script, launcher entry | `../idlegames-page/SKILL.md` |

## Start from the starter

`assets/starter.html` is a complete small game (ring a bell, count the rings) with every part in place: index, tokens, DOM builder, layers, press feedback, keyboard, gamepad, bounded audio, on-demand rendering, 3D controls with a flat fallback, menu, settings, notices, saves. Copy it, rename the storage keys and the index, and replace §10. It expects three.js (`three.module.js` and `three.core.js`) at the path in `THREE_URL`, and falls back to the flat look without it. Read it before inventing your own version of any of these: most of its odd-looking lines are there because of a bug.

### Bigger, newer examples in the repo

The starter is small on purpose. When a game needs more, read the newest page that does it, not an old one. Older pages still work but predate most of these skills, so copying them brings old faults back. The newest pages are at the top of the launcher's `DATA` by `date_updated`.

| For | Read | Where |
|---|---|---|
| State machines for every stepwise flow (`Machine`, `TRACE`) | `chess.html`, `space-scroller.html` | chess §4, §15; scroller §5, §22 |
| Spoken voice with no speech API (formant synth, captions, a queue that drops stale lines) | `chess.html`, `space-scroller.html` | chess §10; scroller §20 |
| Light, dark and system, custom colours, the theme set before first paint | `chess.html` | the head script, §8 |
| A layout chosen by measuring, square and foldable screens, sheets with a docked action | `chess.html` | §1, §16, §17 |
| Every controller (mouse, trackpad, touch, pinch and twist, keyboard, gamepad) | `chess.html`, `space-scroller.html` | chess §18; scroller §26 |
| Gamepad in lists and sheets (rules: `../web-ui-craft/references/gamepad.md`; typing comes with `gamepad.js`) | `index.html` | §5 |
| An engine or simulation in a Web Worker, built from the page's own code | `chess.html` | §5, §6 |
| A large 3D world that is always dark | `cavelife.html` | |

## The section index

The first thing in the file, after the `<title>`, is a comment holding the map:

```html
<!--
 SECTION INDEX  (search for the tag, e.g. "§7")
  §1  CSS ............ tokens, frame and layouts, sheets, notices
  §2  HTML ........... canvas, top bar, layers host
  §3  UTILITIES ...... h() DOM builder, icons, storage
  §7  AUDIO .......... synthesised, bounded by construction (see its banner)
 STORAGE KEYS
  mygame-save ........ {v, day, finds[]}   merged over defaults at load
 LINKS FOR TESTING
  ?today=2026-12-04 .. pretend it is that day
-->
```

and every section opens with a banner carrying the same tag, in the comment style of its language:

```js
// =============================================================================
// §7 AUDIO  -  everything synthesised. Bounded by construction:
//   · what this section owns, the rules it keeps, what it must not touch
// =============================================================================
```

- Put banners in all three languages: `/* §1 CSS */`, `<!-- §2 HTML -->`, `// §3 …`. A reader who searches "§9" should land on it wherever it is.
- The index says *what is inside*, not just a title. The banner says *why it is built so*, and the traps. That is where hard-won knowledge survives: the next reader, human or machine, sees only the part of the file they opened.
- Put the storage keys, file formats and test links in the same comment. They are the contract with existing players.
- Update both in the same edit that adds or moves a section, then run the checker.

A sensible order: CSS, HTML, utilities, data tables, storage, layers and input, audio, renderer, textures, models, world, camera and controls, game rules, views and sheets, boot. Keep **data in tables** near the top: tuning the game should mean editing one section.

## Structure in the code

- **One object per concern** (`SETTINGS`, `STORE`, `LAYERS`, `AUDIO`, `R` for the renderer, `GAME`, `UI`, `VIEWS`), with methods, not loose functions and globals. Before you add a name or a field, search for it: reusing one that already meant something else has broken saves.
- **`boot()` at the very end**, the only call at module level. It orders initialisation, sets a `ready` class when the game can be played, and gives tests one place to hook in.
- **`const` is not hoisted.** A module object that uses another at load time must come after it. Inside methods the order doesn't matter.
- **Heavy work goes behind the loading screen,** or is cut into slices of about 3 ms per frame with a generator. Left to `requestIdleCallback`, it lands in the first seconds of play.
- **Never let setup destroy progress.** Resize, rotate, theme and quality changes happen mid-game. A resize caused by a hint growing one line has wiped a drawing. Redraw from state.

## Saves and settings

- Merge what was saved **over a fresh default** (`merge()` in the starter): new fields get a value, removed ones vanish, wrong types are ignored. Every update then opens old saves without migration code.
- Put a version number in from the first release. Migrate only when meaning changes.
- Save soon after a change (about a second, coalesced) and flush on `pagehide`. Phones often skip `beforeunload`.
- Wrap `localStorage` in try/catch, and tell the player if saving fails. Large data (photos, height fields) belongs in IndexedDB.
- Offer export and import as a file. It is the player's backup, and a real player's save is the best test data you will get.
- A season or chapter that restarts should keep what the player would call *theirs*: books, records, names.

## Changing an existing game

1. Read the leading comment, then the banner and whole section you will touch. In a file this size, also search for every use of the function.
2. Make the smallest edit that fits. For several edits, use a script that asserts each old string occurs exactly once before replacing it, so a stale assumption stops the script rather than corrupting the file.
3. Read the lines on both sides of each insertion, then run the checker.
4. To compare with the last version, `git show HEAD:game.html > /tmp/old.html`. Never stash or check out over someone's working tree.

## The checker

```
node scripts/check-game.mjs game.html
```

`ERROR` is certain: a script that doesn't parse, an index entry with no banner, a lathe profile that is inside out. `CHECK` is a pattern that has caused bugs: read that line and decide. It reports the banner missing from the index, `append(cond ? x : null)`, `Math.pow` with a base that can go below zero, loops that schedule sound without a count, a missing `[hidden]` rule, blocked zoom, native dialogs and modulated master gain. It only reads text, so a clean result doesn't mean the game works: see `game-testing`.

## Delivery

- Follow the project's way of listing a game: look at how its neighbours are registered (launcher entry, category, seasonal dates, thumbnail, shared scripts, manifest link), and copy that shape. In Idle Games, `../idlegames-page/SKILL.md` has the full list and a checker. Check what the build step leaves out.
- Vendor libraries in the project, so the game works offline and doesn't change by itself.
- Add a few **preview links or a cheat object** (`?today=`, `CHEATS.skip(5)`), documented in the index, for anything behind days of play or a calendar date. The person testing needs them as much as you do.
- Report what changed, what you ran, and what nobody has tried yet: real phone, real gamepad, real GPU, sound. Don't spoil the plot in the report.
