// Aurora Drift — game/state.js
import { CONFIG } from '../core/config.js';
import { makeGalaxy } from '../world/galaxy.js';
import { tickSystem } from '../world/starSystem.js';
import { createShip, stepShip, steerToward } from '../flight/ship.js';
import { applyGravity, slingBoost } from '../flight/gravity.js';
import { checkAsteroids, checkBodies, checkRadiation, checkFlare } from '../world/hazards.js';
import { createScan, startPulse, tickScan } from '../survey/scan.js';
import { completeDiscovery, atlasComplete } from '../survey/discovery.js';
import { createJournal, addLog } from '../survey/journal.js';
import { createClock, tickClock, addHours } from '../core/time.js';
import { createResources, sellOre, buyFuel, repairHull } from '../progress/resources.js';
import { buyUpgrade } from '../progress/upgrades.js';
import { createAtlas } from '../progress/atlas.js';
import { createToasts, pushToast, tickToasts } from '../ui/toast.js';
import { createTutorial, advanceTutorial } from '../ui/tutorial.js';
import { createParticles, spawnThrust, spawnBurst, spawnSparks, tickParticles } from '../render/particles.js';
import { nebulaBlobs } from '../render/nebula.js';
import { inDockRange, slowEnough } from '../world/station.js';
import { isStranded, rescue } from '../flight/fuel.js';
import { enterSurface, exitSurface, collectSample, nearestPlanet, tickSurface, surfaceHit } from '../survey/landing.js';
import { tickAurora } from '../world/aurora.js';
import { saveGame, loadSave, clearSave, hasSave } from '../core/storage.js';
import { steering } from '../core/input.js';
import { ACTION } from '../core/input.js';
import { sfxDock, sfxBuy, sfxClick, sfxJump, sfxVictory, thrustSound, initAudio } from '../core/audio.js';
import { clamp, lerp } from '../core/vec.js';

export function createGame(seed = CONFIG.defaultSeed, opts = {}) {
  seed = Number.isFinite(seed) ? Math.abs(Math.floor(seed)) % 1000000 : CONFIG.defaultSeed;
  const galaxy = makeGalaxy(seed);
  const ship = createShip(560, -140);
  ship.invuln = 2;
  const state = {
    seed,
    galaxy,
    systemIndex: 0,
    system: galaxy.systems[0],
    ship,
    resources: createResources(),
    upgrades: [],
    atlas: createAtlas(),
    journal: createJournal(),
    clock: createClock(),
    deadline: { sol: 5 },
    scan: createScan(),
    camera: { x: ship.x, y: ship.y },
    particles: createParticles(),
    toasts: createToasts(),
    tutorial: createTutorial(),
    events: [],
    stats: { creditsEarned: 0, jumps: 0 },
    playSeconds: 0,
    screen: opts.screen || 'title',
    surface: null,
    lastDiscovery: null,
    navTarget: null,
    nearStation: false,
    stranded: false,
    flare: null,
    radiationWarn: 0,
    showRange: false,
    showHowTo: false,
    saveAvailable: hasSave(),
    endReason: null,
    uiButtons: [],
    mapHits: [],
    input: opts.input || null,
    nebulaBlobs: nebulaBlobs(seed, 0),
    autosaveTimer: 0,
  };
  // Nearest sys-0 anomaly: 220px beyond spawn.
  let anchorName = 'Kestrel Prime';
  {
    const near = galaxy.systems[0].anomalies.filter((a) => !a.hidden)
      .sort((a, b) => Math.hypot(a.x - ship.x, a.y - ship.y) - Math.hypot(b.x - ship.x, b.y - ship.y))[0];
    const anchor = near && galaxy.systems[0].planets.find((p) => p.name === near.anchor);
    if (anchor) {
      anchorName = anchor.name;
      const dx = ship.x - anchor.x, dy = ship.y - anchor.y, dl = Math.hypot(dx, dy) || 1;
      near.x = ship.x + (dx / dl) * 220; near.y = ship.y + (dy / dl) * 220;
      near.orbitR = Math.hypot(near.x - anchor.x, near.y - anchor.y);
      near.angle = Math.atan2(near.y - anchor.y, near.x - anchor.x);
    }
  }
  addLog(state, 'Survey launched from Port Aurora. The Veiled Reach awaits.');
  addLog(state, `First task: scan the shimmer near ${anchorName}.`);
  return state;
}

export function resetGame(state, seed = state.seed) {
  const input = state.input;
  const fresh = createGame(seed, { input, screen: 'playing' });
  for (const k of Object.keys(fresh)) state[k] = fresh[k];
  state.screen = 'playing';
  clearSave();
}

