// The HUD.
// Aurora Drift — ui/hud.js
import { UI, glassPanel, bar, rrect } from './draw.js';
import { clockLabel } from '../core/time.js';
import { currentObjective } from '../progress/missions.js';
import { recentLog } from '../survey/journal.js';
import { atlasCount } from '../progress/atlas.js';
import { CONFIG } from '../core/config.js';
import { fuelMax, hullMax } from '../flight/ship.js';

export function drawHud(g, state) {
  const W = 1280, H = 720;
  const ship = state.ship;
  const res = state.resources;

  glassPanel(g, 14, 12, 300, 112);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillStyle = UI.gold;
  g.font = 'bold 13px Georgia, serif';
  g.fillText('A U R O R A   D R I F T', 26, 32);
  g.fillStyle = UI.parchment;
  g.font = 'bold 15px Georgia, serif';
  g.fillText(state.system.name.toUpperCase(), 26, 50);
  g.font = '12px Georgia, serif';
  g.fillStyle = UI.gold;
  const clockTxt = clockLabel(state.clock);
  g.fillText(clockTxt, 26, 68);
  const clockW = g.measureText(clockTxt).width;
  const dl = state.deadline;
  const dlSol = typeof dl === 'number' ? dl : (dl && typeof dl.sol === 'number' ? dl.sol : null);
  if (dlSol !== null) {
    const left = Math.max(0, dlSol - state.clock.sol);
    g.font = '11px Georgia, serif';
    let dlTxt = `RETURN BY SOL ${dlSol} · ${left} SOL${left === 1 ? '' : 'S'} LEFT`;
    if (g.measureText(dlTxt).width > 300 - 26 - clockW - 22) dlTxt = `SOL ${dlSol} · ${left} LEFT`;
    g.fillStyle = left <= 1 ? UI.red : UI.gold;
    g.fillText(dlTxt, 26 + clockW + 10, 68);
  }
  g.fillStyle = UI.parchment; g.font = 'bold 11px Georgia, serif';
  g.fillText('FUEL', 26, 88);
  bar(g, 70, 78, 150, 10, ship.fuel / fuelMax(state), ship.fuel < 20 ? UI.red : UI.gold);
  g.fillStyle = UI.parchment;
  g.fillText(`${Math.floor(ship.fuel)}`, 228, 88);
  g.fillText('HULL', 26, 106);
  bar(g, 70, 96, 150, 10, ship.hull / hullMax(state), ship.hull < 35 ? UI.red : UI.green);
  g.fillText(`${Math.floor(ship.hull)}`, 228, 106);

  glassPanel(g, W - 314, 12, 300, 112);
  g.textAlign = 'left';
  g.fillStyle = UI.gold; g.font = 'bold 13px Georgia, serif';
  g.fillText('CARGO', W - 302, 34);
  g.fillStyle = UI.parchment; g.font = '13px Georgia, serif';
  g.fillText(`Ore ${res.ore}   ·   Data ${res.data}   ·   ⬡ ${res.credits}`, W - 302, 56);
  g.fillStyle = UI.teal; g.font = 'bold 13px Georgia, serif';
  g.fillText(`ATLAS  ${atlasCount(state)} / ${CONFIG.atlasTotal}`, W - 302, 80);
  g.fillStyle = UI.parchment; g.font = '11px Georgia, serif';
  g.fillText(`Relics ${state.atlas.relics} / 3`, W - 302, 97);
  g.fillText(`UPGRADES ${state.upgrades.length}/5 — shop at Port Aurora`, W - 302, 112);

  const obj = currentObjective(state);
  g.font = 'italic 14px Georgia, serif';
  const ow = g.measureText(obj).width + 36;
  glassPanel(g, (W - ow) / 2, H - 44, ow, 30);
  g.fillStyle = UI.parchment;
  g.textAlign = 'center';
  g.fillText(obj, W / 2, H - 24);

  if (state.cover) {
    // cover shot only: the game title as a poster masthead, centred in the
    // calm band between the two HUD panels — the name sells the fantasy
    g.textAlign = 'center';
    g.font = 'bold 26px Georgia, serif';
    const title = 'A U R O R A   D R I F T';
    const tw = g.measureText(title).width + 56;
    glassPanel(g, (W - tw) / 2, 14, tw, 58);
    g.fillStyle = UI.gold;
    g.fillText(title, W / 2, 40);
    g.font = 'italic 12px Georgia, serif';
    g.fillStyle = UI.parchment;
    g.fillText('Chart the Ember Belt — come home by Sol 5', W / 2, 60);
  }

  const entries = recentLog(state, 3);
  if (entries.length) {
    glassPanel(g, 14, H - 44 - entries.length * 20 - 8, 420, entries.length * 20 + 14);
    g.textAlign = 'left';
    entries.forEach((e, i) => {
      g.font = '12px Georgia, serif';
      g.fillStyle = i === entries.length - 1 ? UI.parchment : 'rgba(242,230,201,0.62)';
      let line = `SOL ${e.sol} ${e.time} — ${e.text}`;
      while (line.length > 4 && g.measureText(line).width > 396) line = line.slice(0, -2) + '…';
      g.fillText(line, 26, H - 44 - (entries.length - 1 - i) * 20 - 2);
    });
  }

  if (state.scan && state.scan.active) {
    const target = state.system.anomalies.find((a) => !a.discovered && a.progress > 0);
    const pct = target ? Math.floor(target.progress * 100) : 0;
    g.font = 'bold 14px Georgia, serif';
    g.textAlign = 'center';
    g.fillStyle = UI.teal;
    g.fillText(target ? `SCANNING — ${target.label}  ${pct}%` : 'SCANNING…', W / 2, 116);
  }

  if (state.screen === 'playing' || state.screen === 'paused') {
    g.textAlign = 'right';
    g.font = '11px Georgia, serif';
    g.fillStyle = 'rgba(242,230,201,0.6)';
    g.fillText('W thrust · A/D steer · S brake · X scan · M map · E dock · L land · P pause', W - 16, 132);
  }

  if (ship.fuel < 20 && ship.fuel > 0) {
    const blink = Math.floor(state.playSeconds * 3) % 2 === 0;
    if (blink) {
      g.font = 'bold 18px Georgia, serif';
      g.textAlign = 'center';
      g.fillStyle = UI.red;
      g.fillText('⚠ FUEL LOW — find a station', W / 2, 140);
    }
  }
  if (state.flare === 'warn') {
    g.font = 'bold 16px Georgia, serif';
    g.textAlign = 'center';
    g.fillStyle = '#ffb347';
    g.fillText('☀ SOLAR FLARE INCOMING — shelter near a station', W / 2, 140);
  } else if (state.flare === 'flare') {
    g.font = 'bold 16px Georgia, serif';
    g.textAlign = 'center';
    g.fillStyle = UI.red;
    g.fillText('☀ SOLAR FLARE — take shelter!', W / 2, 140);
  }
  if ((state.radiationWarn || 0) > 0) {
    g.font = 'bold 14px Georgia, serif';
    g.textAlign = 'center';
    g.fillStyle = '#c98aff';
    g.fillText('☢ RADIATION — hull decaying', W / 2, 164);
  }

  if (state.nearStation && state.screen === 'playing') {
    const st = state.system.station;
    const slow = Math.hypot(ship.vx, ship.vy) < 90;
    glassPanel(g, W / 2 - 190, H - 92, 380, 34);
    g.font = 'bold 14px Georgia, serif';
    g.textAlign = 'center';
    g.fillStyle = slow ? UI.gold : UI.parchment;
    g.fillText(slow ? `Press E to dock — ${st.name}` : `Slow down to dock — ${st.name}`, W / 2, H - 70);
  }

  if (state.stranded && state.screen === 'playing') {
    glassPanel(g, W / 2 - 260, 180, 520, 64);
    g.font = 'bold 16px Georgia, serif';
    g.textAlign = 'center';
    g.fillStyle = UI.red;
    g.fillText('OUT OF FUEL — drifting', W / 2, 206);
    g.font = '13px Georgia, serif';
    g.fillStyle = UI.parchment;
    g.fillText('Press R: emergency rescue to the nearest station (costs half your credits)', W / 2, 228);
  }

  g.textAlign = 'center';
  state.toasts.forEach((t, i) => {
    g.globalAlpha = Math.min(1, t.t);
    g.font = '13px Georgia, serif';
    const tw = g.measureText(t.text).width + 24;
    g.fillStyle = 'rgba(6,12,18,0.72)';
    rrect(g, W / 2 - tw / 2, 176 + i * 20, tw, 20, 6);
    g.fill();
    g.fillStyle = UI.teal;
    g.fillText(t.text, W / 2, 190 + i * 20);
  });
  g.globalAlpha = 1;

  if (state.tutorial && !state.tutorial.done && state.screen === 'playing') {
    const step = state.tutorial.step;
    const steps = [
      ['Fly', 'W / ↑ thrust · A D steer · S / Space brake. Drift is real — plan your burns.'],
      ['Scan', 'Hold X near a shimmer to send a pulse. Fill the ring to reveal what is there.'],
      ['Survive', 'Watch fuel and hull. The gold ring on the map is how far your fuel reaches.'],
      ['Explore', 'Discoveries open lanes and gear. Complete the Atlas (12), then come home.'],
    ][step];
    glassPanel(g, W / 2 - 260, H - 150, 520, 52);
    g.textAlign = 'center';
    g.fillStyle = UI.gold; g.font = 'bold 13px Georgia, serif';
    g.fillText(`TUTORIAL ${step + 1}/4 — ${steps[0]}  (Enter to continue)`, W / 2, H - 130);
    g.fillStyle = UI.parchment; g.font = '12px Georgia, serif';
    g.fillText(steps[1], W / 2, H - 110);
  }
}
