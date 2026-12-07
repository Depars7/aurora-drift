// The world renderer (no HUD — hud.js draws that).
// Aurora Drift — render/render.js
import { CONFIG } from '../core/config.js';
import { UI, rrect } from '../ui/draw.js';
import { paintPlanet } from './planetPaint.js';
import { starfieldFor } from './starfield.js';
import { drawNebula } from './nebula.js';
import { drawAurora } from '../world/aurora.js';
import { drawHazardFx } from '../world/hazards.js';
import { predictTrajectory } from '../flight/trajectory.js';
import { fuelRangePx } from '../flight/fuel.js';

export function drawWorld(g, state) {
  const W = CONFIG.viewW, H = CONFIG.viewH;
  const cam = state.camera;
  const sys = state.system;

  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0a1620');
  bg.addColorStop(0.5, '#0d1f2a');
  bg.addColorStop(1, '#0a1420');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // parallax starfield
  const sf = starfieldFor(state.seed, state.systemIndex);
  drawStarsLayer(g, sf.layers[0], cam, 0.12, W, H);
  drawStarsLayer(g, sf.layers[1], cam, 0.25, W, H);

  drawNebula(g, state.nebulaBlobs, sys.nebula, cam, W, H);
  drawStarsLayer(g, sf.layers[2], cam, 0.45, W, H);

  drawAurora(g, state); // sky curtain (all systems) + rideable veil (Veiled Reach)

  const toScreen = (x, y) => ({ x: x - cam.x + W / 2, y: y - cam.y + H / 2 });

  // radiation zones
  for (const z of sys.radiation) {
    const s = toScreen(z.x, z.y);
    const grad = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, z.r);
    grad.addColorStop(0, 'rgba(150,80,255,0.10)');
    grad.addColorStop(0.8, 'rgba(150,80,255,0.05)');
    grad.addColorStop(1, 'rgba(150,80,255,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(s.x, s.y, z.r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(180,120,255,0.35)';
    g.setLineDash([6, 8]);
    g.beginPath(); g.arc(s.x, s.y, z.r, 0, Math.PI * 2); g.stroke();
    g.setLineDash([]);
  }

  // star
  const starS = toScreen(0, 0);
  const glow = g.createRadialGradient(starS.x, starS.y, 0, starS.x, starS.y, sys.star.radius * 2.4);
  glow.addColorStop(0, hexA(sys.star.glow, 0.5));
  glow.addColorStop(0.4, hexA(sys.star.glow, 0.14));
  glow.addColorStop(1, hexA(sys.star.glow, 0));
  g.fillStyle = glow;
  g.beginPath(); g.arc(starS.x, starS.y, sys.star.radius * 2.4, 0, Math.PI * 2); g.fill();
  g.fillStyle = sys.star.core;
  g.beginPath(); g.arc(starS.x, starS.y, sys.star.radius, 0, Math.PI * 2); g.fill();

  // planets
  for (const p of sys.planets) {
    const s = toScreen(p.x, p.y);
    if (s.x < -p.radius * 2 || s.x > W + p.radius * 2 || s.y < -p.radius * 2 || s.y > H + p.radius * 2) continue;
    const lightAngle = Math.atan2(-p.y, -p.x); // from planet toward the star
    const sprite = paintPlanet(p, lightAngle);
    const size = sprite.width;
    g.drawImage(sprite, s.x - size / 2, s.y - size / 2);
    g.font = '12px Georgia, serif';
    g.textAlign = 'center';
    g.fillStyle = 'rgba(242,230,201,0.85)';
    g.fillText(p.name, s.x, s.y + p.radius + 18);
    g.font = '10px Georgia, serif';
    g.fillStyle = 'rgba(242,230,201,0.5)';
    g.fillText(p.label, s.x, s.y + p.radius + 32);
  }

  // anomalies
  for (const a of sys.anomalies) {
    if (a.hidden && !state.upgrades.includes('scanner')) continue;
    const s = toScreen(a.x, a.y);
    if (s.x < -60 || s.x > W + 60 || s.y < -60 || s.y > H + 60) continue;
    if (a.discovered) {
      g.strokeStyle = 'rgba(232,182,76,0.8)';
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(s.x, s.y, 12, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#e8b64c';
      g.beginPath(); g.arc(s.x, s.y, 3, 0, Math.PI * 2); g.fill();
      continue;
    }
    const pulse = 1 + Math.sin(state.playSeconds * 3 + a.seed) * 0.25;
    g.save();
    g.translate(s.x, s.y);
    g.rotate(state.playSeconds * 0.6);
    g.strokeStyle = 'rgba(127,212,192,0.95)';
    g.lineWidth = 1.8;
    const r = 13 * pulse;
    g.beginPath();
    g.moveTo(0, -r - 5); g.lineTo(r + 5, 0); g.lineTo(0, r + 5); g.lineTo(-r - 5, 0);
    g.closePath(); g.stroke();
    g.restore();
    g.fillStyle = 'rgba(127,212,192,0.9)';
    g.beginPath(); g.arc(s.x, s.y, 3, 0, Math.PI * 2); g.fill();
    if (a.progress > 0) {
      g.strokeStyle = 'rgba(127,212,192,0.9)';
      g.lineWidth = 3;
      g.beginPath(); g.arc(s.x, s.y, 20, -Math.PI / 2, -Math.PI / 2 + a.progress * Math.PI * 2); g.stroke();
      // the scan target is already named by the SCANNING header; name every
      // other half-scanned shimmer so a lone % never floats unexplained
      const target = state.system.anomalies.find((x) => !x.discovered && x.progress > 0);
      const pct = `${Math.floor(a.progress * 100)}%`;
      g.font = 'bold 11px Georgia, serif';
      g.textAlign = 'center';
      g.fillStyle = '#7fd4c0';
      g.fillText(a === target ? pct : `${a.label} · ${pct}`, s.x, s.y - 28);
    }
  }

  for (const rock of sys.asteroids) {
    const s = toScreen(rock.x, rock.y);
    if (s.x < -30 || s.x > W + 30 || s.y < -30 || s.y > H + 30) continue;
    g.save();
    g.translate(s.x, s.y);
    g.rotate(rock.rot);
    g.fillStyle = '#6e5a44';
    g.strokeStyle = '#4a3d2c';
    g.lineWidth = 1.5;
    g.beginPath();
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = rock.radius * (0.8 + 0.25 * Math.sin(rock.seed + i * 2.7));
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fill(); g.stroke();
    g.restore();
  }

  if (sys.station) {
    const st = sys.station;
    const s = toScreen(st.x, st.y);
    if (s.x > -120 && s.x < W + 120 && s.y > -120 && s.y < H + 120) {
      drawStation(g, s.x, s.y, st, state.playSeconds);
      g.font = 'bold 12px Georgia, serif';
      g.textAlign = 'center';
      const nw = g.measureText(st.name).width + 16;
      g.fillStyle = 'rgba(6,12,18,0.7)';
      rrect(g, s.x - nw / 2, s.y + 50, nw, 20, 6);
      g.fill();
      g.fillStyle = 'rgba(242,230,201,0.95)';
      g.fillText(st.name, s.x, s.y + 64);
    }
  }

  // nav target
  if (state.navTarget && state.screen === 'playing') {
    const t = toScreen(state.navTarget.x, state.navTarget.y);
    g.setLineDash([5, 6]);
    g.strokeStyle = 'rgba(127,212,192,0.55)';
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(W / 2, H / 2); g.lineTo(t.x, t.y); g.stroke();
    g.setLineDash([]);
    g.strokeStyle = '#7fd4c0';
    g.beginPath(); g.arc(t.x, t.y, 9, 0, Math.PI * 2); g.stroke();
  }

  // trajectory dots
  if (state.screen === 'playing' || state.screen === 'starmap') {
    const pts = predictTrajectory(state, 24, 0.12, true);
    g.fillStyle = 'rgba(242,230,201,0.5)';
    pts.forEach((p, i) => {
      if (i % 2) return;
      const s = toScreen(p.x, p.y);
      g.globalAlpha = 0.5 * (1 - i / pts.length);
      g.beginPath(); g.arc(s.x, s.y, 2.2, 0, Math.PI * 2); g.fill();
    });
    g.globalAlpha = 1;
  }

  // ship trail
  const trail = state.ship.trail;
  if (trail.length > 1) {
    g.strokeStyle = 'rgba(232,182,76,0.28)';
    g.lineWidth = 2;
    g.beginPath();
    trail.forEach((p, i) => {
      const s = toScreen(p.x, p.y);
      if (i === 0) g.moveTo(s.x, s.y); else g.lineTo(s.x, s.y);
    });
    g.stroke();
  }

  // scan pulse + arc
  if (state.scan.active) {
    const s = toScreen(state.ship.x, state.ship.y);
    g.strokeStyle = 'rgba(127,212,192,0.85)';
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(s.x, s.y, state.scan.radius, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(127,212,192,0.25)';
    g.beginPath(); g.arc(s.x, s.y, Math.max(0, state.scan.radius - 14), 0, Math.PI * 2); g.stroke();
    const target = state.system.anomalies.find((a) => !a.discovered && a.progress > 0);
    if (target) {
      g.strokeStyle = UI.teal;
      g.lineWidth = 5;
      g.beginPath(); g.arc(s.x, s.y, 36, -Math.PI / 2, -Math.PI / 2 + target.progress * Math.PI * 2); g.stroke();
      g.font = 'bold 13px Georgia, serif';
      g.textAlign = 'center';
      g.fillStyle = UI.teal;
      g.fillText(`${Math.floor(target.progress * 100)}%`, s.x, s.y - 46);
    }
  }

  for (const p of state.particles) {
    const s = toScreen(p.x, p.y);
    g.globalAlpha = Math.max(0, p.life / p.maxLife);
    g.fillStyle = `rgb(${p.color})`;
    g.beginPath(); g.arc(s.x, s.y, p.size, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;

  drawShip(g, toScreen(state.ship.x, state.ship.y), state.ship);

  // fuel-range ring
  if (state.showRange) {
    const s = toScreen(state.ship.x, state.ship.y);
    g.setLineDash([8, 8]);
    g.strokeStyle = 'rgba(232,182,76,0.35)';
    g.lineWidth = 1.5;
    g.beginPath(); g.arc(s.x, s.y, fuelRangePx(state), 0, Math.PI * 2); g.stroke();
    g.setLineDash([]);
  }

  drawHazardFx(g, state); // radiation vignette / flare flash, last
}

function drawStarsLayer(g, layer, cam, factor, W, H) {
  const ox = -((cam.x * factor) % layer.width);
  const oy = -((cam.y * factor) % layer.height);
  for (let x = ox - layer.width; x < W; x += layer.width) {
    for (let y = oy - layer.height; y < H; y += layer.height) {
      g.drawImage(layer, x, y);
    }
  }
}

function drawStation(g, x, y, st, t) {
  g.save();
  g.translate(x, y);
  g.rotate(t * 0.15);
  g.strokeStyle = '#c9a86a';
  g.lineWidth = 3;
  g.beginPath(); g.arc(0, 0, 34, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#8a6a35';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.beginPath(); g.arc(Math.cos(a) * 34, Math.sin(a) * 34, 5, 0, Math.PI * 2); g.fill();
  }
  g.rotate(-t * 0.15);
  g.fillStyle = '#f2e6c9';
  g.beginPath(); g.arc(0, 0, 16, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2a2118';
  g.beginPath(); g.arc(0, 0, 8, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#7fd4c0';
  g.beginPath(); g.arc(0, -16, 2.5, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(0, 16, 2.5, 0, Math.PI * 2); g.fill();
  g.restore();
}

/** The surveyor ship. */
function drawShip(g, s, ship) {
  g.save();
  g.translate(s.x, s.y);
  g.rotate(ship.angle + Math.PI / 2);
  g.scale(1.35, 1.35); // bigger on screen (cosmetic; collision uses its own radius)
  if (ship.thrusting) {
    const fl = 16 + Math.random() * 10;
    const grad = g.createLinearGradient(0, 10, 0, 10 + fl);
    grad.addColorStop(0, 'rgba(255,220,120,0.95)');
    grad.addColorStop(0.5, 'rgba(255,140,60,0.7)');
    grad.addColorStop(1, 'rgba(255,80,40,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(-5, 10); g.lineTo(0, 10 + fl); g.lineTo(5, 10);
    g.closePath(); g.fill();
  }
  g.fillStyle = '#3a6a8a';
  g.fillRect(-22, -2, 12, 5);
  g.fillRect(10, -2, 12, 5);
  g.strokeStyle = 'rgba(200,230,255,0.5)';
  g.lineWidth = 1;
  g.strokeRect(-22, -2, 12, 5);
  g.strokeRect(10, -2, 12, 5);
  g.strokeStyle = '#e8b64c';
  g.lineWidth = 2;
  g.beginPath(); g.arc(-14, -8, 5, Math.PI, Math.PI * 2); g.stroke();
  g.fillStyle = '#f2e6c9';
  g.beginPath();
  g.moveTo(0, -16); g.lineTo(8, 10); g.lineTo(3, 6); g.lineTo(-3, 6); g.lineTo(-8, 10);
  g.closePath(); g.fill();
  g.strokeStyle = '#c9a86a';
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = '#1d4e5f';
  g.beginPath(); g.arc(0, -6, 3.5, 0, Math.PI * 2); g.fill();
  g.restore();
}

function hexA(hex, a) {
  const r = parseInt(hex.slice(1, 3), 16);
  const gg = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${gg},${b},${a})`;
}
