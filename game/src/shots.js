// Screenshot staging: each shot plays the real rules forward, then arranges a
// scene that can happen in play. No compositing, no fake pixels.
// Aurora Drift — src/shots.js
import { stepGame, handleAction, dock, jumpLane } from './game/state.js';
import { openLanes } from './world/galaxy.js';
import { pushToast } from './ui/toast.js';
import { autopilotTick } from './game/autopilot.js';
import { startPulse } from './survey/scan.js';
import { completeDiscovery } from './survey/discovery.js';
import { addLog } from './survey/journal.js';
import { CONFIG } from './core/config.js';

const DT = 1 / 60;

/** Run the autopilot forward for `seconds` of game time. */
function fastForward(state, seconds) {
  const steps = Math.floor(seconds / DT);
  for (let i = 0; i < steps; i++) {
    state._autoCmd = autopilotTick(state, state.input);
    stepGame(state, DT, new Set());
    if (state.screen === 'victory' || state.screen === 'gameover') break;
  }
  state._autoCmd = null;
}

/** Mark `n` nearest anomalies as discovered (through the real log + atlas). */
function seedDiscoveries(state, n) {
  const cands = [...state.system.anomalies]
    .filter((a) => !a.discovered && !a.hidden)
    .sort((a, b) => Math.hypot(a.x - state.ship.x, a.y - state.ship.y) - Math.hypot(b.x - state.ship.x, b.y - state.ship.y));
  for (const a of cands.slice(0, n)) {
    a.discovered = true;
    a.progress = 1;
    state.atlas.discovered.push(a.id);
    state.resources.credits += a.reward.credits || 0;
    state.resources.ore += a.reward.ore || 0;
    state.resources.data += a.reward.data || 0;
    addLog(state, `Discovered: ${a.label} — ${a.name}`);
  }
}

function nearestAnomaly(state) {
  const cands = state.system.anomalies.filter((a) => !a.discovered && !a.hidden);
  if (!cands.length) return null;
  cands.sort((a, b) => Math.hypot(a.x - state.ship.x, a.y - state.ship.y) - Math.hypot(b.x - state.ship.x, b.y - state.ship.y));
  return cands[0];
}

function biggestPlanet(state) {
  return [...state.system.planets].sort((a, b) => b.radius - a.radius)[0];
}

/** Stage one screenshot scene. Called once, then the frame freezes. */
export function stageShot(state, shot, seed) {
  state.tutorial.done = true;
  state.screen = 'playing';

  if (shot === 'cover') {
    fastForward(state, 26);
    seedDiscoveries(state, 2);
    // Park the ship left of the gas giant so the planet fills the right third
    // (fully in frame, label visible), nose toward a shimmer the scan ring is
    // cutting through — ship, planet, scan, fuel tension, all in one frame.
    const p = biggestPlanet(state);
    const a = [...state.system.anomalies]
      .filter((x) => !x.discovered && !x.hidden)
      .sort((x, y) => Math.hypot(x.x - p.x, x.y - p.y) - Math.hypot(y.x - p.x, y.y - p.y))[0];
    state.ship.x = p.x - (p.radius + 300);
    state.ship.y = p.y + 80;
    state.ship.vx = 40;
    state.ship.vy = -70;
    state.ship.thrusting = true;
    state.ship.fuel = 34;
    state.ship.hull = 88;
    state.resources.credits = 120;
    state.resources.ore = 8;
    state.resources.data = 14;
    if (a) {
      // the shimmer sits just off the ship's nose, on the scan ring front
      a.x = state.ship.x + 260;
      a.y = state.ship.y - 120;
      a.progress = 0.63;
      state.navTarget = { x: a.x, y: a.y, label: a.label };
      state.ship.angle = Math.atan2(a.y - state.ship.y, a.x - state.ship.x);
      startPulse(state);
      state.scan.radius = Math.hypot(a.x - state.ship.x, a.y - state.ship.y);
    } else {
      state.ship.angle = Math.atan2(p.y - state.ship.y, p.x - state.ship.x);
      startPulse(state);
      state.scan.radius = state.scan.maxRadius * 0.55;
    }
    // danger at the frame edges: a few rocks drifting in, and a low-fuel warning
    const rocks = [...state.system.asteroids].slice(0, 3);
    const spots = [[520, 280], [-560, -260], [560, -300]];
    rocks.forEach((r, i) => { r.x = state.ship.x + spots[i][0]; r.y = state.ship.y + spots[i][1]; });
    pushToast(state, 'Fuel low — Port Aurora is in range.', 30);
    state.camera.x = state.ship.x;
    state.camera.y = state.ship.y;
  }

  if (shot === 'discovery') {
    fastForward(state, 20);
    const target = nearestAnomaly(state);
    if (target) {
      state.ship.x = target.x + 180;
      state.ship.y = target.y + 60;
      state.ship.vx = 0; state.ship.vy = 0;
      target.progress = 0.96;
      startPulse(state);
      state.scan.radius = state.scan.maxRadius * 0.9;
      // step until the card opens
      for (let i = 0; i < 600 && state.screen !== 'discovery'; i++) {
        stepGame(state, DT, new Set());
      }
      if (state.screen !== 'discovery') completeDiscovery(state, target);
    }
    state.camera.x = state.ship.x;
    state.camera.y = state.ship.y;
  }

  if (shot === 'starmap') {
    fastForward(state, 30);
    seedDiscoveries(state, 2);
    // jump to the Ember Belt so the panel shows two real lanes (Veil + Home)
    const lane = openLanes(state.galaxy, 2, state.ship.fuel)
      .find((l) => l.from === 0 && l.open && l.affordable);
    if (lane) jumpLane(state, lane);
    // course to the FARTHEST shimmer so the nav label sits at the map edge,
    // away from the star/station cluster at the centre
    const far = [...state.system.anomalies]
      .filter((a) => !a.discovered && !a.hidden)
      .sort((x, y) => Math.hypot(y.x, y.y) - Math.hypot(x.x, x.y))[0];
    if (far) state.navTarget = { x: far.x, y: far.y, label: far.label };
    state.screen = 'starmap';
  }

  if (shot === 'upgrade') {
    fastForward(state, 12);
    state.resources.credits = 320;
    state.resources.ore = 14;
    state.resources.data = 22;
    const st = state.system.station;
    if (st) {
      state.ship.x = st.x + 90;
      state.ship.y = st.y + 40;
      state.ship.vx = 0; state.ship.vy = 0;
      dock(state);
    }
  }

  state.camera.x = state.ship.x;
  state.camera.y = state.ship.y;
  // two paint passes happen in the main loop's render(); the shot is ready.
}
