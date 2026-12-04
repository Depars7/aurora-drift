// Fuel: burn, range preview, and the stranded-rescue rule (never a softlock).
// Aurora Drift — flight/fuel.js
import { CONFIG } from '../core/config.js';
import { fuelMax } from './ship.js';

/** Pixels the ship can still travel on its remaining fuel (rough, for the map ring). */
export function fuelRangePx(state) {
  // full tank ≈ 2600px at base efficiency; engine upgrade stretches it slightly
  const eff = state.upgrades.includes('engine') ? 1.15 : 1;
  return (state.ship.fuel / fuelMax(state)) * 2600 * eff;
}

/** True when the ship is out of fuel and barely moving. */
export function isStranded(state) {
  const ship = state.ship;
  const sp = Math.hypot(ship.vx, ship.vy);
  return ship.fuel <= 0 && sp < 25;
}

/**
 * Emergency rescue: a tug tows the ship to safety.
 * With a station in this system, to the station; without one, a passing
 * freighter refuels the ship at a safe point clear of radiation.
 * Costs half the credits (min 0) and 6 mission hours. Always available, so
 * running dry is a setback, never a dead end.
 */
export function rescue(state) {
  const station = state.system.station;
  state.resources.credits = Math.floor(state.resources.credits / 2);
  if (station) {
    state.ship.x = station.x + 120;
    state.ship.y = station.y + 60;
  } else {
    // find a point clear of every radiation zone
    const spots = [[900, 300], [-900, 300], [300, -900], [-300, 900], [0, 1200]];
    let spot = spots[0];
    for (const [x, y] of spots) {
      const clear = state.system.radiation.every((z) => Math.hypot(x - z.x, y - z.y) > z.r + 80);
      if (clear) { spot = [x, y]; break; }
    }
    state.ship.x = spot[0];
    state.ship.y = spot[1];
  }
  state.ship.vx = 0; state.ship.vy = 0;
  state.ship.fuel = Math.max(25, fuelMax(state) * 0.25);
  state.ship.hull = Math.max(state.ship.hull, 40);
  state.ship.invuln = 2; // emergence protection after the tow
  return true;
}
