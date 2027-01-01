---
name: game-ui
description: Design and build the interface of a browser game so that it feels like part of the game's world - main menus with a numbered rail and a dossier, setting pages made of rocker switches, faders and levers, real 3D buttons, plates, dials and tool slots drawn behind HTML elements, radial wheels, notices that go into a bell, and UI text free of stray "null" or "undefined". Use it whenever you build, restyle, extend or fix a game's menu, pause screen, settings, HUD, toolbar, buttons, switches, toasts or sheets, when a game UI looks like a generic web page, or when "null", "NaN", clipped labels or squashed buttons appear on screen.
---

# Game UI

A game's menu is the first object from its world that the player touches. A desert war game has steel plates with hazard stripes and segment digits; a bone hunter's field kit has a leather case, brass plates and ivory keys. Rounded white cards with pills say "web page" whatever the game behind them is.

The rules of `../web-ui-craft/SKILL.md` all hold here (act on release, sheets backed by history, readable sizes, every input device). Read it first if you are building layers or input. This skill adds what is particular to games.

| Read | When |
|---|---|
| `references/menus.md` | any menu, pause screen, settings page, objective list, radial wheel, confirm step or notice |
| `../web-ui-craft/references/gamepad.md` | gamepad support, its button meanings, or typing with a controller |
| `references/hardware-3d.md` | physical-looking buttons, switches, dials, plates, frames or tool slots in three.js |
| `../single-file-game/assets/starter.html` §1, §6, §9, §11 | before writing any of it: tested code for all of the above |

## Choose the material before the layout

1. **Name the object the interface is.** "Briefing table", "field kit", "ship's bridge", "advent cabinet". Everything follows: what a button is made of, how a page turns, what the sounds are, what the back button is called.
2. **Write tokens from its materials** (`--leather`, `--brass`, `--plate`, `--lit`), not from roles alone. One accent colour for "lit, chosen, live".
3. **Pick three typefaces at most by their job:** a stencil or label face for headings and keys, a body face, and a readout (segment, typewriter or monospace) for numbers and reports.
4. **Give every state a physical sign.** Chosen = lit lamp or amber. Pressed = the cap goes down. Off = the lamp is dark *and* the rocker leans the other way. Disabled = no travel and dimmed. Colour is never the only sign.
5. **The world owns the screen.** HUD pieces are slim, float at the edges, and appear when they have something to say. Anything used rarely lives in the menu.

Decoration must not cost space or sharpness: texture and bevel go behind the content, and text stays real HTML text.

## Nothing from the code leaks into the words

Players have seen "null" in the middle of a sheet in four separate apps. It is always the same cause: `el.append(x, ok ? button : null)`. The DOM's own `append`, `prepend` and `replaceChildren` turn `null`, `undefined` and `false` into text.

- Build with `h(tag, attrs, ...kids)`, which skips them, and fix it at the **container**: where you hand a sheet's body to a build function, give it the same filter, because the next person will write a ternary there.

```js
const isKid = c => c != null && c !== false;
const put = (el, ...kids) => { el.append(...kids.flat(Infinity).filter(isKid)); return el; };
body.append = (...k) => Element.prototype.append.apply(body, k.flat(Infinity).filter(isKid));   // for builders that call body.append(...)
```

- `0` is a value: test with `!= null`, not truthiness, or a count of zero disappears.
- Template strings leak too: `${find.name}` on an old save is "undefined". Read through a function that has an answer for a missing value.
- Plurals, articles ("a ammonite") and dates are UI bugs as well. See `../game-writing/SKILL.md`.
- `audit(page)` in `../game-testing/scripts/harness.mjs` finds leaked words, spilling labels and covered buttons on every screen. `check-game.mjs` finds the ternaries in the source.

## Behaviour that players notice

- **The menu pauses the game,** including its drones and timers, and Resume is the first, focused, highlighted row. Start, Escape, Back and the gamepad's B all leave it.
- **A setting acts at once,** behind the menu, with no Apply button. Moving a volume plays a sample. If a change must wait for a reload or the next level, the row says so.
- **A tool always does something visible,** on touch as well, where there is no hover. If nothing can happen, say why ("The ground is too hard here").
- **An unusual action needs a visible reason to be found.** If a quest depends on the second-best action on a thing, make it the first while the quest runs.
- **Two states, two buttons.** A single button that reads "Ortho" could mean the present state or what it will do. Show both options with one lit.
- **Use `aria-disabled` for a control that is only briefly unavailable.** `disabled` throws away keyboard and gamepad focus.
- **A preview is not a trap:** any press leaves it, and the world is as it was.
- **Grace over precision.** In a calm game, accept the gist: a near-enough measurement, a tap just beside the bone, a late note. If players keep failing, suspect the instructions first.
- **Keys:** letters run out, and Ctrl + number belongs to the browser. Show each shortcut in the button's title and list them all on one page.

## Check before you hand over

- [ ] Phone, short landscape, desktop and 320 px wide: no label clipped, no button squashed, menu reaches its last row.
- [ ] Menu, settings and a sheet work with only the keyboard, only a gamepad, only touch.
- [ ] 3D kit off, and WebGL missing: the same controls, drawn flat.
- [ ] Long names, zero, one and many, an empty list, an old save: no "null", no "1 items".
- [ ] Reduced motion respected; text at least 16 px where it matters; contrast checked on the *material*, not on the token.
