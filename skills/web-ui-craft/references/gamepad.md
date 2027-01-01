# Gamepad, and typing without a keyboard

The working code is `index.html` §5 in the Idle Games repo: `PADS` (names and numbers of the buttons), `PADSET` (setting a controller up), `GAMEPAD` (polling, focus, buttons) and `OSK` (on-screen keyboard). Copy from there and change the button table, rather than starting from a blank page. In a game with a world to move in, `chess.html` §18 and `sandfront3.html` §22 show the sticks as well.

Status, January 2027: `GAMEPAD` was played with a real controller by the user. `OSK` is new: its typing logic was tested without a browser, its handovers to a phone's own keyboard have not been confirmed on a real phone. `PADS` and `PADSET` were written after the user's controller came out swapped on Android; their logic was tested without a browser, and with pretend ones, not yet with the controller.

## The aim

Mouse, trackpad, touch, keyboard and gamepad can each do everything alone, and the user may change from one to another at any moment, in the middle of anything. So there is no "gamepad mode" to enter. There is only *the last device used*.

## Buttons

Keep these the same on every page, so a hand that knows one game knows them all:

| Button | Meaning |
|---|---|
| A (0) | do it: open, press, pick up, put down |
| B (1) | back: close the top sheet, put back what is held; with nothing open, something harmless |
| X (2), Y (3) | the page's most used action, and "more" for the thing in focus |
| LB, RB (4, 5) | previous and next (view, page, type) |
| LT, RT (6, 7) | a finer previous and next, or zoom |
| View (8) | help or a second view |
| Start (9) | the menu; with sheets open, close them all |
| D-pad (12 to 15), left stick | move |
| Right stick | scroll, or look round |

Put a help page within reach of the controller and list every button on it, by the name printed on *this* controller and where it sits ("A (right)").

## Which button is A? Nobody tells you

Button 0 is *meant* to be the bottom one. In practice the user's one cheap controller sent 0 for A by USB on a laptop, and 0 for B by Bluetooth on an Android phone, with X and Y swapped as well. There, A is on the right.

- **It cannot be detected.** The API has no labels. `mapping === 'standard'` is the browser's best guess. The `id` has no fixed format, differs by browser and connection, and cheap controllers share ids while their layouts differ. Use the id for a first suggestion at most.
- **So ask, once:** choose the picture that looks like yours, press A, B, X, Y, then try them. Kept in `localStorage` as `idlegames-gamepads-v1`, by `gamepad.id`, and shared by every page on the origin:

```json
{"<gamepad.id>": {"layout": "nintendo", "map": [1, 0, 3, 2]}}
```

`map` is the number this controller sends for A, B, X, Y (on PlayStation: cross, circle, square, triangle). `layout` is `xbox`, `nintendo`, `ps` or `plain` and decides names and places. Read it with checks, never change the shape under the same key, and leave entries of other controllers alone.

- **Translate once, in the loop** (`PADS.map(gp.id, raw)`), so the rest of the code speaks of 0 to 3 as A, B, X, Y by name.
- **Never write a button's name into a message.** Use `PADS.n(0)`, or a PlayStation player is told to press A.
- **The way in must work while the buttons are wrong.** On the help page X *or* Y starts the setup, and on the picture page any of the four chooses. Start cancels. Touch, mouse and keys work throughout.
- **While asking, read the raw numbers,** and refuse the same button twice and a second controller.
- **Offer it once.** The first time a controller nobody has met is *used* (not merely plugged in), and only when no sheet, keyboard or dragged card is in the way, ask "Set it up" or "Not now". Whatever closes that question means "not now", kept in `idlegames-gamepads-later-v1` (a list of ids). It stays in Settings under Controllers.

## More than one controller

In the launcher whoever presses a button has control. All controllers, connected or remembered, are listed with their own setup, and only the one being set up is heard meanwhile.

For a multiplayer game (nothing here does this yet, so treat it as a plan):

- **A player is a `gamepad.index`; a setup belongs to a `gamepad.id`.** Two controllers of the same model have the same id: they share one setup, and only the index tells them apart. Two cheap ones that share an id but differ in layout cannot both be right; say so rather than guess.
- **Poll every controller with its own state** (`was`, `depth`, `dir`), each through `PADS.map(gp.id, raw)`. `GAMEPAD` in the launcher keeps one state only.
- **Joining is a screen of its own:** "Press A to join", a colour or name for each player, and the setup offered there to a new controller. Nobody should be asked in the middle of a round.
- **A controller that goes away** pauses the game and says whose it was. Its index may be given to another, so let that player join again with a press.
- **Names of buttons differ per player:** `PADS.layout(id)`, not one name for all.

## The loop

