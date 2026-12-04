// Stations: home base, outpost. Dock to refuel, repair, sell ore and buy upgrades.
// Aurora Drift — world/station.js
import { CONFIG } from '../core/config.js';

export function makeStation(name, x, y, kind) {
  return {
    kind: 'station',
    name,
    x, y,
    radius: 46,
    stationKind: kind, // 'home' | 'outpost'
    // prices are tuned in progress/upgrades.js; the station just marks the place
  };
}

/** True when the ship is close enough to dock (slow + near). */
export function inDockRange(ship, station) {
  const d = Math.hypot(ship.x - station.x, ship.y - station.y);
  return d < station.radius + 70;
}

/** True when the ship is slow enough that docking is safe. */
export function slowEnough(ship) {
  return Math.hypot(ship.vx, ship.vy) < 90;
}
