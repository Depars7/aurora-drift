// Minimap: sector radar in the bottom-right corner (fuel-range ring + bodies).
// Aurora Drift — ui/minimap.js
import { UI, glassPanel } from './draw.js';
import { fuelRangePx } from '../flight/fuel.js';

export function drawMinimap(g, state) {
  const x = 980, y = 470, w = 286, h = 230;
  const S = (230 - 24) / 6400, CX = x + w / 2, CY = y + h / 2;
  const map = (px, py) => [CX + px * S, CY + py * S];
  glassPanel(g, x, y, w, h);
  g.fillStyle = '#e8b64c';
  g.font = '10px Georgia, serif';
  g.fillText('SECTOR CHART', 990, 486);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();

  g.fillStyle = 'rgba(150,80,255,0.10)';
  for (const z of state.system.radiation) {
    const [px, py] = map(z.x, z.y);
    g.beginPath();
    g.arc(px, py, Math.max(2, z.r * S), 0, Math.PI * 2);
    g.fill();
  }

  const [sx, sy] = map(state.ship.x, state.ship.y);
  g.beginPath();
  g.setLineDash([4, 4]);
  g.strokeStyle = 'rgba(232,182,76,0.8)';
  g.lineWidth = 1;
  g.arc(sx, sy, fuelRangePx(state) * S, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);

  const star = state.system.star, [ax, ay] = map(0, 0);
  g.fillStyle = star.core;
  g.beginPath(); g.arc(ax, ay, 6, 0, Math.PI * 2); g.fill();
  g.strokeStyle = star.glow;
  g.beginPath(); g.arc(ax, ay, 9, 0, Math.PI * 2); g.stroke();

  for (const p of state.system.planets) {
    const [px, py] = map(p.x, p.y);
    g.fillStyle = p.palette[0];
    g.beginPath(); g.arc(px, py, 3, 0, Math.PI * 2); g.fill();
  }

  if (state.system.station) {
    const [px, py] = map(state.system.station.x, state.system.station.y);
    g.fillStyle = '#f2e6c9'; g.fillRect(px - 3.5, py - 3.5, 7, 7);
    g.strokeStyle = '#e8b64c'; g.strokeRect(px - 5.5, py - 5.5, 11, 11);
  }

  for (const a of state.system.anomalies) {
    if (a.hidden && !state.upgrades.includes('scanner')) continue;
    const [px, py] = map(a.x, a.y);
    if (a.discovered) {
      g.fillStyle = '#e8b64c';
      g.beginPath(); g.arc(px, py, 2, 0, Math.PI * 2); g.fill();
    } else {
      const r = 3 + Math.sin(state.playSeconds * 3 + a.seed);
      g.save();
      g.translate(px, py);
      g.rotate(Math.PI / 4);
      g.strokeStyle = UI.teal; g.lineWidth = 1.5;
      g.strokeRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
      g.restore();
    }
  }

  if (state.navTarget) {
    const [px, py] = map(state.navTarget.x, state.navTarget.y);
    g.strokeStyle = UI.teal; g.beginPath(); g.arc(px, py, 5, 0, Math.PI * 2); g.stroke();
  }

  g.save();
  g.translate(sx, sy);
  g.rotate(state.ship.angle + Math.PI / 2);
  g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 6); g.lineTo(-5, 6); g.closePath();
  g.fillStyle = '#fff'; g.fill();
  g.strokeStyle = '#e8b64c'; g.lineWidth = 1; g.stroke();
  g.restore();
  g.restore();
}