```js
const raw = gp.buttons.map(b => b.pressed || b.value > .5);   // triggers can report a value only
const now = PADS.map(gp.id, raw), n = LAYERS.stack.length;     // by name from here on
now.forEach((down, i) => {
  if (down && !was[i]) depth[i] = n;                          // where the press began
  if (!down && was[i] && depth[i] === n) fire(i);             // act on release, same layer only
}); was = now;
if (dir && dir === prevDir && n !== dirDepth) next = Infinity;  // held while a sheet opened: let go first
if (dir && (dir !== prevDir || t > next)) { nav(dir); next = t + (dir === prevDir ? 110 : 340); }
prevDir = dir; dirDepth = n;
```

Buttons act on release. Directions act at once and repeat while held: a long list is unusable without it. So do delete and cursor keys on an on-screen keyboard.

## Traps, each met for real or found in review

- **The focus ring disappears.** After a mouse click, `element.focus()` from code may not match `:focus-visible`. Set `html[data-pad]` while the controller is the last device used, clear it on `pointerdown` and `keydown`, and draw the ring on plain `:focus` under it. Ring the whole card, not the link inside it: people sit far from the screen.
- **Nothing has the focus.** At the start, after a mouse click on empty space, or when the focused thing was removed. The first press then shows where we are (the card opened last, or the first one in sight) and does nothing else.
- **A button still held from the last page.** Note what is down on the first frame and after `pageshow`, and ignore it until it is let go.
- **Another window.** Skip polling while `!document.hasFocus()`, or the page plays along with the game next door. It also means that focused dev tools make the controller look dead: tell whoever tests.
- **The wrong device.** `getGamepads()` has empty slots, and some odd hardware reports itself as a pad. Prefer `mapping === 'standard'`, and let the pad on which a button goes down take over.
- **Crawling.** Stepping through every button in document order takes dozens of presses, and lands on things clipped out of sight. Move by place on screen. One card is one stop; what is small on it goes in a sheet of its own (Y).
- **Skipped rows.** Scoring by distance alone jumps over a row that lies off to one side. Up and down: find the nearest row that way, then the closest thing within it.
- **Things scrolled behind a fixed bar** still have a place on screen. Look for a target on the same side of the scroll edge first, and cross only if there is none.
- **Acting on what cannot be seen.** The right stick can scroll the focus away. Before acting or moving, bring the focus to something in view and stop there.
- **Text with no buttons** in a sheet: when there is nowhere to go, up and down scroll.
- **A native `<select>`** cannot be worked by a controller. Let A step through the choices, or open a sheet of them.
- **A press that does nothing** is a bug. Say why in a toast ("Put the card down first: A drops it, B puts it back").

## Typing: an on-screen keyboard

Consoles lend a game their own keyboard. A browser cannot be relied on to, so the page draws one. The danger is two keyboards at once, and losing text when the user changes device. These rules avoid both:

1. **The text lives in the real `<input>`, which keeps the focus.** The keyboard only edits it (`setRangeText`, then an `input` event). Changing device then has nothing to hand over.
2. **Its keys never take the focus:** `tabindex="-1"`, and `preventDefault()` on `mousedown` over the panel. They still work by touch and mouse.
3. **It opens on A, never on focus alone.** When the controller lands on the box, set `inputmode="none"` first, so that a phone keeps its own keyboard down.
4. **The last device used decides.**
   - A real key: close ours and do *not* cancel the key, so that the first letter lands in the box. Modifier and volume keys do not count.
   - A touch on the box: close ours and restore `inputmode`. If the box already has the focus, blur it in `pointerdown`, so the tap focuses it afresh and the phone's keyboard comes.
   - If the visible height drops by more than 120 px while ours is open, the phone's keyboard came anyway: close ours.
5. **It counts as half a layer** in the loop above (`n + .5`), so a button held across its opening or closing does nothing afterwards.
6. **The page makes room** (`--osk-h`), so results stay in sight while typing.
7. **Each key shows its button:** X delete, Y space, LB and RB move the cursor, LT shift, RT symbols, Start done, B close.

`setRangeText` and the selection work on text, search, password, tel and url boxes only. Email, number, date and time boxes throw: give those steppers, or a text box.

## Check by hand

- Controller only, from arriving to leaving, including every sheet. Then the same after using the mouse.
- Hold a direction through a long list. Hold a button while a sheet opens, and while leaving for another page.
- Type half a word by controller, half on a USB keyboard. On a phone: half by controller, half by touch. Never two keyboards, never a lost letter.
- The same controller by cable and by Bluetooth, on a laptop and on a phone.
- Say plainly which of these nobody has tried.

Simulating a controller in a test: see `testing.md` here and `../../game-testing/SKILL.md`.
