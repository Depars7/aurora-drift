// Full screens: title, pause, game over, victory. Parchment on starfield.
// Aurora Drift — ui/screens.js
import { UI, parchmentPanel, button } from './draw.js';
import { CONFIG } from '../core/config.js';
import { atlasCount } from '../progress/atlas.js';
import { drawSurface } from '../survey/landing.js';

function titleBlock(g, state) {
  const W = 1280, H = 720;
  g.textAlign = 'center';
  g.fillStyle = UI.parchment;
  g.font = 'bold 64px Georgia, serif';
  g.fillText('AURORA DRIFT', W / 2, 210);
  g.font = 'italic 20px Georgia, serif';
  g.fillStyle = UI.gold;
  g.fillText('Surveyor of the Veiled Reach', W / 2, 246);
  g.font = '14px Georgia, serif';
  g.fillStyle = 'rgba(242,230,201,0.85)';
  g.fillText('Chart twelve wonders. Mind your fuel. Come home.', W / 2, 280);
}

export function drawTitle(g, state) {
  const W = 1280, H = 720;
  titleBlock(g, state);
  const bw = 260, bh = 44, bx = W / 2 - bw / 2;
  let y = 330;
  button(g, state, bx, y, bw, bh, 'Begin the Survey', { action: 'new-game', fontSize: 17 });
  y += 58;
  if (state.saveAvailable) {
    button(g, state, bx, y, bw, bh, 'Continue  (saved game)', { action: 'continue-game', fontSize: 16 });
    y += 58;
  }
  button(g, state, bx, y, bw, bh, 'How to Fly', { action: 'how-to', fontSize: 16 });
  y += 70;
  g.font = '12px Georgia, serif';
  g.fillStyle = 'rgba(242,230,201,0.6)';
  g.fillText('W thrust · A/D steer · S brake · X scan · M star chart · E dock · P pause', W / 2, y);
  g.fillText(`Seed ${state.seed} · a new galaxy every seed · ?seed=N to replay one`, W / 2, y + 20);
  if (state.showHowTo) {
    parchmentPanel(g, W / 2 - 300, 480, 600, 170);
    g.fillStyle = UI.ink;
    g.font = 'bold 15px Georgia, serif';
    g.fillText('HOW TO FLY', W / 2, 510);
    g.font = '13px Georgia, serif';
    g.fillStyle = UI.inkSoft;
    g.fillText('Thrust to move — the ship drifts, so brake early. Gravity bends your path;', W / 2, 536);
    g.fillText('slingshot around planets for free speed. Hold X to scan; a full ring', W / 2, 556);
    g.fillText('reveals a discovery. Dock at stations to refuel, repair and upgrade.', W / 2, 576);
    g.fillText('Twelve discoveries complete the Atlas — then dock at Port Aurora to win.', W / 2, 596);
    button(g, state, W / 2 - 60, 610, 120, 30, 'Close', { action: 'close-how-to' });
  }
}

/** Surface survey screen (Track C): delegates to survey/landing.js. */
export function drawSurfaceScreen(g, state) {
  drawSurface(g, state);
}

export function drawPause(g, state) {
  const W = 1280, H = 720;
  g.save();
  g.fillStyle = 'rgba(6,12,18,0.66)';
  g.fillRect(0, 0, W, H);
  parchmentPanel(g, W / 2 - 220, H / 2 - 150, 440, 300);
  g.textAlign = 'center';
  g.fillStyle = UI.ink;
  g.font = 'bold 28px Georgia, serif';
  g.fillText('PAUSED', W / 2, H / 2 - 104);
  g.font = '14px Georgia, serif';
  g.fillStyle = UI.inkSoft;
  g.fillText(`Atlas ${atlasCount(state)}/${CONFIG.atlasTotal} · Sol ${state.clock.sol}`, W / 2, H / 2 - 76);
  const bw = 220, bx = W / 2 - bw / 2;
  button(g, state, bx, H / 2 - 52, bw, 40, 'Resume  (P)', { action: 'resume' });
  button(g, state, bx, H / 2 - 2, bw, 40, 'Save game', { action: 'save' });
  button(g, state, bx, H / 2 + 48, bw, 40, 'Restart survey', { action: 'restart' });
  button(g, state, bx, H / 2 + 98, bw, 40, 'Quit to title', { action: 'quit-title' });
  g.restore();
}

