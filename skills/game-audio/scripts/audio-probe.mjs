// A stand-in AudioContext that plays nothing and counts everything, to PROVE that a game's sound is bounded.
// It works in Node and in a page (the test harness's `init` option), and time only moves when you say so.
//   import { makeProbe, PROBE_SCRIPT } from './audio-probe.mjs';
//   const A = makeProbe({ limit: 400 });   globalThis.AudioContext = A.Context;
//   ... play the worst case ...; A.advance(5);   A.report()
// `limit`: how many sources may start between two advances before it throws. That is the point: a runaway loop
// then fails with a stack trace, where with real audio it would freeze the tab or the whole computer.
export function makeProbe({ limit = 400 } = {}) {
  const S = { t: 0, burst: 0, started: 0, live: new Set(), peak: 0, maxLen: 0, late: 0, noStop: 0, faults: new Set(), nodes: new Set() };
  const fault = m => { S.faults.add(m); };
  const fin = (v, what) => { if (!Number.isFinite(v)) fault(`${what} was given ${v}`); };
  const param = (v, owner, name) => ({ value: v, owner, name, isParam: true, setValueAtTime(x, t) { fin(x, name); fin(t, name + ' time'); return this; }, linearRampToValueAtTime(x, t) { fin(x, name); fin(t, name + ' time'); return this; }, exponentialRampToValueAtTime(x) { fin(x, name); if (!(x > 0)) fault(`exponential ramp of ${name} to ${x}: it must be above zero`); return this; }, setTargetAtTime(x) { fin(x, name); return this; }, setValueCurveAtTime() { return this; }, cancelScheduledValues() { return this; }, cancelAndHoldAtTime() { return this; } });
  const reaches = (from, goal, seen = new Set()) => { if (from === goal) return true; if (seen.has(from)) return false; seen.add(from); return [...from.out].some(n => reaches(n, goal, seen)); };
  class Node_ { constructor(ctx, type) { this.context = ctx; this.type_ = type; this.out = new Set(); S.nodes.add(this); for (const p of ['gain', 'frequency', 'detune', 'Q', 'pan', 'delayTime', 'playbackRate', 'threshold', 'knee', 'ratio', 'attack', 'release', 'offset', 'positionX', 'positionY', 'positionZ', 'orientationX', 'orientationY', 'orientationZ', 'forwardX', 'forwardY', 'forwardZ', 'upX', 'upY', 'upZ']) this[p] = param(p === 'gain' ? 1 : 0, this, `${type}.${p}`); }
    connect(to) { const n = to && to.isParam ? to.owner : to; if (!(n instanceof Node_)) { fault(`${this.type_} connected to ${n}`); return to; } if (reaches(n, this)) fault(`feedback loop: ${this.type_} -> ${n.type_} comes round again`); if (to.isParam && to.name === 'gain.gain') S.mod = (S.mod || []).concat([[this, to.owner]]); this.out.add(n); return to; }
    disconnect() { this.out.clear(); } setPosition() {} setOrientation() {}
    start(t = S.t) { if (this.on) fault(`${this.type_} started twice`); fin(t, 'start time'); if (++S.burst > limit) throw new Error(`audio-probe: more than ${limit} sources started at once: a loop is not bounded`); this.on = true; this.t0 = Math.max(t, S.t); S.started++; S.live.add(this); S.peak = Math.max(S.peak, S.live.size); S.late = Math.max(S.late, t - S.t); }
    stop(t = S.t) { fin(t, 'stop time'); if (!this.on) fault(`${this.type_} stopped before it was started`); this.t1 = t; S.maxLen = Math.max(S.maxLen, t - this.t0); } addEventListener(k, f) { if (k === 'ended') this.onended = f; } getByteFrequencyData() {} getFloatTimeDomainData() {} }
  class Context { constructor() { Context.all.push(this); this.state = 'running'; this.sampleRate = 8000; this.destination = new Node_(this, 'destination'); this.listener = new Node_(this, 'listener'); } get currentTime() { return S.t; } resume() { this.state = 'running'; return Promise.resolve(); } suspend() { this.state = 'suspended'; return Promise.resolve(); } close() { this.state = 'closed'; return Promise.resolve(); } addEventListener() {}
    createBuffer(ch, n, sr) { const d = Array.from({ length: ch }, () => new Float32Array(n)); return { length: n, sampleRate: sr, duration: n / sr, numberOfChannels: ch, getChannelData: i => d[i], copyToChannel() {} }; } decodeAudioData() { return Promise.resolve(this.createBuffer(1, 8000, 8000)); } createPeriodicWave() { return {}; } }
  Context.all = []; for (const k of ['Oscillator', 'BufferSource', 'Gain', 'BiquadFilter', 'DynamicsCompressor', 'StereoPanner', 'Panner', 'Delay', 'Convolver', 'WaveShaper', 'Analyser', 'ConstantSource', 'ChannelMerger', 'ChannelSplitter']) Context.prototype['create' + k] = function () { return new Node_(this, k.toLowerCase()); };
  return { Context, state: S,
    /** let `dt` seconds pass: sources past their stop time end, and their onended runs */
    advance(dt = .1) { S.t += dt; S.burst = 0; for (const n of [...S.live]) { const end = n.t1 != null ? n.t1 : n.buffer && !n.loop ? n.t0 + n.buffer.duration : Infinity; if (end <= S.t) { S.live.delete(n); if (n.onended) n.onended({ target: n }); } } },
    report() { const forever = [...S.live].filter(n => n.t1 == null && (n.loop || n.type_ !== 'buffersource')); return { started: S.started, peakAtOnce: S.peak, stillPlaying: S.live.size, withoutAStop: forever.length, longest: +S.maxLen.toFixed(2), furthestAhead: +S.late.toFixed(2), faults: [...S.faults] }; } };
}
/** for a page: run before the game's own code; then read window.__AUDIO.report() */
export const PROBE_SCRIPT = `{ const makeProbe = ${makeProbe}; window.__AUDIO = makeProbe(); window.AudioContext = window.webkitAudioContext = window.__AUDIO.Context; }`;
