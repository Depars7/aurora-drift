// Autopilot: a simple bot that plays the real game (used by ?autotest and by
// screenshot staging). It only drives the same inputs a player has.
// Aurora Drift — game/autopilot.js
import { CONFIG } from '../core/config.js';
import { angleDiff } from '../core/vec.js';
import { steerToward } from '../flight/ship.js';
import { predictTrajectory } from '../flight/trajectory.js';
import { startPulse } from '../survey/scan.js';
import { inDockRange, slowEnough } from '../world/station.js';
import { handleAction, jumpLane, dock } from './state.js';
import { openLanes } from '../world/galaxy.js';
import { atlasCount } from '../progress/atlas.js';
import { atlasComplete } from '../survey/discovery.js';
import { UPGRADES } from '../progress/upgrades.js';
import { rescue } from '../flight/fuel.js';
import { addHours } from '../core/time.js';
import { addLog } from '../survey/journal.js';
import { pushToast } from '../ui/toast.js';

/**
 * Decide one tick of input. Mutates nothing but the input object and (via
 * handleAction) the screen state for menus/cards.
 * Returns {thrust, left, right, brake} for the flight step.
 */
export function autopilotTick(state, input) {
  const ship = state.ship;
  const noCmd = { thrust: false, left: false, right: false, brake: false };

  if (state.screen === 'title') { handleAction(state, 'new-game'); return noCmd; }
  if (state.screen === 'discovery') { handleAction(state, 'close-discovery'); return noCmd; }
  if (state.screen === 'paused') { handleAction(state, 'resume'); return noCmd; }
  if (state.screen === 'gameover' || state.screen === 'victory') return noCmd;

  if (state.screen === 'station') {
    // refuel, repair, sell, buy the cheapest affordable upgrade, then leave.
    // only real shop upgrades (UPGRADES) — milestones like the Deep Scanner
    // are earned by discoveries and must never be "bought" here.
    handleAction(state, 'sell');
    handleAction(state, 'refuel');
    handleAction(state, 'repair');
    const affordable = UPGRADES
      .filter((u) => !state.upgrades.includes(u.id) && state.resources.credits >= u.cost)
      .sort((a, b) => a.cost - b.cost);
    if (affordable.length) handleAction(state, 'buy', { id: affordable[0].id });
    handleAction(state, 'undock');
    return noCmd;
  }

  if (state.screen === 'starmap') {
    const lanes = openLanes(state.galaxy, atlasCount(state), ship.fuel);
    // Atlas complete: head home, one lane at a time
    if (atlasComplete(state)) {
      const home = lanes.find((l) => l.open && l.affordable && l.from === state.systemIndex && l.to < state.systemIndex);
      if (home) { jumpLane(state, home); return noCmd; }
    }
    const lane = lanes.find((l) => l.open && l.affordable && l.from === state.systemIndex && l.to > state.systemIndex);
    if (lane && !undiscoveredHere(state).length) {
      jumpLane(state, lane);
      return noCmd;
    }
    handleAction(state, 'close-map');
    return noCmd;
  }

  if (state.screen !== 'playing') return noCmd;

  // stranded? rescue.
  if (state.stranded) {
    rescue(state);
    addHours(state.clock, 6);
    addLog(state, 'Emergency rescue — the tug towed us to the station. Half our credits are gone.');
    pushToast(state, 'Rescued to the station — half your credits paid the tug.');
    state.stranded = false;
    return noCmd;
  }

  // out of fuel and drifting: brake now. Coasting at 200px/s takes ~20s to
  // slow below the rescue threshold, and the ship drifts into planets first.
  if (ship.fuel <= 0) return { thrust: false, left: false, right: false, brake: true };

  // obstacle avoidance, in priority order:
  //  1. emergency — anything within 60px of the surface: back straight out.
  //  2. rocks — small, fast, everywhere: tangent dodge around them.
  //  3. planets + star — only while moving fast: the predicted trajectory
  //     (same dots the player sees) warns early, so the ship curves around
  //     instead of braking against gravity. Skipped while slow and holding
  //     a scan — a drifting prediction is pessimistic there, and the hold
  //     logic (brake + thrust toward the anomaly) keeps the ship off.
  //  4. reactive planet/star berth in transit (margin 200 / scanning 30).
  const scanRange = CONFIG.scanRange * (state.upgrades.includes('scanner') ? 1.5 : 1);
  const nearTargets = undiscoveredHere(state);
  nearTargets.sort((a, b) => distTo(ship, a) - distTo(ship, b));
  const scanning = nearTargets.length > 0 && distTo(ship, nearTargets[0]) < scanRange * 0.75;
  // fire the scan pulse whenever in range — dodging must not block scanning.
  // The pulse is a separate action from steering; waiting for a perfectly
  // clear tick to scan means the ship never scans in a rock field.
  if (scanning) startPulse(state);
  const speed = Math.hypot(ship.vx, ship.vy);
  const obstacle = nearestObstacle(state, scanning);
  if (obstacle) {
    const surf = Math.hypot(ship.x - obstacle.x, ship.y - obstacle.y) - obstacle.r;
    if (surf < 60) {
      // emergency: back straight out. Never brake here — brake eats the
      // thrust (260 > 170) and pins the ship to the surface while the
      // planet orbits into it.
      const away = { x: ship.x + (ship.x - obstacle.x) * 3, y: ship.y + (ship.y - obstacle.y) * 3 };
      return steerToward(ship, away, 1 / 60);
    }
    if (obstacle.kind === 'rock' || !scanning) {
      return steerToward(ship, dodgePoint(state, obstacle, nearTargets[0]), 1 / 60);
    }
  }
  if (!scanning && speed > 120) {
    const path = predictTrajectory(state, 12, 0.12, true);
    const bodies = [{ x: 0, y: 0, r: state.system.star.radius, kind: 'body', clear: 350 },
      ...state.system.planets.map((p) => ({ x: p.x, y: p.y, r: p.radius, kind: 'body', clear: 260 }))];
    let threat = null;
    for (let i = 0; i < path.length; i++) {
      const pt = path[i];
      threat = bodies.find((b) => Math.hypot(pt.x - b.x, pt.y - b.y) < b.r + 50);
      if (threat) break;
      // rocks drift slowly, but the ship is fast: check the rock's position
      // at the time the ship reaches that point of the path
      const t = (i + 1) * 0.12;
      threat = state.system.asteroids.find((rock) =>
        Math.hypot(pt.x - (rock.x + rock.vx * t), pt.y - (rock.y + rock.vy * t)) < rock.radius + 30);
      if (threat) { threat = { x: threat.x + threat.vx * t, y: threat.y + threat.vy * t, r: threat.radius, kind: 'rock', clear: 120 }; break; }
    }
    if (threat) return steerToward(ship, dodgePoint(state, threat, nearTargets[0]), 1 / 60);
  }

  // Atlas complete: return home and dock at Port Aurora to win
  if (atlasComplete(state)) {
    // repair first if the hull is beaten up and a station is here
    if (ship.hull < 50 && state.system.station) {
      const st = state.system.station;
      const d = Math.hypot(ship.x - st.x, ship.y - st.y);
      if (d < 130 && slowEnough(ship)) { dock(state); return noCmd; }
      return flyTo(state, ship, { x: st.x, y: st.y });
    }
    if (state.systemIndex > 0) {
      const homeLane = openLanes(state.galaxy, atlasCount(state), ship.fuel)
        .find((l) => l.open && l.from === state.systemIndex && l.to < state.systemIndex);
      if (homeLane && homeLane.affordable) { state.screen = 'starmap'; return noCmd; }
      // cannot afford the jump home: burn the last fuel toward the station so
      // the rescue tug refuels us (25) — then the lane is affordable. Never
      // sit opening and closing the map.
      const st = state.system.station;
      if (st) return flyTo(state, ship, { x: st.x, y: st.y });
      return flyTo(state, ship, { x: 900, y: 300 }); // burn the last fuel toward a safe spot so the rescue can refuel us
    }
    const st = state.system.station;
    if (st) {
      const d = Math.hypot(ship.x - st.x, ship.y - st.y);
      if (d < 130 && slowEnough(ship)) { dock(state); return noCmd; }
      return flyTo(state, ship, { x: st.x, y: st.y });
    }
  }

  // low fuel: go to the station — but only if refuelling there is possible.
  // A beaten-up hull docks for repairs too (the station screen refuels,
  // repairs and sells in one visit).
  const canRefuel = state.resources.credits >= 5 || state.resources.ore > 0;
  if ((ship.fuel < 28 || ship.hull < 50) && state.system.station && (canRefuel || ship.hull < 50)) {
    const st = state.system.station;
    const d = Math.hypot(ship.x - st.x, ship.y - st.y);
    if (d < 130 && slowEnough(ship)) {
      dock(state);
      return noCmd;
    }
    return flyTo(state, ship, { x: st.x, y: st.y });
  }

  // nearest undiscovered, scannable anomaly in this system
  const targets = undiscoveredHere(state);
  if (targets.length === 0) {
    // nothing left here: open the map to jump, or drift near the station.
    // only open the map when a lane is actually affordable — otherwise the
    // bot would open and close it forever.
    if (openLanes(state.galaxy, atlasCount(state), ship.fuel).some((l) => l.open && l.affordable && l.from === state.systemIndex)) {
      state.screen = 'starmap';
      return noCmd;
    }
    if (state.system.station) return flyTo(state, ship, state.system.station);
    return noCmd;
  }
  // prefer the closest
  targets.sort((a, b) => distTo(ship, a) - distTo(ship, b));
  const target = targets[0];
  const d = distTo(ship, target);
  const range = CONFIG.scanRange * (state.upgrades.includes('scanner') ? 1.5 : 1);
  const hold = holdPoint(state, target);
  if (d < range * 0.75) {
    startPulse(state);
    // hold at the hold point: 110px beyond the anomaly, away from its
    // planet — never between the anomaly and the planet's surface, where
    // gravity pulls the ship in and the bounce pins it there.
    let dvx = hold.vx + (hold.x - ship.x) * 0.4;
    let dvy = hold.vy + (hold.y - ship.y) * 0.4;
    const dv = Math.hypot(dvx, dvy);
    if (dv > 80) { dvx *= 80 / dv; dvy *= 80 / dv; }
    const rep = planetRepulsion(state);
    return steerToVelocity(ship, dvx + rep.x, dvy + rep.y);
  }
  // approach: intercept the hold point, slowing as we close in.
  // Route around any planet or the star the straight line would clip.
  const hd = distTo(ship, hold);
  const tHit = hd / 240;
  const ix = hold.x + hold.vx * tHit, iy = hold.y + hold.vy * tHit;
  const spd = Math.min(240, Math.max(60, hd * 0.6));
  const dest = routeAround(state, ship, { x: ix, y: iy });
  const dx = dest.x - ship.x, dy = dest.y - ship.y, dd = Math.hypot(dx, dy) || 1;
  const rep = planetRepulsion(state);
  return steerToVelocity(ship, (dx / dd) * spd + rep.x, (dy / dd) * spd + rep.y);
}

