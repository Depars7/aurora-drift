// One star system: a star, its planets, anomalies, hazards and (maybe) a station.
// Aurora Drift — world/starSystem.js
import { makeRng } from '../core/rng.js';
import { makePlanet, tickPlanets } from './planet.js';
import { makeAnomaly, tickAnomalies } from './anomaly.js';
import { systemName, planetName, anomalyName } from '../core/names.js';

const STAR_COLORS = [
  { core: '#ffd9a0', glow: '#ff9a3c', label: 'Amber dwarf' },
  { core: '#ffe9c9', glow: '#ffb347', label: 'Gold dwarf' },
  { core: '#cfe4ff', glow: '#7aa8ff', label: 'Blue giant' },
  { core: '#ffc9c9', glow: '#ff6a5e', label: 'Red giant' },
];

/**
 * Build a star system deterministically from the galaxy seed + index.
 * System 0 is the safe home system, 1 the Ember Belt, 2 the Veiled Reach.
 */
export function makeStarSystem(seed, index, names) {
  const rng = makeRng(seed + index * 7919);
  const star = STAR_COLORS[index % STAR_COLORS.length];
  const system = {
    index,
    name: names.systems[index],
    star: { ...star, radius: 150 + index * 20 },
    planets: [],
    anomalies: [],
    asteroids: [],
    radiation: [],   // {x, y, r} zones (system 2)
    station: null,
    // nebula palette for this system's backdrop
    nebula: [
      ['#1d4e5f', '#2a7a6e'],
      ['#7a3b1e', '#a05a2a'],
      ['#3a2a6e', '#6e2a5e'],
    ][index],
  };

  // Planets: 4, 4, 5 — orbits spread so the map reads as layered zones.
  const types = index === 0
    ? ['rocky', 'ocean', 'gas', 'ice']
    : index === 1
      ? ['lava', 'rocky', 'gas', 'jungle']
      : ['ice', 'ocean', 'gas', 'lava', 'rocky'];
  const orbitBase = [700, 1150, 1650, 2150, 2600];
  types.forEach((type, i) => {
    const angle = rng.range(0, Math.PI * 2);
    const radius = type === 'gas' ? rng.int(95, 130) : rng.int(48, 78);
    system.planets.push(makePlanet(rng, names.planets[index * 5 + i], type, orbitBase[i], angle, radius));
  });

  // Anomalies: 4 per system = 12 total. Anchored near planets so the player
  // learns to fly to a planet, then scan its neighbourhood. orbitR is the
  // distance from the anchor planet — always clear of its surface.
  for (let i = 0; i < 4; i++) {
    const planet = system.planets[i % system.planets.length];
    const angle = rng.range(0, Math.PI * 2);
    const orbitR = planet.radius + rng.range(130, 220);
    const globalIdx = index * 4 + i;
    const typeIdx = (((index * 4 + i + (seed % 3)) % 12) + 12) % 12;
    system.anomalies.push(makeAnomaly(
      rng, `a${globalIdx}`, names.anomalies[globalIdx], typeIdx, planet,
      orbitR, angle,
    ));
  }

  // Asteroid fields: drifting rocks, denser further out.
  const rockCount = 26 + index * 14;
  for (let i = 0; i < rockCount; i++) {
    const angle = rng.range(0, Math.PI * 2);
    const r = rng.range(500, 2900);
    system.asteroids.push({
      x: Math.cos(angle) * r, y: Math.sin(angle) * r,
      radius: rng.range(7, 18),
      vx: rng.range(-8, 8), vy: rng.range(-8, 8),
      rot: rng.range(0, Math.PI * 2), rotSpeed: rng.range(-0.4, 0.4),
      seed: rng.int(1, 1e9),
    });
  }

  // Radiation zones: only the Veiled Reach (system 2) — the deep zone is dangerous.
  if (index === 2) {
    for (let i = 0; i < 3; i++) {
      const angle = rng.range(0, Math.PI * 2);
      const r = rng.range(1200, 2400);
      system.radiation.push({ x: Math.cos(angle) * r, y: Math.sin(angle) * r, r: rng.range(260, 420) });
    }
  }

  return system;
}

/** Advance a system's moving parts. */
export function tickSystem(system, dt) {
  tickPlanets(system, dt);
  tickAnomalies(system, dt);
  for (const rock of system.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.rotSpeed * dt;
    // wrap around the system edge so rocks never leave
    const d = Math.hypot(rock.x, rock.y);
    if (d > 3100) { rock.x *= -0.98; rock.y *= -0.98; }
  }
}
