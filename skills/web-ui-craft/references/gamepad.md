# Gamepad, and typing without a keyboard

The working code, in the Idle Games repo:

| What | Where |
|---|---|
| Which button is which: names, setup, memory, several controllers | `gamepad.js`, one file for every page. A page loads it first and changes nothing else |
| Moving the focus, repeat, buttons in lists and sheets | `index.html` §5, `GAMEPAD` |
| Typing | `gamepad.js` §8, `KB` |
| A world to move in | `chess.html` §18, `sandfront3.html` §22 |

Status, January 2027: done. All 28 pages that read a controller follow this page, load `gamepad.js`, and are `gamepad: true` in the launcher's `DATA`. The launcher was played by USB and by Bluetooth on Android. The user passed the last of the pages by hand, typing included, on 1 January 2027. Pages without controller support stay without it for now.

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
| View (8) | set up controllers (`IdlePads.open()`), or help |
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

- **Translate once, before anyone reads:** `gamepad.js` replaces `navigator.getGamepads`, so old and new code alike gets 0 to 3 as A, B, X, Y by name. Loaded after the page's own scripts it still corrects buttons, but can no longer keep its presses from them.
- **Never write a button's name into a message.** Use `IdlePads.say('{A} takes it')`, or a PlayStation player is told to press A.
- **The way in must work while the buttons are wrong.** In the list X *or* Y starts the setup, and on the picture page any of the four chooses. Both sticks pressed in for a second opens the list on any page. Start cancels. Touch, mouse and keys work throughout.
- **While asking, read the raw numbers,** and refuse the same button twice and a second controller.
- **Offer it once.** The first time a controller nobody has met is *used* (not merely plugged in), unless the page says it is a bad moment, ask "Set it up" or "Not now". Whatever closes that question means "not now", kept in `idlegames-gamepads-later-v1` (a list of ids). The press that brings the question must not reach the page, and neither may a button held when it closes.

## More than one controller

In the launcher whoever presses a button has control. All controllers, connected or remembered, are listed with their own setup, and only the one being set up is heard meanwhile.

For a multiplayer game (nothing here does this yet, so treat it as a plan):

- **A player is a `gamepad.index`; a setup belongs to a `gamepad.id`.** Two controllers of the same model have the same id: they share one setup, and only the index tells them apart. Two cheap ones that share an id but differ in layout cannot both be right; say so rather than guess.
- **Poll every controller with its own state** (`was`, `depth`, `dir`), each from `navigator.getGamepads()`, already by name. `GAMEPAD` in the launcher keeps one state only.
- **Joining is a screen of its own:** "Press A to join", a colour or name for each player, and the setup offered there to a new controller. Nobody should be asked in the middle of a round.
- **A controller that goes away** pauses the game and says whose it was. Its index may be given to another, so let that player join again with a press.
- **Names of buttons differ per player:** `IdlePads.n(0, id)`, not one name for all.

## The loop

