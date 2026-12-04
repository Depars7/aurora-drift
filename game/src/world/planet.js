// Planet definitions: type, palette, size, orbit — the "places" of the game.
// Aurora Drift — world/planet.js
import { makeRng } from '../core/rng.js';

export const PLANET_TYPES = {
  rocky: { label: 'Rocky world', hazard: null },
  ocean: { label: 'Ocean world', hazard: null },
  gas: { label: 'Gas giant', hazard: null },
  ice: { label: 'Ice world', hazard: null },
  lava: { label: 'Volcanic world', hazard: 'radiation' },
  jungle: { label: 'Verdant world', hazard: null },
};

const PALETTES = {
  rocky: [['#b0713c', '#8a5a30', '#d9a05b'], ['#7d6a55', '#5d4f42', '#a08b74']],
  ocean: [['#1d5f8a', '#2f7fb0', '#7fc4d8'], ['#144a6e', '#2a6f9e', '#5faeC9']],
  gas: [['#c98f4e', '#a06a35', '#e8c07a'], ['#8a6a9e', '#6a4f7e', '#b89ac9']],
  ice: [['#bcd6e8', '#8fb4cc', '#e8f2f8'], ['#9fc0d8', '#6f9db8', '#d8eaf2']],
  lava: [['#3a1a12', '#7a2410', '#ff7a2a'], ['#2a1210', '#5a1a0c', '#e8541a']],
  jungle: [['#2f6e3a', '#4a8a3a', '#8ab84a'], ['#245c2e', '#3a7a30', '#6aa84a']],
};

/**
 * Make one planet. `orbitR` is distance from the star, `angle` its starting orbit angle.
 * Planets drift slowly along their orbit (orbital motion), so the system feels alive.
 */
export function makePlanet(rng, name, type, orbitR, angle, radius) {
  const palette = rng.pick(PALETTES[type]);
  return {
    kind: 'planet',
    name,
    type,
    label: PLANET_TYPES[type].label,
    orbitR,
    angle,
    orbitSpeed: (0.008 + rng.range(0, 0.012)) * (rng.chance(0.5) ? 1 : -1),
    radius,
    mass: radius * radius * 0.9,
    palette,
    seed: rng.int(1, 1e9),
    banded: type === 'gas',
    craters: type === 'rocky' || type === 'ice',
    // world position, updated by orbit tick
    x: Math.cos(angle) * orbitR,
    y: Math.sin(angle) * orbitR,
  };
}

/** Advance planets along their orbits. */
export function tickPlanets(system, dt) {
  for (const p of system.planets) {
    p.angle += p.orbitSpeed * dt;
    p.x = Math.cos(p.angle) * p.orbitR;
    p.y = Math.sin(p.angle) * p.orbitR;
  }
}

/** World position of a planet (planets orbit the star at system origin). */
export function planetPos(p) { return { x: p.x, y: p.y }; }