export function applySave(state, save) {
  const ship = state.ship;
  ship.x = save.ship.x; ship.y = save.ship.y;
  ship.vx = save.ship.vx; ship.vy = save.ship.vy;
  ship.angle = save.ship.angle;
  ship.fuel = save.ship.fuel; ship.hull = save.ship.hull;
  state.systemIndex = save.systemIndex;
  state.system = state.galaxy.systems[save.systemIndex];
  state.resources = { ...save.resources };
  state.upgrades = [...save.upgrades];
  state.clock = { ...save.clock };
  state.playSeconds = save.playSeconds || 0;
  state.nebulaBlobs = nebulaBlobs(state.seed, state.systemIndex);
  if (state.upgrades.includes('tank')) ship.fuelMax = CONFIG.fuelMax + 40;
  if (state.upgrades.includes('hull')) ship.hullMax = CONFIG.hullMax + 50;
  for (const sys of state.galaxy.systems) {
    for (const a of sys.anomalies) {
      if (save.discovered.includes(a.id)) { a.discovered = true; a.progress = 1; }
    }
  }
  state.atlas.discovered = [...save.discovered];
  state.journal.entries = (save.log || []).map((e) => ({ ...e }));
  state.camera.x = ship.x; state.camera.y = ship.y;
  state.screen = 'playing';
}

export function stepGame(state, dt, pressedKeys) {
  const input = state.input;
  state.uiButtons = [];
  state.mapHits = [];
  tickToasts(state, dt);
  if (state.radiationWarn > 0) state.radiationWarn -= dt;

  switch (state.screen) {
    case 'title': {
      tickSystem(state.system, dt * 0.5);
      state.camera.x = lerp(state.camera.x, Math.cos(state.playSeconds * 0.02) * 300, 0.02);
      state.camera.y = lerp(state.camera.y, Math.sin(state.playSeconds * 0.02) * 300, 0.02);
      state.playSeconds += dt;
      break;
    }
    case 'playing': {
      stepPlaying(state, dt, pressedKeys);
      break;
    }
    case 'starmap': {
      tickSystem(state.system, dt * 0.5);
      if (pressedKeys.has('m') || pressedKeys.has('escape')) { state.screen = 'playing'; sfxClick(); }
      break;
    }
    case 'surface': {
      tickSurface(state, dt);
      if (pressedKeys.has('t')) { exitSurface(state); sfxClick(); }
      else if (pressedKeys.has('1')) collectSample(state, 0);
      else if (pressedKeys.has('2')) collectSample(state, 1);
      else if (pressedKeys.has('3')) collectSample(state, 2);
      else if (pressedKeys.has('r') && isStranded(state)) {
        if (rescue(state)) {
          addHours(state.clock, 6);
          addLog(state, 'Emergency rescue — the tug towed us to the station. Half our credits are gone.');
          pushToast(state, 'Rescued to the station — half your credits paid the tug.');
          exitSurface(state, true);
        }
      }
      break;
    }
    case 'station': {
      tickSystem(state.system, dt * 0.5);
      if (pressedKeys.has('escape')) handleAction(state, 'undock');
      break;
    }
    case 'paused': {
      if (pressedKeys.has('p') || pressedKeys.has('escape') || pressedKeys.has('enter')) handleAction(state, 'resume');
      break;
    }
    case 'discovery': {
      if (pressedKeys.has('enter') || pressedKeys.has('escape') || pressedKeys.has(' ')) handleAction(state, 'close-discovery');
      break;
    }
    case 'gameover': {
      if (pressedKeys.has('enter')) handleAction(state, 'restart');
      break;
    }
    case 'victory': {
      if (pressedKeys.has('enter')) handleAction(state, 'restart');
      break;
    }
    default: break;
  }

  if (state.screen === 'playing') {
    state.camera.x = lerp(state.camera.x, state.ship.x, Math.min(1, CONFIG.cameraLerp * dt));
    state.camera.y = lerp(state.camera.y, state.ship.y, Math.min(1, CONFIG.cameraLerp * dt));
    state.camera.x = clamp(state.camera.x, -2600, 2600);
    state.camera.y = clamp(state.camera.y, -2600, 2600);
  }
  tickParticles(state, dt);
}

