// Predicted trajectory: dots showing where the ship will drift in the next seconds.
// Aurora Drift — flight/trajectory.js
import { CONFIG } from '../core/config.js';

/**
 * Simulate the ship forward without gravity (cheap) or with it (accurate).
 * Returns an array of {x, y} points, one per step.
 */
export function predictTrajectory(state, steps = 26, stepDt = 0.12, withGravity = true) {
  const points = [];
  let x = state.ship.x, y = state.ship.y;
  let vx = state.ship.vx, vy = state.ship.vy;
  const bodies = [{ x: 0, y: 0, mass: CONFIG.starMass, radius: state.system.star.radius }, ...state.system.planets];
  for (let i = 0; i < steps; i++) {
    if (withGravity) {
      for (const b of bodies) {
        const dx = b.x - x, dy = b.y - y;
        const d2 = dx * dx + dy * dy;
        const d = Math.sqrt(d2) || 1;
        const minD = (b.radius || 60) + 30;
        if (d < minD) continue;
        let a = (CONFIG.gravityG * b.mass) / d2;
        if (a > CONFIG.gravityCap) a = CONFIG.gravityCap;
        vx += (dx / d) * a * stepDt;
        vy += (dy / d) * a * stepDt;
      }
    }
    const drag = Math.exp(-CONFIG.drag * stepDt);
    vx *= drag; vy *= drag;
    x += vx * stepDt;
    y += vy * stepDt;
    points.push({ x, y });
  }
  return points;
}
