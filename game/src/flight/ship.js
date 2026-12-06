// The surveyor ship: position, velocity, thrust, drift, fuel and hull.
// Aurora Drift — flight/ship.js
import { CONFIG } from '../core/config.js';
import { auroraSpeedMult } from '../world/aurora.js';
import { clamp, angleDiff } from '../core/vec.js';

export function createShip(x = 0, y = 0) {
  return {
    x, y, vx: 0, vy: 0,
    angle: -Math.PI / 2,   // nose up
    fuel: CONFIG.fuelMax,
    fuelMax: CONFIG.fuelMax,
    hull: CONFIG.hullMax,
    hullMax: CONFIG.hullMax,
    thrusting: false,
    braking: false,
    invuln: 0,             // seconds of post-hit invulnerability
    trail: [],             // recent positions for the drift ribbon
  };
}

export function fuelMax(state) {
  return state.ship.fuelMax ?? CONFIG.fuelMax;
}
export function hullMax(state) {
  return state.ship.hullMax ?? CONFIG.hullMax;
}
export function thrustAccel(state) {
  return CONFIG.thrustAccel * (state.upgrades.includes('engine') ? 1.35 : 1);
}

/**
 * Step the ship one tick. `cmd` is {thrust, left, right, brake} booleans.
 * Returns fuel burned this tick.
 */
export function stepShip(state, cmd, dt) {
  const ship = state.ship;
  let burned = 0;
  const accel = thrustAccel(state);

  if (cmd.left) ship.angle -= CONFIG.turnRate * dt;
  if (cmd.right) ship.angle += CONFIG.turnRate * dt;

  ship.thrusting = false;
  ship.braking = false;
  if (cmd.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * accel * dt;
    ship.vy += Math.sin(ship.angle) * accel * dt;
    burned = CONFIG.thrustFuel * dt;
    ship.fuel = Math.max(0, ship.fuel - burned);
    ship.thrusting = true;
  }
  if (cmd.brake) {
    const sp = Math.hypot(ship.vx, ship.vy);
    if (sp > 1) {
      const nx = ship.vx / sp, ny = ship.vy / sp;
      const dec = Math.min(sp, CONFIG.brakeAccel * dt);
      ship.vx -= nx * dec;
      ship.vy -= ny * dec;
    }
    ship.braking = true;
  }

  // light drag keeps drift readable without killing it
  const drag = Math.exp(-CONFIG.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;

  // clamp speed (the aurora veil raises the ceiling)
  const topSpeed = CONFIG.maxSpeed * auroraSpeedMult(state);
  const sp = Math.hypot(ship.vx, ship.vy);
  if (sp > topSpeed) {
    ship.vx = (ship.vx / sp) * topSpeed;
    ship.vy = (ship.vy / sp) * topSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // soft world edge: the system fades, the ship is pushed back gently
  const d = Math.hypot(ship.x, ship.y);
  const edge = 3200;
  if (d > edge) {
    const nx = ship.x / d, ny = ship.y / d;
    ship.vx -= nx * 60 * dt;
    ship.vy -= ny * 60 * dt;
  }

  // trail ribbon (for the drift feel)
  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 40) ship.trail.shift();

  return burned;
}

/** Autopilot helper: steer toward a point (used by the audit bot and nav assist). */
export function steerToward(ship, target, dt) {
  const want = Math.atan2(target.y - ship.y, target.x - ship.x);
  const diff = angleDiff(ship.angle, want);
  const cmd = { thrust: false, left: false, right: false, brake: false };
  const d = Math.hypot(target.x - ship.x, target.y - ship.y);
  const sp = Math.hypot(ship.vx, ship.vy);
  if (Math.abs(diff) > 0.12) {
    if (diff > 0) cmd.right = true; else cmd.left = true;
  }
  // brake when close and fast, else thrust when roughly aligned (coast when fast)
  if (d < 120 && sp > 60) cmd.brake = true;
  else if (Math.abs(diff) < 0.5 && d > 60 && sp < 240) cmd.thrust = true;
  return cmd;
}
