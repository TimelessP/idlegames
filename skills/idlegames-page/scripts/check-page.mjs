#!/usr/bin/env node
// Is this page wired into the Idle Games app? Static, no dependencies, no browser.
//   node check-page.mjs game.html [more.html ...]     every finding, with line numbers
//   node check-page.mjs --all                         one line per page in the repo root
//   node check-page.mjs --pads                        how far each page is with controllers
//   node check-page.mjs --inputs                      which launcher entries lack which input device
//   node check-page.mjs --back                        which pages have no way back to the launcher
// ERROR = not wired in (exit code 1). CHECK = read the line and decide.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2), all = args.includes('--all'), pads = args.includes('--pads'), inputs = args.includes('--inputs'), back = args.includes('--back'), named = args.filter(a => !a.startsWith('--'));
if (!all && !pads && !inputs && !back && !named.length) { console.error('usage: node check-page.mjs game.html [more.html ...] | --all | --pads | --inputs | --back'); process.exit(2); }

/** the repo root: the nearest folder upwards that holds the app's shared files */
function rootOf(dir) { for (let d = path.resolve(dir); ; d = path.dirname(d)) { if (['manifest.webmanifest', 'parental.js', 'index.html'].every(f => fs.existsSync(path.join(d, f)))) return d; if (d === path.dirname(d)) return null; } }
const root = rootOf(named.length ? path.dirname(named[0]) : '.');
if (!root) { console.error('No Idle Games repo here: manifest.webmanifest, parental.js and index.html were not found together.'); process.exit(2); }
const read = f => fs.readFileSync(path.join(root, f), 'utf8'), has = f => fs.existsSync(path.join(root, f));

