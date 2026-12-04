// Anomalies: the discoveries. Each one is a place worth reaching, with a story
// and a reward that changes what the player can do next.
// Aurora Drift — world/anomaly.js
import { makeRng } from '../core/rng.js';

export const ANOMALY_TYPES = [
  { id: 'derelict', label: 'Derelict Freighter', reward: { credits: 90, ore: 8 }, blurb: 'A freighter, cold for a century. Its manifest is intact — and so is its cargo.' },
  { id: 'signal', label: 'Ghost Signal', reward: { data: 14 }, blurb: 'A repeating signal in a dead band. Someone counted to twelve, over and over, then stopped.' },
  { id: 'ruin', label: 'First Cartographer Ruin', reward: { data: 18, credits: 50 }, blurb: 'Stones cut square, set in a spiral no tide made. The old charts were right about one thing.' },
  { id: 'bloom', label: 'Spore Bloom', reward: { ore: 12, data: 6 }, blurb: 'Spores drift in a slow green cloud, glowing where the starlight touches them.' },
  { id: 'monolith', label: 'Black Monolith', reward: { data: 22 }, blurb: 'It does not reflect the scanner. It reflects the scanner back, one second late.' },
  { id: 'cache', label: 'Smuggler Cache', reward: { credits: 120, ore: 6 }, blurb: 'A cache welded inside a dead asteroid, marked with a joke only smugglers tell.' },
  { id: 'vent', label: 'Cryo Vent', reward: { ore: 10, data: 8 }, blurb: 'Gas vents from a cracked moon, freezing mid-flight into glittering feathers.' },
  { id: 'choir', label: 'Hollow Choir', reward: { data: 16, credits: 40 }, blurb: 'The rocks here hum in harmony when the solar wind rises. Nobody wrote the song.' },
  { id: 'relic', label: 'Relic Shard', reward: { data: 25, credits: 80 }, blurb: 'A shard of the Atlas Engine — the thing the old surveyors crossed the dark to find.' },
  { id: 'husk', label: 'Husk Station', reward: { credits: 100, data: 8 }, blurb: 'A station with its lights on and nobody home. The log ends mid-sentence.' },
  { id: 'beacon', label: 'Lost Beacon', reward: { data: 12, ore: 6 }, blurb: 'A beacon still broadcasting a landing pattern for ships that never came.' },
  { id: 'garden', label: 'Glass Garden', reward: { ore: 14, data: 10 }, blurb: 'Crystal flowers grow in vacuum here, slow as glaciers, bright as lanterns.' },
];

/**
 * Make one anomaly. `anchor` is a planet (orbit near it) or null (free drift).
 * `unlock` names the game change this discovery grants (or null).
 */
export function makeAnomaly(rng, id, name, typeIdx, anchor, orbitR, angle) {
  const len = ANOMALY_TYPES.length;
  const type = ANOMALY_TYPES[((typeIdx % len) + len) % len];
  // anchored anomalies orbit their planet (orbitR = distance from the planet,
  // always clear of its surface); unanchored ones drift around the star
  const x = anchor ? anchor.x + Math.cos(angle) * orbitR : Math.cos(angle) * orbitR;
  const y = anchor ? anchor.y + Math.sin(angle) * orbitR : Math.sin(angle) * orbitR;
  return {
    kind: 'anomaly',
    id,
    name,
    type: type.id,
    label: type.label,
    blurb: type.blurb,
    reward: { ...type.reward },
    anchor: anchor ? anchor.name : null,
    orbitR,
    angle,
    orbitSpeed: (0.004 + rng.range(0, 0.006)) * (rng.chance(0.5) ? 1 : -1),
    x,
    y,
    progress: 0,        // scan progress 0..1
    discovered: false,
    unlock: null,       // filled by galaxy.js for milestone anomalies
    seed: rng.int(1, 1e9),
  };
}

export function tickAnomalies(system, dt) {
  for (const a of system.anomalies) {
    a.angle += a.orbitSpeed * dt;
    // anchored anomalies follow their planet; the orbit radius always clears
    // the planet's surface, so a scan hold can never drift into the planet
    const anchor = a.anchor ? system.planets.find((p) => p.name === a.anchor) : null;
    if (anchor) {
      a.x = anchor.x + Math.cos(a.angle) * a.orbitR;
      a.y = anchor.y + Math.sin(a.angle) * a.orbitR;
    } else {
      a.x = Math.cos(a.angle) * a.orbitR;
      a.y = Math.sin(a.angle) * a.orbitR;
    }
  }
}
