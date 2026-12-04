// The scan pulse: hold X, a ring expands from the ship, and nearby anomalies
// fill with progress. Scanning costs fuel, so every pulse is a small decision.
// Aurora Drift — survey/scan.js
import { CONFIG } from '../core/config.js';
import { sfxPing } from '../core/audio.js';

export function createScan() {
  return {
    active: false,      // a pulse is travelling right now
    radius: 0,          // current pulse radius (px)
    maxRadius: CONFIG.scanRange,
    pulses: 0,          // pulses fired this session (stats)
    cooldown: 0,
  };
}

export function scanRange(state) {
  return CONFIG.scanRange * (state.upgrades.includes('scanner') ? 1.5 : 1);
}

/** Begin a pulse (called on X press or while held, once the last one finished). */
export function startPulse(state) {
  const scan = state.scan;
  if (scan.active || scan.cooldown > 0) return false;
  if (state.ship.fuel < CONFIG.scanFuel) return false;
  state.ship.fuel = Math.max(0, state.ship.fuel - CONFIG.scanFuel);
  scan.active = true;
  scan.radius = 0;
  scan.maxRadius = scanRange(state);
  scan.pulses++;
  sfxPing();
  return true;
}

/** Advance the pulse; anomalies inside it gain progress. Returns discoveries completed. */
export function tickScan(state, dt) {
  const scan = state.scan;
  if (scan.cooldown > 0) scan.cooldown -= dt;
  if (!scan.active) return [];
  const speed = scan.maxRadius / CONFIG.scanSeconds;
  scan.radius += speed * dt;
  if (scan.radius >= scan.maxRadius) {
    scan.active = false;
    scan.radius = 0;
    scan.cooldown = 0.35;
  }
  const done = [];
  const rate = CONFIG.scanRate * (state.upgrades.includes('scanner') ? 1.5 : 1);
  for (const a of state.system.anomalies) {
    if (a.discovered) continue;
    if (a.hidden && !state.upgrades.includes('scanner')) continue; // Deep Scanner reveals them
    const d = Math.hypot(state.ship.x - a.x, state.ship.y - a.y);
    if (d >= scan.maxRadius) continue;
    // progress only while the ring front passes over the anomaly (the band):
    // the player must stay near and pulse repeatedly — scanning takes time.
    const band = Math.abs(d - scan.radius);
    if (band < 70) {
      const closeness = 1 - band / 70;
      a.progress = Math.min(1, a.progress + rate * closeness * dt);
      if (a.progress >= 1) done.push(a);
    }
  }
  return done;
}
