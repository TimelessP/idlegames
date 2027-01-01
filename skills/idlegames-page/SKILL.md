---
name: idlegames-page
description: What every HTML page in the Idle Games repo (idlegames, the IdleGames PWA) needs so that it belongs to the app - the PWA head block (manifest, app-wide application-name, theme-color, color-scheme, icon, pwa.js), parental.js as the last script, the launcher entry in index.html, the thumbnail, shared-origin storage rules and offline paths. Comes with a checker. Use it whenever you create, add, rename, remove or hand over a game or tool in this repo, before saying a new page is finished, and when a page is missing offline, from the launcher, or from parental controls. For how to write the game itself, start at single-file-game.
---

# A page in Idle Games

Idle Games is one installable app made of many separate HTML files. Each file is a whole game, but it shares an app identity, a service worker, parental controls and one browser storage area with its neighbours. A page can play perfectly and still miss all of that, because nothing fails visibly. `chess.html` is the reference page: light and dark, every input, three.js loaded offline, and a clean checker. `cavelife.html` is the example of a page that is always dark. Older pages, `fossil2.html` among them, still work but are no longer the pattern to copy.

A page is finished when it has all five: **head block (with `gamepad.js` if it plays with a controller), parental script, launcher entry, thumbnail, clean checker**.

## 1. The head block

```html
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="application-name" content="IdleGames">
<meta name="theme-color" content="#efe6d8">
<meta name="color-scheme" content="light dark">
<meta name="description" content="One or two sentences about THIS game.">
<title>Chess</title>
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="favicon.ico">
<script src="assets/js/pwa.js" defer></script>
```

| Line | Same on every page? | Notes |
|---|---|---|
| `application-name` | **Yes, exactly `IdleGames`** | The app is IdleGames, not the game. This is on purpose: don't put the game's name here. |
| `manifest` | **Yes** | One manifest for the whole app, with the app-wide name, description and icons. Never make one per game. |
| `icon` | Yes: `favicon.ico` | It must be stated, because the site lives under `/idlegames/` and a browser would look at the domain root. An inline SVG icon is fine too. |
| `pwa.js` | Yes, with `defer` | Registers the service worker, so a player who arrives by a direct link gets offline play and updates. |
| `title`, `description` | No | About this game, for search results and shared links. |
| `theme-color` | No | The game's own top-edge colour. It tints the phone's status bar. |
| `color-scheme` | No | `dark` or `light` if the game has one look, `light dark` if it follows the theme. It must agree with `color-scheme` in the CSS. |

- **Relative paths only.** `/assets/…` works on a local server and breaks at `/idlegames/`.
- Never block zoom (`user-scalable=no`, `maximum-scale=1`).
- A game with a light and a dark theme should set it in a small inline script before the CSS, so night doesn't flash white. Its own setting comes first, then `launcher-theme` (`light`, `dark` or `system`), then the device. From the head of `chess.html`:
  ```html
  <script>
    (function () { var t = 'system'; try { var p = JSON.parse(localStorage.getItem('chess/prefs/v1') || 'null'); if (p && p.mode) t = p.mode; else { var l = localStorage.getItem('launcher-theme'); if (l === 'light' || l === 'dark') t = l; } } catch (e) { /* ignore */ }
      var dark = t === 'dark' || (t !== 'light' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); document.documentElement.dataset.mode = dark ? 'dark' : 'light'; })();
  </script>
  ```

## 2. The parental script

The last thing in the body, after the game's own script:

```html
</script>
<script src="parental.js"></script>
</body>
</html>
```

This line is what keeps play times on the page. While controls are on and locked, the script checks on load and then once a minute, and outside the allowed hours it replaces the page with `index.html`. What follows for the game:

- **It can leave at any minute without asking.** Save soon after each change and on `pagehide`. Never hold the page with a "leave?" prompt.
- **Don't add your own lock or timer,** and don't write to its keys.
- **Know its limit.** "Hidden" games are hidden in the launcher only. No page checks its own entry, so a direct link still opens one (`checkAccessOrRedirect` exists, but nothing calls it). Don't promise more than that.

