// The galaxy: three star systems, jump lanes between them, and the Atlas.
// Aurora Drift — world/galaxy.js
import { makeRng } from '../core/rng.js';
import { nameSet } from '../core/names.js';
import { makeStarSystem } from './starSystem.js';
import { makeStation } from './station.js';
import { CONFIG } from '../core/config.js';

// Jump lanes: from/to, need, fuel.
export const LANES = [
  { from: 0, to: 1, need: CONFIG.lane2Need, fuel: CONFIG.jumpFuel, name: 'Ember Lane' },
  { from: 1, to: 2, need: CONFIG.lane3Need, fuel: CONFIG.jumpFuel, name: 'Veil Lane' },
  // return lanes are always open — the way home is never locked
  { from: 1, to: 0, need: 0, fuel: CONFIG.jumpFuel, name: 'Home Lane' },
  { from: 2, to: 1, need: 0, fuel: CONFIG.jumpFuel, name: 'Ember Lane' },
];

// Build the whole galaxy from one seed.
export function makeGalaxy(seed) {
  const names = nameSet(seed);
  const systems = [0, 1, 2].map((i) => makeStarSystem(seed, i, names));
  // Stations: home base sys 0, outposts sys 1-2.
  systems[0].station = makeStation('Port Aurora', 420, -260, 'home');
  systems[1].station = makeStation('Ember Relay', -520, 300, 'outpost');
  systems[2].station = makeStation('Veil Anchorage', 350, -350, 'outpost');
  // Milestones: Ember Lane 2, Deep Scanner 4, Veil Lane 6, Sling Drive 9; one hidden anomaly per system.
  const rng = makeRng(seed ^ 0x51f15e);
  systems.forEach((sys, si) => {
    const planet = sys.planets[si % sys.planets.length];
    const angle = rng.range(0, Math.PI * 2);
    const orbitR = planet.radius + 160;
    const hidden = {
      kind: 'anomaly', id: `h${si}`, name: `Hidden ${['Signal', 'Cache', 'Relic'][si]}`,
      type: ['signal', 'cache', 'relic'][si],
      label: ['Ghost Signal', 'Smuggler Cache', 'Relic Shard'][si],
      blurb: 'It was never on any chart. The Deep Scanner found what the charts hid.',
      reward: si === 2 ? { data: 25, credits: 50 } : { data: 12, credits: 40 },
      anchor: planet.name, orbitR, angle, orbitSpeed: 0.004,
      x: planet.x + Math.cos(angle) * orbitR, y: planet.y + Math.sin(angle) * orbitR,
      progress: 0, discovered: false, unlock: null, hidden: true, seed: rng.int(1, 1e9),
    };
    sys.anomalies.push(hidden);
  });
  return { seed, systems, names };
}

// Lanes usable now (discovery count + fuel).
export function openLanes(galaxy, discoveredCount, fuel) {
  return LANES.map((lane) => ({
    ...lane,
    open: discoveredCount >= lane.need,
    affordable: fuel >= lane.fuel,
  }));
}

// Atlas counts 12 of 15 anomalies.
export function atlasTotal() { return CONFIG.atlasTotal; }
