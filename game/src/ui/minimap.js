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
  g.textAlign = 'left';
  g.fillText('SECTOR CHART', 990, 486);
  // system name, right-aligned on the same row — the chart names its sector
  g.textAlign = 'right';
  g.fillStyle = 'rgba(242,230,201,0.85)';
  g.fillText((state.system.name || '').toUpperCase(), x + w - 10, 486);
  g.textAlign = 'left';
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();

  // graticule: range rings + cross through the star, so the panel reads as chart paper
  const [ax0, ay0] = map(0, 0);
  g.strokeStyle = 'rgba(242,230,201,0.10)';
  g.lineWidth = 1;
  for (const ru of [1200, 2400]) { g.beginPath(); g.arc(ax0, ay0, ru * S, 0, Math.PI * 2); g.stroke(); }
  g.strokeStyle = 'rgba(242,230,201,0.07)';
  g.beginPath(); g.moveTo(x, ay0); g.lineTo(x + w, ay0); g.moveTo(ax0, y); g.lineTo(ax0, y + h); g.stroke();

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

  // planet labels, de-collided: nudge down until clear, leader line if moved
  const placed = [];
  g.font = '10px Georgia, serif';
  for (const p of state.system.planets) {
    const [px, py] = map(p.x, p.y);
    g.fillStyle = p.palette[0];
    g.beginPath(); g.arc(px, py, 3, 0, Math.PI * 2); g.fill();
    const wLabel = g.measureText(p.name).width;
    const right = px < x + w - 78;
    let lx = right ? px + 6 : px - 6 - wLabel;
    let ly = py + 3;
    for (let tries = 0; tries < 5; tries++) {
      const hit = placed.some((b) => lx < b.x + b.w + 4 && lx + wLabel > b.x - 4 && ly + 3 > b.y - 10 && ly - 10 < b.y + 3);
      if (!hit) break;
      ly += 12;
    }
    if (ly > y + h - 16) ly = py - 12; // ran out of room below: put it above the dot
    placed.push({ x: lx, y: ly, w: wLabel });
    g.fillStyle = 'rgba(242,230,201,0.9)';
    g.textAlign = 'left';
    g.fillText(p.name, lx, ly);
    if (Math.abs(ly - (py + 3)) > 6) {
      g.strokeStyle = 'rgba(242,230,201,0.4)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(px, py); g.lineTo(right ? lx - 2 : lx + wLabel + 2, ly - 3); g.stroke();
    }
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
    // charted route: ship → nav target, drawn under the target ring
    const [tx, ty] = map(state.navTarget.x, state.navTarget.y);
    g.strokeStyle = 'rgba(127,212,192,0.7)';
    g.lineWidth = 1;
    g.setLineDash([3, 3]);
    g.beginPath(); g.moveTo(sx, sy); g.lineTo(tx, ty); g.stroke();
    g.setLineDash([]);
    const [px, py] = [tx, ty];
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
  // legend row, bottom of the panel — the marks explain themselves
  g.font = '9px Georgia, serif';
  g.fillStyle = 'rgba(242,230,201,0.8)';
  g.textAlign = 'left';
  g.fillText('▲ ship      ● planet      ◆ anomaly      ■ station', x + 10, y + h - 9);
}
