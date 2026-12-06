// Browser boot + main loop for Aurora Drift.
// ?seed=N fixes the galaxy. ?shot=cover|discovery|starmap|upgrade stages a scene
// and sets window.__shotReady. ?autotest=1 runs the autopilot (audit hook).
// Aurora Drift — src/main.js
import { CONFIG } from './core/config.js';
import { createInput, takePressed } from './core/input.js';
import { createGame, stepGame, handleClick, handleAction } from './game/state.js';
import { drawWorld } from './render/render.js';
import { drawHud } from './ui/hud.js';
import { drawStarMap } from './ui/starMap.js';
import { drawDiscoveryCard, drawStationPanel } from './ui/cards.js';
import { drawTitle, drawPause, drawGameOver, drawVictory, drawSurfaceScreen } from './ui/screens.js';
import { drawMinimap } from './ui/minimap.js';
import { stageShot } from './shots.js';
import { autopilotTick } from './game/autopilot.js';
import { initAudio, toggleMute } from './core/audio.js';

const params = new URLSearchParams(location.search);
const rawSeed = params.get('seed');
const seed = rawSeed !== null ? parseInt(rawSeed, 10) : CONFIG.defaultSeed;
const shot = params.get('shot');
const autotest = params.get('autotest') === '1';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');

const input = createInput();
input.attach(canvas);
input.attach(window);

const state = createGame(seed, { input, screen: shot ? 'playing' : 'title' });
state.showRange = false;
window.__aurora = state;
window.__shotReady = false;

// First gesture unlocks audio.
window.addEventListener('pointerdown', initAudio, { once: true });
window.addEventListener('keydown', initAudio, { once: true });

let last = performance.now();
let shotStaged = false;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.0001, (now - last) / 1000));
  last = now;

  const pressedKeys = takePressed(input);

  // global keys
  if (pressedKeys.has('u')) toggleMute();
  if (pressedKeys.has('enter') && state.screen === 'title') handleAction(state, 'new-game');

  // clicks (buttons + map hits)
  if (input.mouse.clicked) {
    input.mouse.clicked = false;
    handleClick(state, input.mouse.clickX, input.mouse.clickY);
  }

  // autopilot (audit mode) drives the same command channel as the player
  if (autotest) state._autoCmd = autopilotTick(state, input);

  // shot staging: run once, then freeze the frame for the screenshot
  if (shot && !shotStaged) {
    stageShot(state, shot, seed);
    shotStaged = true;
    window.__shotReady = true;
  } else if (!shot) {
    // a single bad frame must never kill the loop (e.g. a corrupt save that
    // slipped past validation): log it and keep rendering
    try {
      stepGame(state, dt, pressedKeys);
    } catch (err) {
      console.error('stepGame error (loop kept alive)', err);
    }
  }

  render();
  requestAnimationFrame(frame);
}

function render() {
  g.clearRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  if (state.screen === 'title') {
    drawWorld(g, state);
    drawTitle(g, state);
    return;
  }
  if (state.screen === 'surface') {
    drawSurfaceScreen(g, state);
    return;
  }
  drawWorld(g, state);
  if (state.screen === 'playing' || state.screen === 'paused' ||
      state.screen === 'station' || state.screen === 'discovery') {
    drawHud(g, state);
    drawMinimap(g, state);
  }
  if (state.screen === 'starmap') drawStarMap(g, state);
  if (state.screen === 'discovery') drawDiscoveryCard(g, state);
  if (state.screen === 'station') drawStationPanel(g, state);
  if (state.screen === 'paused') drawPause(g, state);
  if (state.screen === 'gameover') drawGameOver(g, state);
  if (state.screen === 'victory') drawVictory(g, state);
}

requestAnimationFrame(frame);