function distTo(ship, a) { return Math.hypot(ship.x - a.x, ship.y - a.y); }

/**
 * Where to hold while scanning an anomaly: 110px beyond it, away from its
 * anchor planet (or at the anomaly itself if it has no anchor). The scan
 * ring reaches 460px, so the extra distance costs nothing, and the ship
 * never has to sit between the anomaly and the planet's surface.
 */
function holdPoint(state, target) {
  const av = anomalyVelocity(state, target);
  const anchor = target.anchor ? state.system.planets.find((p) => p.name === target.anchor) : null;
  if (!anchor) return { x: target.x, y: target.y, vx: av.x, vy: av.y };
  const ax = target.x - anchor.x, ay = target.y - anchor.y;
  const ad = Math.hypot(ax, ay) || 1;
  return {
    x: target.x + (ax / ad) * 110,
    y: target.y + (ay / ad) * 110,
    vx: av.x, vy: av.y,
  };
}

/**
 * Outward push from nearby bodies, as a velocity to add to the desired one.
 * Keeps the ship off a planet's surface while it holds a scan or approaches:
 * the anomaly sits 130–220px off its planet, so a hold that drifts inward
 * gets pulled in by gravity and pinned there by the bounce.
 */
function planetRepulsion(state) {
  const ship = state.ship;
  let rx = 0, ry = 0;
  const bodies = [{ x: 0, y: 0, r: state.system.star.radius, safe: 220 },
    ...state.system.planets.map((p) => ({ x: p.x, y: p.y, r: p.radius, safe: 120 }))];
  for (const b of bodies) {
    const dx = ship.x - b.x, dy = ship.y - b.y;
    const d = Math.hypot(dx, dy) || 1;
    const surf = d - b.r;
    if (surf < b.safe) {
      const push = (b.safe - surf) * 1.2;
      rx += (dx / d) * push;
      ry += (dy / d) * push;
    }
  }
  return { x: rx, y: ry };
}

