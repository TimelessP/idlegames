---
name: idlegames-page
description: What every HTML page in the Idle Games repo (idlegames, the IdleGames PWA) needs so that it belongs to the app - the PWA head block (manifest, app-wide application-name, theme-color, color-scheme, icon, pwa.js), parental.js as the last script, the launcher entry in index.html, the thumbnail, shared-origin storage rules and offline paths. Comes with a checker. Use it whenever you create, add, rename, remove or hand over a game or tool in this repo, before saying a new page is finished, and when a page is missing offline, from the launcher, or from parental controls. For how to write the game itself, start at single-file-game.
---

# A page in Idle Games

Idle Games is one installable app made of many separate HTML files. Each file is a whole game, but it shares an app identity, a service worker, parental controls and one browser storage area with its neighbours. A page can play perfectly and still miss all of that, because nothing fails visibly. `chess.html` is the reference page: light and dark, every input, three.js loaded offline, and a clean checker. `cavelife.html` is the example of a page that is always dark. Older pages, `fossil2.html` among them, still work but are no longer the pattern to copy.

A page is finished when it has all five: **head block, parental script, launcher entry, thumbnail, clean checker**.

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

## 3. The launcher entry

One object in `DATA` (§3 of `index.html`), under the heading where it fits. The order there is curated, calm things first, not alphabetical.

```js
{
  id: 'chess', type: 'game', emoji: '♞', title: 'Chess', href: 'chess.html',
  thumbnail: 'chess.webp',
  desc: 'One or two short sentences: what you do there.',
  tags: ['Strategy', 'Classic', '3D'],
  date_added: '2026-12-22', date_updated: '2026-12-22',
  is_new: true
},
```

- `id` is for ever: favourites are stored by it. `href` is nearly so: parental choices are stored by it, so a renamed file comes back unhidden.
- `type` is `game` or `tool`. Reuse existing tags; each one becomes a filter.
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
