// Procedural names for systems, planets and anomalies — original, no borrowed fiction.
// Aurora Drift — core/names.js
import { makeRng } from './rng.js';

const SYS_A = ['Tessell', 'Ember', 'Veiled', 'Halcyon', 'Meridian', 'Solace'];
const SYS_B = ['Drift', 'Belt', 'Reach', 'Deep', 'Expanse', 'Marches'];
const PLANET_A = ['Kestrel', 'Vireo', 'Tarn', 'Mire', 'Sable', 'Brume', 'Corvin', 'Lumen', 'Ostral', 'Pell'];
const PLANET_B = ['Prime', 'Minor', 'Major', 'Secunda', 'Tertia', 'Quarta'];
const ANOM_A = ['Derelict', 'Signal', 'Ruin', 'Bloom', 'Monolith', 'Cache', 'Vent', 'Choir', 'Relic', 'Husk', 'Beacon', 'Garden'];
const ANOM_B = ['of the Long Quiet', 'of Ember Glass', 'of the First Cartographers', 'of Salt and Static', 'of the Hollow Choir', 'beneath the Veil', 'of the Drowned Star', 'of Pale Fire'];

export function systemName(rng, i) {
  if (i === 0) return 'Tessell Drift';
  if (i === 1) return 'Ember Belt';
  if (i === 2) return 'Veiled Reach';
  return `${rng.pick(SYS_A)} ${rng.pick(SYS_B)}`;
}

export function planetName(rng, i) {
  return `${rng.pick(PLANET_A)} ${rng.pick(PLANET_B)}`;
}

export function anomalyName(rng, i) {
  const a = ANOM_A[i % ANOM_A.length];
  const b = ANOM_B[Math.floor(i / ANOM_A.length) % ANOM_B.length];
  return `${a} ${b}`;
}

/** Deterministic name set for one seed (used by galaxy gen and tests). */
export function nameSet(seed) {
  const rng = makeRng(seed ^ 0x9e3779b9);
  return {
    systems: [0, 1, 2].map((i) => systemName(rng, i)),
    planets: Array.from({ length: 14 }, (_, i) => planetName(rng, i)),
    anomalies: Array.from({ length: 12 }, (_, i) => anomalyName(rng, i)),
  };
}
