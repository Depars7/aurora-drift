// Hazards: asteroid collisions, radiation zones, solar flares on a schedule.
// Aurora Drift — world/hazards.js
import { CONFIG } from '../core/config.js';
import { sfxAlarm, sfxThud } from '../core/audio.js';

/**
 * Check ship vs asteroids. On hit: hull damage, a bounce, a thud, and a short
 * invulnerability window so one rock cannot shred the ship in a second.
 * Returns the number of hits this tick.
 */
export function checkAsteroids(state, dt) {
  const ship = state.ship;
  if (ship.invuln > 0) { ship.invuln -= dt; return 0; }
  let hits = 0;
  for (const rock of state.system.asteroids) {
    const dx = ship.x - rock.x, dy = ship.y - rock.y;
    const d = Math.hypot(dx, dy);
    const min = rock.radius + CONFIG.shipRadius;
    if (d < min && d > 0.01) {
      const nx = dx / d, ny = dy / d;
      // bounce off, keep some speed
      const vn = ship.vx * nx + ship.vy * ny;
      if (vn < 0) {
        ship.vx -= 1.6 * vn * nx;
        ship.vy -= 1.6 * vn * ny;
      }
      ship.x = rock.x + nx * (min + 1);
      ship.y = rock.y + ny * (min + 1);
      ship.hull = Math.max(0, ship.hull - CONFIG.asteroidDamage);
      ship.invuln = 1.5;
      hits++;
      sfxThud();
      state.events.push({ type: 'hit', text: `Hull struck by an asteroid —${CONFIG.asteroidDamage} hull`, at: state.playSeconds });
      if (ship.hull <= 35) sfxAlarm();
      break; // one hit per tick max
    }
  }
  return hits;
}

/**
 * Planets and the star are solid: flying into one bounces the ship off with
 * hull damage (the star hurts most). Without this the ship could sit inside a
 * gas giant untouched, which reads as unfinished physics.
 * Uses the same invulnerability window as asteroids; checkAsteroids owns
 * decrementing it, so this only skips while it is active.
 */
export function checkBodies(state, dt) {
  const ship = state.ship;
  if (ship.invuln > 0) return 0;
  const bodies = [
    { x: 0, y: 0, r: state.system.star.radius, dmg: CONFIG.starDamage, label: 'the star' },
    ...state.system.planets.map((p) => ({ x: p.x, y: p.y, r: p.radius, dmg: CONFIG.planetDamage, label: p.name })),
  ];
  for (const b of bodies) {
    const dx = ship.x - b.x, dy = ship.y - b.y;
    const d = Math.hypot(dx, dy);
    const min = b.r + CONFIG.shipRadius;
    if (d < min && d > 0.01) {
      const nx = dx / d, ny = dy / d;
      const vn = ship.vx * nx + ship.vy * ny;
      if (vn < 0) {
        ship.vx -= 1.6 * vn * nx;
        ship.vy -= 1.6 * vn * ny;
      }
      ship.x = b.x + nx * (min + 1);
      ship.y = b.y + ny * (min + 1);
      ship.hull = Math.max(0, ship.hull - b.dmg);
      ship.invuln = 1.5;
      sfxThud();
      state.events.push({ type: 'hit', text: `Hull struck ${b.label} —${b.dmg} hull`, at: state.playSeconds });
      if (ship.hull <= 35) sfxAlarm();
      return 1;
    }
  }
  return 0;
}

/** Radiation: hull drains inside a zone unless the Shield upgrade is owned. */
export function checkRadiation(state, dt) {
  if (state.upgrades.includes('shield')) return 0;
  const ship = state.ship;
  let inside = false;
  for (const zone of state.system.radiation) {
    if (Math.hypot(ship.x - zone.x, ship.y - zone.y) < zone.r) { inside = true; break; }
  }
  if (inside) {
    ship.hull = Math.max(0, ship.hull - CONFIG.radiationDps * dt);
    state.radiationWarn = Math.max(state.radiationWarn || 0, 1.2);
    return CONFIG.radiationDps * dt;
  }
  return 0;
}

/**
 * Solar flares: scheduled from the seed. A warning appears flareWarnSeconds
 * before the flare; during the flare, hull drains unless the ship is in a
 * station's shadow (within 260px of a station) or has the Shield.
 * Returns 'warn' | 'flare' | null.
 */
export function flareState(state) {
  const t = state.playSeconds;
  // flares at fixed offsets per system, every ~150s
  const period = 150;
  const offset = 40 + state.systemIndex * 37;
  const phase = (t - offset) % period;
  if (phase < 0) return null;
  if (phase < CONFIG.flareWarnSeconds) return 'warn';
  if (phase < CONFIG.flareWarnSeconds + 8) return 'flare';
  return null;
}

export function checkFlare(state, dt) {
  const f = flareState(state);
  state.flare = f;
  if (f !== 'flare') return 0;
  const ship = state.ship;
  const nearStation = state.system.station &&
    Math.hypot(ship.x - state.system.station.x, ship.y - state.system.station.y) < 260;
  if (nearStation || state.upgrades.includes('shield')) return 0;
  ship.hull = Math.max(0, ship.hull - 1.5 * dt);
  return 1.5 * dt;
}