`parental.js` and `pwa.js` are classic scripts, so their top-level names (`readState`, `writeState`, `refreshing`, `SW_PATH` and others) share one scope with any other classic script. If the game declares the same name, one of the two scripts stops with a SyntaxError. Write the game as `<script type="module">` and this can't happen. The checker looks for it in the others.

## 2b. Controllers

A page that reads a gamepad loads `gamepad.js` as the **first script in the head**, without `defer`:

```html
<script src="gamepad.js"></script>
```

For a menu-like page, let it do the driving too: `IdlePads.pad()` is the controller in use, `IdlePads.read(gp, depth)` gives buttons let go in the layer where they were pressed and held directions that repeat, `IdlePads.move(root, dir)` moves the focus by place, and `IdlePads.scroll(root, px)` is for the right stick. `timers.html` has the smallest example (`GAMEPAD`). Typing needs nothing: A on a text box opens the shared on-screen keyboard.

It stands in front of `navigator.getGamepads()`, so the page's own code gets buttons 0 to 3 as A, B, X, Y *by name*, set up once per controller and shared by every page. People arrive by deep link, so the offer to set up an unknown controller has to work on each page and not only in the launcher: this one line does that. While its sheet is open the page sees a controller at rest and its animation frames wait, as in a hidden tab.

- **Give the menu or settings a row** "Controllers" that calls `IdlePads.open()`. Both sticks pressed in for a second opens it anywhere, but not every controller has sticks.
- **Name buttons with it:** `IdlePads.say('{A} takes it, {B} lets go')`.
- **A round in real time** may put the offer off: `IdlePads.canOffer = () => !GAME.running`.
- **Timers and sound do not wait for it.** If the game runs on `setInterval`, or music should stop, listen to `idlepads` on `window` (`detail.type` is `open`, `close` or `change`).
- **A page that reads no controller must not load it,** or it offers a setup for nothing. Add real support first: `../web-ui-craft/references/gamepad.md`.

`node skills/idlegames-page/scripts/check-page.mjs --pads` shows how far every page is.

## 2c. The way back

Every page leads to `index.html`, in the main menu and, where there is a title screen or a top bar, there too. Many people arrive by deep link and otherwise never learn that there are other games, and an installed app has no address bar to leave by.

- Call it **All Idle Games** in a game's menu. Tools use the back button at the left of the top bar (`<a id="games" href="index.html" aria-label="Back to Games">`).
- **No underline on a button.** A link that looks like a button gets `text-decoration: none` (`a.btn { text-decoration: none }`), or the browser underlines its text while its neighbours have none. Links that look like text keep theirs.
- Use a real link, or `location.href = 'index.html'` from a menu row. It is relative: `/` is another site's root.
- It asks nothing. Save on `pagehide`, so that leaving is always safe. Only a game that can't save says what will be lost.
- It is reachable with every device the page supports, a controller included.

`node skills/idlegames-page/scripts/check-page.mjs --back` lists the pages that still lack one.

## 3. The launcher entry

One object in `DATA` (§3 of `index.html`), under the heading where it fits. The order there is curated, calm things first, not alphabetical.

```js
{
  id: 'chess', type: 'game', emoji: '♞', title: 'Chess', href: 'chess.html',
  thumbnail: 'chess.webp',
  desc: 'One or two short sentences: what you do there.',
  tags: ['Strategy', 'Classic', '3D'],
  keyboard: true, mouse: true, trackpad: true, touch: true, gamepad: true,
  date_added: '2026-12-22', date_updated: '2026-12-22',
  is_new: true
},
```

