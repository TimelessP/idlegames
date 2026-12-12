// Lines that don't repeat, stories that move on, and a proofreader. No dependencies.
//   const W = makeLines({ said: G.said ||= {} });             G is the save: what has been told is remembered there
//   W.say('camp', POOLS.camp, ctx)                            one unused line that fits; the pool starts over when it is used up
//   W.next('lantern', STORIES.lantern, ctx)                   the next instalment, or null when the story is finished
//   proofread(text) -> ['...']                                empty when nothing is wrong
// A line is a string with {blanks}, a function of ctx, or { t: line, when: ctx => bool }.
export const anA = w => (/^(hon|hour|heir)/i.test(w) || /^[aeiou]/i.test(w) && !/^(uni([^n]|$)|use|usu|eu|one\b|ura)/i.test(w) ? 'an ' : 'a ') + w;
export const fill = (t, c) => (typeof t === 'function' ? t(c) : t).replace(/\{(an? )?(\w+)\}/gi, (m, a, k) => { if (c[k] == null) return m; const v = String(c[k]), s = a ? anA(v) : v; return a && a[0] === 'A' ? s[0].toUpperCase() + s.slice(1) : s; });   // an unfilled blank stays visible, so proofread() finds it
const body = e => e && typeof e === 'object' ? e.t : e;
export function makeLines({ said, rnd = Math.random }) {
  return {
    /** choose without telling: a draft may be rewritten ten times, and only the one that is sent counts. Then call told(key, i, pool.length) */
    peek(key, pool, c) { const fits = pool.map((e, i) => i).filter(i => !(pool[i] && pool[i].when) || pool[i].when(c)), used = said[key] || []; let free = fits.filter(i => !used.includes(i)); if (!free.length) free = fits.filter(i => i !== used[used.length - 1]); if (!free.length) free = fits; if (!free.length) return null; const i = free[Math.floor(rnd() * free.length)]; return { i, text: fill(body(pool[i]), c) }; },
    told(key, i) { const u = said[key] ||= []; if (u.includes(i)) said[key] = [i]; else u.push(i); },
    say(key, pool, c = {}) { const p = this.peek(key, pool, c); if (!p) return null; this.told(key, p.i); return p.text; },
    next(key, story, c = {}) { const k = 'story:' + key, n = said[k] || 0, e = story[n]; if (e == null || e.when && !e.when(c)) return null; said[k] = n + 1; return fill(body(e), c); },
  };
}
const RULES = [[/\{\w+[^}]*\}/, 'an unfilled blank'], [/\b(undefined|null|NaN)\b|\[object/, 'a value from the code'], [/\b(a a|an an|an a|a an|the the|of of|to to|and and|is is)\b/i, 'a doubled word'], [/\b(a) (?!(uni([^n]|$)|use|usu|eu|one\b|ura))[aeiou]\w/i, '"a" before a vowel'], [/\ban (?!(hon|hour|heir))[^aeiou\W\d]/i, '"an" before a consonant'], [/ [,.;:!?](?!\d|\.)/, 'a space before a stop'], [/,,|;;|(^|[^.])\.\.([^.]|$)|[,;]\./, 'doubled punctuation'], [/ {2}/, 'two spaces'], [/\b1 (?!(January|February|March|April|May|June|July|August|September|October|November|December)\b)[a-z]+[^s\W]s\b/, '"1" with a plural'], [/^\s*$/, 'an empty line'], [/(^|[^.])[.!?] [a-z]/, 'a small letter after a full stop']];
export const proofread = t => RULES.filter(([re]) => re.test(String(t))).map(([re, what]) => `${what}: "${(re.exec(String(t)) || [''])[0].trim()}"`);
