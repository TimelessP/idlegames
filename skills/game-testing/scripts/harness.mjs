// Open a single-file game in headless Chromium, straight from disk: no server, no network.
//   import { openGame, shot, wait, close } from './harness.mjs';
//   const { page } = await openGame({ root: '/path/to/project', file: 'game.html', hook: 'window.__T = { GAME, LAYERS, SETTINGS };' });
// Needs playwright-core and a Chromium: npm i playwright-core (in a scratch folder, not in the game's project).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
// resolved from the folder you RUN it in, so this file can stay where it is
const { chromium } = createRequire(path.join(process.cwd(), 'x.js'))('playwright-core');

const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wasm': 'application/wasm' };
const CHROME = ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(f => fs.existsSync(f));
let browser = null;
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const SIZES = { desktop: [1280, 800], phone: [390, 844], landscape: [844, 390], small: [320, 640] };

/** root: served folder · file: the page · hook: code run INSIDE the game's module just before `before` (default: the last `boot();`), to reach its own variables
 *  size: a SIZES name or [w, h] · touch · storage: {key: value} set before the first load · ready: a predicate run in the page
 *  alias: {'/url/prefix/': '/folder/on/disk'} · gl: false makes WebGL fail, to see the fallback · init: a script string run before the page's own */
export async function openGame({ root, file, hook = '', before = 'boot();', size = 'desktop', touch = false, storage = {}, ready = () => document.body.classList.contains('ready'), alias = {}, gl = true, init = '', query = '', timeout = 60000 }) {
  browser ||= await chromium.launch({ executablePath: process.env.CHROME || CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const [width, height] = Array.isArray(size) ? size : SIZES[size], ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, acceptDownloads: true });
  await ctx.addInitScript(([st, noGl]) => { for (const k in st) if (localStorage.getItem(k) == null) localStorage.setItem(k, typeof st[k] === 'string' ? st[k] : JSON.stringify(st[k])); if (noGl) { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; } }, [storage, !gl]);
  if (init) await ctx.addInitScript(init);
  const missing = [];
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname !== 'app.local') return r.abort(); const p = decodeURIComponent(u.pathname);
    const al = Object.keys(alias).find(k => p.startsWith(k)), f = al ? path.join(alias[al], p.slice(al.length)) : path.join(root, p); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { missing.push(p); return r.fulfill({ status: 404, body: '' }); }
    let body = fs.readFileSync(f); if (hook && p === '/' + file) { const s = body.toString(), i = s.lastIndexOf(before); if (i < 0) throw new Error(`openGame: "${before}" is not in ${file}, so the hook has nowhere to go`); body = s.slice(0, i) + hook + '\n' + s.slice(i); }
    return r.fulfill({ body, contentType: TYPES[path.extname(f)] || 'application/octet-stream' }); });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e.message || e))); page.on('console', m => { if (m.type() === 'error' && !/status of 404/.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.goto(`http://app.local/${file}${query}`); await page.waitForFunction(ready, null, { timeout }); await wait(400);
  return { ctx, page, errors, missing };
}
export const shot = (page, file) => page.screenshot({ path: file });
export const close = async () => { if (browser) await browser.close(); browser = null; };

/** every fault a player would see at once: words that leaked from code, content wider than the screen, text spilling out of its button, small or covered targets */
export const audit = page => page.evaluate(() => { const bad = [], W = innerWidth, H = innerHeight, vis = e => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }); };
  const name = e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.classList.length ? '.' + [...e.classList].join('.') : '')) + ` "${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24)}"`;
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode, p = n.parentElement; if (/^(script|style)$/i.test(p.tagName) || !vis(p)) continue; if (/\b(undefined|null|NaN)\b|\[object|\$\{/.test(n.data)) bad.push(`leaked text in ${name(p).split(' "')[0]}: "${n.data.trim().slice(0, 60)}"`); }
  if (document.documentElement.scrollWidth > W + 1) bad.push(`the page is ${document.documentElement.scrollWidth - W}px too wide`);
  for (const b of document.querySelectorAll('button, a[href], input, select')) { if (!vis(b) || b.closest('[inert]')) continue; const r = b.getBoundingClientRect();
    if (b.scrollWidth > b.clientWidth + 2 && getComputedStyle(b).overflowX === 'visible' && b.tagName !== 'INPUT') bad.push(`text spills out of ${name(b)}`); if (r.width < 40 || r.height < 40) bad.push(`small target ${Math.round(r.width)}x${Math.round(r.height)}: ${name(b)}`);
    const x = r.left + r.width / 2, y = r.top + r.height / 2; if (x > 0 && y > 0 && x < W && y < H) { const t = document.elementFromPoint(x, y), sc = b.closest('[class*="body"], nav'); if (t && !b.contains(t) && !t.contains(b) && !(sc && (y > sc.getBoundingClientRect().bottom || y < sc.getBoundingClientRect().top))) bad.push(`${name(b)} is covered by ${name(t)}`); } else if (x > W || x < 0) bad.push(`${name(b)} is off the screen`); }
  return [...new Set(bad)]; });
