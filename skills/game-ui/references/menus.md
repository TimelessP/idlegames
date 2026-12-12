# Menus, setting pages, wheels and notices

Contents: the main menu · pages · setting controls · steel plates in CSS · spatial focus · radial wheel · confirm · notices

Code for all of it except the wheel: `single-file-game/assets/starter.html` §1 (CSS), §6 (layers), §11 (menu).

## The main menu: numbered rail and dossier

```
 [<]  PAUSED                                  kicker: where we are, small and lit
      OPERATION DUST HALO                     title: the game, or this run of it
 ////////////////////////////                 one stripe of the world's own pattern
 01 RESUME          >  |  OPERATION DOSSIER
    Back to the table  |  (map of the run, drawn from live state)
 02 OBJECTIVES      >  |  THEATRE ....... RED MESA
    Goals for this ... |  ELAPSED ....... 01:12:40
 03 SQUADS          >  |  FUNDS ......... $8,200
```

- **Each row: number, name, one plain line saying what is inside, icon or arrow.** The line matters most: "Quality, effects, frame rate, look" saves a visit to three pages. The number gives rhythm and makes the rows easy to talk about.
- **The order is by use:** Resume, what this game is about (objectives, catalogue, post), start something new, settings, data, manual, about. The destructive one comes last.
- Resume gets the primary look and the focus. With nothing to resume, it stays in place, disabled, and the focus goes to "New game".
- **The dossier** beside the rail shows the state of this run: a small map or portrait and five to eight dotted lines in the readout face. It turns an empty half of the screen into the reason to come back. Leave it out where there is no room (below about 760 px wide, or on short landscape); the rail is then the whole page.
- Build rows from a table `[name, description, icon, action, enabled]`. Adding a page is then one line.
- With a long list, the rail scrolls inside itself (`min-height: 0; overflow-y: auto`); the head and Back never do.

## Pages

Every page is a layer with the same head: Back at the top left, kicker, title. The body scrolls, with `scrollbar-gutter: stable`. A page that can change under the player (a shop, a post room) has a `refresh` that rebuilds the body and keeps its scroll, called when the page above it closes.

Tabs inside a page: LB and RB move between them; the strip scrolls, fades at the edge while more tabs hide there, and brings the chosen one into view.

For small decisions during play use a **bottom sheet** that leaves the world visible. If the game keeps running behind it, say so in the design: pause by default.

## Setting controls

One row: name, one line in plain words, one control. `UI.row` takes the name and the line so nobody forgets them.

| Choice | Control | Notes |
|---|---|---|
| on or off | rocker with a lamp | `role="switch"`, `aria-checked`; the lamp moves to the side that is lit |
| 2 to 6 options | lever: buttons side by side, one lit | `role="radiogroup"`; wraps on phones |
| an amount | fader with a readout | `<input type="range">` styled, with `fmt` for the unit (70%, 1.2×, 18 min) |
| a picture choice | cards | with a tiny drawing from the real data, such as the theatre's own colours |

- `get` and `set` closures, so one control can drive settings, a draft of a new game, or a live value. After `set`, read `get()` again for the display: the setter may have refused.
- **Presets with an honest Custom:** Low, Med, High, Ultra set everything below them. Any single change switches the lever to Custom. Applying a preset redraws the page.
- Graphics pages should offer: preset, frame-rate cap, resolution, shadows, the costly effects one by one, show frame rate. Sound: master, then one fader per bus, silent in the background. Interface: text size, theme, motion (Auto, Full, Reduced), hints, colour-blind help. Data: export, import, start again.
- The range input keeps `touch-action: pan-y`, so a thumb scrolling the page doesn't change the volume.

## Steel plates in CSS

```css
.cut { --cut: 12px; clip-path: polygon(var(--cut) 0, 100% 0, 100% calc(100% - var(--cut)), calc(100% - var(--cut)) 100%, 0 100%, 0 var(--cut)); }
```

Two opposite corners cut is enough to stop looking like a web card. The catch: `clip-path` also clips outer shadows and the focus outline. Draw edges with `inset` shadows and set `outline-offset: -4px`.

Other cheap parts: a hazard stripe is one `repeating-linear-gradient(-45deg, …)`; rivets are four small `radial-gradient`s in an `::after`; brushed metal is a faint repeating gradient over a vertical one; a pressed face swaps the gradient and moves down 1 px; a lit row gets `inset 4px 0 0 var(--lit)` and moves 3 px to the right. Paper interfaces use the same structure with a sheet, a stamp and a typed kicker instead.

## Spatial focus

Arrow keys, D-pad and stick move to the *nearest control in that direction*, measured from the centres of their boxes, with sideways distance costing 2.5 times as much (`LAYERS.nav`). No tab-order tables to maintain, and it works in rails, grids and rows alike. Left and right on a fader change it, and must fire `input`. Repeat after about 380 ms, then every 110 ms. A presses `document.activeElement`, on release, only if it was pressed in this layer.

## Radial wheel

For orders on touch (long press) and gamepad (held button), where a toolbar would cover the world.

- It opens at the finger, moved inwards so it fits the screen, with 4 to 8 slots from the top clockwise, each an icon with a word. The middle says what it applies to ("3 selected").
- The slots depend on what lies under the finger. The same action keeps its place whenever it is present.
- Both gestures work: hold, slide and release on a slot; or let go and tap one. Outside or B cancels. For a stick, direction picks and release commits.

## Confirm

Prefer doing it and offering Undo. Where that is impossible (a season, a save): a small sheet that says what will be lost in numbers ("Your 57 finds…"), Cancel focused, the danger button named after the act ("Start afresh"), not "OK". For small things inside a list, the button itself asks: the first press changes it to "Press again to confirm" for 3 seconds.

## Notices

Toasts go by while the player looks elsewhere. So each one that leaves the screen goes into a bell (with a count), and the bell opens the last ten.

Every notice carries:

- `ok()`: **is it still true?** "The kettle is on" stops being true. When it fails, take the notice down from the screen and from the list. Notices also end with the thing they belong to (this dig, this season).
- `can()`: **does its button still work?** Separate from the first: the message may be true while the action is already done. Then keep the text and drop the button. Test again at the moment of pressing.
- `key`: **its subject.** A newer notice on the same subject replaces the older one, so the list isn't ten copies of "Saved".

At the end of its time a notice shrinks into the bell, so it is plain where it went (skip this with reduced motion). An action that needs the world in view first closes all layers: `LAYERS.closeAll(() => { if (live(n)) n.fn(); })`. Placement and timing rules are in `web-ui-craft/references/layout-theming.md`.