export function drawGameOver(g, state) {
  const W = 1280, H = 720;
  g.save();
  g.fillStyle = 'rgba(10,6,6,0.78)';
  g.fillRect(0, 0, W, H);
  g.textAlign = 'center';
  g.fillStyle = '#f2e6c9';
  g.font = 'bold 44px Georgia, serif';
  const overTitle = state.endReason === 'destroyed' ? 'THE DRIFT CLAIMS ANOTHER'
    : state.endReason === 'window-closed' ? 'THE WINDOW HAS CLOSED' : 'ADRIFT';
  const overSub = state.endReason === 'destroyed'
    ? 'Hull zero. The surveyor breaks apart among the stars it came to chart.'
    : state.endReason === 'window-closed'
      ? 'Sol 5 passed with the Atlas unfinished. The charter expired — but the Reach is still out there.'
      : 'Fuel spent, hull holding. The rescue tug is already on its way — but the survey ends here.';
  g.fillText(overTitle, W / 2, 250);
  g.font = 'italic 17px Georgia, serif';
  g.fillStyle = UI.gold;
  g.fillText(overSub, W / 2, 288);
  g.font = '15px Georgia, serif';
  g.fillStyle = UI.parchment;
  g.fillText(`Atlas ${atlasCount(state)}/${CONFIG.atlasTotal} discoveries · Sol ${state.clock.sol} · ${Math.floor(state.playSeconds / 60)} min flown`, W / 2, 330);
  const bw = 240, bx = W / 2 - bw / 2;
  button(g, state, bx, 380, bw, 44, 'Fly again  (Enter)', { action: 'restart', fontSize: 16 });
  button(g, state, bx, 438, bw, 44, 'Title screen', { action: 'quit-title', fontSize: 16 });
  g.restore();
}

export function drawVictory(g, state) {
  const W = 1280, H = 720;
  g.save();
  g.fillStyle = 'rgba(6,14,10,0.72)';
  g.fillRect(0, 0, W, H);
  parchmentPanel(g, W / 2 - 320, 130, 640, 460);
  g.textAlign = 'center';
  g.fillStyle = UI.ink;
  g.font = 'bold 36px Georgia, serif';
  g.fillText('THE ATLAS IS COMPLETE', W / 2, 190);
  g.font = 'italic 16px Georgia, serif';
  g.fillStyle = UI.inkSoft;
  g.fillText('Twelve wonders charted. The Veiled Reach has a map now — yours.', W / 2, 220);
  g.font = '15px Georgia, serif';
  g.fillStyle = UI.ink;
  const mins = Math.floor(state.playSeconds / 60);
  const secs = Math.floor(state.playSeconds % 60);
  const lines = [
    `Discoveries: ${atlasCount(state)} / ${CONFIG.atlasTotal}   ·   Relics: ${state.atlas.relics} / 3`,
    `Time: Sol ${state.clock.sol}, ${mins}m ${secs}s flown`,
    `Credits earned: ${state.stats.creditsEarned}   ·   Scans fired: ${state.scan.pulses}`,
    `Hull remaining: ${Math.floor(state.ship.hull)}   ·   Fuel remaining: ${Math.floor(state.ship.fuel)}`,
  ];
  lines.forEach((l, i) => g.fillText(l, W / 2, 268 + i * 28));
  g.font = 'italic 14px Georgia, serif';
  g.fillStyle = '#7a5a1a';
  g.fillText('“We came looking for wonders. We found them — and wrote them down.”', W / 2, 420);
  g.fillText('— Final entry, Surveyor’s Log', W / 2, 444);
  const bw = 240, bx = W / 2 - bw / 2;
  button(g, state, bx, 480, bw, 44, 'Survey a new galaxy', { action: 'restart', fontSize: 16 });
  button(g, state, bx, 538, bw, 40, 'Title screen', { action: 'quit-title', fontSize: 15 });
  g.restore();
}
