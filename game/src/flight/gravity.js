// Gravity wells: planets pull the ship; a good pilot slingshots around them.
// Aurora Drift — flight/gravity.js
import { CONFIG } from '../core/config.js';

/** Apply one tick of gravity from the star and every planet. */
export function applyGravity(state, dt) {
  const ship = state.ship;
  const bodies = [{ x: 0, y: 0, mass: CONFIG.starMass, radius: state.system.star.radius }, ...state.system.planets];
  for (const b of bodies) {
    const dx = b.x - ship.x, dy = b.y - ship.y;
    const d2 = dx * dx + dy * dy;
    const d = Math.sqrt(d2) || 1;
    // no pull inside the body itself
    const minD = (b.radius || 60) + 30;
    if (d < minD) continue;
    let a = (CONFIG.gravityG * b.mass) / d2;
    if (a > CONFIG.gravityCap) a = CONFIG.gravityCap;
    ship.vx += (dx / d) * a * dt;
    ship.vy += (dy / d) * a * dt;
  }
}

/** Sling Drive: passing close to a planet with speed grants a small boost. */
export function slingBoost(state, dt) {
  if (!state.upgrades.includes('sling')) return 0;
  const ship = state.ship;
  let best = 0;
  for (const p of state.system.planets) {
    const d = Math.hypot(ship.x - p.x, ship.y - p.y);
    const zone = p.radius + 160;
    if (d < zone && d > p.radius + 10) {
      const sp = Math.hypot(ship.vx, ship.vy);
      if (sp > 120) {
        // align velocity slightly with the planet's orbital direction: free speed
        const boost = 26 * dt * (1 - (d - p.radius) / 160);
        const s = sp || 1;
        ship.vx += (ship.vx / s) * boost;
        ship.vy += (ship.vy / s) * boost;
        best = Math.max(best, boost);
      }
    }
  }
  return best;
}
