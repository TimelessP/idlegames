#!/usr/bin/env node
// Static checks for single-file HTML games. No dependencies, no browser.
//   node check-game.mjs game.html [more.html ...]
// ERROR = broken for certain (exit code 1). CHECK = a known pitfall pattern: read the line and decide.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const files = process.argv.slice(2);
if (!files.length) { console.error('usage: node check-game.mjs game.html [more.html ...]'); process.exit(2); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-game-')); let failed = false;

/** index just past the bracket that closes the one at `i`, stepping over strings, templates and comments; -1 if unclosed */
function closeOf(s, i) {
  let d = 0;
  for (; i < s.length; i++) { const c = s[i];
    if (c === '"' || c === "'" || c === '`') { i = skipString(s, i); if (i < 0) return -1; continue; }
    if (c === '/' && s[i + 1] === '/') { i = s.indexOf('\n', i); if (i < 0) return -1; continue; }
    if (c === '/' && s[i + 1] === '*') { i = s.indexOf('*/', i) + 1; if (i < 1) return -1; continue; }
    if ('([{'.includes(c)) d++; else if (')]}'.includes(c) && --d === 0) return i + 1; }
  return -1;
}
/** index of the quote that ends the string or template starting at `i` */
function skipString(s, i) { const q = s[i];
  for (i++; i < s.length; i++) { if (s[i] === '\\') { i++; continue; } if (s[i] === q) return i; if (q === '`' && s[i] === '$' && s[i + 1] === '{') { i = closeOf(s, i + 1) - 1; if (i < 0) return -1; } }
  return -1; }
/** split "a, b(c, d), e" at its own commas only */
function topArgs(s) { const out = []; let d = 0, from = 0;
  for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === '"' || c === "'" || c === '`') { i = skipString(s, i); if (i < 0) break; continue; } if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) d--; else if (c === ',' && !d) { out.push(s.slice(from, i)); from = i + 1; } }
  out.push(s.slice(from)); return out; }
/** the same text with everything inside brackets and strings blanked: only the outer expression is left */
function outer(s) { let o = '', d = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === '"' || c === "'" || c === '`') { const e = skipString(s, i); if (e < 0) break; o += '_'; i = e; continue; } if ('([{'.includes(c)) { d++; continue; } if (')]}'.includes(c)) { d--; continue; } if (!d) o += c; } return o; }

