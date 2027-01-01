// Controllers, for every page of Idle Games. Load it in the <head>, before any other script:
//     <script src="gamepad.js"></script>
// Nothing else is needed: a page goes on reading navigator.getGamepads() as it always did, and gets buttons that are right.
//
// WHY  A browser does not say what is printed on a button. The same controller can send other numbers by cable than by
//      Bluetooth, and cheap ones borrow each other's ids. So we ask the player once per controller, and remember it.
//
// WHAT IT DOES
//  §1 NAMES ....... layouts (Xbox, Nintendo, PlayStation, plain) and what their buttons are called
//  §2 MEMORY ...... which number each controller sends for A, B, X, Y. Shared by every page (one origin, one storage)
//  §3 READING ..... navigator.getGamepads() answers with buttons 0 to 3 = A, B, X, Y by name, wherever they sit.
//                   While our sheet is open, or another window has the focus, the page sees a controller at rest, and what was
//                   held then stays unseen until let go. Once one controller was used, those nobody touched are left out (some
//                   odd devices call themselves controllers, and most pages take the first in the list)
//  §4 SHEET ....... offer, list, choose a picture, press four buttons, try them: one machine (TO), one dialog in a shadow root,
//                   so no page's styles reach it and its styles reach no page. Browser Back closes it
//  §5 PAUSE ....... while it is open, the page's animation frames wait (as in a hidden tab) and keys, clicks and touches stay here
//                   It also marks <html data-pad> while a controller is the last device used, and then shows the focus ring
//                   where :focus-visible would not (after a mouse click)
//  §6 WATCH ....... offers itself the first time an unknown controller is used; both sticks pressed in for a second opens the list
//  §7 DRIVING ..... for pages that want it: the controller in use, buttons on release, held directions, focus by place
//  §8 KEYBOARD .... A on a text box (one line, many lines, a number, a password) opens an on-screen keyboard. Pages do nothing for it:
//                   the press never reaches them, and while it is open they see a controller at rest, but are not paused. The text
//                   stays in the real box, which keeps the focus and sends "input", then "change" and Enter as real typing would.
//                   The last device used decides: a real key closes it and types, a touch on the box brings the device's own keyboard.
//                   data-no-osk on a box keeps it away
//  §9 IdlePads .... what a page may call
//
// STORAGE (a change of either shape needs a new key)
//  idlegames-gamepads-v1         {"<gamepad.id>": {layout: "xbox"|"nintendo"|"ps"|"plain", map: [A, B, X, Y]}}
//                                map: the number this controller sends for A (or Cross), B (Circle), X (Square), Y (Triangle)
//  idlegames-gamepads-later-v1   ["<gamepad.id>", ...] offered once: never offered again
//  launcher-theme                read only: light, dark, or as the system
(() => {
  'use strict';
  if (window.IdlePads) return;

  // ===========================================================================
  // §1 NAMES
  // ===========================================================================
  const STD = ['bottom', 'right', 'left', 'top'];
  /** n: names of buttons 0 to 9; at: where the first four sit */
  const LAYOUTS = {
    xbox: { name: 'A at the bottom', line: 'Xbox and most others', n: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Start'], at: STD },
    nintendo: { name: 'A on the right', line: 'Nintendo and many like it', n: ['A', 'B', 'X', 'Y', 'L', 'R', 'ZL', 'ZR', 'Select', 'Start'], at: ['right', 'bottom', 'top', 'left'] },
    ps: { name: 'Shapes', line: 'PlayStation', n: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options'], at: STD },
    plain: { name: 'Numbers, or nothing', line: 'We go by where they sit', n: ['Bottom button', 'Right button', 'Left button', 'Top button', 'L1', 'R1', 'L2', 'R2', 'Select', 'Start'], at: STD },
  };
  const TOKENS = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, View: 8, Start: 9 };
  /** a first suggestion only: the id says who made it, or who it pretends to be */
  const guess = id => /054c|dualshock|dualsense|playstation/i.test(id || '') ? 'ps' : /057e|nintendo|switch|joy-con|pro controller/i.test(id || '') ? 'nintendo' : 'xbox';
  /** the id without the numbers browsers put round it */
  const nameOf = id => String(id).replace(/\s*\([^()]*(?:vendor:|standard gamepad)[^()]*\)\s*$/i, '').replace(/^[0-9a-f]{1,4}-[0-9a-f]{1,4}-/i, '').trim() || 'Controller';

  // ===========================================================================
  // §2 MEMORY
  // ===========================================================================
  const KEY = 'idlegames-gamepads-v1', LATER = 'idlegames-gamepads-later-v1';
  let saved = null, asked = null;
  const readJSON = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const forgetCache = () => { saved = asked = null; };
  const sound = e => !!e && Object.hasOwn(LAYOUTS, e.layout) && Array.isArray(e.map) && e.map.length === 4 && new Set(e.map).size === 4 && e.map.every(x => Number.isInteger(x) && x >= 0 && x < 64);
  function all() {
    if (saved) return saved; const v = readJSON(KEY); saved = Object.create(null);
    if (v && typeof v === 'object') for (const id of Object.keys(v)) if (sound(v[id])) saved[id] = v[id];
    return saved;
  }
  const get = id => (id != null && all()[id]) || null;
  /** read again first: another page may have saved one meanwhile. If the browser will not save, it lasts until the page goes */
  function put(id, e) { saved = null; all(); if (e) saved[id] = e; else delete saved[id]; return writeJSON(KEY, saved); }
  function later(id) { asked = null; offered().add(id); writeJSON(LATER, [...asked]); }
  function offered() { if (!asked) { const v = readJSON(LATER); asked = new Set(Array.isArray(v) ? v : []); } return asked; }
  const isNew = id => !get(id) && !offered().has(id);

  // ===========================================================================
  // §3 READING
  // ===========================================================================
  const native = navigator.getGamepads ? navigator.getGamepads.bind(navigator) : () => [];
  const real = () => { try { return [...native()]; } catch (e) { return []; } };   // as the browser gives them: may hold empty places
  const here = () => real().filter(g => g && g.connected);
  const isDown = b => !!b && (b.pressed || b.value > .5);
  const REST = Object.freeze({ pressed: false, touched: false, value: 0 });
  const mask = new Map();   // index -> Set of buttons the page must not see until they are let go
  let lastIndex = -1;          // and the index of the one used last
  const touched = new Set();   // index of every controller a button went down on since the page opened
  let last = null;          // id of the controller used last: whose names we speak

  function hide(g) { const held = g.buttons.map((b, i) => isDown(b) ? i : -1).filter(i => i >= 0); if (held.length) mask.set(g.index, new Set([...(mask.get(g.index) || []), ...held])); }

  function view(g) {
    const open = S.phase !== 'shut' || !!KB.box || !document.hasFocus();
    if (!document.hasFocus()) hide(g);
    const e = get(g.id), m = mask.get(g.index);
    if (m) { for (const i of m) if (!isDown(g.buttons[i])) m.delete(i); if (!m.size) mask.delete(g.index); }
    const hidden = mask.get(g.index); if (!open && !e && !hidden) return g;   // nothing to change: the browser's own object
    let b = open ? g.buttons.map(() => REST) : g.buttons.map((x, i) => hidden && hidden.has(i) ? REST : x);
    if (e && !open) { const from = b; b = from.slice(); for (const i of e.map) if (i < b.length) b[i] = REST; e.map.forEach((i, name) => { b[name] = from[i] || REST; }); }
    return { id: g.id, index: g.index, connected: g.connected, mapping: g.mapping, timestamp: g.timestamp, axes: open ? g.axes.map(() => 0) : g.axes, buttons: b, vibrationActuator: g.vibrationActuator, hapticActuators: g.hapticActuators };
  }
  if (navigator.getGamepads) {
    const ours = function getGamepads() { const list = real(); watch(list); return list.map(g => !g || (touched.size && !touched.has(g.index)) ? null : view(g)); };
    try { Object.defineProperty(navigator, 'getGamepads', { value: ours, configurable: true, writable: true }); } catch (e) { /* then pages read them unmapped */ }
  }

  // ===========================================================================
  // §4 SHEET
  // ===========================================================================
  /** which step may follow which. "offer": a controller nobody has met; "list": all of them; then the setup proper. Until that is
      done nobody knows which button is A, so in "offer" and "layout" any of the four chooses, and in "press" the numbers come raw */
  const TO = { shut: ['offer', 'list', 'layout'], offer: ['layout', 'shut'], list: ['list', 'layout', 'shut'], layout: ['press', 'list', 'shut'], press: ['press', 'try', 'layout', 'list', 'shut'], try: ['layout', 'list', 'shut'] };
  const S = { phase: 'shut', step: 0, root: 'shut', want: null, layout: 'xbox', id: null, got: [], note: '', moved: false, closing: false };
  // step: counts every change, so that a press only counts in the step it began in; root: where Back leaves the sheet from
  // want: the controller to set up; id: the one that answers
  const UI = { host: null, dialog: null, body: null, title: null };
  const PADS = new Map();                        // index -> {was: [], began: []} while the sheet is open
  const DIR = { way: null, next: 0 };

  function go(p) {
    if (!TO[S.phase].includes(p)) { console.warn(`gamepad.js: no way from ${S.phase} to ${p}`); return false; }
    S.phase = p; S.step++; S.moved = false; DIR.next = Infinity;
    if (p === 'list' || p === 'layout') { S.id = null; S.got = []; S.note = ''; }
    if (p === 'list') S.want = null;
    if (p !== 'shut') draw(); return true;
  }
  function open(p, want = null) {
    if (S.phase !== 'shut') return false;
    if (!UI.host) build();
    S.want = want; S.root = p; S.closing = false; PADS.clear();
    for (const g of here()) PADS.set(g.index, { was: g.buttons.map(isDown), began: [] });   // what is held now began elsewhere
    if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    (document.body || document.documentElement).append(UI.host);
    UI.host.dataset.theme = (() => { try { return localStorage.getItem('launcher-theme') || ''; } catch (e) { return ''; } })();
    DIR.way = null; UI.dialog.showModal(); go(p);
    history.pushState({ ...(history.state && typeof history.state === 'object' ? history.state : {}), idlePads: true }, '');
    run(); tell('open'); return true;
  }
  /** one step back: to the list if we came from there, or else out */
  function back() { if (S.phase === 'shut' || S.closing) return; if (S.root === 'list' && S.phase !== 'list') go('list'); else leave(); }
  function leave() { if (S.phase === 'shut' || S.closing) return; S.closing = true; const at = S.step; history.back(); setTimeout(() => { if (S.closing && S.step === at) finish(); }, 600); }   // finish() comes with popstate; the timer is for a browser that sends none
  function finish() {
    if (S.phase === 'shut') return; S.closing = false;
    here().forEach(hide);
    go('shut'); if (UI.dialog.open) UI.dialog.close(); UI.host.remove(); resume(); tell('close');
  }
  /** this controller was used: its names are the ones to speak from now on */
  function used(id) { if (last === id) return false; last = id; tell('change'); return true; }
  function tell(what) { window.dispatchEvent(new CustomEvent('idlepads', { detail: { type: what } })); }

  function choose(key) { S.layout = key; S.id = S.want; go('press'); }
  function take(b, id) {
    const n = LAYOUTS[S.layout].n, was = S.got.indexOf(b);
    if (S.id && S.id !== id) S.note = 'That was another controller. Keep to the one you began with.';
    else if (was >= 0) S.note = `That is the button you pressed for ${n[was]}.`;
    else { S.id = id; S.got.push(b); S.note = ''; }
    if (S.got.length < 4) return go('press');
    if (!put(S.id, { layout: S.layout, map: S.got.slice() })) S.note = 'This browser would not save the setup, so it lasts until you leave this page.';
    last = S.id; tell('change'); go('try');
  }
  /** a button came up that went down in this step; b: its raw number */
  function button(b, g) {
    if (b >= 12 && b <= 15) return;   // the D-pad moves
    const std = g.mapping === 'standard', e = get(g.id), name = e ? e.map.indexOf(b) : b < 4 ? b : -1, f = focused();
    if (S.phase === 'press') return b === 9 && std ? back() : take(b, g.id);
    if (b === 9) return S.phase === 'list' ? leave() : back();
    if (S.phase === 'offer' || S.phase === 'layout') { if (name >= 0 || b < 4) { if (f) f.click(); } else if (b === 8) back(); return; }
    if (S.phase === 'try') { if (b === 8) go('layout'); else if (name === 0 && S.moved && f) f.click(); return; }
    if (name === 0) { if (f) f.click(); } else if (name === 1 || b === 8) back(); else if (name === 2 || name === 3) { S.want = g.id; go('layout'); }   // list: X or Y, as they may be swapped
  }

  // ---- drawing
  const el = (tag, attrs, ...kids) => { const x = document.createElement(tag); for (const k in attrs) { const v = attrs[k]; if (v == null || v === false) continue; if (k === 'text') x.textContent = v; else if (k === 'html') x.innerHTML = v; else if (k === 'do') x.addEventListener('click', v); else x.setAttribute(k, v === true ? '' : v); } for (const c of kids.flat()) if (c != null && c !== false) x.append(c); return x; };
  const btn = (text, act, o = {}) => el('button', { type: 'button', class: o.main ? 'main' : null, 'data-first': o.first, 'aria-label': o.label, text, do: act });
  const focused = () => UI.host && UI.host.shadowRoot.activeElement;
  /** a drawing of a controller; lit: the button to show */
  function picture(key, lit = -1) {
    const l = LAYOUTS[key], XY = { bottom: [160, 69], right: [177, 52], left: [143, 52], top: [160, 35] }, low = key === 'ps' || key === 'plain', [dx, dy] = low ? [58, 50] : [84, 75], ring = ([x, y], r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
    return `<svg viewBox="0 0 220 130" aria-hidden="true" focusable="false"><path d="M62 18h96c30 0 44 24 50 56 5 28-2 44-16 44-16 0-24-26-42-30H70c-18 4-26 30-42 30-14 0-21-16-16-44 6-32 20-56 50-56z"/><path d="M${dx - 4} ${dy - 11}h8v7h7v8h-7v7h-8v-7h-7v-8h7z"/>${ring(low ? [86, 74] : [58, 44], 11)}${ring([134, 75], 11)}<path d="M96 44h8M116 44h8"/>${
      l.at.map((at, i) => { const [x, y] = XY[at]; return `<g class="f${i === lit ? ' on' : ''}" data-f="${i}">${ring([x, y], 10)}${key === 'plain' ? '' : `<text x="${x}" y="${y}">${l.n[i]}</text>`}</g>`; }).join('')}</svg>`;
  }
  const DRAW = {
    offer: () => ['A new controller', [el('div', { class: 'mid' }, el('h3', { text: nameOf(S.want) }),
      el('p', { text: 'Controllers differ in which button is A. Set this one up now, and it is right in every game here. Or leave it for later: you will find it in the Idle Games list, under Settings, Controllers.' })),
    el('div', { class: 'bar' }, btn('Set it up', () => go('layout'), { main: true, first: true }), btn('Not now', () => back())),
    el('p', { text: 'On the controller: left and right move, and any of the four round buttons chooses.' })]],
    list: () => {
      const n = new Map(); for (const g of here()) n.set(g.id, (n.get(g.id) || 0) + 1);
      const ids = [...new Set([...n.keys(), ...Object.keys(all())])].sort((x, y) => (y === last) - (x === last) || n.has(y) - n.has(x)), l = layout();
      return ['Controllers', [...ids.map(id => { const e = get(id), c = n.get(id) || 0, mine = id === last && c;
        const state = [mine ? 'In use' : c ? 'Connected' : 'Not connected', e ? `set up, ${LAYOUTS[e.layout].line}` : 'not set up', c > 1 ? `${c} alike, sharing one setup` : ''].filter(Boolean).join(' · ');
        return el('div', { class: 'row' }, el('div', { class: 'what' }, el('b', { text: nameOf(id) }), el('small', { text: state })),
          c ? btn(e ? 'Set up again' : 'Set up', () => { S.want = id; go('layout'); }, { main: mine && !e, first: mine, label: `Set up ${nameOf(id)}` }) : null,
          e ? btn('Forget', () => { later(id); put(id, null); tell('change'); S.note = `Forgotten: ${nameOf(id)}. Its buttons are as the browser reports them.`; S.step++; draw(); }, { label: `Forget the setup of ${nameOf(id)}` }) : null); }),
      S.note ? el('p', { class: 'note', role: 'status', text: S.note }) : null,
      el('p', { text: !n.size ? 'No controller found. Connect one and press any button on it.' : `Buttons swapped, or named differently on yours? ${l.n[2]} or ${l.n[3]} sets up the one in your hands. Another one not listed? Press any button on it.` }),
      el('p', { text: 'Pressing both sticks in for a second opens this on any page that plays with a controller.' })]];
    },
    layout: () => { const like = (get(S.want) || {}).layout || guess(S.want);
      return ['Which one looks like yours?', [el('p', { text: 'Look at the four round buttons on the right.' }),
        el('div', { class: 'pick' }, Object.entries(LAYOUTS).map(([k, o]) => el('button', { type: 'button', 'data-first': k === like, do: () => choose(k) }, el('span', { html: picture(k) }), el('b', { text: o.name }), el('small', { text: o.line })))),
        el('p', { text: 'On the controller: move with the D-pad, and choose with any of the four round buttons. Start goes back.' })]]; },
    press: () => { const l = LAYOUTS[S.layout], i = S.got.length, plain = S.layout === 'plain', there = here().some(g => !S.want || g.id === S.want);
      return ['Set up the buttons', [el('div', { class: 'mid' }, el('span', { class: 'big', html: picture(S.layout, i) }), el('h3', { role: 'status', text: plain ? `Press the ${l.at[i]} button` : `Press ${l.n[i]}` }), el('p', { text: `${plain ? '' : `It is the ${l.at[i]} one. `}Button ${i + 1} of 4.` }),
        S.note ? el('p', { class: 'note', role: 'alert', text: S.note }) : null, there ? null : el('p', { class: 'note', text: S.want ? `Waiting for ${nameOf(S.want)}. Is it still connected?` : 'Waiting for a controller. Press any button on it to wake it up.' })),
      el('div', { class: 'bar' }, btn('Cancel (Start)', () => back(), { first: true }), btn('Start again', () => go('layout')))]]; },
    try: () => { const l = LAYOUTS[S.layout];
      return ['All set. Try them', [el('div', { class: 'mid' }, el('span', { class: 'big', html: picture(S.layout) }), el('p', { text: 'Press each button: the same one should light up here. This is remembered for this controller, on this device, in every game here. By cable and by Bluetooth can count as two.' }), S.note ? el('p', { class: 'note', role: 'alert', text: S.note }) : null),
        el('div', { class: 'bar' }, btn(`Done (${l.n[9]})`, () => back(), { main: true, first: true }), btn(`Start again (${l.n[8]})`, () => go('layout')))]]; },
  };
  function draw() {
    const [title, kids] = DRAW[S.phase](); UI.title.textContent = title; UI.body.replaceChildren(...kids.filter(Boolean)); UI.body.scrollTop = 0;
    const f = UI.body.querySelector('[data-first]') || UI.head; f.focus({ preventScroll: true });
  }
  const THEME = `:host { all: initial; --bg: #ffffff; --soft: #eceef2; --line: #d6dae1; --text: #14171c; --dim: #4a5160; --accent: #4338ca; --on: #ffffff; --bad: #b3261e; color-scheme: light; }
    @media (prefers-color-scheme: dark) { :host(:not([data-theme="light"])) { --bg: #171a20; --soft: #20242c; --line: #2e333d; --text: #eef0f4; --dim: #b8bfcc; --accent: #a5abff; --on: #0c0e24; --bad: #ff7a70; color-scheme: dark; } }
    :host([data-theme="dark"]) { --bg: #171a20; --soft: #20242c; --line: #2e333d; --text: #eef0f4; --dim: #b8bfcc; --accent: #a5abff; --on: #0c0e24; --bad: #ff7a70; color-scheme: dark; }
`;
  const CSS_TEXT = `
    ${THEME}    * { box-sizing: border-box; margin: 0; padding: 0; }
    dialog { position: fixed; inset: 0; margin: auto; width: min(600px, calc(100vw - 16px)); max-width: none; height: fit-content; max-height: calc(100dvh - 16px); border: 1px solid var(--line); border-radius: 12px; background: var(--bg); color: var(--text);
      font: 17px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; overflow: hidden; user-select: none; -webkit-user-select: none; }
    dialog[open] { display: flex; flex-direction: column; } dialog::backdrop { background: rgba(8, 10, 14, .6); }
    header { display: flex; align-items: center; gap: 6px; padding: 6px 8px; border-bottom: 1px solid var(--line); flex: none; } h2 { font-size: 1.1em; } h3 { font-size: 1.5em; line-height: 1.2; overflow-wrap: anywhere; }
    .body { overflow-y: auto; overscroll-behavior: contain; padding: 14px 16px 18px; display: flex; flex-direction: column; gap: 14px; } p, small { color: var(--dim); } .note { color: var(--bad); font-weight: 600; }
    button { font: inherit; color: var(--text); background: var(--bg); border: 1px solid var(--line); border-radius: 8px; min-height: 48px; min-width: 48px; padding: 0 1em; cursor: pointer; touch-action: manipulation; }
    button.main { background: var(--accent); border-color: var(--accent); color: var(--on); font-weight: 650; } button:focus { outline: 3px solid var(--accent); outline-offset: 2px; } header button { padding: 0; border-color: transparent; }
    @media (hover: hover) { button:hover { background: var(--soft); } button.main:hover { background: color-mix(in srgb, var(--accent) 82%, var(--text)); } }
    svg { display: block; width: 100%; height: auto; fill: none; stroke: currentColor; stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; } header svg { width: 24px; margin: auto; }
    text { fill: currentColor; stroke: none; font-size: 13px; font-weight: 700; text-anchor: middle; dominant-baseline: central; } .f.on circle { fill: var(--accent); stroke: var(--accent); stroke-width: 7; } .f.on text { fill: var(--on); }
    .mid { display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; } .big { width: min(320px, 80%, 45vh); } .bar { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; }
    .pick { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; } .pick button { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 10px; } .pick span { width: 100%; max-width: 170px; }
    .row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; padding: 8px 8px 8px 12px; border: 1px solid var(--line); border-radius: 8px; } .what { flex: 1 1 180px; min-width: 0; overflow-wrap: anywhere; } .what small { display: block; }`;
  function build() {
    UI.host = el('div', { 'data-idlepads': true }); const root = UI.host.attachShadow({ mode: 'open' });
    UI.head = el('button', { type: 'button', 'aria-label': 'Back', html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>', do: () => back() });
    UI.title = el('h2', { id: 't' }); UI.body = el('div', { class: 'body' });
    UI.dialog = el('dialog', { 'aria-labelledby': 't' }, el('header', {}, UI.head, UI.title), UI.body);
    UI.dialog.addEventListener('cancel', e => { e.preventDefault(); back(); });                     // Escape, and Back where the browser asks the dialog
    UI.dialog.addEventListener('close', () => { if (S.phase !== 'shut' && !S.closing) leave(); });  // a browser may close it without asking
    root.append(el('style', { text: CSS_TEXT }), UI.dialog);
  }

  // ---- the controller, while the sheet is open: read raw, every one with its own memory
  function tick(t) {
    let way = null;
    for (const g of here()) {
      if (S.want && g.id !== S.want && (S.phase === 'press' || S.phase === 'try')) continue;   // the one being set up is the only one heard
      const now = g.buttons.map(isDown), m = PADS.get(g.index) || { was: now, began: [] }; PADS.set(g.index, m);
      const was = m.was; m.was = now;
      for (let i = 0; i < now.length; i++) {
        if (now[i] && !was[i]) { m.began[i] = S.step; if (used(g.id) && S.phase === 'list') draw(); }
        else if (!now[i] && was[i]) { const began = m.began[i]; m.began[i] = -1; if (began === S.step && !S.closing) button(i, g); }
      }
      if (S.phase === 'shut') return;
      if (S.phase === 'try') { const e = get(g.id); if (e) for (const f of UI.body.querySelectorAll('.f')) f.classList.toggle('on', !!now[e.map[+f.dataset.f]]); }
      const [x = 0, y = 0] = g.axes, th = DIR.way ? .4 : .6;
      way = way || (now[12] ? 'up' : now[13] ? 'down' : now[14] ? 'left' : now[15] ? 'right' : Math.max(Math.abs(x), Math.abs(y)) < th ? null : Math.abs(y) >= Math.abs(x) ? (y < 0 ? 'up' : 'down') : x < 0 ? 'left' : 'right');
    }
    if (way && way !== DIR.way) { moveHere(way); DIR.next = t + 340; } else if (way && t > DIR.next) { moveHere(way); DIR.next = t + 120; }
    DIR.way = way;
  }
  /** in this sheet: the nearest row that way, then whatever in it is closest; nowhere to go: scroll. Not move() of §7, which is for the pages */
  function moveHere(way) {
    S.moved = true; const a = focused() || UI.head, r = a.getBoundingClientRect(), list = [...UI.dialog.querySelectorAll('button')].filter(b => b !== a).map(b => ({ b, r: b.getBoundingClientRect() })), cx = q => (q.left + q.right) / 2; let to = null;
    if (way === 'up' || way === 'down') {
      const down = way === 'down', that = list.filter(x => down ? x.r.top >= r.bottom - 6 : x.r.bottom <= r.top + 6), near = that.reduce((m, x) => !m || (down ? x.r.top < m.r.top : x.r.bottom > m.r.bottom) ? x : m, null);
      if (near) to = that.filter(x => x.r.top < near.r.bottom - 6 && x.r.bottom > near.r.top + 6).reduce((m, x) => !m || Math.abs(cx(x.r) - cx(r)) < Math.abs(cx(m.r) - cx(r)) ? x : m, null);
      if (!to) { UI.body.scrollTop += down ? 90 : -90; return; }
    } else { const s = way === 'right' ? 1 : -1; to = list.filter(x => (cx(x.r) - cx(r)) * s > 4 && Math.min(r.bottom, x.r.bottom) - Math.max(r.top, x.r.top) > 6).reduce((m, x) => !m || (cx(x.r) - cx(m.r)) * s < 0 ? x : m, null); }
    if (to) { to.b.focus({ preventScroll: true }); if (UI.body.contains(to.b)) to.b.scrollIntoView({ block: 'nearest' }); }
  }

  // ===========================================================================
  // §5 PAUSE
  // ===========================================================================
  const frame = window.requestAnimationFrame.bind(window), unframe = window.cancelAnimationFrame.bind(window);
  const waiting = new Map(), moved = new Map(); let ticket = 0;   // frames asked for meanwhile, under numbers of our own (below zero); moved: ours -> the browser's, once we are shut
  window.requestAnimationFrame = fn => { if (S.phase === 'shut') return frame(fn); waiting.set(--ticket, fn); return ticket; };
  window.cancelAnimationFrame = id => { if (waiting.delete(id)) return; if (moved.has(id)) { unframe(moved.get(id)); moved.delete(id); return; } unframe(id); };
  function resume() { const list = [...waiting]; waiting.clear(); for (const [id, fn] of list) moved.set(id, frame(t => { moved.delete(id); fn(t); })); }

  // This file is loaded first, so these come before anything the page listens with. While the sheet is open nothing reaches the page,
  // except the end of something that began before (a key or a finger that is still down there)
  const keysHere = new Set(); let press = -1;
  const ours = e => !!UI.host && e.composedPath().includes(UI.host);
  function guard(e) {
    if (S.phase === 'shut') { if (e.type === 'keyup' && keysHere.delete(e.code)) e.stopImmediatePropagation(); return; }
    const inside = ours(e);
    if (e.type === 'keydown') { keysHere.add(e.code); if (e.repeat && e.key === 'Enter') e.preventDefault(); }   // Enter held does not rush through the steps
     else if (e.type === 'keyup') { if (!keysHere.delete(e.code)) return; }
    else if (/up$|end$|cancel$/.test(e.type) && !inside) return;
    e.stopImmediatePropagation();
    if (e.type === 'pointerdown') press = inside ? S.step : -1;
    if (e.type === 'click') {   // stopped above, so its button is served here: only if the press began in this step (detail 0: a key, or button())
      const b = inside && e.composedPath().find(x => x.localName === 'button');
      if (b && e.isTrusted && e.detail > 0 && press !== S.step) return;
      if (b) b.dispatchEvent(new CustomEvent('click', { detail: 0 }));
    }
  }
  for (const t of ['click', 'dblclick', 'auxclick', 'contextmenu', 'pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mousemove', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'wheel', 'keydown', 'keypress', 'keyup'])
    window.addEventListener(t, guard, { capture: true, passive: !t.startsWith('key') });
  // any other device: no longer "the last one used was a controller"
  for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, e => { if (S.phase === 'shut' && e.isTrusted) delete document.documentElement.dataset.pad; }, { capture: true, passive: true });
  try { const ring = new CSSStyleSheet(); ring.replaceSync(':where(html[data-pad]) :is(a, button, input, select, textarea, summary, [tabindex="0"], [role="button"]):focus:not(:focus-visible) { outline: 3px solid var(--accent, #ffb000); outline-offset: 2px; }'); document.adoptedStyleSheets = [...document.adoptedStyleSheets, ring]; } catch (e) { /* an older browser: the page's own ring only */ }
  window.addEventListener('popstate', e => {
    if (S.phase === 'shut') return; e.stopImmediatePropagation();
    if (!S.closing && S.root === 'list' && S.phase !== 'list') { history.pushState({ ...(e.state || {}), idlePads: true }, ''); go('list'); } else finish();
  }, true);

  // ===========================================================================
  // §6 WATCH
  // ===========================================================================
  let raf = 0, sticks = 0;
  /** also called each time the page reads the controllers, so that it never sees the press that brings the offer */
  function watch(list) {
    if (S.phase !== 'shut') { KB.down = null; return; }
    if (!KB.box) KB.listen(list);
    for (const g of list) {
      if (!g || !g.connected || !g.buttons.some(isDown)) continue;
      if (document.hasFocus()) { used(g.id); touched.add(g.index); lastIndex = g.index; document.documentElement.dataset.pad = ''; }
      if (isDown(g.buttons[10]) && isDown(g.buttons[11])) { const m = mask.get(g.index) || new Set(); m.add(10).add(11); mask.set(g.index, m); }   // both sticks in: that is for us, see loop()
      if (g.buttons.length >= 4 && isNew(g.id) && document.hasFocus() && document.body && IdlePads.canOffer()) { later(g.id); open('offer', g.id); return; }   // whatever closes it means "not now"
    }
  }
  function loop(t) {
    raf = frame(loop); const list = here();
    if (S.phase !== 'shut') { tick(t); return; }
    watch(list); if (KB.box) KB.tick(t);
    const both = document.hasFocus() && list.find(g => isDown(g.buttons[10]) && isDown(g.buttons[11]));
    if (!both) sticks = 0; else if (!sticks) sticks = t; else if (sticks > 0 && t - sticks > 900) { sticks = -1; last = both.id; open('list'); }
  }
  function run() { if (!raf) raf = frame(loop); }
  const changed = () => { run(); if (S.phase === 'list' || S.phase === 'press') draw(); };
  window.addEventListener('gamepadconnected', changed); window.addEventListener('gamepaddisconnected', e => { for (const x of [mask, PADS, touched]) x.delete(e.gamepad.index); changed(); });
  window.addEventListener('storage', e => { if (e.key === KEY || e.key === LATER || e.key === null) { forgetCache(); tell('change'); if (S.phase === 'list') draw(); } });
  window.addEventListener('pageshow', e => { if (e.persisted) forgetCache(); if (here().length) run(); });

  // ===========================================================================
  // §7 DRIVING
  // ===========================================================================
  /** the controller used last (buttons already by name), or the first there is, or null */
  function pad() { const l = [...navigator.getGamepads()].filter(g => g && g.connected); return l.find(g => g.index === lastIndex) || l[0] || null; }
  const HELD = { index: -1, was: [], depth: [], dir: null, at: 0, next: 0, dead: true };
  /** Call once a frame, every frame, also while the page is not using the answer: what is held now must not count as new later.
      depth: any number that changes when a layer (menu, sheet) opens or closes. Gives
        up    buttons let go in the layer where they were pressed: act on these
        dir   'up' | 'down' | 'left' | 'right' at the press and again while held, from the D-pad and the left stick, or null.
              A direction held while the layer changes does nothing more until it is let go */
  function read(g, depth = 0) {
    const out = { up: [], dir: null }, H = HELD; if (!g) { H.index = -1; return out; }
    const now = g.buttons.map(isDown), [x = 0, y = 0] = g.axes, far = Math.max(Math.abs(x), Math.abs(y)) > (H.dir ? .4 : .6), t = performance.now();
    const d = now[12] ? 'up' : now[13] ? 'down' : now[14] ? 'left' : now[15] ? 'right' : !far ? null : Math.abs(y) >= Math.abs(x) ? (y < 0 ? 'up' : 'down') : x < 0 ? 'left' : 'right';
    if (H.index !== g.index) { Object.assign(H, { index: g.index, was: now, depth: [], dir: d, at: depth, dead: !!d }); return out; }   // what is down already was pressed somewhere else
    now.forEach((on, i) => { if (on && !H.was[i]) H.depth[i] = depth; else if (!on && H.was[i] && H.depth[i] === depth) out.up.push(i); }); H.was = now;
    if (!d) { H.dir = null; H.dead = false; } else if (H.dir && H.at !== depth) H.dead = true;
    else if (!H.dead && (d !== H.dir || t > H.next)) { H.next = t + (d === H.dir ? 120 : 340); out.dir = d; }
    H.dir = d; H.at = depth; return out;
  }
  const SEL = 'a[href], button, input, select, textarea, summary, [tabindex="0"]';
  /** the game's own view (a canvas that takes the focus) lies behind the buttons: its middle can be nearer than the button in front of it, and nobody would see it get the focus */
  const behind = (e, r) => !e.matches('a, button, input, select, textarea, summary') && r.width * r.height > innerWidth * innerHeight / 2;
  const seen = e => { if (e.disabled || e.type === 'hidden' || e.closest('[inert], [hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !behind(e, r) && getComputedStyle(e).visibility !== 'hidden'; };
  const scrolls = e => e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY);
  /** moves the focus inside root by place: the nearest row, then the closest in it. Left and right change a slider, a number, a date or a
      choice that has the focus. Long text with nothing to focus in it scrolls instead. Gives true if anything happened */
  function move(root, dir) {
    const all = [...root.querySelectorAll(SEL)].filter(seen), a = document.activeElement, side = dir === 'left' ? -1 : dir === 'right' ? 1 : 0, sign = side || (dir === 'up' ? -1 : 1);
    const go = e => { if (KB.takes(e)) KB.hush(e); e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); return true; };
    if (!all.includes(a)) { const e = all.find(e => e.matches('[data-autofocus]')) || all.find(e => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }) || all[0]; return !!e && go(e); }
    const steps = /^(range|number|date|time)$/.test(a.type);
    if (side && !a.readOnly && (steps || a.tagName === 'SELECT')) {
      const was = a.value; if (steps) side > 0 ? a.stepUp() : a.stepDown(); else a.selectedIndex = Math.min(a.options.length - 1, Math.max(0, a.selectedIndex + side));
      if (a.value !== was) for (const t of ['input', 'change']) a.dispatchEvent(new Event(t, { bubbles: true })); return true;
    }
    const r = a.getBoundingClientRect(), cx = r.left + r.width / 2; let best = null, score = Infinity;
    for (const e of all) { if (e === a || a.contains(e) || e.contains(a)) continue; const q = e.getBoundingClientRect(), x = q.left + q.width / 2, lap = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
      let v; if (side) { if ((x - cx) * side <= 1 || lap < Math.min(r.height, q.height) * .4) continue; v = Math.abs(x - cx); }
      else { const dy = ((q.top + q.bottom) - (r.top + r.bottom)) / 2 * sign; if (dy <= 1 || lap > Math.min(r.height, q.height) * .6) continue; v = dy * 4 + Math.max(0, q.left - r.right, r.left - q.right) + Math.abs(q.left - r.left) * .05; }   // a wide button leads to the first thing in the next row, not to what is under its middle
      if (v < score) { score = v; best = e; } }
    if (!side) { let s = a; while (s && s !== document.documentElement && !scrolls(s)) s = s.parentElement; s ||= document.scrollingElement;
      const v = s === document.scrollingElement ? { top: 0, bottom: innerHeight } : s.getBoundingClientRect(), high = v.bottom - v.top, q = best && best.getBoundingClientRect(), off = !q ? Infinity : sign > 0 ? q.bottom - v.bottom : v.top - q.top;
      if (off > high * .6) { const was = s.scrollTop; s.scrollTop += sign * high * .5; if (Math.abs(s.scrollTop - was) > 1) return true; } }
    return !!best && go(best);
  }
  /** scrolls what holds the focus, or else the tallest thing in root that scrolls, by px: for the right stick */
  function scroll(root, px) {
    let s = document.activeElement; while (s && s !== document.body && !(root.contains(s) && scrolls(s))) s = s.parentElement;
    if (!s || s === document.body) s = [root, ...root.querySelectorAll('*')].filter(e => e.clientHeight > 80 && scrolls(e)).sort((a, b) => b.clientHeight - a.clientHeight)[0] || document.scrollingElement;
    if (s) s.scrollTop += px;
  }

  // ===========================================================================
  // §8 KEYBOARD
  // ===========================================================================
  const KB = {
    box: null, had: '', buf: null, el: null, host: null, line: null, many: false, rows: [], at: null, col: 0,   // box: being typed in, or null when shut; buf: the text of a box that hides its caret from scripts (number, email)
    shift: 0, sym: false, short: 0, hushed: new Map(), down: null,            // shift: 0 off, 1 next letter, 2 locked; hushed: box -> the inputmode it had; down: the box A was pressed on
    was: [], mine: [], way: null, next: 0, again: 0, index: -1,
    ABC: ['1234567890', 'qwertyuiop', "asdfghjkl'", 'zxcvbnm,.-'],
    SYM: ['1234567890', '!"#$%&*()£', '@/\\|?:;_+=', '[]{}<>~^`€'],           // with ABC: every printable ASCII character
    /** the bottom row: what it does, its width in columns, its name, the button that does the same, its picture (or words). Ten columns, with a new line or without */
    acts: many => [['shift', 1, 'Shift', 6, 'M12 4 4 12h4v7h8v-7h4z'], ['sym', 1, 'Symbols', 7, null], ['space', many ? 2 : 3, 'Space', 3, 'M5 10v4h14v-4'], ...(many ? [['line', 1, 'New line', -1, 'M19 6v6a2 2 0 0 1-2 2H6M10 10l-4 4 4 4']] : []),
      ['left', 1, 'Cursor left', 4, 'M15 6l-6 6 6 6'], ['right', 1, 'Cursor right', 5, 'M9 6l6 6-6 6'], ['erase', 1, 'Delete', 2, 'M9 5h12v14H9l-6-7zM12.5 9.5l5 5M17.5 9.5l-5 5'], ['done', 2, 'Done', 9, 'M20 6 9 17l-5-5']],
    takes(e) { return !!e && (e.localName === 'textarea' || e.localName === 'input' && /^(text|search|url|tel|password|email|number)$/.test(e.type)) && !e.disabled && !e.readOnly && !('noOsk' in e.dataset); },

    /** shut, and A goes down on a text box: the page never sees it, and when it comes up the keyboard opens */
    listen(list) {
      const g = list.find(g => g && g.connected && g.index === lastIndex) || list.find(g => g && g.connected); if (!g || !document.hasFocus()) { this.down = null; this.was = []; return; }
      const e = get(g.id), a = e ? e.map[0] : 0, on = isDown(g.buttons[a]), box = document.activeElement;
      if (this.index !== g.index) { this.index = g.index; this.was = on ? [true] : []; }
      if (on && !this.was[0]) { this.down = this.takes(box) ? box : null; if (this.down) mask.set(g.index, (mask.get(g.index) || new Set()).add(a)); }
      const up = !on && this.was[0]; this.was = [on];
      if (up && this.down) { const d = this.down; this.down = null; if (d === box) this.open(d); }
    },
    /** ask the device to keep its own keyboard down, until a touch, a click or a key says otherwise */
    hush(e) { if (!this.hushed.has(e)) { this.hushed.set(e, e.getAttribute('inputmode')); e.setAttribute('inputmode', 'none'); } },
    unhush(ev) {
      for (const [e, mode] of this.hushed) {
        if (mode == null) e.removeAttribute('inputmode'); else e.setAttribute('inputmode', mode);
        if (ev && ev.type === 'pointerdown' && ev.pointerType !== 'mouse' && ev.target === e && e === document.activeElement) e.blur();   // the tap then focuses it afresh, and the device's keyboard comes
      }
      this.hushed.clear();
    },
    covered() { const v = window.visualViewport; return v ? innerHeight - v.height * v.scale : 0; },

    open(box) {
      if (this.box || S.phase !== 'shut') return; if (!this.host) this.build();
      if (!this.hushed.has(box)) { this.hush(box); if (box === document.activeElement) { box.blur(); box.focus({ preventScroll: true }); } }   // a device keyboard already up goes down
      this.keys(box.localName === 'textarea'); this.adopt(box); this.had = box.value; this.shift = 0; this.sym = false; this.short = this.covered();
      this.was = null; this.way = null; this.at = this.rows[2][4]; this.col = 4;
      (box.closest('dialog[open]') || document.body).append(this.host); this.host.dataset.theme = (() => { try { return localStorage.getItem('launcher-theme') || ''; } catch (e) { return ''; } })();
      if (this.host.showPopover) try { this.host.showPopover(); } catch (e) { /* then it is only fixed, and very high up */ }
      this.paint(); this.dock(); run(); tell('keyboard');
    },
    adopt(box) { this.box = box; this.buf = box.selectionStart === null ? box.value : null; },
    /** at the bottom, or at the top when only the top leaves the box in sight. --osk-h: how much of the bottom is covered */
    dock() {
      const r = this.box.getBoundingClientRect(), k = this.el.offsetHeight, top = r.bottom > innerHeight - k && r.top > k; this.host.toggleAttribute('data-top', top);
      document.documentElement.style.setProperty('--osk-h', top ? '0px' : `${k}px`);
    },
    close() {
      const box = this.box; if (!box) return; this.box = null; here().forEach(hide); this.down = null; { const g = here().find(g => g.index === this.index), e = g && get(g.id); this.was = [!!g && isDown(g.buttons[e ? e.map[0] : 0])]; }   // whatever is held now is nobody's press
      this.host.remove(); document.documentElement.style.setProperty('--osk-h', '0px');
      if (box.isConnected && box.value !== this.had) box.dispatchEvent(new Event('change', { bubbles: true })); tell('keyboard');
    },
    /** Done: in a box of one line that is Enter, and what Enter does belongs to the page (or to the form) */
    finish() {
      const box = this.box, one = !this.many; this.close(); if (one && box.isConnected) {
        const ev = t => new KeyboardEvent(t, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true, composed: true }), go = box.dispatchEvent(ev('keydown')); box.dispatchEvent(ev('keyup'));
        if (go && box.form && box.isConnected) box.form.requestSubmit();
      }
      window.dispatchEvent(new CustomEvent('idlepads', { detail: { type: 'done', box } }));
    },

    build() {
      this.host = el('div', { 'data-idlepads': true, popover: 'manual' }); const root = this.host.attachShadow({ mode: 'open' });
      this.line = el('div', { class: 'line', 'aria-hidden': 'true' }); this.grid = el('div', { class: 'keys' });
      this.el = el('div', { class: 'osk', role: 'group', 'aria-label': 'On-screen keyboard' }, this.line, this.grid); root.append(el('style', { text: this.CSS }), this.el);
    },
    keys(many) {
      if (this.rows.length && this.many === many) return; this.many = many;
      const key = o => { o.el = el('button', { type: 'button', tabindex: '-1', style: `grid-column: span ${o.w}`, 'data-act': o.act, 'aria-label': o.name }); return o; };
      this.rows = this.ABC.map((row, r) => [...row].map((_, c) => key({ r, c, w: 1 }))); let c = 0;
      this.rows.push(this.acts(many).map(([act, w, name, b, d]) => { const o = key({ r: 4, c, w, act, name, b }); c += w; if (d) o.el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; return o; }));
      this.grid.replaceChildren(...this.rows.flat().map(o => o.el));
    },
    char(o) { const ch = (this.sym ? this.SYM : this.ABC)[o.r][o.c]; return this.shift && !this.sym ? ch.toUpperCase() : ch; },
    paint() {
      for (const o of this.rows.flat()) {
        o.el.classList.toggle('at', o === this.at); if (o.act && o.b >= 0) o.el.dataset.pad = IdlePads.badge(o.b);
        if (!o.act) { const ch = this.char(o); if (o.el.textContent !== ch) o.el.textContent = ch; }
        else if (o.act === 'sym') { o.el.textContent = this.sym ? 'abc' : '#+='; o.el.setAttribute('aria-label', this.sym ? 'Letters' : 'Symbols'); }
        else if (o.act === 'shift') { o.el.setAttribute('aria-pressed', String(this.shift > 0)); o.el.classList.toggle('locked', this.shift === 2); o.el.setAttribute('aria-label', ['Shift', 'Shift, next letter', 'Shift, locked'][this.shift]); }
      }
      const i = this.box, v = this.text(), p = this.buf === null ? i.selectionEnd : v.length, show = t => i.type === 'password' ? '•'.repeat([...t].length) : t, from = v.lastIndexOf('\n', p - 1) + 1, to = (v.indexOf('\n', p) + 1 || v.length + 1) - 1;
      this.line.replaceChildren(el('span', { class: 'pre' }, el('bdi', { text: show(v.slice(from, p)) })), el('i', {}), el('span', { text: show(v.slice(p, to)) }));
    },

    // ---- typing: edits the box the way a keyboard would
    text() { return this.buf === null ? this.box.value : this.buf; },
    edit(text, from, to, type) {
      const i = this.box, v = this.text(), room = i.maxLength >= 0 ? i.maxLength - (v.length - (to - from)) : Infinity; if (text.length > room) return;
      if (this.buf === null) { i.setRangeText(text, from, to, 'end'); if (i.selectionEnd === i.value.length) { i.scrollLeft = i.scrollWidth; i.scrollTop = i.scrollHeight; } }
      else { this.buf = v.slice(0, from) + text + v.slice(to); i.value = this.buf; }   // a number half written ("-") is no number yet: the box stays empty until it is
      i.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: type, data: text || null }));
    },
    hit(o) {
      const i = this.box; if (!i) return; const v = this.text(), free = this.buf === null, s = free ? i.selectionStart : v.length, e = free ? i.selectionEnd : v.length;
      if (!o.act) { this.edit(this.char(o), s, e, 'insertText'); if (this.shift === 1 && !this.sym) this.shift = 0; }
      else if (o.act === 'space') this.edit(' ', s, e, 'insertText');
      else if (o.act === 'line') this.edit('\n', s, e, 'insertLineBreak');
      else if (o.act === 'erase') { const from = s === e ? s - ([...v.slice(0, s)].pop() || '').length : s; if (from < e) this.edit('', from, e, 'deleteContentBackward'); }
      else if (o.act === 'left' || o.act === 'right') { if (free) { const d = o.act === 'left' ? -1 : 1, p = s !== e ? (d < 0 ? s : e) : Math.max(0, Math.min(v.length, s + d)); i.setSelectionRange(p, p); } }
      else if (o.act === 'shift') { this.shift = this.sym ? 1 : (this.shift + 1) % 3; this.sym = false; }   // from the symbols: back to the letters, with a capital
      else if (o.act === 'sym') this.sym = !this.sym;
      else if (o.act === 'done') return this.finish();
      if (this.box) this.paint();
    },

    // ---- the controller, while it is open: read raw, by name
    /** Delete and the cursor act on the press and repeat while held; every other button acts on release */
    button(b) {
      if (b === 0) this.hit(this.at); else if (b === 1) this.close(); else if (b === 8) { this.close(); open('list'); }
      else { const a = { 2: 'erase', 3: 'space', 4: 'left', 5: 'right', 6: 'shift', 7: 'sym', 9: 'done' }[b]; if (a) this.hit(this.rows[4].find(o => o.act === a)); }
    },
    tick(t) {
      const now = document.activeElement; if (!document.hasFocus()) { this.was = null; return; }
      if (now !== this.box) { if (this.takes(now) && (now.localName === 'textarea') === this.many && !this.box.isConnected) this.adopt(now); else return this.close(); }   // the page drew the box afresh, or went elsewhere
      const g = here().find(g => g.index === lastIndex) || here()[0]; if (!g) return this.close();
      const e = get(g.id), raw = g.buttons.map(isDown), on = raw.slice(); if (e) { for (const i of e.map) on[i] = false; e.map.forEach((i, name) => { on[name] = !!raw[i]; }); }
      if (!this.was || this.index !== g.index) { this.index = g.index; this.was = on; this.mine = []; this.way = 'held'; return; }   // what is down already was pressed for something else
      const was = this.was; this.was = on;
      for (let i = 0; i < 10 && this.box; i++) {
        const went = on[i] && !was[i]; if (went) this.mine[i] = true;
        if (i === 2 || i === 4 || i === 5) { if (on[i] && this.mine[i] && (went || t > this.again)) { this.again = t + (went ? 380 : 75); this.button(i); } if (!on[i]) this.mine[i] = false; }
        else if (!on[i] && was[i] && this.mine[i]) { this.mine[i] = false; this.button(i); }
      }
      if (!this.box) return;
      const [x = 0, y = 0] = g.axes, far = Math.max(Math.abs(x), Math.abs(y)) > (this.way ? .4 : .6), way = on[12] ? 'up' : on[13] ? 'down' : on[14] ? 'left' : on[15] ? 'right' : !far ? null : Math.abs(y) >= Math.abs(x) ? (y < 0 ? 'up' : 'down') : x < 0 ? 'left' : 'right';
      if (!way) this.way = null; else if (this.way !== 'held' && (way !== this.way || t > this.next)) { this.next = t + (way === this.way ? 110 : 340); this.way = way; this.move(way); }
    },
    /** round the edges, both ways; up and down remember the column they came from */
    move(way) {
      const n = this.rows.length, row = this.rows[this.at.r];
      if (way === 'left' || way === 'right') { this.at = row[(row.indexOf(this.at) + (way === 'left' ? -1 : 1) + row.length) % row.length]; this.col = this.at.c + (this.at.w - 1 >> 1); }
      else this.at = this.rows[(this.at.r + (way === 'up' ? n - 1 : 1)) % n].find(o => this.col >= o.c && this.col < o.c + o.w);
      this.paint();
    },
    CSS: `${THEME}
    :host { position: fixed !important; inset: auto 0 0 0 !important; width: auto !important; height: auto !important; max-width: none !important; margin: 0 !important; padding: 0 !important; border: 0 !important; background: none !important; overflow: visible !important; z-index: 2147483000 !important; display: block !important; }
    :host([data-top]) { inset: 0 0 auto 0 !important; } * { box-sizing: border-box; margin: 0; padding: 0; }
    .osk { padding: 8px calc(8px + env(safe-area-inset-right, 0px)) calc(8px + env(safe-area-inset-bottom, 0px)) calc(8px + env(safe-area-inset-left, 0px)); background: var(--bg); color: var(--text); border: solid var(--line); border-width: 1px 0; box-shadow: 0 0 24px rgba(0, 0, 0, .25); font: 18px/1.3 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; user-select: none; -webkit-user-select: none; }
    :host([data-top]) .osk { padding-top: calc(8px + env(safe-area-inset-top, 0px)); padding-bottom: 8px; }
    .line { display: flex; align-items: center; max-width: 760px; height: 1.7em; margin: 0 auto 6px; padding: 0 8px; overflow: hidden; white-space: pre; border-bottom: 1px solid var(--line); } .line span { flex: 0 1000 auto; overflow: hidden; }
    .line .pre { flex: 0 1 auto; min-width: 0; direction: rtl; } .line bdi { direction: ltr; unicode-bidi: isolate; } .line i { flex: none; width: 2px; height: 1.2em; background: var(--accent); }
    .keys { display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); gap: 5px; max-width: 760px; margin: 0 auto; }
    button { position: relative; display: flex; align-items: center; justify-content: center; height: clamp(32px, 7.5vh, 54px); min-width: 0; border: 1px solid var(--line); border-radius: 8px; background: var(--soft); color: var(--text); font: inherit; cursor: pointer; touch-action: manipulation; }
    button[data-act="sym"] { font-size: .85em; } button:active, button[aria-pressed="true"] { border-color: var(--accent); color: var(--accent); } .locked { box-shadow: inset 0 -4px 0 var(--accent); }
    button.at { background: var(--accent); border-color: var(--accent); color: var(--on); outline: 3px solid var(--accent); outline-offset: 1px; z-index: 1; }
    button[data-pad]::after { content: attr(data-pad); position: absolute; right: 4px; top: 2px; font-size: 11px; line-height: 1.2; font-weight: 650; opacity: .8; }
    svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }`,
  };
  // its keys by mouse or touch. Nothing of that reaches the page, whose own rules about presses outside a sheet would stop it, and the box keeps the focus
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mousemove', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'wheel', 'contextmenu', 'dblclick', 'click']) window.addEventListener(t, e => {
    if (!KB.box) { if (t === 'pointerdown') KB.unhush(e); return; }
    const path = e.composedPath(); if (!path.includes(KB.host)) { if (t === 'pointerdown') { KB.close(); KB.unhush(e); } return; }
    e.stopImmediatePropagation(); if (t === 'mousedown' || t === 'contextmenu') e.preventDefault();
    if (t === 'click') { const o = KB.rows.flat().find(o => path.includes(o.el)); if (o) { KB.at = o; KB.col = o.c; KB.hit(o); } }
  }, { capture: true, passive: t !== 'mousedown' && t !== 'contextmenu' });
  window.addEventListener('keydown', e => {
    if (!e.isTrusted || S.phase !== 'shut' || /^(Shift|Control|Alt|AltGraph|Meta|CapsLock|NumLock|Fn|Audio|Media|Brightness)/.test(e.key)) return;
    const was = !!KB.box; KB.close(); KB.unhush(e); if (was && e.key === 'Escape') { keysHere.add(e.code); e.preventDefault(); e.stopImmediatePropagation(); }   // Escape shuts the keyboard and keeps the words; guard() eats its keyup
  }, true);
  window.addEventListener('focusin', e => { if ('pad' in document.documentElement.dataset && KB.takes(e.target)) KB.hush(e.target); }, true);
  window.addEventListener('idlepads', e => { if (KB.box && e.detail.type === 'change') KB.paint(); });
  window.addEventListener('resize', () => { if (KB.box) KB.dock(); });
  // the device's own keyboard came up all the same: one is enough
  if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (!KB.box) return; const c = KB.covered(); if (c - KB.short > 120) { KB.close(); KB.unhush(); } else KB.short = Math.min(KB.short, c); });

  // ===========================================================================
  // §9 IdlePads
  // ===========================================================================
  function layout(id = last) { const e = get(id); return LAYOUTS[e ? e.layout : guess(id) === 'ps' ? 'ps' : 'xbox']; }
  const IdlePads = window.IdlePads = {
    /** the sheet with every controller, for a row in a page's menu or settings; setUp(id) goes straight to one */
    open: () => open('list'), setUp: id => open('layout', id),
    get isOpen() { return S.phase !== 'shut'; },
    /** a page may say no for now (a round is on): IdlePads.canOffer = () => !GAME.running. It is asked again at the next press */
    canOffer: () => true,
    /** id of the controller used last; name(id): that id, readable; has(id): it was set up; isNew(id): never set up, never asked */
    get id() { return last; }, name: nameOf, has: id => !!get(id), isNew,
    /** what button i (0 to 9) is called on a controller (the one used last), where it sits, and a short form for a key cap */
    n: (i, id) => layout(id).n[i], where: (i, id) => { const l = layout(id); return l === LAYOUTS.plain || i > 3 ? l.n[i] : `${l.n[i]} (${l.at[i]})`; }, badge: (i, id) => layout(id).n[i].replace(' button', ''),
    /** "{A} drops it, {B} puts it back" with this controller's names; also {X} {Y} {LB} {RB} {LT} {RT} {View} {Start} */
    say: (text, id) => text.replace(/\{(A|B|X|Y|LB|RB|LT|RT|View|Start)\}/g, (_, k) => layout(id).n[TOKENS[k]]),
    /** §7: const g = IdlePads.pad(), r = IdlePads.read(g, LAYERS.depth()); if (r.dir) IdlePads.move(root, r.dir); r.up.forEach(fire) */
    pad, read, move, scroll,
    /** §8: typing is true while the on-screen keyboard is open; hush(box) before box.focus() keeps the device's own keyboard down.
        "idlepads" also says {type: "keyboard"} when it opens or closes, and {type: "done", box} after Done */
    get typing() { return !!KB.box; }, hush: e => { if (KB.takes(e)) KB.hush(e); },
  };   // window hears "idlepads" {detail: {type: "open" | "close" | "change"}}; change: names or numbers may be different now
  if (here().length) run();
})();
