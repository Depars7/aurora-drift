// The Atlas: every discovery, grouped by system, with relic count.
// Aurora Drift — progress/atlas.js
import { CONFIG } from '../core/config.js';

export function createAtlas() {
  return { discovered: [], relics: 0 };
}

export function atlasCount(state) {
  return state.atlas.discovered.length;
}

export function atlasProgress(state) {
  return Math.min(1, atlasCount(state) / CONFIG.atlasTotal);
}

/** All anomalies in the galaxy with their discovery state (for the Atlas panel). */
export function atlasEntries(state) {
  const out = [];
  for (const sys of state.galaxy.systems) {
    for (const a of sys.anomalies) {
      out.push({
        id: a.id, name: a.name, label: a.label, system: sys.name,
        discovered: a.discovered, hidden: !!a.hidden,
        discoveredNow: state.atlas.discovered.includes(a.id),
      });
    }
  }
  return out;
}