for (const file of files) {
  const s = fs.readFileSync(file, 'utf8'), lineAt = p => s.slice(0, p).split('\n').length, seen = new Set();
  const say = (level, p, msg) => { const k = `${level} ${lineAt(p)} ${msg}`; if (seen.has(k)) return; seen.add(k); if (level === 'ERROR') failed = true; console.log(`  ${level.padEnd(5)} ${file}:${lineAt(p)}  ${msg}`); };
  console.log(`\n${file}`);

  // 1. every inline script parses
  for (const m of s.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc=/.test(m[1]) || /type=["'](?!module|text\/javascript)/.test(m[1]) || !m[2].trim()) continue;
    const mod = /type=["']module/.test(m[1]), f = path.join(tmp, mod ? 's.mjs' : 's.cjs'), at = m.index + m[0].indexOf('>') + 1; fs.writeFileSync(f, m[2]);
    const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
    if (r.status) { const e = r.stderr, ln = +(/s\.[mc]js:(\d+)/.exec(e) || [0, 1])[1]; let p = at; for (let i = 1; i < ln; i++) p = s.indexOf('\n', p) + 1; say('ERROR', p, (/^\w*Error: .*/m.exec(e) || ['does not parse'])[0]); } }

  // 2. the section index in the leading comment matches the banners in the file
  const head = /<!--[\s\S]*?-->/.exec(s.slice(0, 30000)), hasIndex = head && /SECTION INDEX/i.test(head[0]);
  if (!hasIndex) say('CHECK', 0, 'no SECTION INDEX in a leading comment');
  else { const end = head.index + head[0].length, idx = [...head[0].matchAll(/^[ \t]*§ ?0*(\w+)[ \t]+(.+?)(?:[ \t]*\.{2,}|[ \t]{2,}|[ \t]+[-–—][ \t]|$)/gm)].map(m => [m[1], m[2].trim(), head.index + m.index]);
    const ban = [...s.slice(end).matchAll(/^[ \t]*(?:\/\/|\/\*+|<!--|\*|=+)?[ \t=*-]*§ ?0*(\w+)[ \t]+([^\n]*)/gm)].map(m => [m[1], m[2], end + m.index]), B = new Map(); for (const b of ban) if (!B.has(b[0])) B.set(b[0], b);
    const I = new Set(idx.map(x => x[0]));
    for (const [n, name, p] of idx) if (!B.has(n)) say('ERROR', p, `index lists §${n} ${name}, but no banner carries it`);
    for (const [n, b] of B) if (!I.has(n) && !(/^\d+[a-z]$/.test(n) && I.has(n.slice(0, -1)))) say('CHECK', b[2], `banner §${n} is missing from the index`);
    let last = -1; for (const [n] of idx) { const b = B.get(n); if (!b) continue; if (b[2] < last) say('CHECK', b[2], `§${n} is out of order`); last = b[2]; }
    console.log(`  ${idx.length} sections indexed, ${B.size} banners found`); }

  const filters = [...s.matchAll(/([\w$]+)\.append = \(/g)].map(m => [m[1], lineAt(m.index)]);
  // 3. native append() turns null, undefined and false into words on the page
  for (const m of s.matchAll(/([\w$.\]\)]+)\.(append|prepend|replaceChildren|before|after|replaceWith)\(/g)) { const a = m.index + m[0].length - 1, e = closeOf(s, a); if (e < 0) continue;
    for (const arg of topArgs(s.slice(a + 1, e - 1))) { const o = outer(arg); if (/=>/.test(o)) continue; if (/[?:]\s*(null|undefined|false)\b/.test(o) || /(^|[^&])&&/.test(o) && !/\?/.test(o)) { say('CHECK', m.index, `${m[1]}.${m[2]}(… ${arg.trim().slice(0, 44).replace(/\s+/g, ' ')}…) may print "null"${filters.length ? ` unless this is the container whose append() is replaced at line ${filters[0][1]}` : ''}`); break; } } }

  // 4. turned shapes listed from the top down are inside out (three.js LatheGeometry)
  for (const m of s.matchAll(/(?:\blathe|LatheGeometry)\(\s*(?=\[\[)/gi)) { const a = m.index + m[0].length, e = closeOf(s, a), t = e < 0 ? '' : s.slice(a, e); if (!t || /[a-zA-Z_$(]/.test(t)) continue; let P; try { P = JSON.parse(t.replace(/(^|[^\d])\.(\d)/g, '$10.$2').replace(/,\s*\]/g, ']')); } catch { continue; }
    let v = 0; for (let i = 1; i < P.length; i++) { const [r0, y0] = P[i - 1], [r1, y1] = P[i]; v += (r0 * r0 + r0 * r1 + r1 * r1) / 3 * (y1 - y0); } if (v < -1e-9) say('ERROR', m.index, 'lathe profile runs top-down: every face points inward. List the outside from the bottom up'); }

  // 5. a fractional power of something that can dip below zero is NaN, and one NaN vertex loses the whole mesh
  for (const m of s.matchAll(/Math\.pow\(/g)) { const a = m.index + m[0].length - 1, e = closeOf(s, a); if (e < 0) continue; const [b, x] = topArgs(s.slice(a + 1, e - 1)); if (!x || !/^\s*-?\d*\.\d+\s*$/.test(x)) continue; const o = outer(b); if (/\w[\w\s.*\/]*-|^\s*-/.test(o) && !/Math\.(max|abs)|clamp|smooth/.test(b)) say('CHECK', m.index, `Math.pow(${b.trim().slice(0, 40)}, ${x.trim()}): clamp the base with Math.max(0, …), rounding can take it below zero`); }

  // 6. a loop that makes sound or schedules work must be bounded by a count
  for (const m of s.matchAll(/\bwhile\s*\(/g)) { const a = m.index + m[0].length - 1, e = closeOf(s, a); if (e < 0 || /[<>]\s*[\w$.]+\.length\b|\+\+\s*<|--\s*>/.test(s.slice(a, e))) continue; const b = s.slice(e).match(/^\s*\{/) ? s.slice(e, closeOf(s, e + s.slice(e).indexOf('{'))) : s.slice(e, s.indexOf(';', e)); if (/createOscillator|createBufferSource|\.start\(|setTimeout|\b(?:nz|tn|note|tone|blip|knock|play|sfx)\(/.test(b)) say('CHECK', m.index, `while (${s.slice(a + 1, e - 1).slice(0, 40)}) schedules work: give it a count bound, not only a condition`); }

  // 7. page-level traps
  if (/\.hidden\s*=|\bhidden:|setAttribute\('hidden'/.test(s) && !/\[hidden\][^{]*\{[^}]*display:\s*none/.test(s)) say('CHECK', 0, 'uses the hidden attribute without a [hidden]{display:none !important} rule: any class that sets display beats it');
  for (const [re, msg] of [[/user-scalable\s*=\s*no|maximum-scale\s*=\s*1/g, 'blocks pinch-zoom, which is how many people read small text'], [/[^.\w](?:alert|confirm|prompt)\(/g, 'native dialog: use a sheet, or an Undo notice'], [/\.createGain\(\)[^;\n]*\.connect\([^)]*master[^)]*\.gain\)/g, 'a modulator feeding the master gain still sounds when the master is 0']]) for (const m of s.matchAll(re)) say('CHECK', m.index, msg);
}
fs.rmSync(tmp, { recursive: true, force: true }); console.log(failed ? '\nFAILED' : '\nNo certain errors.'); process.exit(failed ? 1 : 0);