function stepPlaying(state, dt, pressedKeys) {
  const input = state.input;
  const ship = state.ship;
  state.playSeconds += dt;
  tickClock(state.clock, dt);
  tickSystem(state.system, dt);

  if (pressedKeys.has('p') || pressedKeys.has('escape')) { state.screen = 'paused'; return; }
  if (pressedKeys.has('m')) { state.screen = 'starmap'; sfxClick(); return; }
  if (pressedKeys.has('enter') && state.tutorial && !state.tutorial.done) { advanceTutorial(state); }
  if (pressedKeys.has('u')) { /* mute handled in main.js */ }
  if (pressedKeys.has('e') && state.nearStation && slowEnough(ship)) { dock(state); return; }
  if (pressedKeys.has('l')) {
    const p = nearestPlanet(state);
    if (p && enterSurface(state, p)) return;
  }
  if (pressedKeys.has('r') && state.stranded) {
    if (rescue(state)) {
      addHours(state.clock, 6);
      addLog(state, 'Emergency rescue — the tug towed us to the station. Half our credits are gone.');
      pushToast(state, 'Rescued to the station — half your credits paid the tug.');
      state.stranded = false;
    }
    return;
  }

  let flags;
  if (state._autoCmd) {
    const c = state._autoCmd;
    flags = (c.thrust ? ACTION.THRUST : 0) | (c.left ? ACTION.LEFT : 0) |
      (c.right ? ACTION.RIGHT : 0) | (c.brake ? ACTION.BRAKE : 0);
  } else {
    flags = input ? steering(input) : 0;
  }
  const cmd = {
    thrust: !!(flags & ACTION.THRUST),
    left: !!(flags & ACTION.LEFT),
    right: !!(flags & ACTION.RIGHT),
    brake: !!(flags & ACTION.BRAKE),
  };
  if (state.navTarget) {
    const dx = state.navTarget.x - ship.x, dy = state.navTarget.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < 80) { state.navTarget = null; }
    else if (!state._autoCmd && !cmd.thrust && !cmd.left && !cmd.right) {
      const nav = steerToward(ship, state.navTarget, dt);
      cmd.thrust = nav.thrust; cmd.left = nav.left; cmd.right = nav.right; cmd.brake = nav.brake;
    }
  }

  stepShip(state, cmd, dt);
  applyGravity(state, dt);
  slingBoost(state, dt);
  spawnThrust(state, dt);
  thrustSound(cmd.thrust);

  if (input && (flags & ACTION.SCAN)) startPulse(state);
  const done = tickScan(state, dt);
  for (const a of done) {
    completeDiscovery(state, a);
    spawnBurst(state, a.x, a.y, '127,212,192', 46);
    state.stats.creditsEarned += a.reward.credits || 0;
    saveGame(state);
    return;
  }

  const hits = checkAsteroids(state, dt);
  if (hits > 0) spawnSparks(state, ship.x, ship.y);
  const bodyHits = checkBodies(state, dt);
  if (bodyHits > 0) spawnSparks(state, ship.x, ship.y);
  checkRadiation(state, dt);
  checkFlare(state, dt);
  tickAurora(state, dt);

  const st = state.system.station;
  state.nearStation = st ? inDockRange(ship, st) : false;
  state.stranded = isStranded(state);

  if (ship.fuel < 20 && ship.fuel > 0 && !state._fuelWarned) {
    state._fuelWarned = true;
    pushToast(state, 'Fuel low — head for a station or open the star chart (M).');
  }
  if (ship.fuel > 30) state._fuelWarned = false;

  if (ship.hull <= 0) {
    ship.hull = 0;
    thrustSound(false);
    state.screen = 'gameover';
    state.endReason = 'destroyed';
    addLog(state, 'Hull zero. The surveyor is lost.');
    return;
  }

  if (!atlasComplete(state) && state.clock.sol > state.deadline.sol) {
    state.screen = 'gameover';
    state.endReason = 'window-closed';
    addLog(state, 'The Sol 5 window closed with the Atlas unfinished.');
    return;
  }

  state.autosaveTimer += dt;
  if (state.autosaveTimer > 45) {
    state.autosaveTimer = 0;
    saveGame(state);
  }
}

export function dock(state) {
  const st = state.system.station;
  if (!st) return;
  state.ship.vx = 0; state.ship.vy = 0;
  thrustSound(false);
  sfxDock();
  addLog(state, `Docked at ${st.name}.`);
  if (atlasComplete(state) && st.stationKind === 'home') {
    state.screen = 'victory';
    sfxVictory();
    addLog(state, 'Atlas delivered at Port Aurora. The survey is complete.');
    clearSave();
    return;
  }
  state.screen = 'station';
}