/** reading a controller: the browser's own call, or gamepad.js's */
const READS = /\bgetGamepads\b|\bIdlePads\.(?:pad|read)\b/;
/** the five input attributes of a launcher entry */
const INPUTS = ['keyboard', 'mouse', 'trackpad', 'touch', 'gamepad'];
/** a link or a jump to the launcher, in any of the forms the pages use */
const wayBack = s => /(?:href\s*[=:]\s*|location(?:\.href)?\s*=\s*|location\.(?:assign|replace)\(\s*)["'`](?:\.\/)?(?:index\.html)?["'`]/.test(s.replace(/href\s*[=:]\s*(""|'')/g, ''));

// --- what the repo says ---------------------------------------------------------------
/** the launcher's DATA array, read as the literal it is */
const DATA = (() => { const s = read('index.html'), m = /const DATA = (\[[\s\S]*?\n\s*\]);/.exec(s); if (!m) { console.error('index.html: no DATA array found, launcher entries are not checked'); return null; } return new Function(`return ${m[1]}`)(); })();
/** files that only a build makes: not missing, just not here yet */
const build = has('scripts/build-sw.mjs') ? read('scripts/build-sw.mjs') : '', made = new Set([...build.matchAll(/cssFileName: '([^']+)'/g)].map(m => `assets/fonts/${m[1]}`));
const generated = f => made.has(f) || f.startsWith('assets/vendor/');
/** top-level names of the shared classic scripts: they share one scope with the page's own classic scripts */
const SHARED = new Map(['parental.js', 'gamepad.js', 'assets/js/pwa.js'].flatMap(f => [...read(f).matchAll(/^(?:async )?(?:const|let|var|function)\s+([\w$]+)/gm)].map(m => [m[1], f])));

// --- one page -------------------------------------------------------------------------
function check(file) {
  const src = fs.readFileSync(file, 'utf8'), name = path.relative(root, path.resolve(file)).split(path.sep).join('/'), out = [];
  const lineAt = p => src.slice(0, Math.max(0, p)).split('\n').length, say = (level, p, msg) => out.push({ level, line: lineAt(p), msg });
  const blank = m => m.replace(/[^\n]/g, ' '), s = src.replace(/<!--[\s\S]*?-->/g, blank), bodyless = s.replace(/(<(script|style)\b[^>]*>)([\s\S]*?)(<\/\2>)/gi, (_, a, t, b, c) => a + blank(b) + c);
  const end = bodyless.search(/<\/head>/i), head = end < 0 ? bodyless : bodyless.slice(0, end);
  const attrs = t => Object.fromEntries([...t.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)].slice(1).map(m => [m[1].toLowerCase(), m[2] ?? m[3] ?? m[4] ?? '']));
  const tags = (t, from) => [...from.matchAll(new RegExp(`<${t}\\b(?:"[^"]*"|'[^']*'|[^>"'])*>`, 'gi'))].map(m => ({ p: m.index, a: attrs(m[0]), len: m[0].length }));
  const metas = tags('meta', head), links = tags('link', head), scripts = tags('script', bodyless);
  const meta = n => metas.find(m => (m.a.name || '').toLowerCase() === n), link = r => links.find(l => (l.a.rel || '').toLowerCase().split(/\s+/).includes(r));

  // 1. the head block
  if (!metas.some(m => 'charset' in m.a)) say('ERROR', 0, 'no <meta charset="UTF-8">');
  const vp = meta('viewport'); if (!vp) say('ERROR', 0, 'no viewport meta'); else if (/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0*)?\s*(,|$)/i.test(vp.a.content || '')) say('CHECK', vp.p, 'the viewport blocks zoom');
  const app = meta('application-name'); if (!app) say('ERROR', 0, 'no <meta name="application-name" content="IdleGames">'); else if (app.a.content !== 'IdleGames') say('ERROR', app.p, `application-name is "${app.a.content}": it is the app's name on every page, exactly "IdleGames"`);
  const man = link('manifest'); if (!man) say('ERROR', 0, 'no <link rel="manifest" href="manifest.webmanifest">'); else if (man.a.href !== 'manifest.webmanifest') say('ERROR', man.p, `manifest is "${man.a.href}": the app has one, manifest.webmanifest`);
  const pwa = scripts.filter(x => /(^|\/)pwa\.js$/.test(x.a.src || '')); if (!pwa.length) say('ERROR', 0, 'no <script src="assets/js/pwa.js" defer></script>'); else { if (pwa.length > 1) say('ERROR', pwa[1].p, 'pwa.js is loaded twice'); if (!('defer' in pwa[0].a) && pwa[0].a.type !== 'module') say('CHECK', pwa[0].p, 'pwa.js without defer holds up the first paint'); }
  if (!link('icon')) say('ERROR', 0, 'no <link rel="icon" href="favicon.ico">');
  if (!meta('theme-color')) say('ERROR', 0, 'no theme-color: the phone\'s status bar keeps the app\'s own colour');
  const cs = meta('color-scheme'), css = [...s.matchAll(/[{;\s]color-scheme\s*:\s*([\w ]+)/g)].map(m => m[1].trim()); if (!cs) say('CHECK', 0, 'no color-scheme: "dark", "light", or "light dark" if it follows the theme'); else if (css.length && !css.some(v => v.split(/\s+/).some(w => (cs.a.content || '').includes(w)))) say('CHECK', cs.p, `color-scheme is "${cs.a.content}" here and "${css[0]}" in the CSS`);
  const d = meta('description'), appText = JSON.parse(read('manifest.webmanifest')).description; if (!d || !(d.a.content || '').trim()) say('ERROR', 0, 'no description of this game'); else if (d.a.content === appText) say('CHECK', d.p, 'the description is the app\'s: the page should describe this game');
  if (!/<title>\s*\S/i.test(head)) say('ERROR', 0, 'no title');

  // 2. the parental script, last
  const par = scripts.filter(x => /(^|\/)parental\.js$/.test(x.a.src || ''));
  if (!par.length) say('ERROR', src.length, 'no <script src="parental.js"></script> before </body>: play times are not kept on this page');
  else { if (par.length > 1) say('ERROR', par[1].p, 'parental.js is loaded twice');
    const later = scripts.filter(x => x.p > par[0].p); if (later.some(x => !par.includes(x))) say('CHECK', par[0].p, 'parental.js is not the last script');
    else if (!later.length && !/^\s*<\/script>\s*<\/body>/i.test(bodyless.slice(par[0].p + par[0].len))) say('CHECK', par[0].p, 'parental.js is not the last thing before </body>'); }

  // 2b. controllers: gamepad.js stands between the browser and the page, so it comes before every other script
  const pad = scripts.filter(x => /(^|\/)gamepad\.js$/.test(x.a.src || '')), reads = READS.exec(s);
  if (reads && !pad.length) say('ERROR', reads.index, 'reads controllers without <script src="gamepad.js"></script> in the head: swapped buttons stay swapped, and there is no setup');
  if (pad.length) { if (pad.length > 1) say('ERROR', pad[1].p, 'gamepad.js is loaded twice'); if (scripts[0] !== pad[0] || (end >= 0 && pad[0].p > end)) say('ERROR', pad[0].p, 'gamepad.js is not the first script in the head');
    if ('defer' in pad[0].a || 'async' in pad[0].a || pad[0].a.type === 'module') say('ERROR', pad[0].p, 'gamepad.js must load at once: no defer, async or module');
    if (!reads) say('CHECK', pad[0].p, 'gamepad.js is here, but the page never reads a controller: it would offer a setup for nothing'); }

  // 2c. nobody is trapped, and a deep link leads on to the other games
  if (!wayBack(s)) say('CHECK', 0, 'no way back to index.html: give the menu or the top bar an "All Idle Games" link');

  // 3. names that clash with the shared classic scripts
  for (const m of s.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) { if (/\bsrc\s*=/.test(m[1]) || /type\s*=/.test(m[1]) && !/javascript/.test(m[1])) continue;
    for (const n of m[2].matchAll(/^(?:async )?(const|let|var|function|class)\s+([\w$]+)/gm)) if (SHARED.has(n[2])) say('CHECK', m.index + m[0].indexOf('>') + 1 + n.index, `"${n[2]}" is also a top-level name in ${SHARED.get(n[2])}: if this is the top level too, one of the scripts will not run`); }

  // 4. paths: relative, local, and there
  for (const t of [...links, ...scripts, ...tags('img', bodyless), ...tags('audio', bodyless), ...tags('source', bodyless)]) { const u = t.a.href || t.a.src || ''; if (!u || /^(data|blob|mailto):|^#/.test(u)) continue; if (/^(preconnect|dns-prefetch|canonical|alternate|author|license|help)$/i.test(t.a.rel || '')) continue;
    if (/^(https?:)?\/\//.test(u)) say('CHECK', t.p, `${u.slice(0, 80)} comes from elsewhere: missing offline`);
    else if (u.startsWith('/')) say('ERROR', t.p, `${u}: absolute paths break under /idlegames/`);
    else { const f = path.posix.normalize(path.posix.join(path.posix.dirname(name), u.split(/[?#]/)[0])); if (!has(f) && !generated(f)) say('ERROR', t.p, `${u} does not exist`); } }

  // 5. storage shared with every other page
  for (const m of s.matchAll(/\b(?:localStorage|sessionStorage)\.clear\s*\(/g)) say(m[0].startsWith('local') ? 'ERROR' : 'CHECK', m.index, `${m[0]}) empties the storage of every page in the app`);
  for (const m of s.matchAll(/\.(?:setItem|removeItem)\(\s*['"`](idlegames-(?:favorites|ui-state|parental-[\w-]*)|idle-games-[\w-]*|launcher-theme)['\"`]/g)) say('CHECK', m.index, `writes "${m[1]}", which belongs to the launcher or the app`);

  // 6. the launcher entry and the picture
  if (DATA) { const es = DATA.filter(e => e.href.split(/[?#]/)[0] === name), e = es[0];
    if (!e) say('ERROR', 0, 'no entry in DATA in index.html: not in the launcher, nor in the parental list');
    else { if (es.length > 1) say('CHECK', 0, `${es.length} launcher entries open this page`);
      for (const k of ['id', 'type', 'title', 'desc', 'date_added', 'date_updated']) if (!e[k]) say('ERROR', 0, `launcher entry: no ${k}`);
      if (DATA.filter(x => x.id === e.id).length > 1) say('ERROR', 0, `launcher entry: id "${e.id}" is used twice`);
      if (!['game', 'tool'].includes(e.type)) say('ERROR', 0, `launcher entry: type "${e.type}" is neither game nor tool`);
      if (!Array.isArray(e.tags) || !e.tags.length) say('ERROR', 0, 'launcher entry: no tags');
      for (const k of INPUTS) if (typeof e[k] !== 'boolean') say('ERROR', 0, `launcher entry: ${k} is not true or false, so the card cannot show it`);
      if (e.gamepad === true && !reads) say('ERROR', 0, 'launcher entry: gamepad is true, but the page never reads a controller');
      for (const k of ['date_added', 'date_updated']) if (e[k] && !/^\d{4}-\d\d-\d\d$/.test(e[k])) say('ERROR', 0, `launcher entry: ${k} "${e[k]}" is not YYYY-MM-DD, so it sorts wrongly`);
      if (e.date_added > e.date_updated) say('CHECK', 0, 'launcher entry: updated before it was added');
      if (!e.thumbnail) say('CHECK', 0, 'launcher entry: no thumbnail, so the card shows two letters');
      else { const b = e.thumbnail.replace(/\.webp$/, ''), src_ = fs.readdirSync(path.join(root, 'assets/thumbnails')).filter(f => path.parse(f).name === b && path.extname(f)); if (!e.thumbnail.endsWith('.webp')) say('ERROR', 0, `launcher entry: thumbnail "${e.thumbnail}" must name the .webp the build makes`); else if (!src_.length) say('ERROR', 0, `launcher entry: no picture assets/thumbnails/${b}.svg (or png, jpg) to make ${e.thumbnail} from`); else if (src_.length > 1) say('CHECK', 0, `two pictures make ${b}.webp: ${src_.join(', ')}`); } } }
  return { name, out };
}

// --- controllers ----------------------------------------------------------------------
if (pads) {
  const rows = fs.readdirSync(root).filter(f => f.endsWith('.html')).map(f => { const s = read(f); return { f, reads: READS.test(s), wired: /src="gamepad\.js"/.test(s), row: /\bIdlePads\.open\b/.test(s), names: /\bIdlePads\.(say|n|where|badge|name)\b/.test(s), back: f === 'index.html' || wayBack(s) }; });
  const on = rows.filter(r => r.reads), off = rows.filter(r => !r.reads), y = (b, t) => (b ? t : '-').padEnd(9);
  console.log('page'.padEnd(26) + y(1, 'setup') + y(1, 'menu row') + y(1, 'names') + y(1, 'back') + y(1, 'on card')); for (const r of on) console.log(r.f.padEnd(26) + y(r.wired, 'yes') + y(r.row, 'yes') + y(r.names, 'yes') + y(r.back, 'yes') + y((DATA || []).some(e => e.href === r.f && e.gamepad), 'yes'));
  console.log(`\n${on.length} pages read a controller, ${on.filter(r => r.wired).length} with setup.\n${off.length} do not yet: ${off.map(r => r.f.replace('.html', '')).join(', ')}`); process.exit(0);
}

if (inputs) {
  for (const k of INPUTS) { const no = DATA.filter(e => e[k] !== true); console.log(`\n${k}: ${DATA.length - no.length} of ${DATA.length}. Without (or not confirmed): ${no.map(e => e.href.replace('.html', '')).join(', ') || 'none'}`); } process.exit(0);
}
if (back) {
  const f = fs.readdirSync(root).filter(f => f.endsWith('.html') && f !== 'index.html'), no = f.filter(x => !wayBack(read(x))); console.log(`${f.length - no.length} of ${f.length} pages lead back to the launcher. ${no.length} do not: ${no.map(x => x.replace('.html', '')).join(', ')}`); process.exit(0);
}

// --- report ---------------------------------------------------------------------------
const files = all ? fs.readdirSync(root).filter(f => f.endsWith('.html') && f !== 'index.html').map(f => path.join(root, f)) : named;
let bad = 0, clean = 0;
for (const f of files) {
  if (!fs.existsSync(f)) { console.error(`${f}: no such file`); bad++; continue; }
  if (path.resolve(f) === path.join(root, 'index.html')) { console.log('\nindex.html is the launcher, not a game page: skipped'); continue; }
  const { name, out } = check(f), e = out.filter(o => o.level === 'ERROR'), c = out.length - e.length; if (e.length) bad++; if (!out.length) clean++;
  if (all) { if (out.length) console.log(`${name.padEnd(28)} ${String(e.length).padStart(2)} errors ${String(c).padStart(2)} checks  ${e.map(o => o.msg.replace(/^no <\w+ ?([^>]*)>.*/, 'no $1').slice(0, 46)).join(' | ')}`); continue; }
  console.log(`\n${name}`); for (const o of out.sort((a, b) => a.line - b.line)) console.log(`  ${o.level.padEnd(5)} ${name}:${o.line}  ${o.msg}`); if (!out.length) console.log('  wired in, nothing to report');
}
if (all) console.log(`\n${files.length} pages: ${clean} clean, ${bad} with errors`);
process.exit(bad ? 1 : 0);