```js
const now = gp.buttons.map(b => b.pressed || b.value > .5), n = LAYERS.stack.length;   // triggers can report a value only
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

- **Links are left out.** A list of places made from `button, input` skips every `<a href>`, and A often clicks buttons only. Then the way back to the launcher is there and a controller can't use it. Put `a[href]` in both.
- **A focusable canvas behind the buttons steals the focus.** Its middle can be a hair nearer than the button in front of it, and nothing shows. Leave large backdrops out of the places to stop (`IdlePads.move` does).
- **The focus ring disappears.** After a mouse click, `element.focus()` from code may not match `:focus-visible`. Set `html[data-pad]` while the controller is the last device used, clear it on `pointerdown` and `keydown`, and draw the ring on plain `:focus` under it. Ring the whole card, not the link inside it: people sit far from the screen.
- **Cut corners cut off the ring.** `clip-path` removes everything outside the shape, outlines and shadows too, so the focus moves (and beeps) unseen. Draw the ring inside: `outline-offset: -3px`, with a dark inset line for buttons in the accent colour. Scroll rows with hidden overflow do the same to an outer ring. `sandfront3.html` has the rule.
- **Hints that are hidden when they are needed.** Check that the line explaining the buttons is visible in the very state it explains. A controller gets no tooltips either: show the name of the thing in focus where buttons are icons.
- **Nothing has the focus.** At the start, after a mouse click on empty space, or when the focused thing was removed. The first press then shows where we are (the card opened last, or the first one in sight) and does nothing else.
- **A button still held from the last page.** Note what is down on the first frame and after `pageshow`, and ignore it until it is let go.
- **Another window.** Skip polling while `!document.hasFocus()`, or the page plays along with the game next door. It also means that focused dev tools make the controller look dead: tell whoever tests.
- **The wrong device.** `getGamepads()` has empty slots, and some odd hardware reports itself as a pad. Prefer `mapping === 'standard'`, and let the pad on which a button goes down take over.
- **Crawling.** Stepping through every button in document order takes dozens of presses, and lands on things clipped out of sight. Move by place on screen. One card is one stop; what is small on it goes in a sheet of its own (Y).
- **Skipped rows.** Scoring by distance alone jumps over a row that lies off to one side. Up and down: find the nearest row that way, then the closest thing within it.
- **Down from a wide button goes to the middle of the next row.** Comparing middles does that, and it feels like a wrong tab order. Measure the sideways *gap* between the two instead: everything under a wide button has a gap of 0, and the first one wins.
- **Things only a mouse can reach.** List every action of the page, then find each one's button. Found so far: a whole build panel, drawing a fence by dragging, a tape measure, and a title screen whose Start button no controller could press because its code ran only once the game did. For a drag: A where it starts, A where it ends.
- **Polling under a frame-rate cap.** A page that draws 12 times a second while paused misses short presses. Read the controller on every animation frame, before the cap.
- **The world goes on behind the controllers' sheet.** The sheet can be opened in the middle of a battle: stop the simulation while `IdlePads.isOpen`.
- **Things scrolled behind a fixed bar** still have a place on screen. Look for a target on the same side of the scroll edge first, and cross only if there is none.
- **Acting on what cannot be seen.** The right stick can scroll the focus away. Before acting or moving, bring the focus to something in view and stop there.
- **Instructions for the wrong hands.** "Drag to move, tap them" tells a controller player nothing. Write both sentences and let `html[data-pad]` choose, and fill the names in again on `idlepads` `change`. `there-you-are.html` has `ways()` and a strip of buttons that shows only while a controller is in use.
- **Two functions with one name.** A later `function move` in the same scope silently replaces the first, and the syntax check is happy. It once stopped the stick and D-pad in the controllers' own sheet, on every page, while the buttons went on working. After a change to `gamepad.js`, go through that sheet with the stick too.
- **Text with no buttons** in a sheet: when there is nowhere to go, up and down scroll.
- **A native `<select>`** cannot be worked by a controller. Let A step through the choices, or open a sheet of them.
- **A press that does nothing** is a bug. Say why in a toast ("Put the card down first: A drops it, B puts it back").

## Typing: an on-screen keyboard

Consoles lend a game their own keyboard. A browser cannot be relied on to, so the page draws one. The danger is two keyboards at once, and losing text when the user changes device. These rules avoid both.

In this repo it is done: every page that loads `gamepad.js` gets the keyboard when A is pressed on a text box, and the page writes nothing for it. It has to let the D-pad reach its text boxes (`textarea` too), and listen for `input`, `change` or Enter as for real typing. `data-no-osk` on a box keeps the keyboard away. What it keeps to:

1. **The text lives in the real `<input>`, which keeps the focus.** The keyboard only edits it (`setRangeText`, then an `input` event). Changing device then has nothing to hand over.
2. **Its keys never take the focus:** `tabindex="-1"`, and `preventDefault()` on `mousedown` over the panel. They still work by touch and mouse.
3. **It opens on A, never on focus alone.** When the controller lands on the box, set `inputmode="none"` first, so that a phone keeps its own keyboard down.
4. **The last device used decides.**
   - A real key: close ours and do *not* cancel the key, so that the first letter lands in the box. Modifier and volume keys do not count.
   - A touch on the box: close ours and restore `inputmode`. If the box already has the focus, blur it in `pointerdown`, so the tap focuses it afresh and the phone's keyboard comes.
   - If the visible height drops by more than 120 px while ours is open, the phone's keyboard came anyway: close ours.
5. **While it is open the page sees a controller at rest,** and a button held across its opening or closing does nothing afterwards.
6. **You always see what you type.** The keyboard shows the line being written, so no page has to move. It docks at the top if the box is low on the screen. A page with results to show can leave `--osk-h` free at the bottom.
7. **Each key shows its button:** X delete, Y space, LB and RB move the cursor, LT shift, RT symbols, Start done, B close. A box of many lines gets a key for a new line.
8. **Done is Enter** in a box of one line: `change`, then a keydown and keyup of Enter, then the form if the page did not take it. In a notepad Done only closes.

`setRangeText` and the selection work on text, search, password, tel and url boxes only. Email and number boxes throw, so the shared keyboard writes at their end only. Date and time boxes get no keyboard: let left and right step them (`IdlePads.move` does).

## Check by hand

- Controller only, from arriving to leaving, including every sheet. Then the same after using the mouse.
- Hold a direction through a long list. Hold a button while a sheet opens, and while leaving for another page.
- Type half a word by controller, half on a USB keyboard. On a phone: half by controller, half by touch. Never two keyboards, never a lost letter.
- The same controller by cable and by Bluetooth, on a laptop and on a phone.
- Say plainly which of these nobody has tried.

Simulating a controller in a test: see `testing.md` here and `../../game-testing/SKILL.md`.

## The shared driver (`IdlePads` in `gamepad.js` §7)

Don't write focus movement again. Once a frame, every frame:

```js
const gp = IdlePads.pad(), did = IdlePads.read(gp, LAYERS.stack.length); if (!gp) return;
if (did.dir && inMenu) IdlePads.move(root(), did.dir);
did.up.forEach(b => fire(b));
```

- `pad()` is the controller used last. `read()` gives `up`, the buttons let go in the layer where they were pressed, and `dir`, a direction at the press and again while held. Call it even while the game ignores the answer, or a stick held through a flight becomes a menu press afterwards.
- `move(root, dir)` goes by place, changes sliders, numbers, dates and choices with left and right, and scrolls long text that has nothing to focus.
- `scroll(root, px)` is for the right stick.
- It marks `html[data-pad]` and draws a focus ring where the page has none.

`timers.html` is the smallest page that uses it, `space-scroller.html` and `microcity.html` mix it with play.

A page counts as done (`gamepad: true` in the launcher's `DATA`) when it has the menu row, the real button names, the way back, and the on-screen keyboard wherever its main purpose needs typing. An optional name or seed doesn't count.