export function jumpLane(state, lane) {
  if (!lane.open || state.ship.fuel < lane.fuel) return false;
  state.ship.fuel -= lane.fuel;
  state.systemIndex = lane.to;
  state.system = state.galaxy.systems[lane.to];
  state.nebulaBlobs = nebulaBlobs(state.seed, lane.to);
  const st = state.system.station;
  state.ship.x = st ? st.x + 200 : 900;
  state.ship.y = st ? st.y + 120 : 300;
  state.ship.vx = 0; state.ship.vy = 0;
  state.ship.invuln = 2;
  state.camera.x = state.ship.x; state.camera.y = state.ship.y;
  state.navTarget = null;
  state.stats.jumps++;
  addHours(state.clock, 2);
  addLog(state, `Jumped the ${lane.name} to ${state.system.name}.`);
  pushToast(state, `Arrived in ${state.system.name}.`);
  sfxJump();
  state.screen = 'playing';
  saveGame(state);
  return true;
}

export function handleAction(state, action, data) {
  initAudio();
  switch (action) {
    case 'new-game':
      resetGame(state, state.seed);
      state.tutorial = { step: 0, done: false };
      sfxClick();
      break;
    case 'continue-game': {
      const save = loadSave();
      if (save) {
        try {
          const fresh = createGame(save.seed, { input: state.input, screen: 'playing' });
          for (const k of Object.keys(fresh)) state[k] = fresh[k];
          applySave(state, save);
          pushToast(state, 'Save loaded. Welcome back, Surveyor.');
        } catch (err) {
          console.error('applySave failed, save discarded', err);
          clearSave();
        }
      }
      sfxClick();
      break;
    }
    case 'how-to': state.showHowTo = true; sfxClick(); break;
    case 'close-how-to': state.showHowTo = false; sfxClick(); break;
    case 'resume': state.screen = 'playing'; sfxClick(); break;
    case 'save':
      if (saveGame(state)) pushToast(state, 'Game saved.');
      else pushToast(state, 'Save failed — storage unavailable.');
      sfxClick();
      break;
    case 'restart':
      resetGame(state, state.seed);
      sfxClick();
      break;
    case 'quit-title': {
      const input = state.input;
      const fresh = createGame(state.seed, { input, screen: 'title' });
      for (const k of Object.keys(fresh)) state[k] = fresh[k];
      state.saveAvailable = hasSave();
      sfxClick();
      break;
    }
    case 'close-map': state.screen = 'playing'; sfxClick(); break;
    case 'jump':
      if (data?.lane) jumpLane(state, data.lane);
      break;
    case 'nav':
      if (data) {
        state.navTarget = { x: data.x, y: data.y, label: data.label };
        state.screen = 'playing';
        pushToast(state, `Course set: ${data.label}.`);
        sfxClick();
      }
      break;
    case 'close-discovery':
      state.screen = 'playing';
      state.lastDiscovery = null;
      sfxClick();
      break;
    case 'undock': state.screen = 'playing'; sfxClick(); break;
    case 'take-off': exitSurface(state); sfxClick(); break;
    case 'refuel': {
      const got = buyFuel(state, state.ship.fuelMax - state.ship.fuel);
      if (got > 0) { pushToast(state, `Refuelled +${Math.floor(got)} fuel.`); sfxBuy(); }
      break;
    }
    case 'repair': {
      const got = repairHull(state, state.ship.hullMax - state.ship.hull);
      if (got > 0) { pushToast(state, `Hull repaired +${Math.floor(got)}.`); sfxBuy(); }
      break;
    }
    case 'sell': {
      const earned = sellOre(state);
      if (earned > 0) { pushToast(state, `Sold ore for +${earned} credits.`); sfxBuy(); }
      break;
    }
    case 'buy': {
      if (!data?.id) break;
      const r = buyUpgrade(state, data.id);
      if (r === 'ok') { pushToast(state, 'Upgrade installed.'); sfxBuy(); }
      else if (r === 'poor') pushToast(state, 'Not enough credits.');
      break;
    }
    default: break;
  }
}

export function handleClick(state, mx, my) {
  for (let i = state.uiButtons.length - 1; i >= 0; i--) {
    const b = state.uiButtons[i];
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
      handleAction(state, b.action, b.data);
      return true;
    }
  }
  if (state.screen === 'starmap') {
    for (const h of state.mapHits) {
      if (Math.hypot(mx - h.x, my - h.y) < h.r + 6) {
        handleAction(state, h.action, h.data);
        return true;
      }
    }
  }
  if (state.screen === 'surface') {
    const i = surfaceHit(state, mx, my);
    if (i >= 0) { collectSample(state, i); return true; }
  }
  return false;
}