- `id` is for ever: favourites are stored by it. `href` is nearly so: parental choices are stored by it, so a renamed file comes back unhidden.
- `type` is `game` or `tool`. Reuse existing tags; each one becomes a filter.
- `keyboard`, `mouse`, `trackpad`, `touch`, `gamepad` are each `true` or `false`, and the card shows a glyph for each `true`, which filters the list by that device when pressed (so a wrong `true` also puts the page in a wrong list). A device counts when it can play the whole thing, alone or as the usual pair (keyboard with mouse or trackpad). Working the menus only, or a shortcut or two, doesn't count. `false` also covers "not confirmed", so it never claims too much. A page that reads a controller but still needs work on it (or has text boxes the D-pad can't reach) stays `gamepad: false` until that is done. Change them in the same edit that adds or removes support; `check-page.mjs --inputs` lists what each device is missing from.
- Dates are `YYYY-MM-DD`, because they are sorted as text. Change `date_updated` when players would notice the update.
- Optional: `is_beta`, `available_from` / `available_to`, or `available_seasonal: { start_month, start_day, end_month, end_day }` (may wrap the year). The page itself stays reachable out of season.
- The entry is also what puts the game in the parental list. Nothing else needs registering.

## 4. The thumbnail

`assets/thumbnails/<name>.svg` (or png, jpg), drawn as in `../game-thumbnails/SKILL.md`: a symbolic scene, no title or words. The entry names `<name>.webp`, which the build makes; `assets/thumbnails/webp/` is generated and git-ignored, so don't make or commit it by hand.

## 5. Sharing a home with the other pages

- **Storage is shared** by every page of the site. Put the game's own name at the front of every `localStorage` key and IndexedDB name (`chess/prefs/v1`, `chess/game/v1`: name, what it holds, a version; older pages use `fossil2-settings` or `idlegames-merge-themes`, which is fine too). Never rename the keys of a released game: that loses its saves. Remove only your own keys: `localStorage.clear()` would wipe everyone's saves, favourites and the parental password. Taken by the app: `idlegames-favorites`, `idlegames-ui-state`, `idlegames-parental-…`, `idle-games-…` and `launcher-theme` (read that one, don't write it).
- **Everything must work offline.** The build copies each page at the repo root into `dist/` and precaches it with its assets, so a new page needs no registration. Anything from a CDN is missing offline. A new library goes in `package.json` and in `scripts/build-sw.mjs`.
- **Some files exist only after a build:** `assets/vendor/three/`, and most fonts in `assets/fonts/` (`inter`, `archivo`, `caveat`, `nunito`, `bangers`, `special-elite`, `comic-neue`, `kalam`, `fraunces`, `figtree`, `finger-paint`). Opened from the source folder those links give a 404 and the fallback shows, so name fallback fonts. A new font is an `@fontsource/…` package plus one `writeFontFaceSheet` entry in `scripts/build-sw.mjs`. A `<canvas>` doesn't wait for a font: call `document.fonts.load('400 66px "Finger Paint"')` before drawing, with a time limit, and draw again if it comes later. For three.js, try both places:
  ```js
  try { THREE = await import('./assets/vendor/three/three.module.js'); }
  catch (e) { THREE = await import('./node_modules/three/build/three.module.js'); }
  ```
- **The service worker is also only in `dist/`.** In the source folder `pwa.js` logs that `sw.js` was not found and retries a few times. That is normal and not a fault in the page.
- After an update `pwa.js` shows "Idle Games updated" at the bottom of the page for five seconds, above everything. Don't hide it.
- `assets/js/version.js` is generated. The version in `package.json`, the build, the commit and the release belong to the repo's owner unless they ask.

## The checker

From the repo root:

```
node skills/idlegames-page/scripts/check-page.mjs mygame.html     # one page, or several
node skills/idlegames-page/scripts/check-page.mjs --all           # one line per page
```

`ERROR` means the page isn't wired in properly (exit code 1). `CHECK` means read that line and decide. Older pages have `CHECK` lines (mostly no `color-scheme`, or zoom blocked), and two have no launcher entry: `space-explorer.html` and `nowherewords.html`. That is known, so repair one when you are working on it or when asked, not in passing. The checker reads text only. It can't show that a page installs, plays offline or gets locked out on time: that takes a build and a browser, so say so if nobody has tried it.

Then run `../single-file-game/scripts/check-game.mjs` for the game's own code.

## Removing or renaming a page

Search the repo for the file name first: other pages, the README and the launcher may link to it. Remove the entry, the page and the thumbnail source together. The launcher drops favourites and parental choices for entries that are gone.
