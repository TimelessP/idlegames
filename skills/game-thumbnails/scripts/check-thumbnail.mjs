#!/usr/bin/env node
// Checks launcher thumbnails and renders them as the launcher will show them.
//   node check-thumbnail.mjs [--out preview.png] a.svg [b.svg ...]        run it from a project that has `sharp`
// The preview holds each picture at 640 px, at card size (320) and in grey at 160: if you cannot tell what it is in the small one, simplify.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const args = process.argv.slice(2), oi = args.indexOf('--out'), out = oi >= 0 ? args.splice(oi, 2)[1] : null; let failed = false;
if (!args.length) { console.error('usage: node check-thumbnail.mjs [--out preview.png] a.svg ...'); process.exit(2); }
const bases = new Map();
for (const f of args) { const s = fs.readFileSync(f, 'utf8'), bad = [], note = [];
  const vb = /viewBox="([^"]+)"/.exec(s), [, , w, h] = vb ? vb[1].trim().split(/[\s,]+/).map(Number) : []; if (!vb) bad.push('no viewBox'); else if (Math.abs(w / h - 2) > .02) (w / h < 1.55 || w / h > 2.5 ? bad : note).push(`the shape is ${w}x${h}: a 2:1 card crops it`);
  const texts = [...s.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map(m => m[1].replace(/<[^>]+>/g, '').trim()).filter(Boolean); if (texts.length) (texts.some(t => t.length > 2) ? bad : note).push(`has lettering (${texts.slice(0, 3).join(' / ')}): the card already shows the name, and the build machine may lack the font. Draw writing as bars`);
  if (/\p{Extended_Pictographic}/u.test(s.replace(/<!--[\s\S]*?-->/g, ''))) bad.push('has an emoji: it renders differently on every machine'); if (/<foreignObject|<script|<style[^>]*>[\s\S]*@import/.test(s)) bad.push('uses foreignObject, script or @import: the converter ignores them');
  for (const m of s.matchAll(/(?:href|src)="(?!#|data:)([^"]+)"/g)) bad.push(`loads ${m[1]}: a thumbnail must be one file`);
  const ids = new Set([...s.matchAll(/\bid="([^"]+)"/g)].map(m => m[1])), used = new Set([...s.matchAll(/url\(#([^)]+)\)|href="#([^"]+)"/g)].map(m => m[1] || m[2])); for (const u of used) if (!ids.has(u)) bad.push(`#${u} is used but never defined: that part will not be drawn`);
  for (const i of ids) if (!used.has(i)) note.push(`#${i} is defined but not used`); if (s.length > 60000) note.push(`${Math.round(s.length / 1024)} KB of source`);
  const b = path.basename(f, path.extname(f)); if (bases.has(b)) bad.push(`${b} has two sources: both would build to ${b}.webp`); bases.set(b, f); for (const e of ['.png', '.jpg', '.jpeg', '.gif', '.avif']) if (path.extname(f) !== e && fs.existsSync(path.join(path.dirname(f), b + e))) bad.push(`${b}${e} is also here: both would build to ${b}.webp. Remove the old one`);
  if (bad.length) failed = true; console.log(`${bad.length ? 'FAIL' : 'ok  '} ${f}`); for (const x of bad) console.log('     ERROR ' + x); for (const x of note) console.log('     note  ' + x); }
if (out) { let sharp; try { sharp = createRequire(path.join(process.cwd(), 'x.js'))('sharp'); } catch { console.error('No preview: sharp is not installed here.'); process.exit(1); }
  const comp = []; let y = 10; for (const f of args) { const r = (w, g) => { let p = sharp(f, f.endsWith('.svg') ? { density: 150 } : {}).resize({ width: w, height: w / 2, fit: 'cover' }); if (g) p = p.greyscale(); return p.png().toBuffer(); }; comp.push({ input: await r(640), left: 10, top: y }, { input: await r(320), left: 660, top: y }, { input: await r(160, true), left: 660, top: y + 170 }); y += 330; }
  await sharp({ create: { width: 990, height: y, channels: 3, background: '#8a8f94' } }).composite(comp).png().toFile(out); console.log('preview: ' + out); }
process.exit(failed ? 1 : 0);
