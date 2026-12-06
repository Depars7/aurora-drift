// Autopilot bot (?autotest + screenshot staging); drives only player inputs.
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

/** Decide one tick of input; returns {thrust, left, right, brake}. */
export function autopilotTick(state, input) {
  const ship = state.ship;
  const noCmd = { thrust: false, left: false, right: false, brake: false };

  if (state.screen === 'title') { handleAction(state, 'new-game'); return noCmd; }
  if (state.screen === 'discovery') { handleAction(state, 'close-discovery'); return noCmd; }
  if (state.screen === 'paused') { handleAction(state, 'resume'); return noCmd; }
  if (state.screen === 'gameover' || state.screen === 'victory') return noCmd;

  if (state.screen === 'station') {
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

  if (state.stranded) {
    rescue(state);
    addHours(state.clock, 6);
    addLog(state, 'Emergency rescue — the tug towed us to the station. Half our credits are gone.');
    pushToast(state, 'Rescued to the station — half your credits paid the tug.');
    state.stranded = false;
    return noCmd;
  }

  if (ship.fuel <= 0) return { thrust: false, left: false, right: false, brake: true };

  const scanRange = CONFIG.scanRange * (state.upgrades.includes('scanner') ? 1.5 : 1);
  const nearTargets = undiscoveredHere(state);
  nearTargets.sort((a, b) => distTo(ship, a) - distTo(ship, b));
  const scanning = nearTargets.length > 0 && distTo(ship, nearTargets[0]) < scanRange * 0.75;
  if (scanning) startPulse(state);
  const speed = Math.hypot(ship.vx, ship.vy);
  const obstacle = nearestObstacle(state, scanning);
  if (obstacle) {
    const surf = Math.hypot(ship.x - obstacle.x, ship.y - obstacle.y) - obstacle.r;
    if (surf < 150) {
      const away = { x: ship.x + (ship.x - obstacle.x) * 3, y: ship.y + (ship.y - obstacle.y) * 3 };
      const c = steerToward(ship, away, 1 / 60);
      if (Math.hypot(ship.vx, ship.vy) > 80) { c.thrust = false; c.brake = true; }
      return c;
    }
    if (obstacle.kind === 'rock' || !scanning) {
      return steerToward(ship, dodgePoint(state, obstacle, nearTargets[0]), 1 / 60);
    }
  }
  if (!scanning && speed > 120) {
    const path = predictTrajectory(state, 12, 0.12, true);    const bodies = [{ x: 0, y: 0, r: state.system.star.radius, kind: 'body', clear: 350 },
      ...state.system.planets.map((p) => ({ x: p.x, y: p.y, r: p.radius, kind: 'body', clear: 260 }))];
    let threat = null;
    for (let i = 0; i < path.length; i++) {
      const pt = path[i];
      threat = bodies.find((b) => Math.hypot(pt.x - b.x, pt.y - b.y) < b.r + 50);
      if (threat) break;
      const t = (i + 1) * 0.12;
      threat = state.system.asteroids.find((rock) =>
        Math.hypot(pt.x - (rock.x + rock.vx * t), pt.y - (rock.y + rock.vy * t)) < rock.radius + 30);
      if (threat) { threat = { x: threat.x + threat.vx * t, y: threat.y + threat.vy * t, r: threat.radius, kind: 'rock', clear: 120 }; break; }
    }
    if (threat) return steerToward(ship, dodgePoint(state, threat, nearTargets[0]), 1 / 60);
  }

  if (atlasComplete(state)) {
    if (ship.hull < 80 && state.system.station) {
      const st = state.system.station;
      const d = Math.hypot(ship.x - st.x, ship.y - st.y);
      if (d < 130 && slowEnough(ship)) { dock(state); return noCmd; }
      return flyTo(state, ship, { x: st.x, y: st.y });
    }
    if (state.systemIndex > 0) {
      const homeLane = openLanes(state.galaxy, atlasCount(state), ship.fuel)
        .find((l) => l.open && l.from === state.systemIndex && l.to < state.systemIndex);
      if (homeLane && homeLane.affordable) {
        if (ship.fuel < 48 && state.system.station) {
          const st = state.system.station;
          const d = Math.hypot(ship.x - st.x, ship.y - st.y);
          if (d < 130 && slowEnough(ship)) { dock(state); return noCmd; }
          return flyTo(state, ship, { x: st.x, y: st.y });
        }
        state.screen = 'starmap'; return noCmd;
      }
      const st = state.system.station;
      if (st) return flyTo(state, ship, { x: st.x, y: st.y });
      return flyTo(state, ship, { x: 900, y: 300 });
    }
    const st = state.system.station;
    if (st) {
      const d = Math.hypot(ship.x - st.x, ship.y - st.y);
      if (d < 130 && slowEnough(ship)) { dock(state); return noCmd; }
      return flyTo(state, ship, { x: st.x, y: st.y });
    }
  }

  const canRefuel = state.resources.credits >= 5 || state.resources.ore > 0;
  if ((ship.fuel < 28 || ship.hull < 80) && state.system.station && (canRefuel || ship.hull < 50)) {
    const st = state.system.station;
    const d = Math.hypot(ship.x - st.x, ship.y - st.y);
    if (d < 130 && slowEnough(ship)) {
      dock(state);
      return noCmd;
    }
    return flyTo(state, ship, { x: st.x, y: st.y });
  }

  const targets = undiscoveredHere(state);
  if (targets.length === 0) {
    if (openLanes(state.galaxy, atlasCount(state), ship.fuel).some((l) => l.open && l.affordable && l.from === state.systemIndex)) {
      state.screen = 'starmap';
      return noCmd;
    }
    if (state.system.station) return flyTo(state, ship, state.system.station);
    return noCmd;
  }
  targets.sort((a, b) => distTo(ship, a) - distTo(ship, b));
  const target = targets[0];
  const d = distTo(ship, target);
  const range = CONFIG.scanRange * (state.upgrades.includes('scanner') ? 1.5 : 1);
  const hold = holdPoint(state, target);
  if (d < range * 0.75) {
    startPulse(state);
    let dvx = hold.vx + (hold.x - ship.x) * 0.4;
    let dvy = hold.vy + (hold.y - ship.y) * 0.4;
    const dv = Math.hypot(dvx, dvy);
    if (dv > 80) { dvx *= 80 / dv; dvy *= 80 / dv; }
    const rep = planetRepulsion(state);
    return steerToVelocity(ship, dvx + rep.x, dvy + rep.y);
  }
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

/** Hold 110px beyond the anomaly, away from its anchor planet. */
function holdPoint(state, target) {
  const av = anomalyVelocity(state, target);
  const anchor = target.anchor ? state.system.planets.find((p) => p.name === target.anchor) : null;
  if (!anchor) return { x: target.x, y: target.y, vx: av.x, vy: av.y };
  const ax = target.x - anchor.x, ay = target.y - anchor.y;
  const ad = Math.hypot(ax, ay) || 1;
  const hold = {
    x: target.x + (ax / ad) * 110,
    y: target.y + (ay / ad) * 110,
    vx: av.x, vy: av.y,
  };
  const bodies = [{ x: 0, y: 0, r: state.system.star.radius },
    ...state.system.planets.map((p) => ({ x: p.x, y: p.y, r: p.radius }))];
  for (const b of bodies) {
    const dx = hold.x - b.x, dy = hold.y - b.y;
    const d = Math.hypot(dx, dy) || 1;
    const minD = b.r + 160;
    if (d < minD) { hold.x = b.x + (dx / d) * minD; hold.y = b.y + (dy / d) * minD; }
  }
  return hold;
}

/** Outward push from nearby bodies, as a velocity to add. */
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

function flyTo(state, ship, dest, maxSpeed = 240) {
  const routed = routeAround(state, ship, dest);
  const d = distTo(ship, routed);
  const spd = Math.min(maxSpeed, Math.max(60, d * 0.6));
  const dx = routed.x - ship.x, dy = routed.y - ship.y, dd = Math.hypot(dx, dy) || 1;
  const rep = planetRepulsion(state);
  return steerToVelocity(ship, (dx / dd) * spd + rep.x, (dy / dd) * spd + rep.y);
}

/** Waypoint offset perpendicular from a blocking body, on the destination's side. */
function routeAround(state, ship, dest) {
  const bodies = [{ x: 0, y: 0, r: state.system.star.radius },
    ...state.system.planets.map((p) => ({ x: p.x, y: p.y, r: p.radius }))];
  for (const b of bodies) {
    const dx = dest.x - ship.x, dy = dest.y - ship.y;
    const len2 = dx * dx + dy * dy;
    let t = len2 ? ((b.x - ship.x) * dx + (b.y - ship.y) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const cx = ship.x + dx * t, cy = ship.y + dy * t;
    const clear = (b.x === 0 && b.y === 0) ? 600 : 220;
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

/** Steer toward a desired velocity vector instead of a position. */
function steerToVelocity(ship, dvx, dvy) {
  const ex = dvx - ship.vx, ey = dvy - ship.vy;
  const e = Math.hypot(ex, ey);
  const cmd = { thrust: false, left: false, right: false, brake: false };
  if (e < 12) return cmd;
  const want = Math.atan2(ey, ex);
  const diff = angleDiff(ship.angle, want);
  if (Math.abs(diff) > 0.12) {
    if (diff > 0) cmd.right = true; else cmd.left = true;
  }
  const sp = Math.hypot(ship.vx, ship.vy);
  const velAng = sp > 1 ? Math.atan2(ship.vy, ship.vx) : ship.angle;
  if (sp > 60 && Math.abs(angleDiff(velAng, want)) > Math.PI * 0.6) {
    cmd.brake = true;
  } else if (Math.abs(diff) < 0.5) {
    cmd.thrust = true;
  }
  return cmd;
}

function nearestObstacle(state, scanning) {
  const ship = state.ship;
  let best = null, bd = Infinity;
  const consider = (x, y, r, margin, kind) => {
    const d = Math.hypot(ship.x - x, ship.y - y) - r;
    if (d < margin && d < bd) { bd = d; best = { x, y, r, kind, clear: kind === 'rock' ? 120 : (x === 0 && y === 0 ? 350 : 260) }; }
  };
  for (const rock of state.system.asteroids) consider(rock.x, rock.y, rock.radius, scanning ? 80 : 180, 'rock');
  const margin = scanning ? 30 : 200;
  for (const p of state.system.planets) consider(p.x, p.y, p.radius, margin, 'body');
  consider(0, 0, state.system.star.radius, margin, 'body');
  return best;
}

function dodgePoint(state, obstacle, target) {
  const ship = state.ship;
  const dx = ship.x - obstacle.x, dy = ship.y - obstacle.y;
  const d = Math.hypot(dx, dy) || 1;
  const R = obstacle.r + (obstacle.clear ?? 260);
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