/**
 * Fly to a destination with the velocity controller: routes around planets
 * and the star, pushes off nearby bodies, and slows as it closes in.
 * Position-only steering (steerToward) cannot hold a course past the star —
 * gravity bends the path ~440px over a 4s transit and the ship ends up
 * orbiting the star at the collision boundary.
 */
function flyTo(state, ship, dest, maxSpeed = 240) {
  const routed = routeAround(state, ship, dest);
  const d = distTo(ship, routed);
  const spd = Math.min(maxSpeed, Math.max(60, d * 0.6));
  const dx = routed.x - ship.x, dy = routed.y - ship.y, dd = Math.hypot(dx, dy) || 1;
  const rep = planetRepulsion(state);
  return steerToVelocity(ship, (dx / dd) * spd + rep.x, (dy / dd) * spd + rep.y);
}

/**
 * If the straight line ship->dest would clip a planet or the star, return a
 * waypoint offset perpendicular from that body, on the destination's side —
 * so the ship slides around it instead of flying through its disc.
 */
function routeAround(state, ship, dest) {
  const bodies = [{ x: 0, y: 0, r: state.system.star.radius },
    ...state.system.planets.map((p) => ({ x: p.x, y: p.y, r: p.radius }))];
  for (const b of bodies) {
    const dx = dest.x - ship.x, dy = dest.y - ship.y;
    const len2 = dx * dx + dy * dy;
    let t = len2 ? ((b.x - ship.x) * dx + (b.y - ship.y) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const cx = ship.x + dx * t, cy = ship.y + dy * t;
    // the star bends a fast ship's path hard: give it a much wider berth
    const clear = (b.x === 0 && b.y === 0) ? 350 : 220;
    if (Math.hypot(b.x - cx, b.y - cy) < b.r + clear) {
      const px = -dy, py = dx;
      const pl = Math.hypot(px, py) || 1;
      const side = ((dest.x - b.x) * px + (dest.y - b.y) * py) >= 0 ? 1 : -1;
      const R = b.r + clear;
      return { x: b.x + (px / pl) * side * R, y: b.y + (py / pl) * side * R };
    }
  }
  return dest;
}

/**
 * Analytic velocity of an anomaly: its anchor planet's orbital velocity
 * plus its own orbit around that planet (or around the star if unanchored).
 */
function anomalyVelocity(state, a) {
  let vx = 0, vy = 0;
  const anchor = a.anchor ? state.system.planets.find((p) => p.name === a.anchor) : null;
  if (anchor) {
    vx = -Math.sin(anchor.angle) * anchor.orbitSpeed * anchor.orbitR;
    vy = Math.cos(anchor.angle) * anchor.orbitSpeed * anchor.orbitR;
  }
  vx += -Math.sin(a.angle) * a.orbitSpeed * a.orbitR;
  vy += Math.cos(a.angle) * a.orbitSpeed * a.orbitR;
  return { x: vx, y: vy };
}

/**
 * Steer toward a desired velocity vector instead of a position: turn toward
 * the velocity error and thrust, or brake while turning when the correction
 * is mostly against the current motion. Far more stable near gravity wells
 * than position steering, which overshoots and oscillates.
 */
function steerToVelocity(ship, dvx, dvy) {
  const ex = dvx - ship.vx, ey = dvy - ship.vy;
  const e = Math.hypot(ex, ey);
  const cmd = { thrust: false, left: false, right: false, brake: false };
  if (e < 12) return cmd; // already on the desired velocity — coast
  const want = Math.atan2(ey, ex);
  const diff = angleDiff(ship.angle, want);
  if (Math.abs(diff) > 0.12) {
    if (diff > 0) cmd.right = true; else cmd.left = true;
  }
  const sp = Math.hypot(ship.vx, ship.vy);
  const velAng = sp > 1 ? Math.atan2(ship.vy, ship.vx) : ship.angle;
  if (sp > 60 && Math.abs(angleDiff(velAng, want)) > Math.PI * 0.6) {
    cmd.brake = true; // too fast the wrong way: brake while turning
  } else if (Math.abs(diff) < 0.5) {
    cmd.thrust = true;
  }
  return cmd;
}

/** Nearest obstacle worth dodging, or null. Distances are from the surface. */
function nearestObstacle(state, scanning) {
  const ship = state.ship;
  let best = null, bd = Infinity;
  const consider = (x, y, r, margin, kind) => {
    const d = Math.hypot(ship.x - x, ship.y - y) - r;
    if (d < margin && d < bd) { bd = d; best = { x, y, r, kind, clear: kind === 'rock' ? 120 : (x === 0 && y === 0 ? 350 : 260) }; }
  };
  // while holding a scan the ship is slow, so a rock is only a threat when
  // it is close — dodging every rock in a 180px radius means the ship never
  // settles at the anomaly and never scans
  for (const rock of state.system.asteroids) consider(rock.x, rock.y, rock.radius, scanning ? 80 : 180, 'rock');
  // planets + star: wide berth in transit (a fast ship needs room to turn);
  // a small margin while scanning, since the anomaly sits near its planet
  const margin = scanning ? 30 : 200;
  for (const p of state.system.planets) consider(p.x, p.y, p.radius, margin, 'body');
  consider(0, 0, state.system.star.radius, margin, 'body');
  return best;
}

/**
 * Tangent dodge: a point on a clearance circle around the obstacle, on the
 * side of the destination, so the ship slides around instead of braking
 * to a stop against gravity. Clearance scales with the obstacle: a rock
 * needs a small sidestep, a planet or the star a wide one.
 */
function dodgePoint(state, obstacle, target) {
  const ship = state.ship;
  const dx = ship.x - obstacle.x, dy = ship.y - obstacle.y;
  const d = Math.hypot(dx, dy) || 1;
  const R = obstacle.r + (obstacle.clear ?? 260);
  // inside the clearance circle: escape radially first, then slide around
  if (d < R) return { x: ship.x + (dx / d) * 300, y: ship.y + (dy / d) * 300 };
  const px = -dy / d, py = dx / d; // perpendicular to the ship->obstacle line
  const ref = target || { x: ship.x + ship.vx, y: ship.y + ship.vy };
  const side = (ref.x - obstacle.x) * px + (ref.y - obstacle.y) * py >= 0 ? 1 : -1;
  return { x: obstacle.x + px * side * R, y: obstacle.y + py * side * R };
}

function undiscoveredHere(state) {
  return state.system.anomalies.filter((a) => {
    if (a.discovered) return false;
    if (a.hidden && !state.upgrades.includes('scanner')) return false;
    return true;
  });
}
