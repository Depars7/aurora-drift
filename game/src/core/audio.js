// Procedural WebAudio: every sound is synthesized, no audio files.
// Aurora Drift — core/audio.js
// Lazily created on first user gesture; all calls are safe before init.
let ctx = null;
let master = null;
let muted = false;
let thrustNodes = null;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

export function initAudio() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); }
export function isMuted() { return muted; }
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  const c = ensure();
  if (!c || !master || muted) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

/** Sonar ping for the scan pulse. */
export function sfxPing() { tone(880, 0.5, 'sine', 0.16, 440); tone(1320, 0.35, 'sine', 0.07, 660, 0.05); }
/** Discovery chime: a small rising arpeggio. */
export function sfxDiscovery() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.55, 'triangle', 0.16, null, i * 0.09));
}
/** Dock clunk + welcome blip. */
export function sfxDock() { tone(180, 0.18, 'square', 0.1, 90); tone(660, 0.25, 'sine', 0.12, null, 0.12); }
/** Hull alarm: two low buzzes. */
export function sfxAlarm() { tone(220, 0.22, 'sawtooth', 0.12, 180); tone(220, 0.22, 'sawtooth', 0.12, 180, 0.28); }
/** UI click. */
export function sfxClick() { tone(1200, 0.06, 'sine', 0.08); }
/** Jump whoosh. */
export function sfxJump() { tone(160, 0.9, 'sine', 0.18, 1200); tone(80, 0.9, 'triangle', 0.1, 600, 0.1); }
/** Upgrade purchase. */
export function sfxBuy() { tone(784, 0.2, 'triangle', 0.14); tone(1175, 0.35, 'triangle', 0.14, null, 0.08); }
/** Collision thud. */
export function sfxThud() { tone(90, 0.25, 'square', 0.16, 50); }
/** Victory fanfare. */
export function sfxVictory() {
  [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, 0.7, 'triangle', 0.15, null, i * 0.12));
}

/** Looping thrust rumble. Call every frame with on/off; keeps one noise source. */
export function thrustSound(on) {
  const c = ensure();
  if (!c || !master) return;
  if (on && !thrustNodes) {
    const len = c.sampleRate * 1;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filt = c.createBiquadFilter();
    filt.type = 'lowpass'; filt.frequency.value = 320;
    const g = c.createGain();
    g.gain.value = muted ? 0 : 0.06;
    src.connect(filt); filt.connect(g); g.connect(master);
    src.start();
    thrustNodes = { src, g };
  } else if (!on && thrustNodes) {
    try { thrustNodes.src.stop(); } catch { /* already stopped */ }
    thrustNodes = null;
  }
  if (thrustNodes) thrustNodes.g.gain.value = muted ? 0 : 0.06;
}
